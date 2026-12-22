import floralVideo from "./Hero/floral-360.webm";
import roseVideo from "./Hero/rose-360.webm";
import shawlVideo from "./Hero/Shawl-360.webm";
import sweaterVideo from "./Hero/Sweater-360.webm";
import floralPoster from "./Hero/floral-front.webp";
import rosePoster from "./Hero/rose-front.webp";
import shawlPoster from "./Hero/shawl-front.webp";
import sweaterPoster from "./Hero/sweater-front.webp";
import { products } from "./products.js";

function turntable(src, poster) {
  return { src, poster, transparent: true };
}

export const featuredProducts = [
  {
    ...products.find((product) => product.id === 9),
    id: "floral",
    color: "Ivory with colorful crochet flowers",
    video: turntable(floralVideo, floralPoster),
  },
  {
    id: "sweater",
    name: "Navy & Beige Crochet Sweater",
    category: "boys",
    color: "Navy and beige",
    price: 3900,
    video: turntable(sweaterVideo, sweaterPoster),
  },
  {
    ...products.find((product) => product.id === 7),
    id: "ivory-shawl",
    color: "Ivory with a multicolored woven border",
    video: turntable(shawlVideo, shawlPoster),
  },
  {
    ...products.find((product) => product.id === 10),
    id: "rose",
    color: "Deep red with pearl handles",
    video: turntable(roseVideo, rosePoster),
  },
];
