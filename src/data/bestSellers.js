import { featuredProducts } from "./featuredProducts.js";
import { products } from "./products.js";

const selection = [
  { id: 10, name: "Rose Crochet Shoulder Bag", cutout: "rose" },
  { id: 13, name: "Bow Crochet Top & Shorts", cutout: "bow-set" },
  { id: 14, name: "Scalloped Crochet Top & Shorts", cutout: "scalloped-set" },
  { id: 15, name: "Rose Knit Sweater Set", cutout: "rose-knit" },
  { id: 9, name: "Floral Crochet Tote Bag", cutout: "floral" },
  { id: 7, name: "Ivory Shawl with Woven Border", cutout: "ivory-shawl" },
  { id: 12, name: "Bow Knit Cardigan Set", cutout: "cardigan" },
];

export const bestSellers = selection.map(({ id, name, cutout }) => {
  const product = products.find((entry) => entry.id === id);
  const featured = featuredProducts.find((entry) => entry.id === cutout);

  return {
    ...product,
    name,
    front: featured?.video.poster ?? product.image,
    photoClass: `best-sellers__cutout--${cutout}`,
  };
});
