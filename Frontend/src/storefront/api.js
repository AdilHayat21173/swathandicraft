import { createClient } from "@supabase/supabase-js";

const url = import.meta.env.VITE_SUPABASE_URL?.replace(/\/$/, "");
export const expressUrl = import.meta.env.VITE_API_URL?.replace(/\/$/, "");
const storefrontUrl = expressUrl ? `${expressUrl}/api/storefront` : `${url}/functions/v1/storefront`;
export const publishableKey = import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY;
const initialAuthType = new URLSearchParams(window.location.hash.slice(1)).get("type");
export const settingInitialPassword = initialAuthType === "invite" || initialAuthType === "recovery";

export const supabase = url && publishableKey ? createClient(url, publishableKey) : null;

export async function storefrontRequest(path = "", { method = "GET", payload, admin = false, signal } = {}) {
  const headers = { apikey: publishableKey };
  if (admin) {
    const { data, error } = await supabase.auth.getSession();
    if (error || !data.session) throw new Error("Sign in to use the dashboard.");
    headers.Authorization = `Bearer ${data.session.access_token}`;
  }
  if (payload !== undefined) headers["Content-Type"] = "application/json";
  const response = await fetch(`${storefrontUrl}${path}`, {
    method, headers, signal, body: payload === undefined ? undefined : JSON.stringify(payload),
  });
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    const error = new Error(body?.error ?? "The storefront service is unavailable.");
    error.status = response.status;
    throw error;
  }
  return body;
}

export function resumableUploadUrl() {
  const endpoint = new URL(url);
  if (endpoint.hostname.endsWith(".supabase.co")) endpoint.hostname = endpoint.hostname.replace(/\.supabase\.co$/, ".storage.supabase.co");
  endpoint.pathname = `${endpoint.pathname.replace(/\/$/, "")}/storage/v1/upload/resumable`;
  return endpoint.href;
}
