export function blankProduct(id) {
  return { id, name: "", category: "", description: "", sub: "", price: null };
}

export function categoryCollections(category) {
  return category?.collections.flatMap((item) => [item, ...(item.children ?? [])]) ?? [];
}

export function productCollections(category, productId) {
  return categoryCollections(category).filter((item) => item.productIds.includes(productId));
}

export function availableSlug(label, used, fallback) {
  const base = label.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 80).replace(/-$/, "") || fallback;
  let id = base;
  let suffix = 2;
  while (used.includes(id) || id === "all") id = `${base}-${suffix++}`;
  return id;
}

export function mergeProduct(content, { product, subcategory, newSubcategory }, adding) {
  const updated = adding ? { ...product, id: content.nextProductId } : product;
  const products = adding ? [...content.products, updated] : content.products.map((item) => item.id === updated.id ? updated : item);
  if (subcategory === undefined) return { ...content, products, nextProductId: content.nextProductId + Number(adding) };

  function assign(item) {
    const ids = item.productIds.filter((id) => id !== updated.id);
    return { ...item, productIds: item.id === subcategory ? [...ids, updated.id] : ids, children: item.children?.map(assign) };
  }
  const categories = content.categories.map((category) => {
    if (category.id !== updated.category) return category;
    const collections = newSubcategory && subcategory === newSubcategory.id
      ? [...category.collections, newSubcategory] : category.collections;
    return { ...category, collections: collections.map(assign) };
  });
  return { ...content, products, categories, nextProductId: content.nextProductId + Number(adding) };
}

export function removeProducts(content, ids) {
  const selected = new Set(ids);
  function unlink(item) {
    return { ...item, productIds: item.productIds.filter((id) => !selected.has(id)), children: item.children?.map(unlink) };
  }
  return {
    ...content, products: content.products.filter(({ id }) => !selected.has(id)),
    hero: content.hero.filter(({ productId }) => !selected.has(productId)),
    bestSellers: content.bestSellers.filter(({ productId }) => !selected.has(productId)),
    categories: content.categories.map((category) => ({
      ...category, productIds: category.productIds?.filter((id) => !selected.has(id)), collections: category.collections.map(unlink),
    })),
  };
}

export function availability(product) {
  return product.inStock === true ? "available" : product.inStock === false ? "unavailable" : "request";
}

export const availabilityOptions = [
  { id: "available", name: "Available" }, { id: "unavailable", name: "Out of stock" }, { id: "request", name: "On request" },
];
