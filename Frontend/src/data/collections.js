import { products } from "./products.js";

const collectionGroups = {
  girls: [
    { id: "sweaters", label: "Sweaters", productIds: [15, 16, 17, 18, 24] },
    { id: "crochet-bow", label: "Crochet Bow", productIds: [11, 13, 14] },
    { id: "handbags", label: "Handbags", productIds: [9, 10, 44, 45] },
  ],
  handbags: [
    { id: "crochet-totes", label: "Crochet Totes", productIds: [9] },
    { id: "round-bags", label: "Round Bags", productIds: [10] },
  ],
  kitchen: [
    { id: "wall-decor", label: "Wall Decor", productIds: [32, 35] },
    { id: "serving-trays", label: "Serving Trays", productIds: [33, 39] },
    { id: "cup-sets", label: "Cup Sets", productIds: [34, 36] },
    { id: "tissue-boxes", label: "Tissue Boxes", productIds: [37, 38] },
  ],
};

const productsById = new Map(products.map((product) => [product.id, product]));
const productsIn = (category) => products.filter((product) => product.category === category);
const productsWithIds = (...ids) => ids.map((id) => productsById.get(id)).filter(Boolean);

function collection(id, label, items = []) {
  const [cover] = items;
  return { id, label, items, image: cover?.image, video: cover?.video };
}

const girls = {
  ...collection("girls", "Girls", [...productsIn("girls"), ...productsWithIds(18, 21)]),
  children: [
    collection("girls-sweaters", "Sweaters", productsWithIds(15, 16, 17, 18, 24)),
    collection("girls-frocks", "Frocks", productsIn("girls").filter(({ sub }) => sub === "Dresses")),
    collection("girls-shawls", "Shawls"),
    collection("girls-mufflers", "Mufflers"),
    collection("girls-caps", "Caps"),
  ],
};
const boys = {
  ...collection("boys", "Boys", productsIn("boys")),
  children: [
    collection("boys-sweaters", "Sweaters", productsWithIds(28, 29, 30, 31, 51)),
    collection("boys-waistcoats", "Waistcoats"),
    collection("boys-shawls", "Shawls"),
    collection("boys-mufflers", "Mufflers"),
    collection("boys-caps", "Caps", productsWithIds(27, 28)),
  ],
};

export const navigationCollections = {
  men: [
    collection("shawls", "Shawls", productsIn("shawls")),
    collection("sweaters", "Sweaters", productsIn("men").filter(({ sub }) => sub === "Sweaters")),
    collection("mufflers", "Mufflers", productsIn("mufflers")),
  ],
  women: [
    collection("shawls-stoles", "Shawls & Stoles", productsIn("shawls")),
    collection("sweaters-cardigans", "Sweaters & Cardigans", productsIn("pocket-shawls")),
    collection("ponchos", "Ponchos", productsIn("women").filter(({ sub }) => sub === "Ponchos")),
    collection("mufflers", "Mufflers", productsIn("mufflers")),
  ],
  kids: [girls, boys],
  bags: [
    collection("handbags", "Handbags", productsIn("handbags")),
    collection("purses", "Purses", productsIn("purses")),
  ],
  kitchen: [
    collection("cushion-covers", "Cushion Covers"),
    collection("table-covers", "Table Covers"),
    collection("wall-hangings", "Wall Hangings", productsWithIds(32)),
  ],
};

const collectionCovers = {
  girls: { Dresses: 25, Sets: 13 },
};

export function getCollections(category) {
  const ownProducts = productsIn(category.id);
  const navigation = navigationCollections[category.id] ?? [];
  const groups = (collectionGroups[category.id] ?? []).map((group) => ({
    ...group,
    items: group.productIds.map((id) => productsById.get(id)).filter(Boolean),
  })).filter((group) => group.items.length);
  const labels = [...new Set(ownProducts.map((product) => product.sub))];
  const covered = new Set([...navigation, ...groups].flatMap((group) => group.items.map((product) => product.id)));
  const catalogGroups = labels.filter((label) => label !== category.label).flatMap((label) => {
    const items = ownProducts.filter((product) => product.sub === label);
    const representative = items.find((product) => !covered.has(product.id));
    const cover = productsById.get(collectionCovers[category.id]?.[label]) ?? representative;
    return representative ? [{
      id: label.toLowerCase().replaceAll(" ", "-"),
      label,
      image: cover.image,
      video: cover.video,
      items,
    }] : [];
  });
  const subcollections = [
    ...navigation,
    ...groups.map(({ id, label, items }) => collection(id, label, items)),
    ...catalogGroups,
  ];
  const items = [...new Set([...ownProducts, ...subcollections.flatMap((collection) => collection.items)])];

  return [
    { ...category, id: "all", label: `All ${category.label}`, items },
    ...subcollections,
  ];
}
