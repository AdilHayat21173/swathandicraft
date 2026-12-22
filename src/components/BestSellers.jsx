import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { bestSellers } from "../data/bestSellers.js";
import Icon from "./Icon.jsx";
import { CartIcon, formatPrice, useCart } from "./StoreCart.jsx";
import "../styles/best-sellers.css";

const slideDelay = 6500;
const productCount = bestSellers.length;
const visibleCount = Math.min(productCount, 6);
const firstPosition = -Math.floor((visibleCount - 1) / 2);
const lastPosition = firstPosition + visibleCount - 1;
const platformPositions = Array.from({ length: productCount }, (_, index) => firstPosition + index);
const slideBuffer = Math.max(-firstPosition, lastPosition);
const trackPositions = Array.from({ length: productCount + 2 * slideBuffer }, (_, index) => firstPosition - slideBuffer + index);

function productAt(position) {
  return bestSellers[((position % productCount) + productCount) % productCount];
}

function ShowcaseProduct({ product, offset, onSelect }) {
  const visible = offset >= firstPosition && offset <= lastPosition;

  return (
    <button
      className="best-sellers__product"
      type="button"
      style={{ "--position": offset, zIndex: productCount - Math.abs(offset) }}
      aria-label={`Show ${product.name}`}
      aria-pressed={offset === 0}
      aria-hidden={!visible}
      tabIndex={visible ? undefined : -1}
      onClick={onSelect}
    >
      <span className="best-sellers__visual" aria-hidden="true">
        <img
          className={`best-sellers__photo ${product.photoClass}`}
          src={product.front}
          alt=""
          loading="lazy"
          decoding="async"
          draggable="false"
        />
      </span>
    </button>
  );
}

