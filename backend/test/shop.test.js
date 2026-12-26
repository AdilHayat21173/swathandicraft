import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import { after, before, test } from "node:test";
import { PGlite } from "@electric-sql/pglite";
import { createApp } from "../src/app.js";
import { analyticsQuery, withCategories } from "../src/shop/analytics.js";
import { applyDiscount } from "../src/shop/discounts.js";
import { createMailer } from "../src/shop/mailer.js";
import { shippingFor } from "../src/shop/pricing.js";
import { phone } from "../src/shop/validate.js";

const origin = "http://localhost:5173";
const admin = "00000000-0000-4000-8000-000000000001";
const staff = "00000000-0000-4000-8000-000000000002";
const visitor = "00000000-0000-4000-8000-000000000003";
const down = new URL("../supabase/rollback/20261224010000_orders_down.sql", import.meta.url);
const up = new URL("../supabase/migrations/20261224010000_orders.sql", import.meta.url);
const customersUp = new URL("../supabase/migrations/20261226010000_customers.sql", import.meta.url);
const customersDown = new URL("../supabase/rollback/20261226010000_customers_down.sql", import.meta.url);
const analyticsUp = new URL("../supabase/migrations/20261226020000_analytics.sql", import.meta.url);
const analyticsDown = new URL("../supabase/rollback/20261226020000_analytics_down.sql", import.meta.url);
const discountsUp = new URL("../supabase/migrations/20261226030000_discounts.sql", import.meta.url);
const discountsDown = new URL("../supabase/rollback/20261226030000_discounts_down.sql", import.meta.url);
const statusesUp = new URL("../supabase/migrations/20261226040000_order_statuses.sql", import.meta.url);
const statusesDown = new URL("../supabase/rollback/20261226040000_order_statuses_down.sql", import.meta.url);
const content = {
  categories: [{ id: "wear", label: "Wear" }, { id: "home", label: "Home" }],
  products: [
    { id: 1, name: "Shawl", category: "wear", price: 2000, image: "images/a.webp", colors: [{ name: "Ivory", swatch: "#ffffff" }] },
    { id: 2, name: "Bag", category: "wear", price: 3000, colors: [{ name: "Red" }, { name: "Blue" }] },
    { id: 3, name: "Rug", category: "home", price: null },
    { id: 4, name: "Cap", price: 500, sizes: [{ label: "S" }, { label: "M" }] },
    { id: 5, name: "Old scarf", price: 700, inStock: false },
  ],
};

let db, server, noEmail, customerServer, discountServer, base;
const sent = [];
const supabase = {
  auth: { getUser: async (token) => [admin, staff, visitor].includes(token) ? { data: { user: { id: token, email: `${token.at(-1)}@shop.test` } } } : { data: {}, error: { message: "bad" } } },
  storage: { from: () => ({ createSignedUrls: async (names) => ({ data: names.map((path) => ({ path, signedUrl: `https://media.test/${path}` })), error: null }) }) },
  from: (table) => {
    const chain = { select: () => chain, eq: () => chain, single: async () => ({ data: table === "storefront_state" ? { published_revision: 1 } : { content }, error: null }), maybeSingle: async () => ({ data: null, error: null }) };
    return chain;
  },
  rpc: async (name, args) => {
    try {
      const { rows } = args ? await db.query(`select public.${name}($1::jsonb) as r`, [JSON.stringify(args.p)]) : await db.query(`select public.${name}() as r`);
      return { data: rows[0].r === "" ? null : rows[0].r, error: null };
    } catch (error) {
      return { data: null, error: { code: error.code, message: error.message } };
    }
  },
};
// Runs setup queries as the owner; the API itself runs as service_role, as in production.
async function owner(sql, params) {
  await db.exec("reset role");
  const result = await db.query(sql, params);
  await db.exec("set role service_role");
  return result.rows;
}
const listen = async (app) => { const running = app.listen(0); await new Promise((resolve) => running.once("listening", resolve)); return running; };

before(async () => {
  db = new PGlite();
  await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
    create table auth.users (id uuid primary key); create table public.storefront_admins (user_id uuid primary key references auth.users(id));
    alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
    alter default privileges in schema public grant all on functions to anon, authenticated, service_role;
    grant usage on schema public to anon, authenticated, service_role;
    insert into auth.users values ('${admin}'), ('${staff}'), ('${visitor}'); insert into public.storefront_admins values ('${admin}');`);
  await db.exec(await readFile(up, "utf8"));
  await db.exec(await readFile(down, "utf8"));
  assert.equal((await db.query("select count(*)::int as n from pg_tables where schemaname = 'public'")).rows[0].n, 1, "rollback leaves only existing tables");
  await db.exec(await readFile(up, "utf8"));
  // Orders that existed before customer records did.
  await db.exec(`insert into public.orders (source, email, phone, name, address, payment_method, subtotal, shipping, total, created_at) values
    ('online', null, '+923990000001', 'Old Name', '{"city":"Swat"}', 'cod', 100, 0, 100, '2026-01-01'),
    ('online', 'old@test.pk', '+923990000001', 'New Name', '{"city":"Lahore"}', 'cod', 200, 0, 200, '2026-02-01')`);
  await db.exec(await readFile(customersUp, "utf8"));
  const migrated = await db.query("select c.name, c.email, c.address->>'city' as city, c.created_at = '2026-01-01' as since, count(o.id)::int as orders from public.customers c join public.orders o on o.profile_id = c.id group by c.id");
  assert.deepEqual(migrated.rows, [{ name: "New Name", email: "old@test.pk", city: "Lahore", since: true, orders: 2 }], "existing orders get one customer");
  await db.exec(await readFile(customersDown, "utf8"));
  assert.equal((await db.query("select count(*)::int as n from public.orders")).rows[0].n, 2, "rollback keeps orders");
  assert.equal((await db.query("select count(*)::int as n from public.customers")).rows[0].n, 0);
  await db.exec("delete from public.orders; alter table public.orders alter column number restart with 1001");
  await db.exec(await readFile(customersUp, "utf8"));
  for (const file of [analyticsUp, analyticsDown, analyticsUp, discountsUp, discountsDown, discountsUp, statusesUp, statusesDown, statusesUp]) await db.exec(await readFile(file, "utf8"));
  await owner(`insert into public.shop_staff (user_id) values ('${staff}')`);
  const mailer = createMailer({ apiKey: "test", from: "shop@test.pk", send: async (url, { body }) => { sent.push(JSON.parse(body)); return { ok: sent.at(-1).to !== "fail@test.pk", status: 500 }; } });
  server = await listen(createApp(supabase, [origin], { mailer, secret: "s" }));
  noEmail = await listen(createApp(supabase, [origin], { secret: "s" }));
  // Order limits are counted per server, so the customer tests get their own.
  customerServer = await listen(createApp(supabase, [origin], { mailer, secret: "s" }));
  discountServer = await listen(createApp(supabase, [origin], { mailer, secret: "s" }));
  base = `http://localhost:${server.address().port}`;
});
after(async () => { server.close(); noEmail.close(); customerServer.close(); discountServer.close(); await db.close(); });

