const rupees = (value) => `Rs. ${value.toLocaleString("en-PK")}`;

// Same rule as the store pages: a category has its own products, products added to it, and those in its subcategories.
function productsInCategory({ products, categories = [] }, id) {
  const listed = ({ productIds = [], collections = [], children = [] }) => [...productIds, ...[...collections, ...children].flatMap(listed)];
  const category = categories.find((entry) => entry.id === id);
  return [...products.filter((product) => product.category === id).map((product) => product.id), ...(category ? listed(category) : [])];
}

// Works out what one valid code takes off these priced lines. The result has an amount, free delivery, or a problem to show.
export function applyDiscount(discount, lines, content) {
  const subtotal = lines.reduce((sum, { unitPrice, quantity }) => sum + unitPrice * quantity, 0);
  if (subtotal < discount.minimumAmount) {
    return { problem: `This code needs an order of ${rupees(discount.minimumAmount)} or more. Add ${rupees(discount.minimumAmount - subtotal)} to use it.` };
  }
  const matcher = (kind, ids) => {
    if (kind === "all") return () => true;
    const matches = kind === "products" ? new Set(ids) : new Set(ids.flatMap((id) => productsInCategory(content, id)).map(String));
    return ({ productId }) => matches.has(String(productId));
  };
  const eligible = matcher(discount.appliesTo, discount.targetIds);
  const eligibleTotal = lines.filter(eligible).reduce((sum, { unitPrice, quantity }) => sum + unitPrice * quantity, 0);
  const notEligible = { problem: "This code does not apply to the products in your cart." };

  if (discount.type === "free_shipping") return lines.some(eligible) ? { amount: 0, freeShipping: true } : notEligible;
  if (discount.type === "buy_x_get_y") {
    const rewarded = discount.getAppliesTo === "same" ? eligible : matcher(discount.getAppliesTo, discount.getIds);
    const units = rewardUnits(lines, eligible, rewarded, discount.buyQuantity, discount.getQuantity);
    const reward = discount.value === 100 ? "free" : `at ${discount.value}% off`;
    if (!units.length) return { problem: `This code is for “buy ${discount.buyQuantity}, get ${discount.getQuantity} ${reward}”. Your cart does not have enough eligible products yet.` };
    return { amount: Math.round((units.reduce((sum, price) => sum + price, 0) * discount.value) / 100) };
  }
  const amount = discount.type === "percentage" ? Math.round((eligibleTotal * discount.value) / 100) : Math.min(discount.value, eligibleTotal);
  return amount > 0 ? { amount } : notEligible;
}

// Prices of the units that get the offer: always the cheapest ones, and never a unit that was needed to qualify.
function rewardUnits(lines, buys, gets, buyQuantity, getQuantity) {
  let onlyBuy = 0;
  let onlyGet = 0;
  let both = 0;
  const candidates = [];
  for (const line of lines) {
    if (gets(line)) candidates.push({ price: line.unitPrice, quantity: line.quantity, shared: buys(line) });
    if (gets(line) && buys(line)) both += line.quantity;
    else if (gets(line)) onlyGet += line.quantity;
    else if (buys(line)) onlyBuy += line.quantity;
  }
  const fits = (sets) => Math.max(0, sets * buyQuantity - onlyBuy) + Math.max(0, sets * getQuantity - onlyGet) <= both;
  let sets = 0;
  while (fits(sets + 1)) sets++;
  let sharedLeft = both - Math.max(0, sets * buyQuantity - onlyBuy);
  const units = [];
  for (const { price, quantity, shared } of candidates.sort((a, b) => a.price - b.price)) {
    const take = Math.min(quantity, sets * getQuantity - units.length, shared ? sharedLeft : Infinity);
    if (shared) sharedLeft -= take;
    for (let index = 0; index < take; index++) units.push(price);
  }
  return units;
}
