import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useStorefront } from "../storefront/StorefrontContent.jsx";
import Icon from "./Icon.jsx";
import ProductVideo from "./ProductVideo.jsx";
import WhatsAppIcon from "./WhatsAppIcon.jsx";
import "../styles/featured-hero.css";

const slideDelay = 3000;
const mobileSlideDelay = 5000;
const slideDuration = 520;

function formatPrice(price) {
  return price == null ? "Price on request" : `Rs. ${price.toLocaleString("en-PK")}`;
}

function ArrowButton({ direction, label, onClick }) {
  return (
    <button className="hero-arrow" type="button" aria-label={label} onClick={onClick}>
      <Icon size={19}><path d={direction === "left" ? "m15 18-6-6 6-6" : "m9 18 6-6-6-6"} /></Icon>
    </button>
  );
}

function ProductPreview({ product, onClose }) {
  const { site, altFor } = useStorefront();
  const dialogRef = useRef(null);
  const [playing, setPlaying] = useState(false);
  const message = product.price == null
    ? `Hello, what is the price of the ${product.name}?`
    : `Hello, I want to order: ${product.name}`;

  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog.open) dialog.showModal();
  }, []);

  function closePreview() {
    dialogRef.current.close();
    onClose();
  }

  return (
    <dialog className="hero-preview" ref={dialogRef} aria-labelledby="hero-preview-title" onCancel={(event) => {
      event.preventDefault();
      closePreview();
    }}>
      <div className="hero-preview__layout">
        <button className="hero-preview__close" type="button" onClick={closePreview}>
          Close <Icon size={16}><path d="m6 6 12 12M18 6 6 18" /></Icon>
        </button>
        <div className="hero-preview__gallery">
          <div className="hero-preview__photo">
            {product.video ? <ProductVideo source={{ ...product.video, poster: product.video.poster ?? product.image }} playing={playing} label={product.name} />
              : <img className="product-video" src={product.image} alt={altFor(product.image, product.name)} />}
          </div>
        </div>
        <div className="hero-preview__details">
          <h2 id="hero-preview-title">{product.name}</h2>
          <p className="hero-preview__color">{product.color}</p>
          <p className="hero-preview__price">{formatPrice(product.price)}</p>
          {product.video && <div className="hero-preview__views" role="group" aria-label="Product views">
            <button type="button" onClick={() => setPlaying((current) => !current)}>{playing ? "Pause video" : "Play 360° view"}</button>
          </div>}
          <a className="hero-preview__order" href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
            <WhatsAppIcon size={20} />
            {product.price == null ? "Ask for price on WhatsApp" : site.whatsappLabel}
          </a>
          <Link className="hero-link" to={`/category/${product.category}`}>Browse this collection</Link>
        </div>
      </div>
    </dialog>
  );
}

