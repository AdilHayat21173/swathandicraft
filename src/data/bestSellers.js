import { products } from "./products.js";

const selection = [
  { id: 10, name: "Rose Crochet Shoulder Bag" },
  { id: 13, name: "Bow Crochet Top & Shorts" },
  { id: 14, name: "Scalloped Crochet Top & Shorts" },
  { id: 15, name: "Rose Knit Sweater Set" },
  { id: 9, name: "Floral Crochet Tote Bag" },
  { id: 7 },
  { id: 12, name: "Bow Knit Cardigan Set" },
  { id: 1 },
];

export const bestSellers = selection.map(({ id, name }) => {
  const product = products.find((entry) => entry.id === id);
  return name ? { ...product, name } : product;
});
