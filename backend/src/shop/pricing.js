import { manualMethods } from "./validate.js";

const stockKey = (productId, color, size) => JSON.stringify([productId, color, size]);

// Prices always come from the published catalog. Staff may set one only when the catalog has none.
export function priceItems(content, items, stock, { staff = false } = {}) {
  const products = new Map(content.products.map((product) => [product.id, product]));
  const left = new Map(stock.map((row) => [stockKey(row.productId, row.color, row.size), row.stock]));
  const lines = [];
  const problems = [];
  for (const item of items) {
    const product = products.get(item.id);
    const name = product?.name || `Product ${item.id}`;
    const problem = (code, message) => problems.push({ id: item.id, color: item.color, size: item.size, code, message });
    if (!product) { problem("missing", `${name} is no longer available.`); continue; }

    const colors = product.colors ?? [];
    const color = colors.find((entry) => entry.name === item.color) ?? (colors.length === 1 ? colors[0] : undefined);
    if (colors.length > 1 && !color) { problem("option", `Choose a color for ${name}.`); continue; }
    const sizes = color?.sizes ?? product.sizes ?? [];
    const size = sizes.find((entry) => entry.label === item.size) ?? (sizes.length === 1 ? sizes[0] : undefined);
    if (sizes.length && !size) { problem("option", `Choose a size for ${name}.`); continue; }

    const unitPrice = product.price ?? (staff ? item.price : null);
    if (unitPrice === null || unitPrice === undefined) { problem("price", staff ? `Enter a price for ${name}.` : `Ask us on WhatsApp for the price of ${name}.`); continue; }
    if (!staff && (product.inStock === false || size?.stock === 0)) { problem("stock", `${name} is sold out.`); continue; }

    // Single-color products are tracked without the color, so renaming it keeps the stock.
    const stockColor = colors.length > 1 ? color.name : "";
    const stockSize = size?.label ?? "";
    const key = stockKey(product.id, stockColor, stockSize);
    if (left.has(key)) {
      const available = left.get(key);
      if (available < item.quantity) {
        problem("stock", available <= 0 ? `${name} is sold out.` : `Only ${available} left of ${name}.`);
        if (!staff) continue;
      }
      left.set(key, available - item.quantity);
    }
    lines.push({
      productId: product.id, name, color: color?.name ?? "", size: stockSize, image: color?.images?.[0] ?? product.image ?? null,
      unitPrice, quantity: item.quantity, stockColor, stockSize,
    });
  }
  return { lines, problems, subtotal: lines.reduce((sum, line) => sum + line.unitPrice * line.quantity, 0) };
}

// "Free above" means more than the amount, not exactly the amount.
export function shippingFor(config, payable, hasItems = true) {
  if (!hasItems) return 0;
  return config.freeShippingOver !== null && payable > config.freeShippingOver ? 0 : config.shippingFee;
}

// Transfer methods are offered only once an account number has been entered.
export function availableMethods(payments) {
  return [
    ...(payments.cod?.enabled ? [{ id: "cod" }] : []),
    ...manualMethods.flatMap((id) => {
      const { enabled, ...account } = payments[id] ?? {};
      return enabled && (account.accountNumber || account.iban) ? [{ id, ...account }] : [];
    }),
  ];
}
