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

function CollectionLink({ collection, selected, hidden, preview = true }) {
  const [playing, setPlaying] = useState(false);
  const { href, label, image, cutout } = collection;
  const video = preview ? collection.video : undefined;

  return (
    <Link className="shop-categories__link" to={href} aria-current={selected ? "page" : undefined}
      tabIndex={hidden ? -1 : undefined}
      onPointerEnter={video ? (event) => {
        if (event.pointerType !== "touch" && event.buttons === 0 &&
            window.matchMedia("(prefers-reduced-motion: no-preference)").matches) setPlaying(true);
      } : undefined}
      onPointerLeave={video ? () => setPlaying(false) : undefined}>
      <span className="shop-categories__circle">
        <span className="shop-categories__media">
          {video ? <ProductVideo source={{ ...video, poster: video.poster ?? image }} playing={playing} /> : (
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

function CategoryControls({ className, count, label, onMove, autoAdvance = false }) {
  return (
    <div className={className}>
      <button type="button" aria-label="Previous category" disabled={count < 2} onClick={() => onMove(-1)}>
        <Icon size={20}><path d="m15 5-7 7 7 7" /></Icon>
      </button>
      <span aria-live={autoAdvance ? "off" : "polite"}>{label}</span>
      <button type="button" aria-label="Next category" disabled={count < 2} onClick={() => onMove(1)}>
        <Icon size={20}><path d="m9 5 7 7-7 7" /></Icon>
      </button>
    </div>
  );
}

function useCategoryRotation(count, delay) {
  const viewportRef = useRef(null);
  const [activeSlot, setActiveSlot] = useState(0);
  const [motionAllowed, setMotionAllowed] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const [hovering, setHovering] = useState(false);
  const autoAdvance = count > 1 && motionAllowed && !keyboardFocus && !hovering;

  useEffect(() => {
    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let inView = false;

    function updateMotion() {
      setMotionAllowed(inView && !document.hidden && !reducedMotion.matches);
    }

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .35;
      updateMotion();
    }, { threshold: .35 });
    observer.observe(viewportRef.current);
    document.addEventListener("visibilitychange", updateMotion);
    reducedMotion.addEventListener("change", updateMotion);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", updateMotion);
      reducedMotion.removeEventListener("change", updateMotion);
    };
  }, []);

  useEffect(() => {
    if (!autoAdvance) return;

    const timer = window.setTimeout(() => setActiveSlot((slot) => slot + 1), delay);
    return () => window.clearTimeout(timer);
  }, [activeSlot, autoAdvance, delay]);

  return {
    activeSlot,
    autoAdvance,
    viewportRef,
    setHovering,
    indexAt: (offset) => (((activeSlot + offset) % count) + count) % count,
    move: (offset) => setActiveSlot((slot) => slot + offset),
    focusHandlers: {
      onFocusCapture: (event) => setKeyboardFocus(event.target.matches(":focus-visible")),
      onBlurCapture: (event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardFocus(false);
      },
    },
  };
}

function MobileCategoryCarousel({ collections }) {
  const count = collections.length;
  const { autoAdvance, viewportRef, indexAt, move, focusHandlers } = useCategoryRotation(count, 5000);
  const positions = count > 2 ? [-1, 0, 1] : collections.map((_, index) => index);

  return (
    <div className="shop-categories-mobile" {...focusHandlers}>
      <ul className="shop-categories-mobile__row" ref={viewportRef}>
        {positions.map((position) => {
          const collection = collections[indexAt(position)];
          return (
            <li key={collection.id} data-position={position}>
              <CollectionLink collection={collection} preview={false} />
            </li>
          );
        })}
      </ul>
      <CategoryControls className="shop-categories-loop__controls shop-categories-mobile__controls"
        count={count} label={collections[indexAt(0)].label} autoAdvance={autoAdvance} onMove={move} />
    </div>
  );
}

function DesktopCategoryCarousel({ collections }) {
  const count = collections.length;
  const { activeSlot, autoAdvance, viewportRef, setHovering, indexAt, move, focusHandlers } = useCategoryRotation(count, 3000);
  const radius = Math.min(5, Math.floor(count / 2) + 1);

  return (
    <div className="shop-categories-desktop" {...focusHandlers}>
      <ul className="shop-categories-desktop__row" ref={viewportRef}
        onPointerOver={(event) => {
          if (event.pointerType !== "touch") setHovering(Boolean(event.target.closest(".shop-categories__link")));
        }}
        onPointerLeave={() => setHovering(false)}>
        {Array.from({ length: 2 * radius + 1 }, (_, index) => {
          const offset = index - radius;
          const slot = activeSlot + offset;
          const distance = Math.abs(offset);
          const visible = distance <= 4 && offset >= -Math.floor((count - 1) / 2) && offset <= Math.floor(count / 2);

          return (
            <li key={slot} data-distance={distance} aria-hidden={!visible || undefined}
              style={{ "--category-offset": offset + .16 * Math.sign(offset), "--category-distance": distance }}>
              <CollectionLink collection={collections[indexAt(offset)]} hidden={!visible} preview={visible} />
            </li>
          );
        })}
      </ul>
      <CategoryControls className="shop-categories-loop__controls shop-categories-desktop__controls"
        count={count} label={collections[indexAt(0)].label} autoAdvance={autoAdvance} onMove={move} />
    </div>
  );
}

function CategoryLoop({ collections }) {
  if (!collections.length) return null;

  return (
    <section className="shop-categories-loop" aria-labelledby="shop-by-category">
      <h2 id="shop-by-category">Shop by category</h2>
      <p className="shop-categories-loop__title">Find your <strong>style</strong></p>
      <MobileCategoryCarousel collections={collections} />
      <DesktopCategoryCarousel collections={collections} />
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