async function api(path, { method, body, token, cookie, from = origin, at = base } = {}) {
  const response = await fetch(at + path, {
    method: method ?? (body ? "POST" : "GET"), body: body && JSON.stringify(body),
    headers: { ...(body && { "Content-Type": "application/json" }), ...(from && { Origin: from }), ...(token && { Authorization: `Bearer ${token}` }), ...(cookie && { Cookie: cookie }) },
  });
  return { status: response.status, data: await response.json(), cookie: response.headers.get("set-cookie") };
}
const shop = (path, body, options) => api(`/api/shop${path}`, { body, ...options });
const manage = (path, body, options) => api(`/api/shop-admin${path}`, { body, token: admin, ...options });
const count = async (table) => (await owner(`select count(*)::int as n from public.${table}`))[0].n;
const age = (id, minutes = 11) => owner("update public.checkouts set last_activity_at = now() - make_interval(mins => $2) where id = $1", [id, minutes]);
const person = (fields) => ({ name: "Sara", phone: "0300 1234567", email: "", address: { line: "House 1", city: "Mingora" }, items: [{ id: 1, quantity: 1 }], ...fields });
async function order(fields, options) {
  const input = person(fields);
  const checkout = await shop("/checkouts", input, options);
  assert.equal(checkout.status, 200, JSON.stringify(checkout.data));
  const payload = { ...input, id: checkout.data.id, token: checkout.data.token, paymentMethod: "cod", expectedTotal: checkout.data.quote.total, ...fields };
  const placed = await shop("/orders", payload, options);
  assert.notEqual(placed.status, 429, "the test reached the order limit");
  return { payload, ...placed };
}

test("looking at prices, or a missing or invalid contact, creates no record", async () => {
  assert.equal((await shop("/quote", { items: [{ id: 1, quantity: 2 }] })).data.total, 4250);
  for (const fields of [{ phone: "" }, { phone: "123" }, { phone: "", email: "nope" }]) assert.equal((await shop("/checkouts", person(fields))).status, 400);
  assert.equal(await count("checkouts"), 0);
  assert.equal(await count("draft_orders"), 0);
});

test("shipping is Rs. 250 and free only above Rs. 5,000", () => {
  const config = { shippingFee: 250, freeShippingOver: 5000 };
  assert.deepEqual([4999, 5000, 5001].map((total) => shippingFor(config, total)), [250, 250, 0]);
  assert.equal(shippingFor({ shippingFee: 250, freeShippingOver: null }, 90000), 250);
});

test("phone numbers are saved in one format", () => {
  for (const input of ["0300 1234567", "+92 300-1234567", "00923001234567", "3001234567"]) assert.equal(phone(input), "+923001234567");
});

test("guest places a Cash on Delivery order once, even when clicked twice", async () => {
  const input = person({ items: [{ id: 1, quantity: 1, price: 1 }, { id: 2, quantity: 2, color: "Blue" }] });
  const { data: checkout } = await shop("/checkouts", input);
  assert.equal(checkout.quote.total, 8000, "browser prices are ignored and shipping is free");
  const payload = { ...input, ...checkout, paymentMethod: "cod", expectedTotal: 8000 };
  const both = await Promise.all([shop("/orders", payload), shop("/orders", payload)]);
  assert.deepEqual(both.map(({ status }) => status), [200, 200]);
  assert.equal(both[0].data.number, 1001);
  assert.equal(both[0].data.id, both[1].data.id);
  assert.equal((await shop("/orders", payload)).data.id, both[0].data.id);
  assert.equal(await count("orders"), 1);
  assert.equal(both[0].data.paymentStatus, "pending");
  assert.equal(both[0].data.phone, "+923001234567");
  assert.equal((await shop("/checkouts", payload)).status, 409, "a finished checkout cannot be reopened");
  assert.equal((await manage("/abandoned?status=all")).data.total, 0, "a normal order is never listed as abandoned");
});

test("checkout rejects changed totals, unpriced, sold-out and incomplete items", async () => {
  const input = person({ phone: "03110000000" });
  const { data: checkout } = await shop("/checkouts", input);
  const payload = { ...input, ...checkout, paymentMethod: "cod", expectedTotal: 2250 };
  const changed = await shop("/orders", { ...payload, expectedTotal: 1 });
  assert.equal(changed.status, 409);
  assert.equal(changed.data.quote.total, 2250);
  for (const id of [3, 5, 99]) assert.equal((await shop("/orders", { ...payload, items: [{ id, quantity: 1 }] })).status, 409);
  assert.equal((await shop("/orders", { ...payload, items: [{ id: 4, quantity: 1 }] })).status, 409, "a size is needed");
  assert.equal((await shop("/orders", { ...payload, items: [{ id: 1, quantity: -1 }] })).status, 400);
  assert.equal((await shop("/orders", { ...payload, name: "" })).status, 400);
  assert.equal((await shop("/orders", { ...payload, paymentMethod: "jazzcash" })).status, 400, "no JazzCash details yet");
  assert.equal((await shop("/orders", { ...payload, token: "x".repeat(43) })).status, 404);
  assert.equal(await count("orders"), 1);
});

test("admin edits shipping and payment accounts; transfers wait for payment", async () => {
  const { data: current } = await manage("/settings");
  assert.equal(current.shippingFee, 250);
  assert.equal(current.freeShippingOver, 5000);
  assert.deepEqual((await shop("/config")).data.methods.map(({ id }) => id), ["cod"]);
  current.payments.jazzcash = { enabled: true, accountName: "Adil", accountNumber: "0300" };
  assert.equal((await manage("/settings", { ...current, shippingFee: 300 }, { method: "PUT" })).status, 200);
  const { data: config } = await shop("/config");
  assert.equal(config.methods.find(({ id }) => id === "jazzcash").accountNumber, "0300");
  const placed = await order({ phone: "03120000000", paymentMethod: "jazzcash" });
  assert.equal(placed.data.total, 2300);
  assert.equal(placed.data.paymentStatus, "pending");
  const paid = await manage(`/orders/${placed.data.id}`, { action: "paid" });
  assert.equal(paid.data.paymentStatus, "paid");
  assert.deepEqual(paid.data.events.map(({ type }) => type), ["created", "paid"]);
  assert.equal((await manage(`/orders/${placed.data.id}`, { action: "paid" })).status, 409);
  await manage("/settings", { ...current, shippingFee: 250 }, { method: "PUT" });
  assert.equal((await manage("/settings", { ...current, shippingFee: -5 }, { method: "PUT" })).status, 400);
});

