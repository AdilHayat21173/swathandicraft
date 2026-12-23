import { Link } from "react-router-dom";
import { bestSellers } from "../data/bestSellers.js";
import ProductCard from "./ProductCard.jsx";
import { CartIcon, useCart } from "./StoreCart.jsx";
import "../styles/best-sellers.css";

export default function BestSellers() {
  const { cartCount, openCart } = useCart();

  return (
    <section className="best-sellers" aria-labelledby="best-sellers-title">
      <div className="container">
        <header className="best-sellers__head">
          <h2 id="best-sellers-title">Best Sellers</h2>
          <button className="best-sellers__cart-toggle" type="button" aria-haspopup="dialog" onClick={openCart}>
            <CartIcon /> Cart <span>{cartCount}</span>
          </button>
        </header>
        <div className="grid best-sellers__grid">
          {bestSellers.map((product) => <ProductCard key={product.id} product={product} featured />)}
        </div>
        <div className="best-sellers__all">
          <Link className="link-btn" to="/shop">See all products</Link>
        </div>
      </div>
    </section>
  );
}
