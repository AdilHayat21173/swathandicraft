import { useState } from "react";
import Icon from "./Icon.jsx";
import ProductVideo from "./ProductVideo.jsx";
import { resetProductImageTilt, tiltProductImage } from "./productImageTilt.js";
import { useStorefront } from "../storefront/StorefrontContent.jsx";

export default function ProductGallery({ product, color }) {
  const { altFor } = useStorefront();
  const [index, setIndex] = useState(0);
  const [showVideo, setShowVideo] = useState(false);
  const photos = color?.images?.length ? color.images : product.images?.length ? product.images : [product.image];

  function changeImage(step) {
    setShowVideo(false);
    setIndex((current) => (current + step + photos.length) % photos.length);
  }

  return (
    <section className="product-details__media" aria-label="Product gallery"
      onPointerMove={(event) => { if (!showVideo) tiltProductImage(event, event.currentTarget); }}
      onPointerLeave={(event) => resetProductImageTilt(event.currentTarget)}
      onPointerCancel={(event) => resetProductImageTilt(event.currentTarget)}>
      {showVideo && product.video ? (
        <ProductVideo source={{ ...product.video, poster: product.video.poster ?? product.image }} playing label={`${product.name} video`} />
      ) : (
        <img className="product-photo" src={photos[index] ?? photos[0]} loading="eager" fetchPriority="high" decoding="async"
          alt={altFor(photos[index] ?? photos[0], photos.length > 1 ? `${product.name}, image ${index + 1} of ${photos.length}` : product.name)} />
      )}
      {photos.length > 1 && (
        <>
          <button className="product-details__icon product-details__gallery-prev" type="button" aria-label="Previous image" onClick={() => changeImage(-1)}>
            <Icon size={22}><path d="m15 5-7 7 7 7" /></Icon>
          </button>
          <button className="product-details__icon product-details__gallery-next" type="button" aria-label="Next image" onClick={() => changeImage(1)}>
            <Icon size={22}><path d="m9 5 7 7-7 7" /></Icon>
          </button>
          {!showVideo && <span className="product-details__counter" role="status">{index + 1} / {photos.length}</span>}
        </>
      )}
      {product.video && (
        <button className="product-details__video" type="button" onClick={() => setShowVideo((current) => !current)}>
          {showVideo ? "Show photo" : "Play video"}
        </button>
      )}
    </section>
  );
}