export default function BestSellers() {
  const stageRef = useRef(null);
  const gestureRef = useRef(null);
  const suppressClick = useRef(false);
  const focusActiveProduct = useRef(false);
  const [step, setStep] = useState(0);
  const [inView, setInView] = useState(false);
  const [manualBrowsing, setManualBrowsing] = useState(false);
  const [hovered, setHovered] = useState(false);
  const [focused, setFocused] = useState(false);
  const [pointerDown, setPointerDown] = useState(false);
  const { cartCount, cartOpen, lastAdded, addToCart, openCart } = useCart();
  const activeProduct = productAt(step);
  const autoplay = inView && !manualBrowsing && !hovered && !focused && !pointerDown && !cartOpen;

  useEffect(() => {
    const observer = new IntersectionObserver(([entry]) => {
      const visible = entry.intersectionRatio >= .35;
      setInView(visible);
      if (!visible) setManualBrowsing(false);
    }, { threshold: .35 });
    observer.observe(stageRef.current);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    if (!autoplay) return;

    const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
    let timer;

    function schedule() {
      window.clearTimeout(timer);
      if (!document.hidden && !reducedMotion.matches) {
        timer = window.setTimeout(() => setStep((current) => current + 1), slideDelay);
      }
    }

    schedule();
    document.addEventListener("visibilitychange", schedule);
    reducedMotion.addEventListener("change", schedule);
    return () => {
      window.clearTimeout(timer);
      document.removeEventListener("visibilitychange", schedule);
      reducedMotion.removeEventListener("change", schedule);
    };
  }, [autoplay, step]);

  useLayoutEffect(() => {
    if (!focusActiveProduct.current) return;
    focusActiveProduct.current = false;
    stageRef.current.querySelector('.best-sellers__product[aria-pressed="true"]')?.focus({ preventScroll: true });
  }, [step]);

  function move(direction) {
    setManualBrowsing(true);
    setStep((current) => current + direction);
  }

  function startDrag(event) {
    if (!event.isPrimary || event.button !== 0) return;

    suppressClick.current = false;
    gestureRef.current = { pointerId: event.pointerId, x: event.clientX, y: event.clientY, dragged: false };
    setPointerDown(true);
  }

  function updateDrag(event) {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== event.pointerId) return;

    const delta = event.clientX - gesture.x;
    const stage = event.currentTarget;
    if (!gesture.dragged) {
      if (Math.abs(delta) < 8 || Math.abs(delta) <= Math.abs(event.clientY - gesture.y)) return;
      gesture.dragged = true;
      stage.dataset.dragging = "true";
      stage.setPointerCapture(event.pointerId);
    }

    const limit = stage.clientWidth * .22;
    const distance = Math.max(-limit, Math.min(limit, delta));
    stage.style.setProperty("--best-sellers-drag", `${distance}px`);
  }

  function finishDrag(event, cancelled = false) {
    const gesture = gestureRef.current;
    if (gesture?.pointerId !== event.pointerId) return;

    gestureRef.current = null;
    setPointerDown(false);
    const stage = event.currentTarget;
    stage.removeAttribute("data-dragging");
    stage.style.removeProperty("--best-sellers-drag");
    if (gesture.dragged) {
      suppressClick.current = true;
      const delta = event.clientX - gesture.x;
      if (!cancelled && Math.abs(delta) >= 32) move(delta < 0 ? 1 : -1);
    }
  }

  return (
    <section
      className="best-sellers"
      aria-labelledby="best-sellers-title"
      onPointerEnter={(event) => { if (event.pointerType === "mouse") setHovered(true); }}
      onPointerLeave={(event) => { if (event.pointerType === "mouse") setHovered(false); }}
      onFocusCapture={(event) => setFocused(event.target.matches(":focus-visible"))}
      onBlurCapture={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setFocused(false); }}
    >
      <div className="best-sellers__layout">
        <header className="best-sellers__head container">
          <h2 id="best-sellers-title">Best Sellers</h2>
          <div className="best-sellers__links">
            <Link className="link-btn" to="/shop">Shop all</Link>
            <button className="best-sellers__cart-toggle" type="button" aria-haspopup="dialog" onClick={openCart}>
              <CartIcon /> Cart <span>{cartCount}</span>
            </button>
          </div>
        </header>

        <div className="best-sellers__showcase">
          <div className="best-sellers__room" aria-hidden="true" />
          <div className="best-sellers__floor" aria-hidden="true" />
          <div
            className="best-sellers__stage"
            ref={stageRef}
            role="group"
            aria-label="Best Sellers carousel"
            data-playing={autoplay}
            onPointerDown={startDrag}
            onPointerMove={updateDrag}
            onPointerUp={finishDrag}
            onPointerCancel={(event) => finishDrag(event, true)}
            onLostPointerCapture={(event) => { if (event.target === event.currentTarget) finishDrag(event, true); }}
            onPointerLeave={(event) => { if (!gestureRef.current?.dragged) finishDrag(event, true); }}
            onClickCapture={(event) => {
              if (suppressClick.current && event.detail > 0) {
                event.preventDefault();
                event.stopPropagation();
                suppressClick.current = false;
              }
            }}
            onKeyDown={(event) => {
              if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
                event.preventDefault();
                focusActiveProduct.current = true;
                move(event.key === "ArrowRight" ? 1 : -1);
              }
            }}
          >
            <div className="best-sellers__platforms" aria-hidden="true">
              {platformPositions.map((offset) => (
                <span className="best-sellers__platform" key={offset} data-center={offset === 0} style={{ "--position": offset }}>
                  <span className="best-sellers__pedestal" />
                </span>
              ))}
            </div>
            <div className="best-sellers__track">
              {trackPositions.map((offset) => {
                const position = step + offset;
                return <ShowcaseProduct key={position} product={productAt(position)} offset={offset} onSelect={() => move(offset)} />;
              })}
            </div>
          </div>
          <div className="carousel__controls best-sellers__controls" role="group" aria-label="Best Sellers controls">
            <button type="button" aria-label="Previous best seller" onClick={() => move(-1)}><Icon size={19}><path d="m15 5-7 7 7 7" /></Icon></button>
            <button type="button" aria-label="Next best seller" onClick={() => move(1)}><Icon size={19}><path d="m9 5 7 7-7 7" /></Icon></button>
          </div>

          <div className="best-sellers__details">
            <h3 aria-live={autoplay ? "off" : "polite"}>{activeProduct.name}</h3>
            <div className="best-sellers__buy">
              <p className="best-sellers__price">{formatPrice(activeProduct.price)}</p>
              <button
                className="btn best-sellers__add"
                type="button"
                aria-label={`Add ${activeProduct.name} to cart`}
                title="Add to cart"
                data-added={lastAdded?.id === activeProduct.id}
                onClick={() => addToCart(activeProduct)}
              >
                <Icon size={24}>
                  <path className="best-sellers__plus" d="M12 5v14M5 12h14" />
                  <path className="best-sellers__check" d="m5 12 4 4L19 6" />
                </Icon>
              </button>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
