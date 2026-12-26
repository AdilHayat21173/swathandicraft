import { RequestError } from "../errors.js";
import { day } from "./validate.js";

const dayLength = 86_400_000;
const pakistanDay = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Karachi", year: "numeric", month: "2-digit", day: "2-digit" });
const addDays = (date, days) => new Date(Date.parse(date) + days * dayLength).toISOString().slice(0, 10);

// Turns the dashboard's choice into whole days in Pakistan time and a chart grouping that fits them.
export function analyticsQuery(query, now = new Date()) {
  const today = pakistanDay.format(now);
  const presets = { today: today, "7d": addDays(today, -6), "30d": addDays(today, -29), year: `${today.slice(0, 4)}-01-01` };
  const range = query.range === "custom" || Object.hasOwn(presets, query.range ?? "") ? query.range : "30d";
  let from = presets[range];
  let to = today;
  if (range === "custom") {
    from = day(query.from);
    to = day(query.to);
    if (!from || !to) throw new RequestError(400, "Choose a start and end date.");
    if (from > to) throw new RequestError(400, "The start date must be before the end date.");
    if (from > today) throw new RequestError(400, "The start date is in the future.");
    if (to > today) to = today;
  }
  const days = (Date.parse(to) - Date.parse(from)) / dayLength + 1;
  const groups = [...(days === 1 ? ["hour"] : []), ...(days <= 366 ? ["day"] : []), "week", "month", "year"];
  const best = days === 1 ? "hour" : days <= 31 ? "day" : days <= 120 ? "week" : days <= 1100 ? "month" : "year";
  return { range, from, to, groups, group: groups.includes(query.group) ? query.group : best };
}

// A product has one category, so its sales are never counted in two.
export function withCategories(products, content) {
  const labels = new Map((content?.categories ?? []).map(({ id, label }) => [id, label]));
  const categoryOf = new Map((content?.products ?? []).map(({ id, category }) => [id, labels.get(category)]));
  const rows = products.map((product) => ({ ...product, category: categoryOf.get(product.productId) ?? "Not in catalog" }));
  const categories = new Map();
  for (const { category, units, revenue } of rows) {
    const entry = categories.get(category) ?? { name: category, units: 0, revenue: 0 };
    categories.set(category, { ...entry, units: entry.units + units, revenue: entry.revenue + revenue });
  }
  return { products: rows, categories: [...categories.values()].sort((a, b) => b.revenue - a.revenue || b.units - a.units) };
}
