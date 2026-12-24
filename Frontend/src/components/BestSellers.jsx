import { useStorefront } from "../storefront/StorefrontContent.jsx";
import { Link } from "react-router-dom";
import ProductCard from "./ProductCard.jsx";
import "../styles/best-sellers.css";

export default function BestSellers() {
  const { bestSellers, home } = useStorefront();
  return (
    <section className="best-sellers" aria-labelledby="best-sellers-title">
      <div className="container">
        <h2 id="best-sellers-title" className="best-sellers__title">{home.bestSellersTitle}</h2>
        <div className="grid best-sellers__grid">
          {bestSellers.map((product) => <ProductCard key={product.id} product={product} featured />)}
        </div>
        <div className="best-sellers__all">
          <Link className="link-btn" to="/shop">{home.bestSellersButton}</Link>
        </div>
      </div>
    </section>
  );
}
