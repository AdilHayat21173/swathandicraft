import brownShawl from "./Shwl/Brown1.jpeg";
import classicBrownShawl from "./Shwl/Brown2.jpeg";
import redShawl from "./Shwl/Red1.jpeg";
import maroonShawl from "./Shwl/Red2.jpeg";
import greyShawl from "./Shwl/WhatsApp Image 2026-12-18 at 7.51.17 PM.jpeg";
import whiteShawl from "./Shwl/White1.jpeg";
import offWhiteShawl from "./Shwl/White2.jpeg";
import ivoryShawl from "./Shwl/White3.jpeg";

import flowerHandbag from "./Bag/bag1.jpeg";
import roseHandbag from "./Bag/bag2.jpeg";

import mintBowDress from "./sweater/WhatsApp Image 2026-12-18 at 7.51.33 PM.jpeg";
import bowEmbroideredFrock from "./sweater/WhatsApp Image 2026-12-18 at 7.51.38 PM.jpeg";
import pinkCrochetDressSet from "./sweater/WhatsApp Image 2026-12-18 at 7.51.39 PM.jpeg";
import pinkCrochetPartySet from "./sweater/WhatsApp Image 2026-12-18 at 7.51.40 PM.jpeg";
import redFloralBabyDress from "./sweater/WhatsApp Image 2026-12-18 at 7.51.41 PM.jpeg";
import redRoseBabyDressSet from "./sweater/WhatsApp Image 2026-12-18 at 7.51.42 PM.jpeg";
import floralRedCottonDress from "./sweater/WhatsApp Image 2026-12-18 at 7.51.44 PM.jpeg";
import pinkCrochetCardiganSet from "./sweater/WhatsApp Image 2026-12-18 at 7.51.48 PM.jpeg";
import greenDotCottonDress from "./sweater/WhatsApp Image 2026-12-18 at 7.51.49 PM.jpeg";
import purpleRibbonDress from "./sweater/WhatsApp Image 2026-12-18 at 7.51.50 PM.jpeg";
import handKnitWinterDressSet from "./sweater/WhatsApp Image 2026-12-18 at 7.51.53 PM.jpeg";
import pinkLaceCrochetSet from "./sweater/WhatsApp Image 2026-12-18 at 7.51.54 PM (1).jpeg";
import greenFloralBabyDress from "./sweater/WhatsApp Image 2026-12-18 at 7.51.54 PM (2).jpeg";
import embroideredWinterDressSet from "./sweater/WhatsApp Image 2026-12-18 at 7.51.54 PM.jpeg";
import redRosePartyDress from "./sweater/WhatsApp Image 2026-12-18 at 7.51.55 PM (1).jpeg";
import greenDaisyCottonDress from "./sweater/WhatsApp Image 2026-12-18 at 7.51.55 PM (2).jpeg";

import wallMirrors from "./Home Decor/WhatsApp Image 2026-12-19 at 1.15.21 PM.jpeg";
import paintedTrays from "./Home Decor/WhatsApp Image 2026-12-19 at 1.15.22 PM (1).jpeg";
import redCupSet from "./Home Decor/WhatsApp Image 2026-12-19 at 1.15.22 PM.jpeg";
import wallShelf from "./Home Decor/WhatsApp Image 2026-12-19 at 1.15.23 PM.jpeg";
import blackCupSet from "./Home Decor/WhatsApp Image 2026-12-19 at 1.15.24 PM (1).jpeg";
import carvedTissueBox from "./Home Decor/WhatsApp Image 2026-12-19 at 1.15.24 PM.jpeg";
import paintedTissueBox from "./Home Decor/WhatsApp Image 2026-12-19 at 1.16.00 PM.jpeg";
import compartmentTray from "./Home Decor/WhatsApp Image 2026-12-19 at 1.16.01 PM.jpeg";

import tealCardiganSet from "./Boy/boy1.jpg";
import blueSweaterSet from "./Boy/boy2.jpg";
import bearSweater from "./Boy/boy3.jpg";
import navyBabySet from "./Boy/boy4 (1).png";
import redBabySet from "./Boy/boy4 (2).png";

import creamVNeckSweater from "./Mensweater.webp";
import greyPatternedSweater from "./Mensweater2.webp";
import tanCableKnitPoncho from "./pounches1.avif";
import taupeCowlNeckPoncho from "./pounches2.avif";

