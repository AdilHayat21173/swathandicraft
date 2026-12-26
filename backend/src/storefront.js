import { matchesMediaType, mediaLocation, validateContent } from "../supabase/functions/storefront/content.js";
import { dataOrThrow, RequestError } from "./errors.js";

const mediaLifetime = 3600;

async function readStart(response, length) {
  const reader = response.body.getReader();
  const chunk = new Uint8Array(length);
  let size = 0;
  try {
    while (size < length) {
      const { done, value } = await reader.read();
      if (done) break;
      const bytes = value.subarray(0, length - size);
      chunk.set(bytes, size);
      size += bytes.length;
    }
  } finally {
    await reader.cancel();
  }
  return chunk.subarray(0, size);
}

export function createStorefront(supabase) {
  async function signMedia(paths) {
    const urls = {};
    for (const folder of ["images", "videos"]) {
      const names = paths.filter((path) => path.startsWith(`${folder}/`)).map((path) => path.slice(folder.length + 1));
      for (let index = 0; index < names.length; index += 100) {
        const entries = dataOrThrow(await supabase.storage.from(`storefront-${folder}`)
          .createSignedUrls(names.slice(index, index + 100), mediaLifetime));
        for (const { path, signedUrl, error } of entries ?? []) {
          if (path && signedUrl && !error) urls[`${folder}/${path}`] = signedUrl;
        }
      }
    }
    return urls;
  }

  async function state() {
    return dataOrThrow(await supabase.from("storefront_state")
      .select("draft,draft_version,published_revision,previous_revision").eq("id", 1).single());
  }

  function adminState(row) {
    return { content: row.draft, version: row.draft_version, revision: row.published_revision, canRestore: row.previous_revision !== null };
  }

  async function registeredMedia() {
    const assets = [];
    for (let start = 0; ; start += 200) {
      const page = dataOrThrow(await supabase.from("storefront_media").select("path,name").order("path").range(start, start + 199)) ?? [];
      assets.push(...page);
      if (page.length < 200) return assets;
    }
  }

  async function published() {
    const { published_revision: revision } = await state();
    if (!revision) throw new RequestError(404, "No storefront content has been published yet.");
    const release = dataOrThrow(await supabase.from("storefront_revisions").select("content,published_at").eq("id", revision).single());
    const paths = validateContent(release.content, true);
    return { ...release, revision, mediaUrls: await signMedia(paths), mediaLifetime };
  }

  // The published catalog without media links, for pricing orders.
  async function catalog() {
    const { published_revision: revision } = await state();
    if (!revision) throw new RequestError(404, "No storefront content has been published yet.");
    return dataOrThrow(await supabase.from("storefront_revisions").select("content").eq("id", revision).single()).content;
  }

  async function media() {
    const assets = await registeredMedia();
    const urls = await signMedia(assets.map(({ path }) => path));
    return assets.map((asset) => ({ ...asset, url: urls[asset.path] }));
  }

  // The browser uploads straight to Supabase Storage; this checks the file before listing it.
  async function registerMedia({ path, name }) {
    const location = typeof path === "string" && mediaLocation(path);
    if (!location || typeof name !== "string" || !name.trim() || name.length > 255) {
      throw new RequestError(400, "Choose a supported image or video file.");
    }
    const signed = dataOrThrow(await supabase.storage.from(location.bucket).createSignedUrl(location.name, 60));
    const file = await fetch(signed.signedUrl, { headers: { Range: "bytes=0-511" } });
    if (!file.ok || !file.body) throw new RequestError(400, "The upload could not be read. Retry the upload.");
    const start = await readStart(file, 512);
    const type = file.headers.get("content-type")?.split(";")[0];
    if (type !== location.type || !matchesMediaType(start, location.type)) {
      throw new RequestError(400, "The uploaded file does not match its image or video format.");
    }
    const asset = { path, name: name.trim() };
    dataOrThrow(await supabase.from("storefront_media").upsert(asset, { onConflict: "path", ignoreDuplicates: true }));
    return asset;
  }

  async function change(action, input) {
    if (!Number.isSafeInteger(input.version) || input.version < 0) throw new RequestError(400, "A draft version is required.");
    let content = action === "save" || action === "initialize" ? input.content : null;
    if (action === "publish") {
      const current = await state();
      if (current.draft_version !== input.version) throw new RequestError(409, "The draft has changed. Reload before retrying.");
      content = current.draft;
    }
    if (action !== "restore") {
      let paths;
      try {
        paths = validateContent(content, action !== "save");
      } catch (error) {
        throw new RequestError(400, error.message);
      }
      const registered = new Set((await registeredMedia()).map(({ path }) => path));
      if (paths.some((path) => !registered.has(path))) throw new RequestError(400, "Finish uploading all referenced media before saving.");
    }
    return adminState(dataOrThrow(await supabase.rpc("storefront_change", {
      action, expected_version: input.version, new_content: action === "publish" ? null : content,
    })));
  }

  return { published, catalog, signMedia, draft: async () => adminState(await state()), media, registerMedia, change };
}
