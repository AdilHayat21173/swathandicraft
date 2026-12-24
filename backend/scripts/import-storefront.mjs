import { createHash } from "node:crypto";
import { readFile } from "node:fs/promises";
import { registerHooks } from "node:module";
import { basename, extname } from "node:path";
import { fileURLToPath } from "node:url";
import { mapMedia, matchesMediaType, mediaLocation, mediaTypes, validateContent } from "../supabase/functions/storefront/content.js";

const assetRoot = new URL("../../Frontend/src/data/", import.meta.url).href;
async function loadBundledContent() {
  const hook = registerHooks({
    load(url, context, nextLoad) {
      if (!url.startsWith(assetRoot) || !/\.(jpe?g|png|webp|avif|mp4|webm)$/i.test(url)) return nextLoad(url, context);
      return { format: "module", shortCircuit: true, source: `export default ${JSON.stringify(url)};` };
    },
  });
  try {
    return (await import("../../Frontend/src/data/storefrontDefaults.js")).storefrontDefaults;
  } finally {
    hook.deregister();
  }
}

export async function prepareImport() {
  const storefrontDefaults = await loadBundledContent();
  const sourceFiles = new Map();
  mapMedia(storefrontDefaults, (url, folder) => { if (url) sourceFiles.set(url, folder); });
  const paths = new Map();
  const uploads = new Map();
  for (const [url, folder] of sourceFiles) {
    const filename = fileURLToPath(url);
    const bytes = await readFile(filename);
    const extension = Object.keys(mediaTypes).find((ext) => matchesMediaType(bytes.subarray(0, 512), mediaTypes[ext]));
    const digest = createHash("sha256").update(bytes).digest("hex");
    const path = `${folder}/${digest}.${extension}`;
    const location = mediaLocation(path);
    const limit = (folder === "images" ? 10 : 50) * 1024 * 1024;
    if (!location || bytes.length > limit) throw new Error(`Unsupported media: ${filename}`);
    paths.set(url, path);
    if (!uploads.has(path)) uploads.set(path, { name: `${basename(filename, extname(filename))}.${extension}`, bytes, ...location });
  }

  const content = JSON.parse(JSON.stringify(mapMedia(storefrontDefaults, (url) => paths.get(url))));
  validateContent(content, true);
  return { content, uploads };
}

async function upload({ content, uploads }) {
  const { SUPABASE_URL: url, SUPABASE_PUBLISHABLE_KEY: key, SUPABASE_ADMIN_EMAIL: email, SUPABASE_ADMIN_PASSWORD: password } = process.env;
  if (!url || !key || !email || !password) throw new Error("Set all four Supabase import environment variables first.");
  const base = url.replace(/\/$/, "");
  async function request(route, { json, bytes, type, method = "GET", token, allowDuplicate = false } = {}) {
    const response = await fetch(route.startsWith("/") ? `${base}${route}` : route, {
      method,
      body: json ? JSON.stringify(json) : bytes,
      headers: { apikey: key, ...(token && { Authorization: `Bearer ${token}` }), ...(type && { "Content-Type": type }), ...(json && { "Content-Type": "application/json" }) },
    });
    const data = await response.json().catch(() => ({}));
    const duplicate = response.status === 409 || Number(data.statusCode) === 409 || /already exists/i.test(data.message ?? "");
    if (!response.ok && !(allowDuplicate && duplicate)) {
      throw new Error(data.error_description || data.msg || data.message || data.error || `Request failed (${response.status}).`);
    }
    return data;
  }

  const auth = await request("/auth/v1/token?grant_type=password", { method: "POST", json: { email, password } });
  const token = auth.access_token;
  const endpoint = process.env.API_URL ? `${process.env.API_URL.replace(/\/$/, "")}/api/storefront/admin` : "/functions/v1/storefront/admin";
  const current = await request(endpoint, { token });
  if (current.version !== 0 || current.content || current.revision) throw new Error("Content already exists. The import preserves existing drafts and releases.");
  for (const [path, asset] of uploads) {
    await request(`/storage/v1/object/${asset.bucket}/${path.split("/")[1]}`, {
      method: "POST", bytes: asset.bytes, type: asset.type, token, allowDuplicate: true,
    });
    await request(`${endpoint}/media`, { method: "POST", json: { path, name: asset.name }, token });
  }
  const result = await request(`${endpoint}/initialize`, { method: "POST", json: { version: current.version, content }, token });
  console.log(`Published initial storefront version ${result.revision}.`);
}

if (import.meta.main) {
  try {
    const prepared = await prepareImport();
    console.log(`Validated ${prepared.content.products.length} products, ${prepared.content.categories.length} categories, and ${prepared.uploads.size} unique media files.`);
    if (!process.argv.includes("--check")) await upload(prepared);
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}
