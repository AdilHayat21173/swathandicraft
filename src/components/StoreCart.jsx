import { createContext, useContext, useEffect, useRef, useState } from "react";
import { products } from "../data/products.js";
import { site } from "../data/site.js";
import Icon from "./Icon.jsx";
import WhatsAppIcon from "./WhatsAppIcon.jsx";

const cartKey = "swati-best-sellers-cart";
const CartContext = createContext(null);

export function formatPrice(amount) {
  return amount == null ? "Price on request" : `Rs. ${amount.toLocaleString("en-PK")}`;
}

function readCart() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(cartKey));
    return Object.fromEntries(products.flatMap(({ id }) => {
      const quantity = saved?.[id];
      return Number.isSafeInteger(quantity) && quantity > 0 ? [[id, quantity]] : [];
    }));
  } catch {
    return {};
  }
}

export function CartIcon({ size = 19 }) {
  return (
    <Icon size={size}>
      <path d="M3 4h2l2.4 11h10.2L20 7H6.2" />
      <circle cx="9" cy="19.5" r="1.4" />
      <circle cx="17" cy="19.5" r="1.4" />
    </Icon>
  );
}

function CartDialog({ dialogRef, cart, onRemove, onClose }) {
  const items = products.filter(({ id }) => cart[id]);
  const pricedItems = items.filter(({ price }) => price != null);
  const subtotal = pricedItems.reduce((sum, { id, price }) => sum + price * cart[id], 0);
  const subtotalLabel = pricedItems.length === items.length ? "Subtotal" : "Subtotal for priced items";
  const order = items.map(({ id, name, price }) => `${cart[id]} × ${name} — ${formatPrice(price == null ? null : price * cart[id])}`);
  const message = ["Hello, I'd like to order:", ...order];
  if (pricedItems.length) message.push(`${subtotalLabel}: ${formatPrice(subtotal)}`);

  return (
    <dialog className="store-cart" ref={dialogRef} aria-labelledby="store-cart-title" onClose={onClose}>
      <header className="store-cart__head">
        <h2 id="store-cart-title">Your cart</h2>
        <button className="icon-btn store-cart__close" type="button" aria-label="Close cart" onClick={() => dialogRef.current.close()}>
          <Icon size={18}><path d="m6 6 12 12M18 6 6 18" /></Icon>
        </button>
      </header>
      {items.length ? (
        <>
          <ul className="store-cart__items">
            {items.map(({ id, name, image, price }) => (
              <li key={id}>
                <img src={image} alt="" width="60" height="60" />
                <div><strong>{name}</strong><span>{cart[id]} × {formatPrice(price)}</span></div>
                <button className="link-btn" type="button" aria-label={`Remove ${name}`} onClick={() => onRemove(id)}>Remove</button>
              </li>
            ))}
          </ul>
          {pricedItems.length > 0 && <p className="store-cart__subtotal"><span>{subtotalLabel}</span><strong>{formatPrice(subtotal)}</strong></p>}
          <a className="btn store-cart__order" href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message.join("\n"))}`} target="_blank" rel="noreferrer">
            <WhatsAppIcon size={18} /> Order on WhatsApp
          </a>
        </>
      ) : <p>Your cart is empty.</p>}
    </dialog>
  );
}

export function StoreCart({ children }) {
  const dialogRef = useRef(null);
  const [cart, setCart] = useState(readCart);
  const [cartOpen, setCartOpen] = useState(false);
  const [lastAdded, setLastAdded] = useState(null);
  const cartCount = Object.values(cart).reduce((sum, quantity) => sum + quantity, 0);

  useEffect(() => {
    try {
      window.localStorage.setItem(cartKey, JSON.stringify(cart));
    } catch {
      // Keep the cart usable when browser storage is unavailable.
    }
  }, [cart]);

  useEffect(() => {
    if (!lastAdded) return;
    const timer = window.setTimeout(() => setLastAdded(null), 1200);
    return () => window.clearTimeout(timer);
  }, [lastAdded]);

  function addToCart({ id, name }) {
    setCart((current) => ({ ...current, [id]: Math.min(Number.MAX_SAFE_INTEGER, (current[id] ?? 0) + 1) }));
    setLastAdded({ id, name });
  }

  function removeFromCart(id) {
    setCart((current) => {
      const remaining = { ...current };
      delete remaining[id];
      return remaining;
    });
  }

  function openCart() {
    dialogRef.current.showModal();
    setCartOpen(true);
  }

  return (
    <CartContext.Provider value={{ cartCount, cartOpen, lastAdded, addToCart, openCart }}>
      {children}
      <span className="visually-hidden" role="status">
        {lastAdded && `${lastAdded.name} added to cart. ${cartCount} ${cartCount === 1 ? "item" : "items"} in cart.`}
      </span>
      <CartDialog dialogRef={dialogRef} cart={cart} onRemove={removeFromCart} onClose={() => setCartOpen(false)} />
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
