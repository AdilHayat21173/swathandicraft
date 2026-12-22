import girlsImage from "./sweater/WhatsApp Image 2026-12-18 at 7.51.50 PM.jpeg";
import boysImage from "./Boy/boy1.jpg";
import shawlsImage from "./Shwl/Brown1.jpeg";
import womenShawlsImage from "./Shwl/White3.jpeg";
import handbagsImage from "./Bag/bag1.jpeg";
import homeDecorImage from "./Home Decor/WhatsApp Image 2026-12-19 at 1.15.22 PM (1).jpeg";
import knitwearImage from "./sweater/WhatsApp Image 2026-12-18 at 7.51.53 PM.jpeg";
import mufflersImage from "./Muffler/images.jpg";
import pocketShawlsImage from "./pocketshwl/img1.png";
import pursesImage from "./purse/img1.png";
import tasbihImage from "./tasbih/Tasbih.png";
import homeDecorVideo from "./Home Decor/WhatsApp Video 2026-12-18 at 7.51.57 PM.mp4";
import { products } from "./products.js";

export const categories = [
  { id: "girls", label: "Girls", image: girlsImage },
  { id: "boys", label: "Boys", image: boysImage },
  { id: "shawls", label: "Shawls", image: shawlsImage },
  { id: "handbags", label: "Handbags", image: handbagsImage },
  { id: "kitchen", label: "Home Decor", image: homeDecorImage, video: { src: homeDecorVideo } },
  { id: "knitwear", label: "Knitwear", image: knitwearImage },
  { id: "mufflers", label: "Mufflers", image: mufflersImage },
  { id: "pocket-shawls", label: "Pocket Shawls", image: pocketShawlsImage },
  { id: "purses", label: "Purses", image: pursesImage },
  { id: "tasbih", label: "Tasbih", image: tasbihImage },
].map((category) => ({
  ...category,
  video: category.video ?? products.find((product) => product.category === category.id && product.image === category.image)?.video,
}));

const categoryById = new Map(categories.map((category) => [category.id, category]));

export const navigationCategories = [
  { id: "men", label: "Men", image: shawlsImage },
  { id: "women", label: "Women", image: womenShawlsImage },
  { id: "kids", label: "Kids", image: categoryById.get("girls").image },
  { ...categoryById.get("handbags"), id: "bags", label: "Bags" },
  categoryById.get("kitchen"),
  categoryById.get("tasbih"),
];

export const catalogCategories = [...navigationCategories, ...categories.filter(
  ({ id }) => id !== "kitchen" && id !== "tasbih"
)];
