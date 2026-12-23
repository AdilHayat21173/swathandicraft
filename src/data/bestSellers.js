import { products } from "./products.js";

const selection = [
  { id: 10, name: "Rose Crochet Shoulder Bag", shortName: "Rose Crochet Bag" },
  { id: 13, name: "Bow Crochet Top & Shorts", shortName: "Bow Crochet Set" },
  { id: 14, name: "Scalloped Crochet Top & Shorts", shortName: "Scalloped Crochet Set" },
  { id: 15, name: "Rose Knit Sweater Set" },
  { id: 9, name: "Floral Crochet Tote Bag", shortName: "Floral Crochet Tote" },
  { id: 7 },
  { id: 12, name: "Bow Knit Cardigan Set" },
  { id: 1 },
];

export const bestSellers = selection.map(({ id, ...display }) => {
  const product = products.find((entry) => entry.id === id);
  return { ...product, ...display };
});
