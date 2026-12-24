export const mediaTypes = {
  jpg: "image/jpeg", png: "image/png", webp: "image/webp", avif: "image/avif", mp4: "video/mp4", webm: "video/webm",
};

export function mediaLocation(path) {
  const match = /^(images|videos)\/([0-9a-f-]{36,64}\.(jpg|png|webp|avif|mp4|webm))$/.exec(path);
  if (!match || !mediaTypes[match[3]].startsWith(match[1] === "images" ? "image/" : "video/")) return null;
  return { bucket: `storefront-${match[1]}`, name: match[2], type: mediaTypes[match[3]] };
}

export function matchesMediaType(bytes, type) {
  const ascii = new TextDecoder("latin1").decode(bytes);
  switch (type) {
    case "image/jpeg": return bytes[0] === 255 && bytes[1] === 216 && bytes[2] === 255;
    case "image/png": return bytes[0] === 137 && ascii.slice(1, 4) === "PNG";
    case "image/webp": return ascii.startsWith("RIFF") && ascii.slice(8, 12) === "WEBP";
    case "image/avif": return ascii.slice(4, 8) === "ftyp" && /avif|avis/.test(ascii.slice(8, 64));
    case "video/mp4": return ascii.slice(4, 8) === "ftyp" && !/avif|avis/.test(ascii.slice(8, 64));
    case "video/webm": return bytes[0] === 26 && bytes[1] === 69 && bytes[2] === 223 && bytes[3] === 163 && ascii.includes("webm");
    default: return false;
  }
}

export function mapMedia(content, resolve) {
  const video = (value) => value && { ...value, src: resolve(value.src, "videos"), poster: resolve(value.poster, "images") };
  const image = (value) => resolve(value, "images");
  const gallery = (values) => values?.map(image);
  const collection = (item) => ({ ...item, image: image(item.image), video: video(item.video), children: item.children?.map(collection) });
  return {
    ...content,
    products: content.products.map((item) => ({
      ...item, image: image(item.image), images: gallery(item.images), video: video(item.video),
      colors: item.colors?.map((color) => ({ ...color, images: gallery(color.images) })),
    })),
    categories: content.categories.map((item) => ({
      ...item, image: image(item.image), shopImage: image(item.shopImage), video: video(item.video), collections: item.collections.map(collection),
    })),
    hero: content.hero.map((item) => ({ ...item, image: image(item.image), video: video(item.video) })),
    home: { ...content.home, journeySteps: content.home.journeySteps.map((item) => ({ ...item, image: image(item.image), video: video(item.video) })) },
  };
}

function check(condition, message) {
  if (!condition) throw new Error(message);
}

const list = (value) => Array.isArray(value) && value.length <= 1000;
const object = (value) => value && typeof value === "object" && !Array.isArray(value);
const text = (value) => typeof value === "string" && value.length <= 8000;
const title = (value) => text(value) && value.trim().length > 0;
const optional = (value, test) => value === undefined || test(value);
const slug = (value) => typeof value === "string" && /^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value) && value.length <= 100;
const number = (value) => Number.isSafeInteger(value) && value >= 0;
const unique = (values) => values.length === new Set(values).size;
const hex = (value) => typeof value === "string" && /^#[0-9a-f]{6}$/i.test(value);
const url = (value) => text(value) && /^https?:\/\//i.test(value) && URL.canParse(value);
const validVideo = (value) => object(value) && typeof value.src === "string" && optional(value.poster, text) && optional(value.transparent, (flag) => typeof flag === "boolean");

function validateSizes(sizes, label) {
  if (sizes === undefined) return;
  check(list(sizes) && sizes.every((item) => object(item) && title(item.label) && optional(item.stock, number))
    && unique(sizes.map(({ label }) => label)), `${label} has invalid or duplicate sizes.`);
}

const siteText = ["name", "domain", "phone", "whatsapp", "email", "instagram", "facebook", "location", "pageTitle", "metaDescription", "announcement", "whatsappLabel",
  "brandSubtitle", "searchPlaceholder", "homeLabel", "arrivalsLabel", "offersLabel", "aboutLabel", "footerTagline", "footerShop", "footerExplore",
  "footerContact", "footerAll", "footerAbout", "footerCopyright"];
const homeText = ["heroTitle", "heroAccent", "heroHint", "heroDescription", "heroButton", "categoryTitle", "categoryHeadline", "categoryAccent",
  "collectionTitle", "bestSellersTitle", "bestSellersButton", "journeyTitle", "aboutTitle", "aboutIntro"];

