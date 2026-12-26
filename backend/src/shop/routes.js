import express, { Router } from "express";
import { RequestError } from "../errors.js";
import { requireObject } from "../routes.js";

const cookieName = "swati_session";
const body = [express.json({ limit: "100kb" }), requireObject];

// Counts requests in memory, so the limit applies to each running server.
function limit(max, minutes) {
  const seen = new Map();
  return (request, response, next) => {
    const now = Date.now();
    if (seen.size > 5000) for (const [key, entry] of seen) if (entry.until < now) seen.delete(key);
    let entry = seen.get(request.ip);
    if (!entry || entry.until < now) seen.set(request.ip, entry = { count: 0, until: now + minutes * 60_000 });
    if (++entry.count > max) throw new RequestError(429, "Too many requests. Wait a few minutes and try again.");
    next();
  };
}

const sessionToken = (request) => request.get("cookie")?.split(";").map((part) => part.trim().split("=")).find(([name]) => name === cookieName)?.[1];

export function shopRoutes(shop, { origins, secureCookies }) {
  const router = Router();
  const cookie = { httpOnly: true, sameSite: "lax", secure: secureCookies, path: "/api/shop" };

  // Sign-in uses a cookie, so changes are accepted only from our own website.
  router.use((request, response, next) => {
    const origin = request.get("origin");
    if (request.method !== "GET" && origin && !origins.includes(origin)) throw new RequestError(403, "This request is not allowed.");
    next();
  });
  const customer = async (request, response, next) => {
    request.customer = await shop.session(sessionToken(request));
    next();
  };
  const signedIn = [customer, (request, response, next) => {
    if (!request.customer) throw new RequestError(401, "Sign in to see your account.");
    next();
  }];

  router.get("/config", async (request, response) => response.json(await shop.config()));
  router.post("/quote", limit(300, 10), body, async (request, response) => response.json(await shop.quote(request.body)));
  router.post("/checkouts", limit(200, 10), body, customer, async (request, response) => response.json(await shop.saveCheckout(request.body, request.customer?.id)));
  router.post("/checkouts/load", limit(100, 10), body, async (request, response) => response.json(await shop.loadCheckout(request.body)));
  router.post("/orders", limit(30, 10), body, customer, async (request, response) => response.json(await shop.placeOrder(request.body, request.customer?.id)));
  router.post("/visits", limit(100, 10), body, async (request, response) => { await shop.saveVisit(request.body); response.json({ ok: true }); });
  router.post("/recovery", limit(30, 10), body, async (request, response) => response.json(await shop.openRecovery(request.body)));
  router.post("/reminders/stop", limit(30, 10), body, async (request, response) => { await shop.stopReminders(request.body); response.json({ ok: true }); });

  router.post("/login/code", limit(20, 60), body, async (request, response) => { await shop.requestCode(request.body, request.ip); response.json({ ok: true }); });
  router.post("/login/verify", limit(30, 15), body, async (request, response) => {
    const { session, customer: account } = await shop.verifyCode(request.body);
    response.cookie(cookieName, session, { ...cookie, maxAge: 30 * 24 * 60 * 60 * 1000 }).json(account);
  });
  router.post("/logout", async (request, response) => {
    const token = sessionToken(request);
    if (token) await shop.signOut(token);
    response.clearCookie(cookieName, cookie).json({ ok: true });
  });
  router.get("/me", customer, (request, response) => response.json({ customer: request.customer }));
  router.get("/account", signedIn, async (request, response) => response.json({ ...request.customer, ...await shop.account(request.customer.id) }));
  router.post("/addresses", signedIn, body, async (request, response) => response.json(await shop.saveAddress(request.customer.id, null, request.body)));
  router.put("/addresses/:id", signedIn, body, async (request, response) => response.json(await shop.saveAddress(request.customer.id, request.params.id, request.body)));
  router.delete("/addresses/:id", signedIn, async (request, response) => response.json(await shop.deleteAddress(request.customer.id, request.params.id)));
  return router;
}

