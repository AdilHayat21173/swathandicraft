import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import ProductCard from "./ProductCard.jsx";

const favoritesKey = "swati-favorites";

function readFavorites() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(favoritesKey));
    return new Set(Array.isArray(saved) ? saved.filter(Number.isSafeInteger) : []);
  } catch {
    return new Set();
  }
}

export default function ProductSection({ title, products, linkTo, linkText }) {
  const [favorites, setFavorites] = useState(readFavorites);

  useEffect(() => {
    try {
      window.localStorage.setItem(favoritesKey, JSON.stringify([...favorites]));
    } catch {
      // Keep favorites usable when browser storage is unavailable.
    }
  }, [favorites]);

  function toggleFavorite(id) {
    setFavorites((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  return (
    <section id="shop" className="section container" aria-labelledby="shop-title">
      <div className="section__head">
        <h2 id="shop-title" className="section__title">{title}</h2>
        {linkTo && <Link className="link-btn" to={linkTo}>{linkText}</Link>}
      </div>
      {products.length === 0 ? (
        <p>No products here yet. Please check back soon.</p>
      ) : (
        <div className="grid">
          {products.map((product) => (
            <ProductCard key={product.id} product={product} favorite={favorites.has(product.id)} onToggleFavorite={toggleFavorite} />
          ))}
        </div>
      )}
    </section>
  );
}