test("stock drops only when an order is created and never below zero", async () => {
  await manage("/stock/2", { entries: [{ color: "Red", size: "", stock: 3 }] }, { method: "PUT" });
  const stock = async () => (await manage("/stock/2")).data[0]?.stock;
  const items = [{ id: 2, quantity: 2, color: "Red" }];
  await shop("/checkouts", person({ phone: "03130000001", items }));
  const { data: draft } = await manage("/drafts", { name: "Ali", phone: "03130000002", items });
  assert.equal(await stock(), 3);
  const placed = await order({ phone: "03130000003", items });
  assert.equal(await stock(), 1);
  assert.equal((await shop("/checkouts", person({ phone: "03130000004", items }))).status, 409);
  const refused = await manage(`/drafts/${draft.id}/convert`, { version: draft.version });
  assert.equal(refused.status, 409);
  assert.match(refused.data.error, /Only 1 left/);
  assert.equal(await stock(), 1);
  await manage(`/orders/${placed.data.id}`, { action: "cancelled", restock: true });
  assert.equal(await stock(), 3);
  // The database refuses too, when two orders pass the first check together.
  const direct = await supabase.rpc("shop_create_order", { p: { draftId: draft.id, version: draft.version, name: "A", address: {}, paymentMethod: "cod", discount: 0, shipping: 0, actor: "t",
    items: [{ productId: 2, name: "Bag", stockColor: "Red", stockSize: "", color: "Red", size: "", unitPrice: 1, quantity: 4 }] } });
  assert.equal(direct.error.code, "SH409");
  assert.equal(await stock(), 3);
  await manage("/stock/2", { entries: [{ color: "Red", size: "", stock: null }] }, { method: "PUT" });
  assert.equal(await stock(), undefined);
});

test("a checkout is abandoned after 10 minutes and recovered by a later order", async () => {
  const input = person({ name: "Hina", phone: "03210000000", email: "Hina@Test.pk" });
  const { data: checkout } = await shop("/checkouts", input);
  const listed = async (query = "") => (await manage(`/abandoned?search=hina${query}`)).data;
  await age(checkout.id, 9);
  assert.equal((await listed()).total, 0);
  await age(checkout.id);
  const { rows: [row] } = await listed();
  assert.equal(row.total, 2250);
  assert.equal(row.status, "not_contacted");
  assert.equal((await manage("/abandoned?search=0321000")).data.total, 1, "local phone format can be searched");

  const link = await manage(`/abandoned/${checkout.id}/link`, {});
  assert.match(link.data.link, /^http:\/\/localhost:5173\/checkout\?recover=[\w-]{43}$/);
  assert.equal((await listed()).rows[0].status, "not_contacted");
  const whatsapp = await manage(`/abandoned/${checkout.id}/whatsapp`, {});
  assert.match(whatsapp.data.whatsapp, /^https:\/\/wa\.me\/923210000000\?text=/);
  assert.equal((await manage(`/abandoned/${checkout.id}/email`, {})).status, 200);
  assert.equal(sent.at(-1).to, "hina@test.pk");
  assert.equal((await manage(`/abandoned/${checkout.id}/email`, {})).status, 409, "not twice in a row");
  assert.equal((await listed("&status=contacted")).total, 1);

  const token = new URL(link.data.link).searchParams.get("recover");
  const { data: opened } = await shop("/recovery", { token });
  assert.equal(opened.id, checkout.id);
  assert.equal(opened.address, undefined, "the address is not shown to whoever has the link");
  const placed = await shop("/orders", { ...input, id: opened.id, token: opened.token, paymentMethod: "cod", expectedTotal: 2250 });
  assert.equal(placed.status, 200);
  assert.equal((await listed()).total, 0);
  const recovered = (await listed("&status=recovered")).rows[0];
  assert.equal(recovered.orderNumber, placed.data.number);
  assert.equal((await shop("/recovery", { token })).status, 409);
});

test("ordering from another device also closes the old checkout", async () => {
  const { data: old } = await shop("/checkouts", person({ name: "Zoya", phone: "03220000000" }));
  await age(old.id);
  await order({ name: "Zoya", phone: "+923220000000" });
  assert.equal((await manage("/abandoned?search=zoya")).data.total, 0);
  assert.equal((await manage("/abandoned?search=zoya&status=recovered")).data.total, 1);
});

test("recovery links expire and customers can opt out", async () => {
  const { data: checkout } = await shop("/checkouts", person({ name: "Omar", phone: "03230000000", email: "omar@test.pk" }));
  await age(checkout.id);
  const token = new URL((await manage(`/abandoned/${checkout.id}/link`, {})).data.link).searchParams.get("recover");
  assert.equal((await shop("/recovery", { token: "a".repeat(43) })).status, 404);
  assert.equal((await owner("select count(*)::int as n from public.recovery_links where token_hash = $1", [token]))[0].n, 0, "only a hash is stored");
  assert.equal((await shop("/reminders/stop", { token })).status, 200);
  for (const channel of ["email", "whatsapp"]) assert.equal((await manage(`/abandoned/${checkout.id}/${channel}`, {})).status, 409);
  await owner("update public.recovery_links set expires_at = now() - interval '1 second'");
  assert.equal((await shop("/recovery", { token })).status, 404);

  const { data: other } = await shop("/checkouts", person({ phone: "03230000009", optOut: true }));
  await age(other.id);
  assert.equal((await manage(`/abandoned/${other.id}/whatsapp`, {})).status, 409);
});

test("a failed email can be retried", async () => {
  const { data: checkout } = await shop("/checkouts", person({ phone: "", email: "fail@test.pk" }));
  await age(checkout.id);
  assert.equal((await manage(`/abandoned/${checkout.id}/email`, {})).status, 502);
  assert.equal((await manage(`/abandoned/${checkout.id}`)).data.status, "not_contacted");
  assert.equal((await manage(`/abandoned/${checkout.id}/email`, {})).status, 502);
});

test("staff create, edit and convert a draft into exactly one order", async () => {
  const as = { token: staff };
  assert.equal((await manage("/drafts", { items: [{ id: 3, quantity: 1 }] }, as)).status, 400, "needs a price");
  const { data: draft } = await manage("/drafts", { name: "Bilal", phone: "03330000000", items: [{ id: 3, quantity: 1, price: 9000 }, { id: 1, quantity: 1, price: 5 }], discount: 1000, customShipping: 100 }, as);
  assert.equal(draft.total, 10100, "typed prices count only for products without one");
  const edited = await manage(`/drafts/${draft.id}`, { ...draft, items: [{ id: 1, quantity: 2 }], discount: 500, customShipping: null, version: 1 }, { ...as, method: "PUT" });
  assert.equal(edited.data.total, 3750);
  assert.equal((await manage(`/drafts/${draft.id}`, { ...draft, items: [], discount: 0, version: 1 }, { ...as, method: "PUT" })).status, 409, "old versions cannot overwrite");
  assert.equal((await manage("/drafts/quote", { items: [{ id: 1, quantity: 1 }], discount: 9999 }, as)).status, 400);
  const before = await count("orders");
  const both = await Promise.all([1, 2].map(() => manage(`/drafts/${draft.id}/convert`, { version: 2 }, as)));
  assert.deepEqual(both.map(({ status }) => status), [200, 200]);
  assert.equal(both[0].data.id, both[1].data.id);
  assert.equal((await manage(`/drafts/${draft.id}/convert`, { version: 2 }, as)).data.id, both[0].data.id);
  assert.equal(await count("orders"), before + 1);
  assert.equal(both[0].data.source, "draft");
  assert.equal((await manage(`/drafts/${draft.id}`, undefined, { ...as, method: "DELETE" })).status, 409);
  assert.equal((await manage("/drafts?search=bilal", undefined, as)).data.total, 0);
  const { data: spare } = await manage("/drafts", { items: [] }, as);
  assert.equal((await manage(`/drafts/${spare.id}`, undefined, { ...as, method: "DELETE" })).status, 200);
  assert.equal((await manage(`/drafts/${spare.id}`, undefined, as)).status, 404);
});

