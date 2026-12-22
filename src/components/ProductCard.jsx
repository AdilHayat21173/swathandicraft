import { useState } from "react";
import { site } from "../data/site.js";
import Icon from "./Icon.jsx";
import ProductVideo from "./ProductVideo.jsx";
import { formatPrice, useCart } from "./StoreCart.jsx";
import WhatsAppIcon from "./WhatsAppIcon.jsx";

export default function ProductCard({ product, favorite, onToggleFavorite }) {
  const [playing, setPlaying] = useState(false);
  const { addToCart, lastAdded } = useCart();
  const added = lastAdded?.id === product.id;
  const orderLabel = product.price == null ? "Ask for the price of" : "Order";
  const message = product.price == null
    ? `Hello, I'd like to know the price of ${product.name}.`
    : `Hello, I want to order: ${product.name}`;

  return (
    <article className="card">
      <div className="card__visual">
        <div className="card__img">
          {product.video ? (
            <button
              className="card__video" type="button"
              aria-label={`${playing ? "Pause" : "Play"} video for ${product.name}`}
              onPointerEnter={(event) => {
                if (event.pointerType !== "touch" && event.buttons === 0 &&
                    window.matchMedia("(prefers-reduced-motion: no-preference)").matches) setPlaying(true);
              }}
              onPointerLeave={(event) => { if (event.pointerType !== "touch") setPlaying(false); }}
              onClick={() => setPlaying((current) => !current)}
            >
              <ProductVideo source={{ ...product.video, poster: product.video.poster ?? product.image }} playing={playing} preload="metadata" />
              <span className="card__video-icon" aria-hidden="true">
                <Icon size={18}><path d={playing ? "M9 5v14m6-14v14" : "m9 5 11 7-11 7Z"} /></Icon>
              </span>
            </button>
          ) : <img src={product.image} alt={product.name} loading="lazy" decoding="async" />}
        </div>
        <button
          className="card__favorite" type="button"
          aria-label={`Favorite ${product.name}`} aria-pressed={favorite}
          title={favorite ? "Remove from favorites" : "Save to favorites"}
          onClick={() => onToggleFavorite(product.id)}
        >
          <Icon size={24}><path d="M20.8 8.6c0 3.8-5.1 7.3-8.8 10.9-3.7-3.6-8.8-7.1-8.8-10.9a4.6 4.6 0 0 1 8.8-1.9 4.6 4.6 0 0 1 8.8 1.9Z" /></Icon>
        </button>
        <button className="card__add" type="button" aria-label={`Add ${product.name} to cart`} title="Add to cart" onClick={() => addToCart(product)}>
          <Icon size={24}><path d={added ? "m5 12 4 4L19 6" : "M12 5v14M5 12h14"} /></Icon>
        </button>
      </div>
      <div className="card__body">
        <h3>{product.name}</h3>
        <div className="card__buy">
          <div>
            <p className={`card__price${product.price == null ? " card__price--request" : ""}`}>{formatPrice(product.price)}</p>
            {product.tag && <span className="card__tag">{product.tag}</span>}
          </div>
          <a className="card__order" href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}`}
            aria-label={`${orderLabel} ${product.name} on WhatsApp`} title={product.price == null ? "Ask for price on WhatsApp" : "Order on WhatsApp"}
            target="_blank" rel="noreferrer">
            <WhatsAppIcon size={25} />
          </a>
        </div>
      </div>
    </article>
  );
}