export function shopAdminRoutes(supabase, shop) {
  const router = Router();
  // Every route needs a signed-in admin or staff member. The role is read from the database each time.
  router.use(async (request, response, next) => {
    const token = request.get("authorization")?.match(/^Bearer (\S+)$/i)?.[1];
    if (!token) throw new RequestError(401, "Sign in to open the dashboard.");
    const { data, error } = await supabase.auth.getUser(token);
    if (error || !data.user) throw new RequestError(401, "Your session expired. Sign in again.");
    request.role = await shop.role(data.user.id);
    if (!request.role) throw new RequestError(403, "This account does not have access to orders.");
    request.actor = data.user.email ?? "Staff";
    next();
  });
  const adminOnly = (request, response, next) => {
    if (request.role !== "admin") throw new RequestError(403, "Only an admin can do this.");
    next();
  };

  router.get("/me", (request, response) => response.json({ role: request.role, emailReady: shop.emailReady }));
  router.get("/orders", async (request, response) => response.json(await shop.listOrders(request.query)));
  router.get("/orders/:id", async (request, response) => response.json(await shop.getOrder(request.params.id)));
  router.post("/orders/:id", body, (request, response, next) => {
    if (["paid", "unpaid", "refunded"].includes(request.body.action)) return adminOnly(request, response, next);
    next();
  }, async (request, response) => response.json(await shop.updateOrder(request.params.id, request.body, request.actor)));

  router.get("/discounts", adminOnly, async (request, response) => response.json(await shop.listDiscounts(request.query)));
  router.post("/discounts", adminOnly, body, async (request, response) => response.status(201).json(await shop.saveDiscount(null, request.body)));
  router.get("/discounts/options", adminOnly, async (request, response) => response.json(await shop.discountOptions()));
  router.get("/discounts/:id", adminOnly, async (request, response) => response.json(await shop.getDiscount(request.params.id)));
  router.put("/discounts/:id", adminOnly, body, async (request, response) => response.json(await shop.saveDiscount(request.params.id, request.body)));
  router.post("/discounts/:id/active", adminOnly, body, async (request, response) => response.json(await shop.activateDiscount(request.params.id, request.body)));
  router.delete("/discounts/:id", adminOnly, async (request, response) => { await shop.deleteDiscount(request.params.id); response.json({ ok: true }); });
  router.get("/analytics", adminOnly, async (request, response) => response.json(await shop.analytics(request.query)));
  router.get("/customers", adminOnly, async (request, response) => response.json(await shop.listCustomers(request.query)));
  router.get("/customers/:id", adminOnly, async (request, response) => response.json(await shop.getCustomer(request.params.id)));

  router.get("/products", async (request, response) => response.json(await shop.products()));
  router.get("/drafts", async (request, response) => response.json(await shop.listDrafts(request.query)));
  router.post("/drafts/quote", body, async (request, response) => response.json(await shop.quoteDraft(request.body)));
  router.post("/drafts", body, async (request, response) => response.status(201).json(await shop.saveDraft(null, request.body, request.actor)));
  router.get("/drafts/:id", async (request, response) => response.json(await shop.getDraft(request.params.id)));
  router.put("/drafts/:id", body, async (request, response) => response.json(await shop.saveDraft(request.params.id, request.body, request.actor)));
  router.delete("/drafts/:id", async (request, response) => { await shop.deleteDraft(request.params.id); response.json({ ok: true }); });
  router.post("/drafts/:id/convert", body, async (request, response) => response.json(await shop.convertDraft(request.params.id, request.body, request.actor)));

  router.get("/abandoned", async (request, response) => response.json(await shop.listAbandoned(request.query)));
  router.get("/abandoned/:id", async (request, response) => response.json(await shop.getAbandoned(request.params.id)));
  router.post("/abandoned/:id/link", async (request, response) => response.json(await shop.recovery(request.params.id)));
  router.post("/abandoned/:id/email", async (request, response) => response.json(await shop.recovery(request.params.id, "email")));
  router.post("/abandoned/:id/whatsapp", async (request, response) => response.json(await shop.recovery(request.params.id, "whatsapp")));

  router.get("/settings", adminOnly, async (request, response) => response.json(await shop.settings()));
  router.put("/settings", adminOnly, body, async (request, response) => response.json(await shop.saveSettings(request.body)));
  router.get("/stock/:id", adminOnly, async (request, response) => response.json(await shop.stock(request.params.id)));
  router.put("/stock/:id", adminOnly, body, async (request, response) => response.json(await shop.saveStock(request.params.id, request.body)));
  return router;
}