import oliveMuffler from "./Muffler/images.jpg";
import mintMuffler from "./Muffler/muffler2.jpg";
import redPocketShawl from "./pocketshwl/img1.jpg";
import sunflowerPocketShawl from "./pocketshwl/img1.png";
import pearlBowPurses from "./purse/img1.png";
import redBowPurse from "./purse/img2.png";
import tasbihImage from "./tasbih/Tasbih.png";
import tasbihVideo from "./Home Decor/WhatsApp Video 2026-12-18 at 7.51.56 PM (1).mp4";

const placeholderPrice = 2500;

export const products = [
  { id: 1, category: "shawls", sub: "Shawls", name: "Embroidered Traditional Shawl", shortName: "Traditional Shawl", price: 4500, image: brownShawl, tag: "Best seller" },
  { id: 2, category: "shawls", sub: "Shawls", name: "Red Check Wool Shawl", price: 4200, image: redShawl },
  { id: 3, category: "shawls", sub: "Shawls", name: "Grey Floral Border Shawl", shortName: "Grey Floral Shawl", price: 4300, image: greyShawl, tag: "New" },
  { id: 4, category: "shawls", sub: "Shawls", name: "Maroon Embroidered Shawl", shortName: "Maroon Shawl", price: 4700, image: maroonShawl },
  { id: 5, category: "shawls", sub: "Shawls", name: "Classic Brown Shawl", price: 4000, image: classicBrownShawl },
  { id: 6, category: "shawls", sub: "Shawls", name: "White Embroidered Shawl", shortName: "White Shawl", price: 2200, image: whiteShawl },
  { id: 7, category: "shawls", sub: "Shawls", name: "Ivory Shawl with Woven Border", shortName: "Ivory Woven Shawl", price: 2400, image: ivoryShawl },
  { id: 8, category: "shawls", sub: "Shawls", name: "Off-White Shawl with Woven Border", shortName: "Off-White Shawl", price: 2300, image: offWhiteShawl },
  { id: 9, category: "handbags", sub: "Handbags", name: "Flower Decoration Handbag", shortName: "Floral Handbag", price: 3200, image: flowerHandbag, tag: "New" },
  { id: 10, category: "handbags", sub: "Handbags", name: "Red Rose Round Bag", price: 3500, image: roseHandbag, tag: "Best seller" },
  { id: 11, category: "girls", sub: "Dresses", name: "Mint Bow Party Dress", price: 4200, image: mintBowDress },
  { id: 12, category: "girls", sub: "Dresses", name: "Bow Embroidered Frock", price: 3800, image: bowEmbroideredFrock, tag: "New" },
  { id: 13, category: "girls", sub: "Sets", name: "Pink Crochet Dress Set", price: 3900, image: pinkCrochetDressSet },
  { id: 14, category: "girls", sub: "Sets", name: "Pink Crochet Party Set", price: 4100, image: pinkCrochetPartySet },
  { id: 15, category: "girls", sub: "Dresses", name: "Red Floral Baby Dress", price: 3600, image: redFloralBabyDress },
  { id: 16, category: "girls", sub: "Sets", name: "Red Rose Baby Dress Set", price: 4400, image: redRoseBabyDressSet },
  { id: 17, category: "girls", sub: "Dresses", name: "Floral Red Cotton Dress", price: 3700, image: floralRedCottonDress },
  { id: 18, category: "knitwear", sub: "Cardigans", name: "Pink Crochet Cardigan Set", shortName: "Pink Cardigan Set", price: 5200, image: pinkCrochetCardiganSet, tag: "Best seller" },
  { id: 19, category: "girls", sub: "Dresses", name: "Green Dot Cotton Dress", price: 4000, image: greenDotCottonDress },
  { id: 20, category: "girls", sub: "Sets", name: "Purple Ribbon Party Set", price: 4600, image: purpleRibbonDress },
  { id: 21, category: "knitwear", sub: "Sets", name: "Hand Knit Winter Dress Set", shortName: "Knit Winter Dress Set", price: 5500, image: handKnitWinterDressSet },
  { id: 22, category: "girls", sub: "Sets", name: "Pink Lace Crochet Set", price: 4300, image: pinkLaceCrochetSet },
  { id: 23, category: "girls", sub: "Dresses", name: "Green Floral Baby Dress", price: 3900, image: greenFloralBabyDress },
  { id: 24, category: "girls", sub: "Sets", name: "Embroidered Winter Dress Set", shortName: "Winter Dress Set", price: 4800, image: embroideredWinterDressSet },
  { id: 25, category: "girls", sub: "Dresses", name: "Red Rose Party Dress", price: 4200, image: redRosePartyDress },
  { id: 26, category: "girls", sub: "Dresses", name: "Green Daisy Cotton Dress", price: 4000, image: greenDaisyCottonDress },
  { id: 27, category: "boys", sub: "Sets", name: "Teal Knit Cardigan and Hat", shortName: "Teal Cardigan Set", price: placeholderPrice, image: tealCardiganSet },
  { id: 28, category: "boys", sub: "Sets", name: "Blue Knit Sweater and Hat", shortName: "Blue Sweater Set", price: placeholderPrice, image: blueSweaterSet },
  { id: 29, category: "boys", sub: "Sweaters", name: "Navy Bear Knit Sweater", price: placeholderPrice, image: bearSweater },
  { id: 30, category: "boys", sub: "Sets", name: "Navy and Cream Knit Baby Set", shortName: "Navy Knit Baby Set", price: placeholderPrice, image: navyBabySet },
  { id: 31, category: "boys", sub: "Sets", name: "Red and White Knit Baby Set", shortName: "Red Knit Baby Set", price: placeholderPrice, image: redBabySet },
  { id: 32, category: "kitchen", sub: "Home Decor", name: "Decorative Wall Mirrors", price: placeholderPrice, image: wallMirrors },
  { id: 33, category: "kitchen", sub: "Home Decor", name: "Painted Wooden Serving Trays", shortName: "Painted Serving Trays", price: placeholderPrice, image: paintedTrays },
  { id: 34, category: "kitchen", sub: "Home Decor", name: "Red Painted Cup Set", price: placeholderPrice, image: redCupSet },
  { id: 35, category: "kitchen", sub: "Home Decor", name: "Painted Wooden Wall Shelf", shortName: "Painted Wall Shelf", price: placeholderPrice, image: wallShelf },
  { id: 36, category: "kitchen", sub: "Home Decor", name: "Black Painted Jug and Cup Set", shortName: "Black Jug & Cup Set", price: placeholderPrice, image: blackCupSet },
  { id: 37, category: "kitchen", sub: "Home Decor", name: "Carved Wooden Tissue Box", shortName: "Carved Tissue Box", price: placeholderPrice, image: carvedTissueBox },
  { id: 38, category: "kitchen", sub: "Home Decor", name: "Painted Wooden Tissue Box", shortName: "Painted Tissue Box", price: placeholderPrice, image: paintedTissueBox },
  { id: 39, category: "kitchen", sub: "Home Decor", name: "Painted Wooden Compartment Tray", shortName: "Painted Divided Tray", price: placeholderPrice, image: compartmentTray },
  { id: 40, category: "mufflers", sub: "Mufflers", name: "Olive Woven Border Muffler", shortName: "Olive Woven Muffler", price: placeholderPrice, image: oliveMuffler },
  { id: 41, category: "mufflers", sub: "Mufflers", name: "Mint and Ivory Fringed Muffler", shortName: "Mint Fringe Muffler", price: placeholderPrice, image: mintMuffler },
  { id: 42, category: "pocket-shawls", sub: "Pocket Shawls", name: "Red Crochet Pocket Shawl", shortName: "Red Pocket Shawl", price: placeholderPrice, image: redPocketShawl },
  { id: 43, category: "pocket-shawls", sub: "Pocket Shawls", name: "Sunflower Crochet Pocket Shawl", shortName: "Sunflower Shawl", price: placeholderPrice, image: sunflowerPocketShawl },
  { id: 44, category: "purses", sub: "Purses", name: "Pink and Ivory Pearl-Handle Crochet Purses", shortName: "Pearl-Handle Purses", price: placeholderPrice, image: pearlBowPurses },
  { id: 45, category: "purses", sub: "Purses", name: "Black Crochet Purse with Red Bow", shortName: "Red Bow Purse", price: placeholderPrice, image: redBowPurse },
  { id: 46, category: "tasbih", sub: "Prayer Beads", name: "Tasbih Prayer Beads", price: placeholderPrice, image: tasbihImage, video: { src: tasbihVideo } },
  { id: 47, category: "men", sub: "Sweaters", name: "Cream Patterned V-Neck Sweater", shortName: "Cream V-Neck Sweater", price: placeholderPrice, image: creamVNeckSweater },
  { id: 48, category: "men", sub: "Sweaters", name: "Grey Diamond Crewneck Sweater", shortName: "Grey Diamond Sweater", price: placeholderPrice, image: greyPatternedSweater },
  { id: 49, category: "women", sub: "Ponchos", name: "Tan Cable-Knit Poncho", price: placeholderPrice, image: tanCableKnitPoncho },
  { id: 50, category: "women", sub: "Ponchos", name: "Taupe Cowl-Neck Poncho", price: placeholderPrice, image: taupeCowlNeckPoncho },
];
