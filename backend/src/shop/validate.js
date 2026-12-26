import { RequestError } from "../errors.js";

export const manualMethods = ["bank_transfer", "jazzcash", "easypaisa"];
export const paymentMethods = ["cod", ...manualMethods];

const fail = (message) => { throw new RequestError(400, message); };

export function text(value, label, max, required = false) {
  if (value !== undefined && value !== null && typeof value !== "string") fail(`${label} is not valid.`);
  const result = (value ?? "").trim();
  if (required && !result) fail(`Enter ${label.toLowerCase()}.`);
  if (result.length > max) fail(`${label} is too long.`);
  return result;
}

export function amount(value, label, optional = false) {
  if (optional && (value === null || value === undefined)) return null;
  if (!Number.isSafeInteger(value) || value < 0 || value > 100_000_000) fail(`${label} must be a whole number, 0 or more.`);
  return value;
}

export function uuid(value) {
  if (typeof value !== "string" || !/^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i.test(value)) throw new RequestError(404, "Not found.");
  return value;
}

export function email(value, required = false) {
  const result = text(value, "Your email", 254, required).toLowerCase();
  if (result && !/^[^\s@<>"]+@[^\s@<>"]+\.[^\s@<>".]{2,}$/.test(result)) fail("Enter a valid email address.");
  return result || null;
}

// 0300 1234567, 92300…, and +92 300… all become +923001234567.
export function phone(value, required = false) {
  const input = text(value, "Your phone number", 30, required);
  if (!input) return null;
  let digits = input.replace(/\D/g, "").replace(/^00/, "");
  if (digits.startsWith("0")) digits = `92${digits.slice(1)}`;
  else if (/^3\d{9}$/.test(digits)) digits = `92${digits}`;
  if (/[^\d\s()+.-]/.test(input) || !/^[1-9]\d{9,14}$/.test(digits) || (digits.startsWith("92") && !/^92\d{9,10}$/.test(digits))) fail("Enter a valid phone number.");
  return `+${digits}`;
}

export function address(value, required = false) {
  if (value !== undefined && (typeof value !== "object" || value === null || Array.isArray(value))) fail("The address is not valid.");
  return {
    line: text(value?.line, "Your address", 300, required),
    city: text(value?.city, "Your city", 100, required),
    province: text(value?.province, "Province", 100),
    postalCode: text(value?.postalCode, "Postal code", 20),
  };
}

export function items(value) {
  if (!Array.isArray(value) || value.length > 50) fail("The cart is not valid.");
  return value.map((item) => {
    if (!Number.isSafeInteger(item?.id) || !Number.isSafeInteger(item.quantity) || item.quantity < 1 || item.quantity > 99) fail("Choose a quantity from 1 to 99.");
    return { id: item.id, quantity: item.quantity, color: text(item.color, "Color", 100), size: text(item.size, "Size", 100), price: amount(item.price, "Price", true) };
  });
}

export function paymentMethod(value, allowed) {
  if (!allowed.includes(value)) fail("Choose a payment method.");
  return value;
}

export function settings(input) {
  const payments = { cod: { enabled: input.payments?.cod?.enabled === true } };
  for (const method of manualMethods) {
    const value = input.payments?.[method];
    payments[method] = {
      enabled: value?.enabled === true,
      accountName: text(value?.accountName, "Account name", 100),
      accountNumber: text(value?.accountNumber, "Account number", 60),
      ...(method === "bank_transfer" && { bankName: text(value?.bankName, "Bank name", 100), iban: text(value?.iban, "IBAN", 40) }),
      instructions: text(value?.instructions, "Instructions", 500),
    };
  }
  return { shippingFee: amount(input.shippingFee, "Shipping fee"), freeShippingOver: amount(input.freeShippingOver, "Free shipping amount", true), payments };
}

// Any text is accepted here; one that matches no discount gets a clear message instead of an error page.
export const discountCode = (value) => typeof value === "string" ? value.trim().toUpperCase().slice(0, 41) : "";

function moment(value, label) {
  const time = typeof value === "string" ? Date.parse(value) : NaN;
  if (Number.isNaN(time) || time < Date.UTC(2020, 0) || time > Date.UTC(2100, 0)) fail(`${label} is not valid.`);
  return new Date(time).toISOString();
}

function between(value, label, min, max) {
  if (!Number.isSafeInteger(value) || value < min || value > max) fail(`${label} must be a whole number from ${min.toLocaleString("en")} to ${max.toLocaleString("en")}.`);
  return value;
}

export function discount(input) {
  const code = discountCode(input.code);
  if (!/^[A-Z0-9_-]{3,40}$/.test(code)) fail("Use 3 to 40 letters, numbers, dashes or underscores for the code.");
  const type = oneOf(input.type, ["percentage", "fixed", "buy_x_get_y", "free_shipping"]) ?? fail("Choose a discount type.");
  const offer = type === "buy_x_get_y";
  const targets = (kind, ids, label) => {
    if (!["products", "categories"].includes(kind)) return [];
    if (!Array.isArray(ids) || !ids.length || ids.length > 500 || ids.some((id) => typeof id !== "string" || !id || id.length > 100)) fail(`Choose at least one ${kind === "products" ? "product" : "category"} ${label}.`);
    return [...new Set(ids)];
  };
  const appliesTo = oneOf(input.appliesTo, ["products", "categories"]) ?? "all";
  const getAppliesTo = offer ? oneOf(input.getAppliesTo, ["products", "categories"]) ?? "same" : "same";
  const startsAt = input.startsAt ? moment(input.startsAt, "The start date") : new Date().toISOString();
  const endsAt = input.endsAt ? moment(input.endsAt, "The expiration date") : null;
  if (endsAt && endsAt <= startsAt) fail("The expiration date must be after the start date.");
  return {
    code, type, appliesTo, getAppliesTo, startsAt, endsAt,
    value: type === "free_shipping" ? 0 : type === "fixed" ? between(input.value, "The amount", 1, 100_000_000) : between(input.value, "The percentage", 1, 100),
    buyQuantity: offer ? between(input.buyQuantity, "The quantity to buy", 1, 99) : null,
    getQuantity: offer ? between(input.getQuantity, "The quantity to get", 1, 99) : null,
    targetIds: targets(appliesTo, input.targetIds, "for this discount"), getIds: targets(getAppliesTo, input.getIds, "the customer gets"),
    minimumAmount: amount(input.minimumAmount ?? 0, "The minimum order"),
    usageLimit: input.usageLimit === null || input.usageLimit === undefined ? null : between(input.usageLimit, "The usage limit", 1, 1_000_000),
    oncePerCustomer: input.oncePerCustomer === true, active: input.active !== false,
  };
}

export function discountQuery(query) {
  const { limit, offset, search, from, to } = listQuery(query);
  return {
    limit, offset, search, from, to, type: oneOf(query.type, ["percentage", "fixed", "buy_x_get_y", "free_shipping"]),
    status: oneOf(query.status, ["active", "scheduled", "expired", "used_up", "inactive"]),
  };
}

const oneOf = (value, options) => options.includes(value) ? value : null;
export const day = (value) => typeof value === "string" && /^20\d\d-\d\d-\d\d$/.test(value) && new Date(`${value}T00:00:00Z`).toJSON()?.startsWith(value) ? value : null;

export function listQuery(query) {
  const limit = 20;
  const page = Math.min(Math.max(Number.parseInt(query.page, 10) || 1, 1), 10_000);
  return {
    limit, offset: (page - 1) * limit, search: typeof query.search === "string" ? query.search.trim().slice(0, 100) : "",
    from: day(query.from), to: day(query.to),
    payment: oneOf(query.payment, ["pending", "paid", "refunded"]), method: oneOf(query.method, paymentMethods),
    fulfillment: oneOf(query.fulfillment, ["unfulfilled", "shipped", "delivered", "cancelled"]),
    status: oneOf(query.status, ["open", "converted", "not_contacted", "contacted", "recovered", "all"]) ?? "open",
  };
}

export function customerQuery(query) {
  const { limit, offset, search, from, to } = listQuery(query);
  return {
    limit, offset, search, from, to,
    type: oneOf(query.type, ["registered", "guest"]), orders: oneOf(query.orders, ["none", "one", "returning"]),
    sort: oneOf(query.sort, ["last_order_asc", "spent_desc", "spent_asc", "orders_desc", "orders_asc", "name_asc", "name_desc", "created_desc"]),
  };
}
