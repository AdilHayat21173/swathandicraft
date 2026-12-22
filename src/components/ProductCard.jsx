import { useState } from "react";
import ProductVideo from "./ProductVideo.jsx";
import { CartIcon, formatPrice, useCart } from "./StoreCart.jsx";

export default function ProductCard({ product }) {
  const [playing, setPlaying] = useState(false);
  const { addToCart, buyNow, lastAdded } = useCart();
  const added = lastAdded?.id === product.id;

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
        <button className="card__add" type="button" aria-label={`Add ${product.name} to cart`}
          data-added={added} onClick={() => addToCart(product)}>
          <CartIcon size={16} />
          {added ? "Added" : "Add"}
        </button>
      </div>
      <div className="card__body">
        <h3>{product.name}</h3>
        {product.tag && <span className="card__tag">{product.tag}</span>}
      </div>
      <div className="card__purchase">
        <p className={`card__price${product.price == null ? " card__price--request" : ""}`}>{formatPrice(product.price)}</p>
        <button className="card__buy" type="button" aria-label={`Buy now: ${product.name}`} onClick={() => buyNow(product)}>Buy Now</button>
      </div>
    </article>
  );
}
