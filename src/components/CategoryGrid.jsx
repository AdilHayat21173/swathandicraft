import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { categories } from "../data/categories.js";
import Carousel from "./Carousel.jsx";
import Icon from "./Icon.jsx";
import ProductVideo from "./ProductVideo.jsx";
import shawlPhoto from "../data/Hero/shawl-front.webp";
import sweaterPhoto from "../data/Hero/sweater-front.webp";
import "../styles/shop-categories.css";

const categoryCutouts = { shawls: shawlPhoto, knitwear: sweaterPhoto };
const featuredCategories = new Set(["shawls", "knitwear", "mufflers", "pocket-shawls", "purses", "tasbih"]);
const shopCategories = [
  ...categories.filter(({ id }) => featuredCategories.has(id)),
  ...categories.filter(({ id }) => !featuredCategories.has(id)),
].map((category) => ({
  ...category,
  href: `/category/${category.id}`,
  image: categoryCutouts[category.id] ?? category.image,
  cutout: Boolean(categoryCutouts[category.id]),
}));

function CollectionLink({ collection, selected, repeat }) {
  const [playing, setPlaying] = useState(false);
  const { href, label, image, cutout, video } = collection;

  return (
    <Link className="shop-categories__link" to={href} aria-current={selected ? "page" : undefined}
      tabIndex={repeat ? -1 : undefined}
      onPointerEnter={video ? (event) => {
        if (event.pointerType !== "touch" && event.buttons === 0 &&
            window.matchMedia("(prefers-reduced-motion: no-preference)").matches) setPlaying(true);
      } : undefined}
      onPointerLeave={video ? () => setPlaying(false) : undefined}>
      <span className="shop-categories__circle">
        <span className="shop-categories__media">
          {video ? <ProductVideo source={video} playing={playing} /> : (
            image ? <img src={image} alt="" loading="lazy" decoding="async" data-cutout={cutout} /> : (
              <Icon size={30}><path d="M4 8l8-4 8 4-8 4-8-4Zm0 4 8 4 8-4M4 16l8 4 8-4" /></Icon>
            )
          )}
        </span>
      </span>
      <span>{label}</span>
    </Link>
  );
}

function CategoryLoop({ collections }) {
  const viewportRef = useRef(null);
  const [inView, setInView] = useState(false);

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => setInView(entry.isIntersecting));
    observer.observe(viewportRef.current);
    return () => observer.disconnect();
  }, []);

  return (
    <section className="shop-categories-loop" aria-labelledby="shop-by-category">
      <h2 id="shop-by-category">Shop by category</h2>
      <div className="shop-categories-loop__viewport" ref={viewportRef} data-in-view={inView}>
        <div className="shop-categories-loop__track">
          {[false, true].map((repeat) => (
            <ul className="shop-categories-loop__row" aria-hidden={repeat || undefined} key={String(repeat)}>
              {collections.map((collection) => (
                <li key={collection.id}><CollectionLink collection={collection} repeat={repeat} /></li>
              ))}
            </ul>
          ))}
        </div>
      </div>
    </section>
  );
}

export default function CategoryGrid({ collections = shopCategories, selectedId, loop = false }) {
  if (loop) return <CategoryLoop collections={collections} />;

  return (
    <Carousel title="Shop by collection" variant="collections"
      activeItem={collections.findIndex(({ id }) => id === selectedId)}>
      {collections.map((collection) => (
        <CollectionLink key={collection.href} collection={collection} selected={collection.id === selectedId} />
      ))}
    </Carousel>
  );
}
