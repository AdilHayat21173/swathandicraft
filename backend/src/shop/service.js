import { createHash, createHmac, randomBytes, randomInt } from "node:crypto";
import { RequestError } from "../errors.js";
import { analyticsQuery, withCategories } from "./analytics.js";
import { applyDiscount } from "./discounts.js";
import { availableMethods, priceItems, shippingFor } from "./pricing.js";
import * as valid from "./validate.js";

const statuses = { SH400: 400, SH404: 404, SH409: 409 };
const newToken = () => randomBytes(32).toString("base64url");
const hash = (value) => createHash("sha256").update(value).digest("hex");
const tokenHash = (value) => {
  if (typeof value !== "string" || !/^[\w-]{43}$/.test(value)) throw new RequestError(404, "This link or checkout is not valid.");
  return hash(value);
};

export function createShop({ supabase, storefront, mailer, siteUrl, secret }) {
  const codeHash = (email, code) => createHmac("sha256", secret).update(`login:${email}:${code}`).digest("hex");

  async function call(name, p) {
    const { data, error } = await supabase.rpc(name, p && { p });
    if (!error) return data;
    if (statuses[error.code]) throw new RequestError(statuses[error.code], error.message);
    if (error.code === "PGRST202") throw new RequestError(503, "Online ordering is not set up yet.");
    throw new Error(`${name}: ${error.message}`);
  }

  // The orders migration can be live without the later ones, so this says what is missing.
  async function callNew(what, name, p) {
    try {
      return await call(name, p);
    } catch (error) {
      if (error.status === 503) throw new RequestError(503, `${what} not set up yet. Apply the latest database migration first.`);
      throw error;
    }
  }

  // A problem with a code never blocks the cart; it is shown next to the full price.
  async function findDiscount(code, person) {
    try {
      return await call("shop_find_discount", { code, ...person }) ?? { problem: "This discount code is not valid." };
    } catch (error) {
      if (error.status === 503) return { problem: "Discount codes are not available right now." };
      throw error;
    }
  }

  async function quote(items, { staff = false, discount = 0, customShipping = null, code = "", person } = {}) {
    const [content, config, found] = await Promise.all([storefront.catalog(), call("shop_config"), code ? findDiscount(code, person) : null]);
    const priced = priceItems(content, items, config.stock, { staff });
    if (discount > priced.subtotal) throw new RequestError(400, "The discount is larger than the subtotal.");
    const shipping = customShipping ?? shippingFor(config, priced.subtotal - discount, priced.lines.length > 0);
    const result = { ...priced, discount, shipping, fullShipping: shipping, total: priced.subtotal - discount + shipping, methods: availableMethods(config.payments) };
    if (!found || !priced.lines.length) return result;
    const applied = found.problem ? found : applyDiscount(found, priced.lines, content);
    if (applied.problem) return { ...result, discountError: applied.problem };
    if (applied.freeShipping && shipping === 0) return { ...result, discountError: "Delivery is already free for this order." };
    // Free delivery is decided before the code, so using a code never makes an order cost more.
    const shippingDiscount = applied.freeShipping ? shipping : 0;
    return {
      ...result, discount: applied.amount, discountCode: found.code, shippingDiscount, shipping: shipping - shippingDiscount,
      total: priced.subtotal - applied.amount + shipping - shippingDiscount, discountId: found.id, discountVersion: found.version,
    };
  }
  const publicQuote = ({ lines, problems, subtotal, shipping, total, discount, discountCode = null, shippingDiscount = 0, discountError = null }) => (
    { lines, problems, subtotal, shipping, total, discount, discountCode, shippingDiscount, discountError });
  const quoteWithCode = (input, person) => quote(valid.items(input.items), { code: valid.discountCode(input.discountCode), person });

  function contact(input, required = false) {
    const result = { email: valid.email(input.email), phone: valid.phone(input.phone, required), name: valid.text(input.name, "Your name", 100, required), address: valid.address(input.address, required) };
    if (!result.email && !result.phone) throw new RequestError(400, "Enter an email or phone number.");
    return result;
  }

  async function storeCheckout(input, details, priced, customerId) {
    if (!priced.lines.length) throw new RequestError(409, priced.problems[0]?.message ?? "Your cart is empty.", { quote: publicQuote(priced) });
    const token = input.id ? input.token : newToken();
    const checkout = await call("shop_save_checkout", {
      ...details, id: input.id ? valid.uuid(input.id) : null, tokenHash: tokenHash(token), items: priced.lines, subtotal: priced.subtotal,
      // Saved without the code, because a recovery link may be opened after the code has ended.
      shipping: priced.fullShipping, total: priced.subtotal + priced.fullShipping, optOut: input.optOut === true, customerId: customerId ?? null,
    });
    return { id: checkout.id, token };
  }

  async function saveCheckout(input, customerId) {
    const details = contact(input);
    const priced = await quoteWithCode(input, { email: details.email, phone: details.phone, customerId });
    return { ...await storeCheckout(input, details, priced, customerId), quote: publicQuote(priced) };
  }

  // Counting visits must never stop someone from ordering.
  async function countOrder(visit, order) {
    try {
      if (visit) await call("shop_save_visit", { id: valid.uuid(visit), orderId: order.id });
    } catch (error) {
      console.error(`Visit not counted: ${error.message}`);
    }
    return order;
  }

  async function placeOrder(input, customerId) {
    const identity = { id: valid.uuid(input.id), tokenHash: tokenHash(input.token) };
    const existing = (await call("shop_get_checkout", identity)).order;
    if (existing) return existing;
    const details = contact(input, true);
    const note = valid.text(input.note, "Note", 500);
    const person = { email: details.email, phone: details.phone, customerId };
    const priced = await quoteWithCode(input, person);
    const paymentMethod = valid.paymentMethod(input.paymentMethod, priced.methods.map(({ id }) => id));
    if (priced.problems.length) throw new RequestError(409, priced.problems[0].message, { quote: publicQuote(priced) });
    if (priced.total !== input.expectedTotal) throw new RequestError(409, priced.discountError ?? "The price changed. Please check the new total.", { quote: publicQuote(priced) });
    try {
      await storeCheckout(input, details, priced, customerId);
      const order = await call(priced.discountId ? "shop_create_discounted_order" : "shop_create_order", {
        ...details, checkoutId: identity.id, tokenHash: identity.tokenHash, customerId: customerId ?? null, items: priced.lines, note, paymentMethod,
        discount: priced.discount, shipping: priced.shipping, actor: "Customer",
        ...(priced.discountId && { discountId: priced.discountId, discountVersion: priced.discountVersion, shippingDiscount: priced.shippingDiscount }),
      });
      return await countOrder(input.visit, order);
    } catch (error) {
      // A second click can arrive while the first is finishing. Both get the same order.
      const order = error.status === 409 && (await call("shop_get_checkout", identity)).order;
      if (order) return order;
      // The code may have run out a moment ago, so show the total without it.
      if (error.status === 409 && priced.discountId) throw new RequestError(409, error.message, { quote: publicQuote(await quoteWithCode(input, person)) });
      throw error;
    }
  }

  async function draftDetails(input) {
    const items = valid.items(input.items);
    const priced = await quote(items, {
      staff: true, discount: valid.amount(input.discount ?? 0, "Discount"), customShipping: valid.amount(input.customShipping, "Shipping", true),
    });
    return {
      priced, fields: {
        email: valid.email(input.email), phone: valid.phone(input.phone), name: valid.text(input.name, "Customer name", 100), address: valid.address(input.address),
        note: valid.text(input.note, "Note", 500), paymentMethod: valid.paymentMethod(input.paymentMethod ?? "cod", valid.paymentMethods),
        items: priced.lines, discount: priced.discount, customShipping: input.customShipping ?? null, total: priced.total,
      },
    };
  }

  async function withMedia(record) {
    return { ...record, mediaUrls: await storefront.signMedia([...new Set(record.items.map(({ image }) => image).filter(Boolean))]) };
  }

  async function saveDraft(id, input, actor) {
    const { priced, fields } = await draftDetails(input);
    const blocking = priced.problems.find(({ code }) => code !== "stock");
    if (blocking) throw new RequestError(400, blocking.message);
    return withMedia(await call("shop_save_draft", { ...fields, id, version: input.version ?? null, actor }));
  }

  async function convertDraft(id, version, actor) {
    const draft = await call("shop_get_draft", { id });
    if (draft.orderId) return call("shop_get_order", { id: draft.orderId });
    if (!draft.name) throw new RequestError(400, "Add the customer's name first.");
    if (!draft.phone && !draft.email) throw new RequestError(400, "Add the customer's phone or email first.");
    const { priced, fields } = await draftDetails({ ...draft, items: draft.items.map((item) => ({ ...item, id: item.productId, price: item.unitPrice })) });
    if (!priced.lines.length) throw new RequestError(400, "Add at least one product.");
    if (priced.problems.length) throw new RequestError(409, priced.problems[0].message);
    if (priced.total !== draft.total) throw new RequestError(409, "Prices or shipping changed since this draft was saved. Check the total and save it again.");
    return call("shop_create_order", { ...fields, draftId: id, version, shipping: priced.shipping, actor });
  }

  async function recovery(id, channel) {
    if (channel === "email" && !mailer) throw new RequestError(503, "Email is not set up yet.");
    const token = newToken();
    const checkout = await call("shop_recovery_link", { id, channel: channel ?? null, tokenHash: hash(token) });
    const link = `${siteUrl}/checkout?recover=${token}`;
    if (channel === "email") {
      try {
        await mailer.reminder(checkout, link, `${siteUrl}/reminders/stop?token=${token}`, `reminder-${hash(token)}`);
      } catch (error) {
        console.error(error.message);
        await call("shop_reminder_failed", { id });
        throw new RequestError(502, "The email could not be sent. Try again.");
      }
    }
    const message = `Hello${checkout.name ? ` ${checkout.name}` : ""}, you left these in your Swati Handicraft cart:\n${checkout.items.map((item) => `${item.quantity} × ${item.name}`).join("\n")}\nYou can finish your order here: ${link}`;
    return { checkout, link, whatsapp: checkout.phone && `https://wa.me/${checkout.phone.slice(1)}?text=${encodeURIComponent(message)}` };
  }

  return {
    async config() {
      const { shippingFee, freeShippingOver, payments, stock } = await call("shop_config");
      return { shippingFee, freeShippingOver, stock, methods: availableMethods(payments), login: Boolean(mailer) };
    },
    quote: async (input) => publicQuote(await quoteWithCode(input)),
    saveCheckout,
    placeOrder,
    async loadCheckout(input) {
      const checkout = await call("shop_get_checkout", { id: valid.uuid(input.id), tokenHash: tokenHash(input.token) });
      const { email, phone, name, address, ownOptOut, order } = checkout;
      return { email, phone, name, address, optOut: ownOptOut, order };
    },
    async openRecovery(input) {
      const token = newToken();
      return { ...await call("shop_open_recovery", { linkHash: tokenHash(input.token), tokenHash: hash(token) }), token };
    },
    stopReminders: (input) => call("shop_open_recovery", { linkHash: tokenHash(input.token), optOut: true }),

    async requestCode(input, ip) {
      if (!mailer) throw new RequestError(503, "Sign-in is not available yet.");
      const email = valid.email(input.email, true);
      const code = String(randomInt(1_000_000)).padStart(6, "0");
      const { ok } = await call("shop_request_code", { email, codeHash: codeHash(email, code), ipHash: createHmac("sha256", secret).update(`ip:${ip}`).digest("hex") });
      if (!ok) throw new RequestError(429, "Too many codes requested. Wait a few minutes and try again.");
      try {
        await mailer.code(email, code, `code-${hash(newToken())}`);
      } catch (error) {
        console.error(error.message);
        throw new RequestError(502, "The code could not be sent. Try again in a minute.");
      }
    },
    async verifyCode(input) {
      const email = valid.email(input.email, true);
      const code = String(input.code ?? "").trim();
      if (!/^\d{6}$/.test(code)) throw new RequestError(400, "Enter the 6-digit code.");
      const session = newToken();
      const result = await call("shop_verify_code", { email, codeHash: codeHash(email, code), sessionHash: hash(session) });
      if (!result.ok) throw new RequestError(400, result.expired ? "This code no longer works. Request a new one." : "That code is not correct.");
      return { session, customer: result.customer };
    },
    session: (token) => /^[\w-]{43}$/.test(token ?? "") ? call("shop_session", { sessionHash: hash(token) }) : null,
    signOut: (token) => call("shop_sign_out", { sessionHash: hash(token) }),
    account: (customerId) => call("shop_account", { customerId }),
    async saveAddress(customerId, id, input) {
      await call("shop_save_address", {
        customerId, id: id && valid.uuid(id), name: valid.text(input.name, "Your name", 100, true), phone: valid.phone(input.phone, true),
        address: valid.address(input.address, true), isDefault: input.isDefault === true,
      });
      return call("shop_account", { customerId });
    },
    async deleteAddress(customerId, id) {
      await call("shop_delete_address", { customerId, id: valid.uuid(id) });
      return call("shop_account", { customerId });
    },

    role: (userId) => call("shop_role", { userId }),
    emailReady: Boolean(mailer),
    listOrders: (query) => call("shop_list_orders", valid.listQuery(query)),
    getOrder: async (id) => withMedia(await call("shop_get_order", { id: valid.uuid(id) })),
    updateOrder: async (id, input, actor) => withMedia(await call("shop_update_order", { id: valid.uuid(id), action: valid.text(input.action, "Action", 20, true), restock: input.restock === true, from: valid.text(input.from, "Status", 20) || null, actor })),
    saveVisit: (input) => call("shop_save_visit", { id: valid.uuid(input.id) }),
    async analytics(query) {
      const { range, groups, ...period } = analyticsQuery(query);
      const [data, content] = await Promise.all([
        callNew("Analytics is", "shop_analytics", period),
        // Before the first publish there is no catalog, and sales can still be shown.
        storefront.catalog().catch((error) => { if (error.status === 404) return null; throw error; }),
      ]);
      return { range, groups, ...period, ...data, ...withCategories(data.products, content), updatedAt: new Date().toISOString() };
    },
    listCustomers: (query) => callNew("Customers are", "shop_list_customers", valid.customerQuery(query)),
    getCustomer: (id) => callNew("Customers are", "shop_get_customer", { id: valid.uuid(id) }),
    listDiscounts: (query) => callNew("Discounts are", "shop_list_discounts", valid.discountQuery(query)),
    getDiscount: (id) => callNew("Discounts are", "shop_get_discount", { id: valid.uuid(id) }),
    saveDiscount: (id, input) => callNew("Discounts are", "shop_save_discount", { ...valid.discount(input), id: id && valid.uuid(id), version: input.version ?? null }),
    activateDiscount: (id, input) => callNew("Discounts are", "shop_activate_discount", { id: valid.uuid(id), active: input.active === true }),
    deleteDiscount: (id) => callNew("Discounts are", "shop_delete_discount", { id: valid.uuid(id) }),
    async discountOptions() {
      const { products, categories } = await storefront.catalog();
      return { products: products.map(({ id, name }) => ({ id: String(id), name })), categories: categories.map(({ id, label }) => ({ id, name: label })) };
    },
    listDrafts: (query) => call("shop_list_drafts", valid.listQuery(query)),
    getDraft: async (id) => withMedia(await call("shop_get_draft", { id: valid.uuid(id) })),
    async quoteDraft(input) {
      const { priced } = await draftDetails({ ...input, email: "", phone: "" });
      return { ...publicQuote(priced), discount: priced.discount };
    },
    saveDraft: (id, input, actor) => saveDraft(id && valid.uuid(id), input, actor),
    deleteDraft: (id) => call("shop_delete_draft", { id: valid.uuid(id) }),
    convertDraft: (id, input, actor) => convertDraft(valid.uuid(id), input.version ?? null, actor),
    async products() {
      const { products } = await storefront.catalog();
      const urls = await storefront.signMedia([...new Set(products.map(({ image }) => image).filter(Boolean))]);
      return products.map(({ id, name, price, colors, sizes, image }) => ({
        id, name, price, image: urls[image], sizes: sizes?.map(({ label }) => label),
        colors: colors?.map((color) => ({ name: color.name, sizes: color.sizes?.map(({ label }) => label) })),
      }));
    },
    listAbandoned: (query) => call("shop_list_abandoned", valid.listQuery(query)),
    getAbandoned: async (id) => withMedia(await call("shop_get_abandoned", { id: valid.uuid(id) })),
    recovery: (id, channel) => recovery(valid.uuid(id), channel),
    async settings() {
      const { shippingFee, freeShippingOver, payments } = await call("shop_config");
      return { shippingFee, freeShippingOver, payments };
    },
    async saveSettings(input) {
      const settings = valid.settings(input);
      await call("shop_save_settings", settings);
      return settings;
    },
    stock: async (productId) => (await call("shop_config")).stock.filter((row) => row.productId === Number(productId)),
    async saveStock(productId, input) {
      const id = Number(productId);
      if (!Number.isSafeInteger(id) || id < 1 || !Array.isArray(input.entries) || input.entries.length > 500) throw new RequestError(400, "The stock is not valid.");
      const entries = input.entries.map((entry) => ({ color: valid.text(entry?.color, "Color", 100), size: valid.text(entry?.size, "Size", 100), stock: valid.amount(entry?.stock, "Stock", true) }));
      await call("shop_set_stock", { productId: id, entries });
      return this.stock(id);
    },
  };
}