test("order list searches, filters and pages", async () => {
  const total = async (query) => (await manage(`/orders?${query}`)).data.total;
  assert.equal(await total("search=%231001"), 1);
  assert.equal(await total("search=bilal"), 1);
  assert.equal(await total("search=03330000000"), 1);
  assert.equal(await total("search=%25"), 0, "wildcards are plain text");
  assert.equal(await total("payment=paid"), 1);
  assert.equal(await total("fulfillment=cancelled"), 1);
  assert.equal(await total("from=2020-01-01&to=2020-01-02"), 0);
  assert.equal((await manage("/orders?page=99")).data.rows.length, 0);
});

test("customer signs in with a one-time code and sees only their own orders", async () => {
  await order({ email: "amna@test.pk", phone: "03440000000" });
  await order({ email: "other@test.pk", phone: "03450000000" });
  assert.equal((await shop("/account")).status, 401);
  assert.equal((await shop("/login/code", { email: "Amna@test.pk" })).status, 200);
  const code = sent.at(-1).text.match(/\d{6}/)[0];
  const wrong = code === "000000" ? "111111" : "000000";
  assert.equal((await owner("select count(*)::int as n from public.login_codes where code_hash = $1", [code]))[0].n, 0);
  assert.equal((await shop("/login/code", { email: "amna@test.pk" })).status, 429, "one code a minute");
  assert.equal((await shop("/login/verify", { email: "amna@test.pk", code: wrong })).status, 400);
  const signedIn = await shop("/login/verify", { email: "amna@test.pk", code });
  assert.equal(signedIn.status, 200);
  assert.match(signedIn.cookie, /HttpOnly/i);
  assert.match(signedIn.cookie, /SameSite=Lax/i);
  assert.equal((await shop("/login/verify", { email: "amna@test.pk", code })).status, 400, "codes work once");
  const cookie = signedIn.cookie.split(";")[0];
  const { data: account } = await shop("/account", undefined, { cookie });
  assert.deepEqual(account.orders.map(({ email }) => email), ["amna@test.pk"]);

  const address = { name: "Amna", phone: "03440000000", address: { line: "Street 2", city: "Lahore" } };
  const { data: saved } = await shop("/addresses", address, { cookie });
  assert.equal(saved.addresses[0].isDefault, true);
  assert.equal((await shop("/addresses", address, { cookie, from: "https://evil.test" })).status, 403);

  await shop("/login/code", { email: "other@test.pk" });
  const other = (await shop("/login/verify", { email: "other@test.pk", code: sent.at(-1).text.match(/\d{6}/)[0] })).cookie.split(";")[0];
  assert.equal((await shop(`/addresses/${saved.addresses[0].id}`, address, { cookie: other, method: "PUT" })).status, 404);
  await shop(`/addresses/${saved.addresses[0].id}`, undefined, { cookie: other, method: "DELETE" });
  assert.equal((await shop("/account", undefined, { cookie })).data.addresses.length, 1);

  await shop("/logout", {}, { cookie });
  assert.equal((await shop("/account", undefined, { cookie })).status, 401);
});

const buy = (fields) => order(fields, { at: `http://localhost:${customerServer.address().port}` });
const customers = async (query = "") => (await manage(`/customers?${query}`)).data;

test("a first order saves the customer, and a checkout alone does not", async () => {
  const input = person({ name: "Nadia", phone: "03660000001", address: { line: "House 9", city: "Multan", province: "Punjab" } });
  await shop("/checkouts", input);
  assert.equal((await customers("search=nadia")).total, 0);
  await buy(input);
  const { total, rows: [nadia] } = await customers("search=multan");
  assert.equal(total, 1);
  assert.deepEqual([nadia.name, nadia.phone, nadia.email, nadia.registered, nadia.orders, nadia.spent], ["Nadia", "+923660000001", null, false, 1, 2250]);

  // Same phone in another format, now with an email: still one customer, with the newest details.
  await buy({ ...input, name: "Nadia Khan", phone: "+92 366 0000001", email: "Nadia@test.pk", address: { line: "Street 1", city: "Karachi" } });
  // Same email with a new phone, then the old phone alone.
  await buy({ ...input, name: "Nadia Khan", phone: "03660000002", email: "nadia@test.pk" });
  await buy({ ...input, name: "Nadia Khan" });
  const found = await customers("search=nadia");
  assert.equal(found.total, 1);
  assert.deepEqual([found.rows[0].id, found.rows[0].email, found.rows[0].orders], [nadia.id, "nadia@test.pk", 4]);
  assert.equal((await customers("search=nadia&orders=returning")).total, 1);
  assert.equal((await customers("search=nadia&orders=one")).total, 0);
});

test("two first orders at once create one customer, and failed orders create none", async () => {
  await Promise.all([1, 2, 3].map(() => buy({ name: "Twin", phone: "03670000001" })));
  const { total, rows } = await customers("search=twin");
  assert.deepEqual([total, rows[0].orders], [1, 3]);
  const failed = await buy({ name: "Nobody", phone: "03670000002", expectedTotal: 1 });
  assert.equal(failed.status, 409);
  assert.equal((await customers("search=nobody")).total, 0);
});

test("a draft order saves its customer, and different emails with one phone stay separate", async () => {
  const { data: draft } = await manage("/drafts", { name: "Family", phone: "03680000001", email: "one@family.pk", items: [{ id: 1, quantity: 1 }] });
  assert.equal((await customers("search=family.pk")).total, 0);
  await manage(`/drafts/${draft.id}/convert`, { version: draft.version });
  await buy({ name: "Family", phone: "03680000001", email: "two@family.pk" });
  assert.equal((await customers("search=family.pk")).total, 2);
});

test("a guest record joins a phone-only record once an email links them", async () => {
  await buy({ name: "Rabia", phone: "03690000001", email: "rabia@test.pk" });
  await buy({ name: "Rabia", phone: "03690000002" });
  assert.equal((await customers("search=rabia")).total, 2);
  await buy({ name: "Rabia", phone: "03690000002", email: "rabia@test.pk" });
  const { total, rows } = await customers("search=rabia");
  assert.deepEqual([total, rows[0].orders], [1, 3]);
});

test("using someone's phone number never shows their orders in an account", async () => {
  await buy({ name: "Victim", phone: "03700000001" });
  await buy({ name: "Victim", phone: "03700000001", email: "stranger@test.pk" });
  await shop("/login/code", { email: "stranger@test.pk" });
  const signedIn = await shop("/login/verify", { email: "stranger@test.pk", code: sent.at(-1).text.match(/\d{6}/)[0] });
  const cookie = signedIn.cookie.split(";")[0];
  const { data: account } = await shop("/account", undefined, { cookie });
  assert.deepEqual(account.orders.map(({ email }) => email), ["stranger@test.pk"]);
  // Signing in turns the same record into a registered customer.
  const { total, rows } = await customers("search=victim");
  assert.deepEqual([total, rows[0].registered, rows[0].orders], [1, true, 2]);
});

