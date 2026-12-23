import { useState } from "react";
import Icon from "./Icon.jsx";
import ProductVideo from "./ProductVideo.jsx";
import { formatPrice, useCart } from "./StoreCart.jsx";

export default function ProductCard({ product }) {
  const [playing, setPlaying] = useState(false);
  const { addToCart, lastAdded } = useCart();
  const added = lastAdded?.id === product.id;
  const details = [product.sub, product.tag].filter(Boolean).join(" · ");

  return (
    <article className="card">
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
            <span className="card__video-label" aria-hidden="true">{playing ? "Pause video" : "Play video"}</span>
          </button>
        ) : <img src={product.image} alt={product.name} loading="lazy" decoding="async" />}
      </div>
      <div className="card__body">
        <div className="card__heading">
          <h3 title={product.name}>{product.shortName ?? product.name}</h3>
          {details && <p className="card__details">{details}</p>}
        </div>
        <p className={`card__price${product.price == null ? " card__price--request" : ""}`}>{formatPrice(product.price)}</p>
      </div>
      <button className="card__add" type="button" aria-label={`Add ${product.name} to cart`}
        data-added={added} onClick={() => addToCart(product)}>
        <Icon size={20}>
          {added ? <path d="m5 12 4 4L19 6" /> : (
            <path d="M12 21H6a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2v3M8 7V6a4 4 0 0 1 8 0v1m-1 11h6m-3-3v6" />
          )}
        </Icon>
        <span className="card__add-label" aria-hidden="true">{added ? "Added" : "Add"}</span>
      </button>
    </article>
  );
}
