import { useStorefront } from "../storefront/StorefrontContent.jsx";
import { createContext, useContext, useEffect, useRef, useState } from "react";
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
    return Object.fromEntries(Object.entries(saved ?? {}).flatMap(([key, value]) => {
      const entry = typeof value === "number" ? { id: Number(key), quantity: value } : value;
      if (!Number.isSafeInteger(entry?.id) || !Number.isSafeInteger(entry.quantity) || entry.quantity <= 0) return [];

      const { id, quantity } = entry;
      const color = typeof entry.color === "string" ? entry.color : undefined;
      const size = typeof entry.size === "string" ? entry.size : undefined;
      const item = { id, quantity, color, size };
      return [[itemKey(item), item]];
    }));
  } catch {
    return {};
  }
}

function itemKey({ id, color, size }) {
  return color || size ? JSON.stringify([id, color, size]) : String(id);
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

function CartDialog({ dialogRef, items, onRemove }) {
  const { site } = useStorefront();
  const pricedItems = items.filter(({ price }) => price != null);
  const subtotal = pricedItems.reduce((sum, { quantity, price }) => sum + price * quantity, 0);
  const subtotalLabel = pricedItems.length === items.length ? "Subtotal" : "Subtotal for priced items";
  const order = items.map(({ name, price, quantity, color, size }) => {
    const options = [color, size && `Size ${size}`].filter(Boolean).join(", ");
    return `${quantity} × ${name}${options ? ` (${options})` : ""} — ${formatPrice(price == null ? null : price * quantity)}`;
  });
  const message = ["Hello, I'd like to order:", ...order];
  if (pricedItems.length) message.push(`${subtotalLabel}: ${formatPrice(subtotal)}`);

  return (
    <dialog className="store-cart" ref={dialogRef} aria-labelledby="store-cart-title">
      <header className="store-cart__head">
        <h2 id="store-cart-title">Your cart</h2>
        <button className="icon-btn store-cart__close" type="button" aria-label="Close cart" onClick={() => dialogRef.current.close()}>
          <Icon size={18}><path d="m6 6 12 12M18 6 6 18" /></Icon>
        </button>
      </header>
      {items.length ? (
        <>
          <ul className="store-cart__items">
            {items.map(({ key, name, image, price, quantity, color, size }) => (
              <li key={key}>
                <img src={image} alt="" width="60" height="60" loading="lazy" decoding="async" />
                <div>
                  <strong>{name}</strong>
                  {(color || size) && <span>{[color, size && `Size ${size}`].filter(Boolean).join(" · ")}</span>}
                  <span>{quantity} × {formatPrice(price)}</span>
                </div>
                <button className="link-btn" type="button" aria-label={`Remove ${name}`} onClick={() => onRemove(key)}>Remove</button>
              </li>
            ))}
          </ul>
          {pricedItems.length > 0 && <p className="store-cart__subtotal"><span>{subtotalLabel}</span><strong>{formatPrice(subtotal)}</strong></p>}
          <a className="btn store-cart__order" href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message.join("\n"))}`} target="_blank" rel="noreferrer">
            <WhatsAppIcon size={18} /> {site.whatsappLabel}
          </a>
        </>
      ) : <p>Your cart is empty.</p>}
    </dialog>
  );
}

export function StoreCart({ children }) {
  const { products, isPreview } = useStorefront();
  const dialogRef = useRef(null);
  const [cart, setCart] = useState(() => isPreview ? {} : readCart());
  const [lastAdded, setLastAdded] = useState(null);
  const productsById = new Map(products.map((product) => [product.id, product]));
  const items = Object.entries(cart).flatMap(([key, item]) => {
    const product = productsById.get(item.id);
    return product ? [{ ...product, ...item, key }] : [];
  });
  const cartCount = items.reduce((sum, { quantity }) => sum + quantity, 0);

  useEffect(() => {
    try {
      if (!isPreview) window.localStorage.setItem(cartKey, JSON.stringify(cart));
    } catch {
      // Keep the cart usable when browser storage is unavailable.
    }
  }, [cart, isPreview]);

  useEffect(() => {
    if (!lastAdded) return;
    const timer = window.setTimeout(() => setLastAdded(null), 1200);
    return () => window.clearTimeout(timer);
  }, [lastAdded]);

  function addToCart({ id, name }, { color, size } = {}) {
    const item = { id, color, size };
    const key = itemKey(item);
    setCart((current) => ({
      ...current,
      [key]: { ...item, quantity: Math.min(Number.MAX_SAFE_INTEGER, (current[key]?.quantity ?? 0) + 1) },
    }));
    setLastAdded({ ...item, name });
  }

  function removeFromCart(key) {
    setCart((current) => {
      const remaining = { ...current };
      delete remaining[key];
      return remaining;
    });
  }

  function openCart() {
    dialogRef.current.showModal();
  }

  function buyNow({ id }) {
    setCart((current) => current[id] ? current : { ...current, [id]: { id, quantity: 1 } });
    openCart();
  }

  return (
    <CartContext.Provider value={{ cartCount, lastAdded, addToCart, buyNow, openCart }}>
      {children}
      <span className="visually-hidden" role="status">
        {lastAdded && `${lastAdded.name} added to cart. ${cartCount} ${cartCount === 1 ? "item" : "items"} in cart.`}
      </span>
      <CartDialog dialogRef={dialogRef} items={items} onRemove={removeFromCart} />
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
