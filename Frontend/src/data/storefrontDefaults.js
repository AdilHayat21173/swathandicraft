import { products } from "./products.js";
import { categories, catalogCategories, navigationCategories } from "./categories.js";
import { getCollections, navigationCollections } from "./collections.js";
import { featuredProducts } from "./featuredProducts.js";
import { bestSellers } from "./bestSellers.js";
import { site } from "./site.js";
import { journeySteps, aboutItems } from "./editorialDefaults.js";

function collectionData({ id, label, items, image, video, children }) {
  return { id, label, productIds: [...new Set(items.map((product) => product.id))], image, video, children: children?.map(collectionData) };
}

const featuredCategories = ["shawls", "knitwear", "mufflers", "pocket-shawls", "purses", "tasbih"];
const categoryPosters = {
  shawls: featuredProducts.find(({ id }) => id === "ivory-shawl").video.poster,
  knitwear: featuredProducts.find(({ id }) => id === "sweater").video.poster,
};

export const storefrontDefaults = {
  products,
  nextProductId: Math.max(...products.map(({ id }) => id)) + 1,
  categories: catalogCategories.map((category) => ({
    ...category,
    shopImage: categoryPosters[category.id],
    cutout: Boolean(categoryPosters[category.id]),
    collections: getCollections(category).slice(1).map(collectionData),
    menuCollections: (navigationCollections[category.id] ?? []).map(({ id }) => id),
  })),
  navigation: navigationCategories.map(({ id }) => id),
  shopCategories: [...featuredCategories, ...categories.map(({ id }) => id).filter((id) => !featuredCategories.includes(id))],
  hero: featuredProducts.map(({ id, color, video, image }) => ({ id, color, video, productId: products.find((product) => product.image === image).id })),
  bestSellers: bestSellers.map(({ id, name, shortName }) => {
    const original = products.find((product) => product.id === id);
    return { productId: id, name: name === original.name ? undefined : name, shortName: shortName === original.shortName ? undefined : shortName };
  }),
  site: {
    ...site,
    pageTitle: "Handmade suits, dresses, handbags and sweaters",
    metaDescription: "Swati Handicraft sells handmade boys' suits, girls' dresses, handbags and hand-knit sweaters. Made by hand, shipped to your door.",
    announcement: "Every piece is made by hand.", whatsappLabel: "Order on WhatsApp",
    brandSubtitle: "H A N D M A D E  I N  S W A T", searchPlaceholder: "Search shawls, dresses, bags...",
    homeLabel: "Home", arrivalsLabel: "New Arrivals", offersLabel: "Offers", aboutLabel: "About",
    footerTagline: "Handmade in the Swat Valley.", footerShop: "Shop", footerExplore: "Explore", footerContact: "Contact",
    footerAll: "All Products", footerAbout: "About Us", footerCopyright: "All rights reserved.",
  },
  home: {
    heroTitle: "Handmade in", heroAccent: "the Swat Valley", heroHint: "Select a product for a closer look.",
    heroDescription: "Woven shawls, crochet bags, and knitwear from the Swat Valley.", heroButton: "Shop the collection",
    categoryTitle: "Shop by category", categoryHeadline: "Find your", categoryAccent: "style", collectionTitle: "Shop by collection",
    bestSellersTitle: "Best Sellers", bestSellersButton: "See all products",
    journeyTitle: "From Swat to Your Home", journeySteps,
    aboutTitle: "About Swati Handicraft", aboutIntro: "Our shop brings together handwoven, knitted, and crocheted pieces made by local artisans in the Swat Valley.",
    aboutItems,
  },
  mediaAlt: {},
};