test("a customer profile shows every order, spending without cancelled orders, and activity", async () => {
  const input = { name: "Profile", phone: "03710000001", email: "profile@test.pk" };
  const first = (await buy(input)).data;
  const second = (await buy({ ...input, items: [{ id: 1, quantity: 2 }] })).data;
  await manage(`/orders/${first.id}`, { action: "cancelled" });
  const { data: left } = await shop("/checkouts", person(input));
  await age(left.id);
  const { rows: [row] } = await customers("search=profile@test.pk");
  const { data: profile } = await manage(`/customers/${row.id}`);
  assert.deepEqual(profile.orderHistory.map(({ number }) => number), [second.number, first.number]);
  assert.deepEqual([profile.orders, profile.spent, row.spent], [2, 4250, 4250]);
  assert.deepEqual(profile.activity.map(({ type }) => type).sort(), ["cancelled", "checkout_left", "created", "created"]);
  assert.equal(profile.address.city, "Mingora");
  assert.equal((await manage("/customers/00000000-0000-4000-8000-00000000ffff")).status, 404);
  assert.equal((await manage("/customers/nope")).status, 404);
});

test("customers are filtered, sorted and paged", async () => {
  const all = await customers();
  const everyone = [...all.rows];
  for (let page = 2; everyone.length < all.total; page++) {
    const { rows } = await customers(`page=${page}`);
    assert.ok(rows.length);
    everyone.push(...rows);
  }
  assert.equal(new Set(everyone.map(({ id }) => id)).size, all.total);
  assert.equal(all.total, await count("customers"));
  assert.equal((await customers("type=registered")).total + (await customers("type=guest")).total, all.total);
  for (const [sort, value, direction] of [["spent_desc", "spent", -1], ["spent_asc", "spent", 1], ["orders_desc", "orders", -1], ["orders_asc", "orders", 1]]) {
    const values = (await customers(`sort=${sort}`)).rows.map((row) => row[value]);
    assert.deepEqual(values, [...values].sort((a, b) => direction * (a - b)), sort);
  }
  const names = (await customers("sort=name_asc")).rows.map(({ name }) => name.toLowerCase()).filter(Boolean);
  assert.deepEqual(names, [...names].sort());
  for (const sort of ["last_order_asc", "name_desc", "created_desc", "nonsense"]) assert.equal((await customers(`sort=${sort}`)).total, all.total);
  assert.equal((await customers("to=2020-01-01")).total, 0);
  assert.equal((await customers("page=99")).rows.length, 0);
});

const analytics = async (query = "") => (await manage(`/analytics?${query}`)).data;

test("date ranges are whole days in Pakistan", () => {
  const at = (time, query) => { const { from, to, group } = analyticsQuery(query, new Date(time)); return [from, to, group]; };
  assert.deepEqual(at("2026-12-26T18:59:00Z", { range: "today" }), ["2026-12-26", "2026-12-26", "hour"]);
  assert.deepEqual(at("2026-12-26T19:00:00Z", { range: "today" }), ["2026-12-27", "2026-12-27", "hour"]);
  assert.deepEqual(at("2026-03-02T10:00:00Z", { range: "7d" }), ["2026-02-24", "2026-03-02", "day"]);
  assert.deepEqual(at("2026-12-26T10:00:00Z", { range: "30d" }), ["2026-11-27", "2026-12-26", "day"]);
  assert.deepEqual(at("2025-12-31T20:00:00Z", { range: "year" }), ["2026-01-01", "2026-01-01", "hour"]);
  assert.deepEqual(at("2026-12-26T10:00:00Z", { range: "custom", from: "2020-01-01", to: "2030-01-01", group: "day" }), ["2020-01-01", "2026-12-26", "year"]);
  for (const bad of [{}, { from: "2026-02-31", to: "2026-03-01" }, { from: "2026-03-02", to: "2026-03-01" }, { from: "2027-01-01", to: "2027-01-02" }]) {
    assert.throws(() => at("2026-12-26T10:00:00Z", { range: "custom", ...bad }), { status: 400 });
  }
});

test("analytics counts each order once, by status and Pakistan date", async () => {
  // subtotal, discount, payment, fulfillment, time (UTC), phone, items as [product, price, quantity]
  const rows = [
    [1000, 0, "paid", "delivered", "2025-03-09T19:00:00Z", 1, [[1, 500, 2]]], // 10 March 00:00 in Pakistan
    [3000, 300, "pending", "unfulfilled", "2025-03-11T18:59:59Z", 1, [[1, 1000, 1], [2, 1000, 2]]], // 11 March 23:59
    [5000, 0, "refunded", "delivered", "2025-03-10T10:00:00Z", 2, [[2, 5000, 1]]],
    [7000, 0, "pending", "cancelled", "2025-03-10T10:00:00Z", 3, [[2, 7000, 1]]],
    [9000, 0, "paid", "cancelled", "2025-03-10T10:00:00Z", 3, [[2, 9000, 1]]], // paid, waiting for a refund
    [400, 0, "paid", "delivered", "2025-03-09T18:59:59Z", 2, [[77, 400, 1]]], // the day before
    [600, 0, "paid", "delivered", "2025-03-11T19:00:00Z", 4, [[77, 600, 1]]], // the day after
  ];
  for (const [subtotal, discount, payment, fulfillment, time, phone, items] of rows) {
    const [{ id }] = await owner(`insert into public.orders (source, phone, name, payment_method, payment_status, fulfillment_status, subtotal, discount, shipping, total, created_at)
      values ('online', $1, 'Range', 'cod', $2, $3, $4, $5, 100, $4::int - $5::int + 100, $6) returning id`, [`+92399100000${phone}`, payment, fulfillment, subtotal, discount, time]);
    for (const [product, price, quantity] of items) await owner("insert into public.order_items (order_id, product_id, name, unit_price, quantity) values ($1, $2, 'Item', $3, $4)", [id, product, price, quantity]);
  }
  const data = await analytics("range=custom&from=2025-03-10&to=2025-03-11");
  const { totals } = data;
  assert.deepEqual([totals.orders, totals.countedOrders, totals.sales, totals.average], [5, 2, 3900, 1950]);
  assert.deepEqual([totals.pending, totals.completed, totals.refunds, totals.revenue], [2800, 15300, 5100, 10200]);
  assert.equal(totals.completed - totals.refunds, totals.revenue);
  assert.deepEqual([totals.customers, totals.newCustomers, totals.returningCustomers], [3, 2, 1]);
  assert.equal(data.previous.sales, 500);
  assert.deepEqual(data.series.map(({ start, sales }) => [start, sales]), [["2025-03-10T00:00", 1100], ["2025-03-11T00:00", 2800]]);
  assert.deepEqual(data.products.map(({ productId, units, orders, revenue }) => [productId, units, orders, revenue]), [[1, 3, 2, 1900], [2, 2, 1, 1800]]);
  assert.deepEqual(data.categories, [{ name: "Wear", units: 5, revenue: 3700 }]);
  assert.equal(data.products.reduce((sum, { revenue }) => sum + revenue, 0), totals.sales - 2 * 100, "products add up to sales without delivery");
  for (const group of ["day", "week", "month", "year"]) {
    const { series } = await analytics(`range=custom&from=2024-12-30&to=2025-03-11&group=${group}`);
    assert.equal(series.reduce((sum, { sales }) => sum + sales, 0), 4400, `${group} charts add up to total sales`);
  }
  assert.deepEqual(withCategories([{ productId: 77, units: 1, revenue: 400 }], content).categories, [{ name: "Not in catalog", units: 1, revenue: 400 }]);
  assert.equal((await manage("/analytics?range=custom&from=2025-03-11&to=2025-03-10")).status, 400);
  const empty = await analytics("range=custom&from=2021-01-01&to=2021-01-01");
  assert.deepEqual([empty.totals.sales, empty.totals.average, empty.totals.visits, empty.products.length, empty.series.length], [0, null, 0, 0, 24]);
});

