import assert from "node:assert/strict";
import { after, before, test } from "node:test";
import { createApp } from "../src/app.js";
import { prepareImport } from "../scripts/import-storefront.mjs";

const origin = "http://localhost:5173";
const calls = [];
let row, content, media, server, base;

// Minimal stand-in for the Supabase client, so tests never touch the real project.
function query(table) {
  const filters = {};
  const single = async () => {
    if (table === "storefront_admins") return { data: filters.user_id === "owner" ? { user_id: "owner" } : null, error: null };
    if (table === "storefront_state") return { data: row, error: null };
    return { data: { content, published_at: "2026-01-01" }, error: null };
  };
  const chain = {
    select: () => chain, order: () => chain,
    eq: (key, value) => { filters[key] = value; return chain; },
    range: async (from, to) => ({ data: media.slice(from, to + 1), error: null }),
    single, maybeSingle: single,
  };
  return chain;
}
const supabase = {
  from: query,
  auth: { getUser: async (token) => token === "bad" ? { data: {}, error: { message: "bad" } } : { data: { user: { id: token } }, error: null } },
  storage: { from: () => ({ createSignedUrls: async (names) => ({ data: names.map((path) => ({ path, signedUrl: `https://media.test/${path}` })), error: null }) }) },
  rpc: async (name, args) => {
    calls.push(args);
    return args.expected_version === row.draft_version ? { data: row, error: null } : { data: null, error: { code: "40001", message: "The draft has changed." } };
  },
};

before(async () => {
  const prepared = await prepareImport();
  content = prepared.content;
  media = [...prepared.uploads].map(([path, { name }]) => ({ path, name }));
  row = { draft: content, draft_version: 3, published_revision: 2, previous_revision: null };
  server = createApp(supabase, [origin]).listen(0);
  await new Promise((resolve) => server.once("listening", resolve));
  base = `http://localhost:${server.address().port}/api/storefront`;
});
after(() => server.close());

const send = (path, { token = "owner", method = "GET", body } = {}) => fetch(base + path, {
  method, body, headers: { ...(token && { Authorization: `Bearer ${token}` }), ...(body && { "Content-Type": "application/json" }) },
});

test("serves the published catalog with signed media", async () => {
  const response = await send("", { token: null });
  const data = await response.json();
  assert.equal(response.status, 200);
  assert.equal(data.revision, 2);
  assert.equal(data.content.products.length, content.products.length);
  assert.ok(Object.keys(data.mediaUrls).length > 0);
});

test("admin routes reject missing, expired and non-admin accounts", async () => {
  for (const [token, status] of [[null, 401], ["bad", 401], ["visitor", 403]]) {
    for (const [path, method] of [["/admin", "GET"], ["/admin/media", "GET"], ["/admin", "PUT"], ["/admin/publish", "POST"]]) {
      assert.equal((await send(path, { token, method, body: method === "GET" ? undefined : "{}" })).status, status, `${method} ${path}`);
    }
  }
  assert.equal(calls.length, 0);
});

test("admin can load, save and publish a draft", async () => {
  assert.equal((await (await send("/admin")).json()).version, 3);
  assert.equal((await (await send("/admin/media")).json()).length, media.length);
  assert.equal((await send("/admin", { method: "PUT", body: JSON.stringify({ version: 3, content }) })).status, 200);
  assert.equal((await send("/admin/publish", { method: "POST", body: '{"version":3}' })).status, 200);
  assert.deepEqual(calls.map(({ action }) => action), ["save", "publish"]);
});

test("rejects stale versions and invalid input", async () => {
  assert.equal((await send("/admin/publish", { method: "POST", body: '{"version":1}' })).status, 409);
  assert.equal((await send("/admin/restore", { method: "POST", body: '{"version":1}' })).status, 409);
  for (const body of ["{", "[]", "{}", '{"version":3,"content":{}}']) {
    assert.equal((await send("/admin", { method: "PUT", body })).status, 400, body);
  }
  assert.equal((await send("/admin", { method: "PUT", body: JSON.stringify({ x: "a".repeat(2_200_000) }) })).status, 413);
  assert.equal((await send("/missing")).status, 404);
});

test("allows only the configured frontend origin", async () => {
  const preflight = (from) => fetch(`${base}/admin`, { method: "OPTIONS", headers: { Origin: from, "Access-Control-Request-Method": "PUT", "Access-Control-Request-Headers": "authorization,apikey" } });
  assert.equal((await preflight(origin)).headers.get("access-control-allow-origin"), origin);
  assert.equal((await preflight("https://other.test")).headers.get("access-control-allow-origin"), null);
});