export default function Hero() {
  const { featuredProducts, home } = useStorefront();
  const productCount = featuredProducts.length;
  const hasProducts = productCount > 0;
  const buffer = Math.floor(productCount / 2) + 1;
  const offsets = Array.from({ length: 2 * buffer + 1 }, (_, index) => index - buffer);
  const productIndex = (slot) => hasProducts ? ((slot % productCount) + productCount) % productCount : 0;
  const stageRef = useRef(null);
  const gestureRef = useRef(null);
  const suppressClick = useRef(false);
  const [activeSlot, setActiveSlot] = useState(0);
  const [slideDistance, setSlideDistance] = useState(1);
  const [previewOpen, setPreviewOpen] = useState(false);
  const [keyboardFocus, setKeyboardFocus] = useState(false);
  const [motionAllowed, setMotionAllowed] = useState(false);
  const [autoRotateCenter, setAutoRotateCenter] = useState(false);
  const [hoveredSlot, setHoveredSlot] = useState(null);
  const [pointerDown, setPointerDown] = useState(false);
  const [mobileDelayElapsed, setMobileDelayElapsed] = useState(false);
  const [mobileSpinComplete, setMobileSpinComplete] = useState(false);
  const activeIndex = productIndex(activeSlot);
  const activeProduct = featuredProducts[activeIndex];
  const canPlay = motionAllowed && !keyboardFocus && !previewOpen && !pointerDown;
  const canAdvance = canPlay && hoveredSlot === null;
  const finishMobileSpin = useCallback(() => setMobileSpinComplete(true), []);

  const move = useCallback((direction) => {
    if (!direction) return;

    setHoveredSlot(null);
    setMobileDelayElapsed(false);
    setMobileSpinComplete(false);
    setSlideDistance(Math.abs(direction));
    setActiveSlot((slot) => slot + direction);
  }, []);

  useEffect(() => {
    const stage = stageRef.current;
    if (!stage) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    const touchLayout = window.matchMedia("(max-width: 760px), (hover: none) and (pointer: coarse)");
    let inView = false;

    function updateMotion() {
      setMotionAllowed(inView && !document.hidden && !reducedMotion.matches);
      setAutoRotateCenter(touchLayout.matches);
    }

    const observer = new IntersectionObserver(([entry]) => {
      inView = entry.intersectionRatio >= .35;
      updateMotion();
    }, { threshold: .35 });
    observer.observe(stage);
    updateMotion();
    document.addEventListener("visibilitychange", updateMotion);
    reducedMotion.addEventListener("change", updateMotion);
    touchLayout.addEventListener("change", updateMotion);

    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", updateMotion);
      reducedMotion.removeEventListener("change", updateMotion);
      touchLayout.removeEventListener("change", updateMotion);
    };
  }, [hasProducts]);

  const hasActiveVideo = Boolean(activeProduct?.video);
  useEffect(() => {
    if (!canAdvance || productCount < 2) return;

    const timer = window.setTimeout(() => {
      if (autoRotateCenter && hasActiveVideo) setMobileDelayElapsed(true);
      else move(1);
    }, autoRotateCenter ? mobileSlideDelay : slideDelay);
    return () => window.clearTimeout(timer);
  }, [activeSlot, autoRotateCenter, canAdvance, hasActiveVideo, move, productCount]);

  useEffect(() => {
    if (canAdvance && autoRotateCenter && mobileDelayElapsed && mobileSpinComplete && productCount > 1) move(1);
  }, [autoRotateCenter, canAdvance, mobileDelayElapsed, mobileSpinComplete, move, productCount]);

  function startDrag(event) {
    if (productCount < 2 || !event.isPrimary || event.button !== 0) return;

    suppressClick.current = false;
    gestureRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, dragging: false };
    setPointerDown(true);
  }

  function updateDrag(event) {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== event.pointerId) return;

    const stage = event.currentTarget;
    const distance = event.clientX - gesture.x;
    if (!gesture.dragging) {
      if (Math.abs(distance) < 8 || Math.abs(distance) <= Math.abs(event.clientY - gesture.y)) return;
      gesture.dragging = true;
      setSlideDistance(1);
      stage.dataset.dragging = "true";
      stage.setPointerCapture(event.pointerId);
    }

    const limit = stage.clientWidth * .25;
    stage.style.setProperty("--hero-drag", `${Math.max(-limit, Math.min(limit, distance))}px`);
  }

  function finishDrag(event, cancelled = false) {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== event.pointerId) return;

    gestureRef.current = null;
    setPointerDown(false);
    const stage = event.currentTarget;
    stage.removeAttribute("data-dragging");
    stage.style.removeProperty("--hero-drag");

    if (gesture.dragging) {
      suppressClick.current = true;
      const distance = event.clientX - gesture.x;
      if (!cancelled && Math.abs(distance) >= 32) move(distance < 0 ? 1 : -1);
    }
  }

  function selectProduct(index) {
    const distance = index - activeIndex;
    const offset = Math.abs(distance) > productCount / 2 ? distance - Math.sign(distance) * productCount : distance;
    move(offset);
  }

  function openPreview(event, slot) {
    event.currentTarget.focus({ preventScroll: true });
    setHoveredSlot(null);
    setMobileDelayElapsed(false);
    setMobileSpinComplete(false);
    setSlideDistance(1);
    setActiveSlot(slot);
    setPreviewOpen(true);
  }

  if (!activeProduct) return null;

  return (
    <section
      className="featured-hero"
      aria-labelledby="hero-title"
      onFocusCapture={(event) => setKeyboardFocus(event.target.matches(":focus-visible"))}
      onBlurCapture={(event) => {
        if (!event.currentTarget.contains(event.relatedTarget)) setKeyboardFocus(false);
      }}
    >
      <div className="featured-hero__stage" ref={stageRef}
        style={{ "--hero-slide-duration": `${slideDuration * slideDistance}ms` }}
        onPointerDown={startDrag}
        onPointerMove={updateDrag}
        onPointerUp={finishDrag}
        onPointerCancel={(event) => finishDrag(event, true)}
        onLostPointerCapture={(event) => {
          if (event.target === event.currentTarget) finishDrag(event, true);
        }}
        onPointerLeave={(event) => {
          if (!gestureRef.current?.dragging) finishDrag(event, true);
        }}
        onClickCapture={(event) => {
          if (suppressClick.current && event.detail > 0) {
            event.preventDefault();
            event.stopPropagation();
            suppressClick.current = false;
          }
        }}>
        <h1 id="hero-title">{home.heroTitle} <span>{home.heroAccent}</span></h1>
        {offsets.map((offset) => {
          const slot = activeSlot + offset;
          const product = featuredProducts[productIndex(slot)];
          const isCurrent = offset === 0;
          const isVisible = Math.abs(offset) <= 1 && (productCount !== 2 || offset >= 0);
          const mobileSpin = autoRotateCenter && isCurrent && hoveredSlot === null;
          const videoPlaying = canPlay && isVisible && (hoveredSlot === slot || (mobileSpin && !mobileSpinComplete));

          return (
            <button
              key={slot}
              className="featured-hero__item"
              type="button"
              style={{ "--offset": offset }}
              data-current={isCurrent}
              aria-hidden={!isVisible}
              tabIndex={isVisible ? undefined : -1}
              aria-haspopup="dialog"
              aria-label={`Preview ${product.name}, ${formatPrice(product.price)}`}
              onPointerEnter={isVisible ? (event) => {
                if (event.pointerType !== "touch" && event.buttons === 0) setHoveredSlot(slot);
              } : undefined}
              onPointerLeave={isVisible ? () => {
                setHoveredSlot((hovered) => hovered === slot ? null : hovered);
              } : undefined}
              onClick={(event) => openPreview(event, slot)}
            >
              <span className="featured-hero__product">
                {product.video ? <ProductVideo source={{ ...product.video, poster: product.video.poster ?? product.image }} playing={videoPlaying} priority={isCurrent}
                  onComplete={mobileSpin ? finishMobileSpin : undefined} />
                  : <img className="product-video" src={product.image} alt="" loading={isCurrent ? "eager" : "lazy"} />}
                <span className="featured-hero__tag" aria-hidden="true">{formatPrice(product.price)}</span>
              </span>
            </button>
          );
        })}
      </div>

      <div className="featured-hero__footer">
        {productCount > 1 && (
          <div className="featured-hero__controls">
            <div className="featured-hero__arrows" role="group" aria-label="Featured products">
              <ArrowButton direction="left" label="Previous product" onClick={() => move(-1)} />
              <ArrowButton direction="right" label="Next product" onClick={() => move(1)} />
            </div>
            <div className="featured-hero__pagination" role="group" aria-label="Select a featured product">
              {featuredProducts.map((product, index) => (
                <button key={product.id} type="button" aria-label={`Center ${product.name}`} aria-current={activeIndex === index} onClick={() => selectProduct(index)} />
              ))}
            </div>
          </div>
        )}
        <div className="featured-hero__info">
          <div aria-live={canAdvance ? "off" : "polite"} aria-atomic="true">
            <h2>{activeProduct.name}</h2>
            <p className="featured-hero__price">{formatPrice(activeProduct.price)}</p>
          </div>
          <p>{home.heroHint}</p>
        </div>
        <div className="featured-hero__shop">
          <p>{home.heroDescription}</p>
          <Link className="hero-link" to="/shop">{home.heroButton} <Icon size={16}><path d="M4 12h15m-6-6 6 6-6 6" /></Icon></Link>
        </div>
      </div>

      {previewOpen && <ProductPreview product={activeProduct} onClose={() => setPreviewOpen(false)} />}
    </section>
  );
}