test("analytics follows new orders, payments, refunds and cancellations", async () => {
  const today = async () => { const { totals } = await analytics("range=today"); return [totals.orders, totals.sales, totals.pending, totals.completed, totals.refunds, totals.revenue]; };
  const start = await today();
  const change = async () => (await today()).map((value, index) => value - start[index]);
  const { data: { id } } = await buy({ phone: "03720000001" });
  assert.deepEqual(await change(), [1, 2250, 2250, 0, 0, 0]);
  await manage(`/orders/${id}`, { action: "paid" });
  assert.deepEqual(await change(), [1, 2250, 0, 2250, 0, 2250]);
  await manage(`/orders/${id}`, { action: "refunded" });
  assert.deepEqual(await change(), [1, 0, 0, 2250, 2250, 0]);
  await manage(`/orders/${id}`, { action: "cancelled" });
  assert.deepEqual(await change(), [1, 0, 0, 2250, 2250, 0], "a refunded order that is cancelled is not taken off twice");
  const { recentOrders, activity } = await analytics("range=today");
  assert.equal(recentOrders[0].id, id);
  assert.deepEqual(activity.slice(0, 4).map(({ type }) => type), ["cancelled", "refunded", "paid", "created"]);
});

test("conversion rate counts each visit and its order once", async () => {
  const visits = async () => { const { totals } = await analytics("range=today"); return [totals.visits, totals.convertedVisits]; };
  assert.deepEqual(await visits(), [0, 0]);
  await owner("insert into public.shop_visits (id, started_at) values (gen_random_uuid(), '2025-06-15T00:00:00Z')");
  assert.equal((await analytics("range=custom&from=2025-06-20&to=2025-06-20")).compareVisits, true);
  assert.equal((await analytics("range=custom&from=2025-06-15&to=2025-06-15")).compareVisits, false);
  const [first, second] = ["00000000-0000-4000-8000-0000000000a1", "00000000-0000-4000-8000-0000000000a2"];
  for (const id of [first, first, second]) assert.equal((await shop("/visits", { id })).status, 200);
  assert.equal((await shop("/visits", { id: "nope" })).status, 404);
  assert.deepEqual(await visits(), [2, 0]);
  await buy({ phone: "03730000001", visit: first });
  await buy({ phone: "03730000001", visit: first });
  assert.deepEqual(await visits(), [2, 1]);
  assert.equal((await buy({ phone: "03730000002", visit: "broken" })).status, 200, "a bad visit never stops an order");
});

const discountAt = () => ({ at: `http://localhost:${discountServer.address().port}` });
const code = async (fields) => {
  const result = await manage("/discounts", { type: "percentage", value: 10, ...fields });
  assert.equal(result.status, 201, JSON.stringify(result.data));
  return result.data;
};
const quoted = async (discountCode, items = [{ id: 1, quantity: 1 }]) => (await shop("/quote", { items, discountCode }, discountAt())).data;
const redeem = (fields) => order(fields, discountAt());

test("each discount type takes the right amount off", () => {
  const line = (productId, unitPrice, quantity) => ({ productId, unitPrice, quantity });
  const rule = (fields) => ({ type: "percentage", value: 10, minimumAmount: 0, appliesTo: "all", targetIds: [], getAppliesTo: "same", getIds: [], ...fields });
  const amount = (fields, lines) => applyDiscount(rule(fields), lines, content).amount;
  const cart = [line(1, 2000, 2), line(3, 999, 1)]; // Wear 4000, Home 999
  assert.equal(amount({}, cart), 500);
  assert.equal(amount({ appliesTo: "categories", targetIds: ["home"] }, cart), 100);
  assert.equal(amount({ appliesTo: "products", targetIds: ["1"], value: 100 }, cart), 4000);
  assert.equal(amount({ type: "fixed", value: 300 }, cart), 300);
  assert.equal(amount({ type: "fixed", value: 5000, appliesTo: "categories", targetIds: ["home"] }, cart), 999, "never more than the products cost");
  assert.match(applyDiscount(rule({ appliesTo: "products", targetIds: ["2"] }), cart, content).problem, /does not apply/);
  assert.match(applyDiscount(rule({ minimumAmount: 6000 }), cart, content).problem, /Rs\. 6,000 or more\. Add Rs\. 1,001/);

  const offer = (fields, lines) => amount({ type: "buy_x_get_y", value: 100, buyQuantity: 2, getQuantity: 1, ...fields }, lines);
  assert.equal(offer({}, [line(1, 2000, 2)]), undefined, "two products are not enough for buy 2 get 1");
  assert.equal(offer({}, cart), 999, "the cheapest is free");
  assert.equal(offer({}, [line(1, 2000, 7)]), 4000, "applies once for every three");
  assert.equal(offer({ value: 50 }, cart), 500);
  const other = { appliesTo: "categories", targetIds: ["wear"], getAppliesTo: "categories", getIds: ["home"] };
  assert.equal(offer(other, [line(1, 100, 4), line(3, 900, 3)]), 1800);
  assert.equal(offer({ getAppliesTo: "products", getIds: ["1"] }, [line(1, 500, 1), line(2, 800, 2)]), 500);
  assert.equal(offer({ getAppliesTo: "products", getIds: ["1"] }, [line(1, 500, 3)]), 500, "a product never counts as both bought and free");
});

test("a category code covers every product the store shows in that category", () => {
  const products = [1, 2, 3, 4, 5].map((id) => ({ id, category: ["shawls", "men", "shawls", "shawls", "shawls"][id - 1] }));
  const men = { id: "men", productIds: [3], collections: [{ id: "shawls", productIds: [1], children: [{ id: "wool", productIds: [4] }] }] };
  const catalog = { products, categories: [men, { id: "shawls", collections: [] }] };
  const rule = { type: "percentage", value: 10, minimumAmount: 0, appliesTo: "categories", targetIds: ["men"] };
  const apply = (productId) => applyDiscount(rule, [{ productId, unitPrice: 4500, quantity: 3 }], catalog);
  for (const id of [1, 2, 3, 4]) assert.equal(apply(id).amount, 1350, `product ${id}`);
  assert.match(apply(5).problem, /does not apply/);
  const mixed = [{ productId: 1, unitPrice: 1000, quantity: 1 }, { productId: 5, unitPrice: 1000, quantity: 1 }];
  assert.equal(applyDiscount({ ...rule, targetIds: ["men", "shawls"] }, mixed, catalog).amount, 200, "a product in two chosen categories counts once");
});

