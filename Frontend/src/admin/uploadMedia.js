import { Upload } from "tus-js-client";
import { publishableKey, resumableUploadUrl, storefrontRequest, supabase } from "../storefront/api.js";

export const extensions = { "image/jpeg": "jpg", "image/png": "png", "image/webp": "webp", "image/avif": "avif", "video/mp4": "mp4", "video/webm": "webm" };
const chunkSize = 6 * 1024 * 1024;

async function uploadFile(file, folder, object, progress) {
  const bucket = `storefront-${folder}`;
  if (file.size <= chunkSize) {
    const { error } = await supabase.storage.from(bucket).upload(object, file, { contentType: file.type });
    if (error && Number(error.statusCode) !== 409 && !/already exists/i.test(error.message)) throw error;
    progress(100);
    return;
  }
  const { data } = await supabase.auth.getSession();
  if (!data.session) throw new Error("Sign in again before uploading.");
  await new Promise((resolve, reject) => {
    const upload = new Upload(file, {
      endpoint: resumableUploadUrl(), chunkSize, retryDelays: [0, 1000, 3000, 5000], uploadDataDuringCreation: true,
      fingerprint: async () => `swati-storefront-${bucket}-${object}`,
      headers: { authorization: `Bearer ${data.session.access_token}`, apikey: publishableKey },
      metadata: { bucketName: bucket, objectName: object, contentType: file.type, cacheControl: "1800" },
      removeFingerprintOnSuccess: true,
      onProgress: (sent, total) => progress(Math.round(100 * sent / total)), onError: reject, onSuccess: resolve,
    });
    upload.findPreviousUploads().then(([previous]) => {
      if (previous) upload.resumeFromPreviousUpload(previous);
      upload.start();
    }).catch(reject);
  });
}

export async function uploadAsset(file, attempts, progress) {
  const ext = extensions[file.type];
  const folder = file.type.startsWith("video/") ? "videos" : "images";
  const limit = folder === "videos" ? 50 : 10;
  if (!ext || file.size === 0 || file.size > limit * 1024 * 1024) {
    throw new Error(`Choose a supported, non-empty file up to ${limit} MB.`);
  }
  if (!attempts.has(file)) attempts.set(file, { object: `${crypto.randomUUID()}.${ext}`, uploaded: false });
  const attempt = attempts.get(file);
  if (!attempt.uploaded) {
    await uploadFile(file, folder, attempt.object, progress);
    attempt.uploaded = true;
  }
  const asset = { path: `${folder}/${attempt.object}`, name: file.name };
  await storefrontRequest("/admin/media", { method: "POST", admin: true, payload: asset });
  return asset;
}
