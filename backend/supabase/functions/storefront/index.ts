import { createClient } from "npm:@supabase/supabase-js@2.121.0";
import { matchesMediaType, mediaLocation, validateContent } from "./content.js";

const secretKeys = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
const service = createClient(Deno.env.get("SUPABASE_URL")!, secretKeys.default ?? Deno.env.get("SUPABASE_SERVICE_ROLE_KEY"), {
  auth: { persistSession: false, autoRefreshToken: false },
});
const mediaLifetime = 3600;
const headers = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, apikey, content-type, x-client-info",
  "Access-Control-Allow-Methods": "GET, POST, PUT, OPTIONS",
  "Cache-Control": "no-store",
  "Content-Type": "application/json; charset=utf-8",
};

class RequestError extends Error {
  constructor(readonly status: number, message: string) { super(message); }
}

function json(value: unknown, status = 200) {
  return new Response(JSON.stringify(value), { status, headers });
}

function dataOrThrow<T>({ data, error }: { data: T; error: { message: string; code?: string } | null }): T {
  if (error?.code === "40001") throw new RequestError(409, error.message);
  if (error) throw new Error(error.message);
  return data;
}

async function requireAdmin(request: Request) {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
  if (!token) throw new RequestError(401, "Sign in to open the dashboard.");
  const { data, error } = await service.auth.getUser(token);
  if (error || !data.user) throw new RequestError(401, "Your session expired. Sign in again.");
  const admin = dataOrThrow(await service.from("storefront_admins").select("user_id").eq("user_id", data.user.id).maybeSingle());
  if (!admin) throw new RequestError(403, "This account does not have storefront access.");
}

async function signMedia(paths: string[]) {
  const urls: Record<string, string> = {};
  for (const folder of ["images", "videos"]) {
    const files = paths.filter((path) => path.startsWith(`${folder}/`));
    for (let index = 0; index < files.length; index += 100) {
      const names = files.slice(index, index + 100).map((path) => path.slice(folder.length + 1));
      const entries = dataOrThrow(await service.storage.from(`storefront-${folder}`).createSignedUrls(names, mediaLifetime));
      for (const { path, signedUrl, error } of entries ?? []) {
        if (path && signedUrl && !error) urls[`${folder}/${path}`] = signedUrl;
      }
    }
  }
  return urls;
}

async function state() {
  return dataOrThrow(await service.from("storefront_state").select("draft,draft_version,published_revision,previous_revision").eq("id", 1).single())!;
}

function adminState(row: Awaited<ReturnType<typeof state>>) {
  return { content: row.draft, version: row.draft_version, revision: row.published_revision, canRestore: row.previous_revision !== null };
}

async function publishedContent() {
  const current = dataOrThrow(await service.from("storefront_state").select("published_revision").eq("id", 1).single());
  if (!current?.published_revision) throw new RequestError(404, "No storefront content has been published yet.");
  const revision = dataOrThrow(await service.from("storefront_revisions").select("content,published_at").eq("id", current.published_revision).single())!;
  const paths = validateContent(revision.content, true);
  return { ...revision, revision: current.published_revision, mediaUrls: await signMedia(paths), mediaLifetime };
}

async function registeredMedia() {
  const assets = [];
  for (let start = 0; ; start += 200) {
    const page = dataOrThrow(await service.from("storefront_media").select("path,name").order("path").range(start, start + 199)) ?? [];
    assets.push(...page);
    if (page.length < 200) return assets;
  }
}

async function registerMedia(input: { path?: string; name?: string }) {
  const location = typeof input.path === "string" && mediaLocation(input.path);
  if (!location || typeof input.name !== "string" || !input.name.trim() || input.name.length > 255) {
    throw new RequestError(400, "Choose a supported image or video file.");
  }
  const signed = dataOrThrow(await service.storage.from(location.bucket).createSignedUrl(location.name, 60));
  const response = await fetch(signed!.signedUrl, { headers: { Range: "bytes=0-511" } });
  const reader = response.body?.getReader();
  if (!response.ok || !reader) throw new RequestError(400, "The upload could not be read. Retry the upload.");
  const chunk = new Uint8Array(512);
  let size = 0;
  try {
    while (size < chunk.length) {
      const { done, value } = await reader.read();
      if (done) break;
      const bytes = value.subarray(0, chunk.length - size);
      chunk.set(bytes, size);
      size += bytes.length;
    }
  } finally {
    await reader.cancel();
  }
  const mime = response.headers.get("content-type")?.split(";")[0];
  if (mime !== location.type || !matchesMediaType(chunk.subarray(0, size), location.type)) {
    throw new RequestError(400, "The uploaded file does not match its image or video format.");
  }
  const asset = { path: input.path, name: input.name.trim() };
  dataOrThrow(await service.from("storefront_media").upsert(asset, { onConflict: "path", ignoreDuplicates: true }));
  return asset;
}

async function body(request: Request) {
  const raw = await request.text();
  if (raw.length > 2_000_000) throw new RequestError(413, "This draft is too large.");
  try {
    const value = JSON.parse(raw);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw new Error();
    return value;
  } catch {
    throw new RequestError(400, "Send a valid JSON object.");
  }
}

async function change(request: Request, action: string) {
  const input = await body(request);
  if (!Number.isSafeInteger(input.version) || input.version < 0) throw new RequestError(400, "A draft version is required.");
  let content = action === "save" || action === "initialize" ? input.content : null;
  if (action === "publish") {
    const current = await state();
    if (current.draft_version !== input.version) throw new RequestError(409, "The draft has changed. Reload before retrying.");
    content = current.draft;
  }
  if (action !== "restore") {
    let paths: string[];
    try {
      paths = validateContent(content, action !== "save");
    } catch (error) {
      throw new RequestError(400, (error as Error).message);
    }
    const registered = new Set((await registeredMedia()).map(({ path }) => path));
    if (paths.some((path) => !registered.has(path))) throw new RequestError(400, "Finish uploading all referenced media before saving.");
  }
  const updated = dataOrThrow(await service.rpc("storefront_change", {
    action, expected_version: input.version, new_content: action === "publish" ? null : content,
  }));
  return adminState(updated);
}

Deno.serve(async (request) => {
  if (request.method === "OPTIONS") return new Response(null, { status: 204, headers });
  const route = new URL(request.url).pathname.split("/storefront").at(-1)?.replace(/\/$/, "");
  try {
    if (request.method === "GET" && route === "") return json(await publishedContent());
    if (!route?.startsWith("/admin")) return json({ error: "Page not found." }, 404);
    await requireAdmin(request);
    if (request.method === "GET" && route === "/admin") return json(adminState(await state()));
    if (request.method === "GET" && route === "/admin/media") {
      const assets = await registeredMedia();
      const urls = await signMedia(assets.map(({ path }) => path));
      return json(assets.map((asset) => ({ ...asset, url: urls[asset.path] })));
    }
    if (request.method === "POST" && route === "/admin/media") return json(await registerMedia(await body(request)), 201);
    if (request.method === "PUT" && route === "/admin") return json(await change(request, "save"));
    if (request.method === "POST" && route === "/admin/publish") return json(await change(request, "publish"));
    if (request.method === "POST" && route === "/admin/restore") return json(await change(request, "restore"));
    if (request.method === "POST" && route === "/admin/initialize") return json(await change(request, "initialize"), 201);
    return json({ error: "Page not found." }, 404);
  } catch (error) {
    if (error instanceof RequestError) return json({ error: error.message }, error.status);
    console.error((error as Error).message);
    return json({ error: "Storefront service is temporarily unavailable." }, 500);
  }
});