test("admins create, edit, switch off and delete codes; bad settings are refused", async () => {
  const made = await code({ code: " spring-10 ", usageLimit: 5 });
  assert.deepEqual([made.code, made.status, made.used, made.usageLimit], ["SPRING-10", "active", 0, 5]);
  assert.equal((await manage("/discounts", { code: "Spring-10", type: "fixed", value: 5 })).status, 409);
  for (const bad of [{ code: "a b" }, { code: "" }, { type: "gift" }, { value: 0 }, { value: 101 }, { value: 1.5 }, { appliesTo: "products", targetIds: [] }, { type: "buy_x_get_y", value: 100 },
    { usageLimit: 0 }, { minimumAmount: -1 }, { startsAt: "2026-02-01T00:00:00Z", endsAt: "2026-01-01T00:00:00Z" }, { endsAt: "soon" }]) {
    assert.equal((await manage("/discounts", { code: "BAD", type: "percentage", value: 10, ...bad })).status, 400, JSON.stringify(bad));
  }
  const edited = await manage(`/discounts/${made.id}`, { ...made, value: 25 }, { method: "PUT" });
  assert.equal(edited.data.value, 25);
  assert.equal((await manage(`/discounts/${made.id}`, { ...made, value: 30 }, { method: "PUT" })).status, 409, "an old version cannot overwrite");
  assert.equal((await quoted("spring-10")).discount, 500);
  assert.equal((await manage(`/discounts/${made.id}/active`, { active: false })).data.status, "inactive");
  assert.equal((await quoted("SPRING-10")).discountError, "This discount code is not valid.");
  assert.equal((await manage("/discounts?status=inactive&search=spring")).data.total, 1);
  assert.equal((await manage(`/discounts/${made.id}/active`, { active: true })).data.status, "active");
  assert.equal((await manage(`/discounts/${made.id}`, undefined, { method: "DELETE" })).status, 200);
  assert.equal((await manage(`/discounts/${made.id}`)).status, 404);
});

test("codes explain why they do not work, and the cart keeps its full price", async () => {
  await code({ code: "OLD", startsAt: "2025-01-01T00:00:00Z", endsAt: "2025-02-01T00:00:00Z" });
  await code({ code: "SOON", startsAt: "2090-01-01T00:00:00Z" });
  await code({ code: "BIG", minimumAmount: 5000 });
  await code({ code: "HOMEONLY", appliesTo: "categories", targetIds: ["home"] });
  await code({ code: "FREEDEL", type: "free_shipping" });
  for (const [name, message] of [["NOPE", /not valid/], ["OLD", /expired/], ["SOON", /not active yet/], ["BIG", /Add Rs\. 3,000/], ["HOMEONLY", /does not apply/], ["x".repeat(500), /not valid/]]) {
    const quote = await quoted(name);
    assert.match(quote.discountError, message);
    assert.deepEqual([quote.total, quote.discount, quote.discountCode], [2250, 0, null], name);
  }
  const free = await quoted("freedel");
  assert.deepEqual([free.total, free.shipping, free.shippingDiscount, free.discountCode], [2000, 0, 250, "FREEDEL"]);
  assert.match((await quoted("freedel", [{ id: 2, color: "Blue", quantity: 2 }])).discountError, /already free/);
  // Rs. 6,000 has free delivery. The code brings it to 5,400 or 3,000, and delivery stays free.
  await code({ code: "HALF", value: 50 });
  assert.equal((await quoted("HALF", [{ id: 2, color: "Blue", quantity: 2 }])).total, 3000);
});

test("an order saves its code and savings, and the server ignores what the browser claims", async () => {
  const made = await code({ code: "SAVE20", value: 20 });
  const input = { phone: "03800000001", discountCode: "save20", discount: 1999, total: 1 };
  const lied = await redeem({ ...input, expectedTotal: 251 });
  assert.equal(lied.status, 409);
  const { status, data } = await redeem(input);
  assert.equal(status, 200);
  assert.deepEqual([data.subtotal, data.discount, data.shipping, data.total, data.discountCode], [2000, 400, 250, 1850, "SAVE20"]);
  const saved = (await manage(`/orders/${data.id}`)).data;
  assert.deepEqual([saved.discountCode, saved.discount, saved.total], ["SAVE20", 400, 1850]);
  assert.equal((await manage(`/discounts/${made.id}`)).data.used, 1);
  await code({ code: "SHIPFREE", type: "free_shipping" });
  const { data: shipped } = await redeem({ phone: "03800000002", discountCode: "SHIPFREE" });
  assert.deepEqual([shipped.total, shipped.shipping, shipped.shippingDiscount, shipped.discountCode], [2000, 0, 250, "SHIPFREE"]);
  // Deleting the discount keeps the order as it was.
  await manage(`/discounts/${made.id}`, undefined, { method: "DELETE" });
  assert.deepEqual([(await manage(`/orders/${data.id}`)).data.discountCode, (await manage(`/orders/${data.id}`)).data.total], ["SAVE20", 1850]);
});

test("usage limits hold when several people order at once, and cancelling gives a use back", async () => {
  const made = await code({ code: "ONLY2", usageLimit: 2 });
  const place = async (phone) => {
    const input = person({ phone, discountCode: "ONLY2" });
    const { data } = await shop("/checkouts", input, discountAt());
    return () => shop("/orders", { ...input, id: data.id, token: data.token, paymentMethod: "cod", expectedTotal: 2050 }, discountAt());
  };
  const ready = await Promise.all(["03810000001", "03810000002", "03810000003", "03810000004"].map(place));
  const results = await Promise.all(ready.map((submit) => submit()));
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 200, 409, 409]);
  const refused = results.find(({ status }) => status === 409).data;
  assert.match(refused.error, /usage limit/);
  assert.equal(refused.quote.total, 2250, "the new total is shown without the code");
  assert.equal((await manage(`/discounts/${made.id}`)).data.status, "used_up");
  const first = results.find(({ status }) => status === 200).data;
  await manage(`/orders/${first.id}`, { action: "cancelled" });
  assert.deepEqual([(await manage(`/discounts/${made.id}`)).data.used, (await quoted("ONLY2")).discount], [1, 200]);
});

test("a code can be limited to one use per customer, and a double click uses it once", async () => {
  const made = await code({ code: "ONCE", oncePerCustomer: true });
  const input = person({ phone: "03820000001", email: "once@test.pk", discountCode: "ONCE" });
  const { data: checkout } = await shop("/checkouts", input, discountAt());
  const payload = { ...input, id: checkout.id, token: checkout.token, paymentMethod: "cod", expectedTotal: 2050 };
  const both = await Promise.all([shop("/orders", payload, discountAt()), shop("/orders", payload, discountAt())]);
  assert.deepEqual(both.map(({ status }) => status), [200, 200]);
  assert.equal(both[0].data.id, both[1].data.id);
  assert.equal((await manage(`/discounts/${made.id}`)).data.used, 1);
  for (const again of [{ phone: "0382 0000001" }, { phone: "03820000009", email: "ONCE@test.pk" }]) {
    const { data } = await shop("/checkouts", person({ discountCode: "ONCE", ...again }), discountAt());
    assert.match(data.quote.discountError, /already used/);
  }
});

