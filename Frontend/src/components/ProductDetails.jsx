import { useStorefront } from "../storefront/StorefrontContent.jsx";
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import Icon from "./Icon.jsx";
import ProductGallery from "./ProductGallery.jsx";
import { useShop } from "../shop/ShopContext.jsx";
import { CartIcon, formatPrice, useCart } from "./StoreCart.jsx";
import "../styles/product-details.css";

export default function ProductDetails({ product, fromListing }) {
  const { site, isPreview } = useStorefront();
  const navigate = useNavigate();
  const titleRef = useRef(null);
  const [colorIndex, setColorIndex] = useState(0);
  const [sizeLabel, setSizeLabel] = useState("");
  const [shareStatus, setShareStatus] = useState("");
  const favoriteKey = `swati-favorite-${product.id}`;
  const [favorite, setFavorite] = useState(() => {
    try {
      return !isPreview && localStorage.getItem(favoriteKey) === "true";
    } catch {
      return false;
    }
  });
  const { addToCart, cartCount, lastAdded, openCart } = useCart();

  const { stockOf } = useShop();
  const colors = product.colors ?? [];
  const color = colors[colorIndex];
  const sizes = (color?.sizes ?? product.sizes ?? []).map((entry) => ({ ...entry, stock: stockOf(product, color?.name, entry.label) ?? entry.stock }));
  const size = sizes.find((entry) => entry.label === sizeLabel && entry.stock !== 0) ??
    sizes.find((entry) => entry.stock !== 0);
  const options = { color: colors.length > 1 ? color?.name : undefined, size: size?.label };
  const soldOut = product.inStock === false || (sizes.length > 0 ? !size : stockOf(product, color?.name) === 0);
  const added = lastAdded?.id === product.id && lastAdded.color === options.color && lastAdded.size === options.size;
  const sizeGuide = product.sizeGuide ?? `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(`Hello, can you share sizing information for ${product.name}?`)}`;
  const availability = `https://wa.me/${site.whatsapp}?text=${encodeURIComponent(
    [`Hello, is ${product.name} available in store?`, color && `Color: ${color.name}`, size && `Size: ${size.label}`].filter(Boolean).join("\n")
  )}`;

  useEffect(() => {
    const previousTitle = document.title;
    document.title = `${product.name} | ${site.name}`;
    titleRef.current.focus({ preventScroll: true });
    return () => { document.title = previousTitle; };
  }, [product.name, site.name]);

  function toggleFavorite() {
    setFavorite(!favorite);
    try {
      if (!isPreview) localStorage.setItem(favoriteKey, String(!favorite));
    } catch {
      // Keep the control usable when browser storage is unavailable.
    }
  }

  async function shareProduct() {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: product.name, url });
      } else {
        await navigator.clipboard.writeText(url);
        setShareStatus("copied");
      }
    } catch (error) {
      if (error.name !== "AbortError") setShareStatus("manual");
    }
  }

  return (
    <article className="product-details" aria-labelledby="product-title">
      <header className="product-details__toolbar">
        <button className="product-details__icon" type="button" aria-label="Back to products"
          onClick={() => { if (fromListing) navigate(-1); else navigate("/shop"); }}>
          <Icon size={24}><path d="m15 5-7 7 7 7" /></Icon>
        </button>
        <div className="product-details__toolbar-actions">
          <button className="product-details__icon" type="button" aria-label="Share product" onClick={shareProduct}>
            <Icon size={23}><path d="M12 15V3m-4 4 4-4 4 4M7 10H5a1 1 0 0 0-1 1v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8a1 1 0 0 0-1-1h-2" /></Icon>
          </button>
          <button className="product-details__icon" type="button" aria-haspopup="dialog"
            aria-label={`Open cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`} onClick={openCart}>
            <CartIcon size={23} />
            {cartCount > 0 && <span className="product-details__count" aria-hidden="true">{cartCount > 99 ? "99+" : cartCount}</span>}
          </button>
          {shareStatus === "copied" && <span className="product-details__share-status" role="status">Link copied</span>}
          {shareStatus === "manual" && (
            <input className="product-details__share-status" aria-label="Product link" value={window.location.href}
              readOnly onFocus={(event) => event.currentTarget.select()} />
          )}
        </div>
      </header>

      <div className="product-details__layout">
        <ProductGallery key={colorIndex} product={product} color={color} />
        <section className="product-details__content" aria-label="Product information">
          <div className="product-details__summary">
            <div className="product-details__heading">
              <h1 id="product-title" ref={titleRef} tabIndex={-1}>{product.name}</h1>
              <p className={`product-details__price${product.price == null ? " product-details__price--request" : ""}`}>{formatPrice(product.price)}</p>
            </div>
            <p className="product-details__description">{product.description ?? product.sub}</p>
          </div>

          <div className="product-details__options">
            {color && (
              <div className="product-details__color-row">
                <p>Color <strong>{color.name}</strong></p>
                <div className="product-details__swatches" role="group" aria-label="Available colors">
                  {colors.map((entry, index) => (
                    <button key={entry.name} type="button" className="product-details__swatch" aria-label={entry.name}
                      aria-pressed={index === colorIndex} style={{ "--swatch": entry.swatch }}
                      onClick={() => {
                        if (index === colorIndex) return;
                        setColorIndex(index);
                        setSizeLabel("");
                      }} />
                  ))}
                </div>
              </div>
            )}
            <div className="product-details__size-row">
              <p>Size <strong>{size?.label ?? (sizes.length ? "Unavailable" : "On request")}</strong></p>
              <a href={sizeGuide} target="_blank" rel="noreferrer" className="product-details__size-guide">
                <Icon size={18}><path d="m3 16 13-13 5 5L8 21H6l-3-3zm10-10 2 2M9 10l2 2m-6 2 2 2" /></Icon>
                Size Guide
              </a>
            </div>
            {sizes.length > 0 && (
              <div className="product-details__sizes" role="group" aria-label="Available sizes">
                {sizes.map((entry) => (
                  <button key={entry.label} className="product-details__size" type="button" disabled={entry.stock === 0}
                    aria-pressed={entry.label === size?.label} onClick={() => setSizeLabel(entry.label)}>
                    {entry.label}
                    {entry.stock === 0 && <small>Sold out</small>}
                    {entry.stock > 0 && entry.stock <= 2 && <small>Only {entry.stock} left</small>}
                  </button>
                ))}
              </div>
            )}
          </div>

          <a className="product-details__availability" href={availability} target="_blank" rel="noreferrer">
            <Icon size={24}><path d="M3 10V7l2-4h14l2 4v3a2 2 0 0 1-4 0 2 2 0 0 1-5 0 2 2 0 0 1-5 0 2 2 0 0 1-4 0Zm2 2v8h14v-8" /></Icon>
            <span>Find in Store<small>Ask about in-store availability</small></span>
            <Icon size={19}><path d="m9 5 7 7-7 7" /></Icon>
          </a>

          <div className="product-details__actions">
            <button className="product-details__icon product-details__favorite" type="button" aria-label="Save to favorites"
              aria-pressed={favorite} onClick={toggleFavorite}>
              <Icon size={26}><path d="M20.8 4.6a5.2 5.2 0 0 0-7.4 0L12 6l-1.4-1.4a5.2 5.2 0 0 0-7.4 7.4l1.4 1.4L12 21l7.4-7.6 1.4-1.4a5.2 5.2 0 0 0 0-7.4Z" /></Icon>
            </button>
            <button className="product-details__add" type="button" disabled={soldOut} onClick={() => addToCart(product, options)}>
              {soldOut ? "Sold out" : added ? "Added to Bag" : "Add to Bag"}
            </button>
          </div>
        </section>
      </div>
    </article>
  );
}
