export function prepareCatalog(content, mediaUrls) {
  const file = (path) => path ? (mediaUrls ? mediaUrls[path] : path) : undefined;
  const gallery = (paths) => paths?.map(file).filter(Boolean);
  const video = (value) => {
    const src = file(value?.src);
    return src ? { ...value, src, poster: file(value.poster) } : undefined;
  };
  const products = content.products.map((item) => ({
    ...item, shortName: item.shortName || undefined, sizeGuide: item.sizeGuide || undefined,
    image: file(item.image), images: gallery(item.images), video: video(item.video),
    colors: item.colors?.map((color) => ({ ...color, images: gallery(color.images) })),
  }));
  const byProduct = new Map(products.map((product) => [product.id, product]));
  const categories = content.categories.map((item) => ({ ...item, image: file(item.image), video: video(item.video) }));
  const byCategory = new Map(categories.map((category) => [category.id, category]));
  const byShopCategory = (id) => {
    const category = byCategory.get(id);
    return category && { ...category, href: `/category/${id}`, image: file(category.shopImage) ?? category.image };
  };
  function resolveCollection(collection) {
    const items = collection.productIds.map((id) => byProduct.get(id)).filter(Boolean);
    return {
      ...collection, items, image: file(collection.image) ?? items[0]?.image,
      video: video(collection.video) ?? items[0]?.video, children: collection.children?.map(resolveCollection),
    };
  }
  const collectionsByCategory = new Map(categories.map((category) => [category.id, category.collections.map(resolveCollection)]));
  function getCollections(category) {
    const collections = collectionsByCategory.get(category.id);
    const own = products.filter((product) => product.category === category.id);
    const added = (category.productIds ?? []).map((id) => byProduct.get(id)).filter(Boolean);
    const items = [...new Set([...own, ...added, ...collections.flatMap((item) => item.items)])];
    return [{ ...category, id: "all", label: `All ${category.label}`, items, cutout: false }, ...collections];
  }
  const navigationCollections = Object.fromEntries(categories.map((category) => [category.id, category.menuCollections
    .map((id) => collectionsByCategory.get(category.id).find((collection) => collection.id === id)).filter(Boolean)]));
  const featuredProducts = content.hero.flatMap(({ productId, ...item }) => {
    const product = byProduct.get(productId);
    return product ? [{ ...product, ...item, image: file(item.image) ?? product.image, video: video(item.video) ?? product.video }] : [];
  });
  const altText = new Map(Object.entries(content.mediaAlt).map(([path, alt]) => [file(path), alt]).filter(([path]) => path));

  return {
    products, catalogCategories: categories, navigationCollections, getCollections, featuredProducts,
    altFor: (src, fallback) => altText.get(src) || fallback,
    navigationCategories: content.navigation.map((id) => byCategory.get(id)).filter(Boolean),
    shopCategories: content.shopCategories.map(byShopCategory).filter(Boolean),
    bestSellers: content.bestSellers.flatMap((item) => {
      const product = byProduct.get(item.productId);
      return product ? [{ ...product, name: item.name || product.name, shortName: item.shortName || product.shortName }] : [];
    }),
    site: content.site,
    home: { ...content.home, journeySteps: content.home.journeySteps.map((item) => ({ ...item, image: file(item.image), video: video(item.video) })) },
  };
}