test("a discount edited during checkout is not charged at the old price", async () => {
  const made = await code({ code: "EDITED" });
  const input = person({ phone: "03830000001", discountCode: "EDITED" });
  const { data: checkout } = await shop("/checkouts", input, discountAt());
  const direct = await supabase.rpc("shop_create_discounted_order", { p: { checkoutId: checkout.id, tokenHash: "x", discountId: made.id, discountVersion: 99 } });
  assert.deepEqual([direct.error.code, direct.error.message], ["SH409", "This discount changed. Please check the new total."]);
  await manage(`/discounts/${made.id}`, { ...made, value: 5 }, { method: "PUT" });
  const placed = await shop("/orders", { ...input, id: checkout.id, token: checkout.token, paymentMethod: "cod", expectedTotal: 2050 }, discountAt());
  assert.deepEqual([placed.status, placed.data.quote.total], [409, 2150]);
});

test("checkout still works before the discounts migration is applied", async () => {
  const real = supabase.rpc;
  supabase.rpc = async (name, args) => /discount/.test(name) ? { data: null, error: { code: "PGRST202", message: "missing" } } : real(name, args);
  try {
    assert.match((await quoted("ANY")).discountError, /not available/);
    assert.equal((await redeem({ phone: "03840000001" })).status, 200);
    assert.equal((await manage("/discounts")).status, 503);
  } finally { supabase.rpc = real; }
});

test("codes stop after five wrong tries and after 10 minutes", async () => {
  const email = "limit@test.pk";
  await shop("/login/code", { email });
  const code = sent.at(-1).text.match(/\d{6}/)[0];
  const wrong = code === "000000" ? "111111" : "000000";
  for (let attempt = 0; attempt < 5; attempt++) assert.equal((await shop("/login/verify", { email, code: wrong })).status, 400);
  assert.equal((await shop("/login/verify", { email, code })).status, 400);
  await owner("update public.login_codes set created_at = now() - interval '2 minutes' where email = $1", [email]);
  await shop("/login/code", { email });
  await owner("update public.login_codes set expires_at = now() - interval '1 second' where email = $1", [email]);
  assert.equal((await shop("/login/verify", { email, code: sent.at(-1).text.match(/\d{6}/)[0] })).status, 400);
});

test("only admin and staff reach the order API, and staff cannot change settings, stock or payments", async () => {
  const paths = ["/me", "/orders", "/drafts", "/abandoned", "/customers", "/analytics", "/discounts", "/discounts/options", "/settings", "/products", "/stock/1"];
  for (const path of paths) {
    assert.equal((await manage(path, undefined, { token: null })).status, 401, path);
    assert.equal((await manage(path, undefined, { token: "fake" })).status, 401, path);
    assert.equal((await manage(path, undefined, { token: visitor })).status, 403, path);
  }
  assert.equal((await manage("/drafts", { items: [] }, { token: visitor })).status, 403);
  const as = { token: staff };
  assert.equal((await manage("/me", undefined, as)).data.role, "staff");
  assert.equal((await manage("/me")).data.role, "admin");
  assert.equal((await manage("/orders", undefined, as)).status, 200);
  assert.equal((await manage("/settings", undefined, as)).status, 403);
  for (const path of ["/customers", "/analytics", "/discounts"]) assert.equal((await manage(path, undefined, as)).status, 403);
  assert.equal((await manage("/stock/1", { entries: [] }, { ...as, method: "PUT" })).status, 403);
  const { rows: [first] } = (await manage("/orders?payment=pending&fulfillment=unfulfilled")).data;
  assert.equal((await manage(`/orders/${first.id}`, { action: "paid" }, as)).status, 403);
  assert.equal((await manage(`/orders/${first.id}`, { action: "shipped" }, as)).status, 200);
  assert.equal((await api("/api/storefront/admin", { token: staff })).status, 403, "staff cannot edit products");
});

test("payment and shipping statuses can move forward and back, but not from an outdated page", async () => {
  const { data: { id } } = await order({ phone: "03140000099" }, discountAt());
  const set = (action, from) => manage(`/orders/${id}`, { action, from });
  const steps = [["shipped", "unfulfilled"], ["delivered", "shipped"], ["shipped", "delivered"], ["unfulfilled", "shipped"], ["delivered", "unfulfilled"], ["unfulfilled", "delivered"]];
  for (const [to, from] of steps) assert.equal((await set(to, from)).data.fulfillmentStatus, to);
  for (const [action, from, result] of [["paid", "pending", "paid"], ["refunded", "paid", "refunded"], ["paid", "refunded", "paid"], ["unpaid", "paid", "pending"]]) {
    assert.equal((await set(action, from)).data.paymentStatus, result);
  }
  assert.equal((await set("shipped", "delivered")).status, 409, "the page was outdated");
  assert.equal((await set("unfulfilled", "unfulfilled")).status, 409, "nothing to change");
  assert.equal((await set("cancelled", "unfulfilled")).data.fulfillmentStatus, "cancelled");
  for (const action of ["unfulfilled", "shipped", "delivered", "paid"]) assert.equal((await set(action)).status, 409, "a cancelled order stays cancelled");
});

test("browsers cannot read the tables or call the functions directly", async () => {
  for (const role of ["anon", "authenticated"]) {
    await db.exec(`reset role; set role ${role}`);
    for (const sql of ["select * from public.orders", "select * from public.customers", "select * from public.login_codes", "select public.shop_list_orders('{}')", "select public.shop_list_customers('{}')", "select * from public.shop_customer_rows()", "select * from public.shop_visits", "select * from public.discounts", "select public.shop_find_discount('{}')", "select public.shop_save_discount('{}')", "select public.shop_analytics('{}')", "select public.shop_save_visit('{}')", "select public.shop_config()"]) {
      await assert.rejects(db.query(sql), { code: "42501" }, `${role}: ${sql}`);
    }
  }
  await db.exec("reset role; set role service_role");
});

test("without Resend, login and email are off but recovery links and WhatsApp work", async () => {
  const at = `http://localhost:${noEmail.address().port}`;
  const { data: checkout } = await shop("/checkouts", person({ phone: "03550000000", email: "quiet@test.pk" }), { at });
  await age(checkout.id);
  assert.equal((await shop("/config", undefined, { at })).data.login, false);
  assert.equal((await shop("/login/code", { email: "a@test.pk" }, { at })).status, 503);
  assert.equal((await manage(`/abandoned/${checkout.id}/email`, {}, { at })).status, 503);
  assert.equal((await manage(`/abandoned/${checkout.id}/link`, {}, { at })).status, 200);
  assert.ok((await manage(`/abandoned/${checkout.id}/whatsapp`, {}, { at })).data.whatsapp);
});
