import { site } from "../data/site.js";
import mintBowDress from "../data/sweater/WhatsApp Image 2026-12-18 at 7.51.33 PM.jpeg";
import redRoseBabyDressSet from "../data/sweater/WhatsApp Image 2026-12-18 at 7.51.42 PM.jpeg";
import pinkCrochetCardiganSet from "../data/sweater/WhatsApp Image 2026-12-18 at 7.51.48 PM.jpeg";
import flowerHandbag from "../data/Bag/bag1.jpeg";
import brownShawl from "../data/Shwl/Brown1.jpeg";

const pics = [
  mintBowDress,
  redRoseBabyDressSet,
  pinkCrochetCardiganSet,
  flowerHandbag,
  brownShawl,
];

export default function Gallery() {
  return (
    <section className="section container" aria-labelledby="gal-title">
      <div className="section__head">
        <h2 id="gal-title" className="section__title">From our workshop</h2>
        <a className="link-btn" href={site.instagram} target="_blank" rel="noreferrer">Follow us on Instagram</a>
      </div>
      <div className="gallery">
        {pics.map((src, i) => <img key={i} src={src} alt="" loading="lazy" decoding="async" />)}
      </div>
    </section>
  );
}