export function validateContent(content, publishing = false) {
  check(object(content) && ["products", "categories", "navigation", "shopCategories", "hero", "bestSellers"].every((key) => list(content[key])), "Invalid catalog data.");
  check(object(content.site) && siteText.every((key) => text(content.site[key])), "Invalid store settings.");
  check(object(content.home) && homeText.every((key) => text(content.home[key])) && list(content.home.journeySteps) && list(content.home.aboutItems), "Invalid homepage content.");
  check(object(content.mediaAlt) && Object.entries(content.mediaAlt).every(([path, value]) => mediaLocation(path)?.bucket === "storefront-images" && text(value)), "Invalid image alt text.");
  check([content.site.instagram, content.site.facebook].every((value) => !value || url(value)), "Social links must start with http:// or https://.");
  if (publishing) {
    check(title(content.site.name) && /^[1-9]\d{6,14}$/.test(content.site.whatsapp), "Enter a store name and a WhatsApp number with its country code.");
  }

  const productIds = new Set();
  for (const product of content.products) {
    check(object(product) && number(product.id) && product.id > 0 && !productIds.has(product.id), "Product IDs must be unique positive numbers.");
    productIds.add(product.id);
    const label = `Product ${product.id}`;
    check(text(product.name) && text(product.description) && text(product.sub) && optional(product.shortName, text) && optional(product.tag, text)
      && optional(product.sizeGuide, (value) => value === "" || url(value)), `${label} has invalid text or sizing link.`);
    check(product.price === null || number(product.price), `${label} needs a valid PKR price or price on request.`);
    check(optional(product.inStock, (value) => value === null || typeof value === "boolean"), `${label} has invalid availability.`);
    check(optional(product.images, (values) => list(values) && values.every(title)) && optional(product.video, validVideo), `${label} has invalid gallery media.`);
    check(optional(product.colors, (values) => list(values) && values.every((value) => object(value) && title(value.name) && hex(value.swatch)
      && optional(value.images, (images) => list(images) && images.every(title))) && unique(values.map(({ name }) => name))), `${label} has invalid or duplicate colors.`);
    validateSizes(product.sizes, label);
    product.colors?.forEach((color) => validateSizes(color.sizes, `${label} (${color.name})`));
    if (publishing) check(title(product.name) && title(product.image), `${label} needs a name and a main photo.`);
  }
  check(number(content.nextProductId) && content.nextProductId > Math.max(0, ...productIds), "The next product ID must be greater than all existing IDs.");

  const categoryIds = new Set();
  for (const category of content.categories) {
    check(object(category) && slug(category.id) && !categoryIds.has(category.id) && title(category.label) && list(category.collections)
      && list(category.menuCollections) && optional(category.description, text) && optional(category.video, validVideo), "Categories need unique URLs, names, and valid collections.");
    categoryIds.add(category.id);
    check(optional(category.productIds, (ids) => list(ids) && unique(ids) && ids.every((id) => productIds.has(id))), `Category ${category.label} has a missing or duplicate product.`);
    const collectionIds = new Set();
    function checkCollection(collection, canNest) {
      check(object(collection) && slug(collection.id) && collection.id !== "all" && !collectionIds.has(collection.id) && title(collection.label)
        && list(collection.productIds) && unique(collection.productIds) && collection.productIds.every((id) => productIds.has(id))
        && optional(collection.video, validVideo), `Category ${category.label} has an invalid collection or missing product.`);
      collectionIds.add(collection.id);
      if (collection.children !== undefined) {
        check(canNest && list(collection.children), `Category ${category.label} supports one level of subcollections.`);
        collection.children.forEach((child) => checkCollection(child, false));
      }
    }
    category.collections.forEach((collection) => checkCollection(collection, true));
    check(unique(category.menuCollections) && category.menuCollections.every((id) => category.collections.some((item) => item.id === id)), `Category ${category.label} has a missing menu collection.`);
  }
  check(content.products.every((product) => categoryIds.has(product.category) || (!publishing && product.category === "")), "A product is assigned to a missing category.");
  for (const key of ["navigation", "shopCategories"]) {
    check(unique(content[key]) && content[key].every((id) => categoryIds.has(id)), "A category in the menu or homepage is missing or duplicated.");
  }
  check(content.hero.every((item) => object(item) && slug(item.id) && productIds.has(item.productId) && optional(item.color, text) && optional(item.video, validVideo))
    && unique(content.hero.map(({ id }) => id)), "Featured products need unique entries and existing products.");
  check(content.bestSellers.every((item) => object(item) && productIds.has(item.productId) && optional(item.name, text) && optional(item.shortName, text))
    && unique(content.bestSellers.map(({ productId }) => productId)), "Best sellers need unique, existing products.");
  check(content.home.journeySteps.every((item) => object(item) && text(item.title) && text(item.description) && optional(item.alt, text)
    && hex(item.bg) && hex(item.color) && optional(item.video, validVideo)), "Invalid craftsmanship section.");
  check(content.home.aboutItems.every((item) => object(item) && text(item.title) && text(item.text)), "Invalid About section.");

  const paths = new Set();
  mapMedia(content, (path, type) => {
    if (path === undefined || path === "") return;
    check(typeof path === "string" && mediaLocation(path)?.bucket === `storefront-${type}`, "Choose a valid file from the media library.");
    paths.add(path);
  });
  return [...paths];
}
