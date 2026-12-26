import { expressUrl, supabase } from "../storefront/api.js";

// Checkout and accounts need the Express backend; without it the shop keeps ordering on WhatsApp.
export const shopAvailable = Boolean(expressUrl);

async function send(path, { method, payload, headers, signal, credentials } = {}) {
  let response;
  try {
    response = await fetch(`${expressUrl}${path}`, {
      method: method ?? (payload === undefined ? "GET" : "POST"), signal, credentials,
      headers: { ...headers, ...(payload !== undefined && { "Content-Type": "application/json" }) },
      body: payload === undefined ? undefined : JSON.stringify(payload),
    });
  } catch (error) {
    if (error.name === "AbortError") throw error;
    throw new Error("We could not reach the shop. Check your connection and try again.");
  }
  const body = await response.json().catch(() => null);
  if (!response.ok || body === null) {
    throw Object.assign(new Error(body?.error ?? "Something went wrong. Please try again."), { status: response.status, quote: body?.quote });
  }
  return body;
}

export const shopRequest = (path, options) => send(`/api/shop${path}`, { ...options, credentials: "include" });

export async function adminShopRequest(path, options) {
  const { data, error } = await supabase.auth.getSession();
  if (error || !data.session) throw new Error("Sign in to use the dashboard.");
  return send(`/api/shop-admin${path}`, { ...options, headers: { Authorization: `Bearer ${data.session.access_token}` } });
}
