import { useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import Icon from "./Icon.jsx";
import ProductVideo from "./ProductVideo.jsx";
import { rememberProductListing } from "./ScrollToTop.jsx";
import { formatPrice, useCart } from "./StoreCart.jsx";
import { resetProductImageTilt, tiltProductImage } from "./productImageTilt.js";
import { useStorefront } from "../storefront/StorefrontContent.jsx";

export default function ProductCard({ product, featured = false }) {
  const { altFor } = useStorefront();
  const { key: listingKey } = useLocation();
  const navigate = useNavigate();
  const imageFrame = useRef(null);
  const [playing, setPlaying] = useState(false);
  const { addToCart, buyNow, lastAdded } = useCart();
  const added = lastAdded?.id === product.id;
  const details = [product.sub, product.tag].filter(Boolean).join(" · ");
  const productLink = `/product/${product.id}`;
  const linkState = { listingKey, featured };
  const hasOptions = product.colors?.length > 1 || product.sizes?.length > 0 || product.colors?.some((color) => color.sizes?.length);

  function purchase(action) {
    if (hasOptions) {
      rememberProductListing(listingKey);
      navigate(productLink, { state: linkState });
    } else {
      action(product);
    }
  }

  function stopPreview(event) {
    resetProductImageTilt(imageFrame.current);
    if (product.video && event.pointerType !== "touch") setPlaying(false);
  }

  return (
    <article className="card"
      onPointerEnter={(event) => {
        if (product.video && event.pointerType !== "touch" && event.buttons === 0 &&
            window.matchMedia("(prefers-reduced-motion: no-preference)").matches) setPlaying(true);
      }}
      onPointerMove={(event) => { if (!product.video) tiltProductImage(event, imageFrame.current); }}
      onPointerLeave={stopPreview}
      onPointerCancel={stopPreview}>
      <div className="card__img" ref={imageFrame}>
        {product.video ? (
          <>
            <ProductVideo source={{ ...product.video, poster: product.video.poster ?? product.image }} playing={playing}
              label={altFor(product.video.poster ?? product.image, product.name)} />
            <button className="card__video" type="button" aria-label={`${playing ? "Pause" : "Play"} video for ${product.name}`}
              onClick={() => setPlaying((current) => !current)}>
              {playing ? "Pause video" : "Play video"}
            </button>
          </>
        ) : <img className="product-photo" src={product.image} alt={altFor(product.image, product.name)} loading="lazy" decoding="async" />}
      </div>
      <div className="card__body">
        <div className="card__heading">
          <h3 title={product.name}>
            <Link className="card__open" to={productLink} state={linkState} onClick={() => rememberProductListing(listingKey)}>
              <span>{product.shortName ?? product.name}</span>
            </Link>
          </h3>
          {details && <p className="card__details">{details}</p>}
        </div>
        <div className="card__purchase">
          <p className={`card__price${product.price == null ? " card__price--request" : ""}`}>{formatPrice(product.price)}</p>
          <button className="card__buy" type="button" aria-label={`Buy now: ${product.name}`} aria-haspopup={hasOptions ? undefined : "dialog"}
            onClick={() => purchase(buyNow)}>
            Buy Now
          </button>
        </div>
      </div>
      <button className="card__add" type="button" aria-label={hasOptions ? `Choose options for ${product.name}` : `Add ${product.name} to cart`}
        data-added={added} onClick={() => purchase(addToCart)}>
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
