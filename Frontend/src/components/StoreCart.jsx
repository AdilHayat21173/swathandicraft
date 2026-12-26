import { useStorefront } from "../storefront/StorefrontContent.jsx";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { shopRequest } from "../shop/api.js";
import { DiscountCode, savingsOf } from "../shop/DiscountCode.jsx";
import { useShop } from "../shop/ShopContext.jsx";
import Icon from "./Icon.jsx";

const cartKey = "swati-best-sellers-cart";
const discountKey = "swati-discount-code";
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

function readDiscount() {
  try { return window.localStorage.getItem(discountKey) ?? ""; } catch { return ""; }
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

// WhatsApp is used for products without a price, and as a backup if checkout cannot be reached.
export function whatsappLink(site, items, intro) {
  const lines = items.map(({ name, price, quantity, color, size }) => {
    const options = [color, size && `Size ${size}`].filter(Boolean).join(", ");
    return `${quantity} × ${name}${options ? ` (${options})` : ""} — ${formatPrice(price == null ? null : price * quantity)}`;
  });
  return `https://wa.me/${site.whatsapp}?text=${encodeURIComponent([intro, ...lines].join("\n"))}`;
}

// Asks the server what the code takes off, each time the cart changes.
function useDiscountQuote(items, code, ready) {
  const [quote, setQuote] = useState(null);
  const request = JSON.stringify({ items, discountCode: code });
  useEffect(() => {
    setQuote((current) => code && items.length && current?.code === code ? current : null);
    if (!ready || !code || !items.length) return;
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      shopRequest("/quote", { payload: JSON.parse(request), signal: controller.signal }).then((result) => { if (!controller.signal.aborted) setQuote({ code, request, result }); })
        .catch((failure) => { if (!controller.signal.aborted) setQuote({ code, request, result: { discountError: failure.message } }); });
    }, 250);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [request, ready]);
  return { quote: quote?.result ?? null, updating: Boolean(code) && quote?.request !== request };
}

function CartDrawer({ dialogRef, items, onRemove, onQuantity, discountCode, onDiscount }) {
  const { site } = useStorefront();
  const { config, ready } = useShop();
  const navigate = useNavigate();
  const priced = items.filter(({ price }) => price != null);
  const unpriced = items.filter(({ price }) => price == null);
  const subtotal = priced.reduce((sum, { quantity, price }) => sum + price * quantity, 0);
  const quoteItems = priced.map(({ id, quantity, color, size }) => ({ id, quantity, color, size }));
  const { quote, updating } = useDiscountQuote(quoteItems, discountCode, ready);
  const freeOver = config?.freeShippingOver;
  const close = () => dialogRef.current.close();

  return (
    <dialog className="store-cart" ref={dialogRef} aria-labelledby="store-cart-title" onClick={(event) => { if (event.target === event.currentTarget) close(); }}>
      <header className="store-cart__head">
        <h2 id="store-cart-title">Your cart</h2>
        <button className="icon-btn store-cart__close" type="button" aria-label="Close cart" onClick={close}>
          <Icon size={22}><path d="m6 6 12 12M18 6 6 18" /></Icon>
        </button>
      </header>
      {items.length ? (
        <>
          <div className="store-cart__body">
            {freeOver != null && priced.length > 0 && <div className="store-cart__free">
              <p>{subtotal > freeOver ? "You get free delivery." : `Free delivery on orders above ${formatPrice(freeOver)}.`}</p>
              <progress max={freeOver || 1} value={Math.min(subtotal, freeOver)} aria-label="Progress to free delivery" />
            </div>}
            <ul className="store-cart__items">
              {items.map(({ key, id, name, image, price, quantity, color, size }) => (
                <li key={key}>
                  <Link to={`/product/${id}`} onClick={close} tabIndex={-1} aria-hidden="true"><img src={image} alt="" width="84" height="96" loading="lazy" decoding="async" /></Link>
                  <div>
                    <Link className="store-cart__name" to={`/product/${id}`} onClick={close}>{name}</Link>
                    {(color || size) && <span>{[color, size && `Size ${size}`].filter(Boolean).join(" · ")}</span>}
                    <span>{formatPrice(price)}</span>
                    <div className="store-cart__controls">
                      <div className="store-cart__quantity" role="group" aria-label={`Quantity of ${name}`}>
                        <button type="button" aria-label="One less" disabled={quantity <= 1} onClick={() => onQuantity(key, quantity - 1)}>−</button>
                        <span>{quantity}</span>
                        <button type="button" aria-label="One more" disabled={quantity >= 99} onClick={() => onQuantity(key, quantity + 1)}>+</button>
                      </div>
                      <button className="link-btn" type="button" aria-label={`Remove ${name}`} onClick={() => onRemove(key)}>Remove</button>
                    </div>
                  </div>
                  {price != null && <strong>{formatPrice(price * quantity)}</strong>}
                </li>
              ))}
            </ul>
          </div>
          <footer className="store-cart__foot">
            {unpriced.length > 0 && <p>{priced.length ? "Products without a price are not part of checkout." : "Ask us for the price of these products."}
              {" "}<a href={whatsappLink(site, unpriced, "Hello, what is the price of:")} target="_blank" rel="noreferrer">Ask the price on WhatsApp</a></p>}
            {priced.length > 0 && <>
              <p className="store-cart__subtotal"><span>Subtotal</span><strong>{formatPrice(subtotal)}</strong></p>
              {ready && <DiscountCode code={discountCode} onChange={onDiscount} items={quoteItems} quote={quote} />}
              {quote?.discountCode && savingsOf(quote) > 0 && <div className="store-cart__discount" aria-busy={updating}>
                <p><span>Discount</span><span>{quote.discount > 0 ? `− ${formatPrice(quote.discount)}` : "Free delivery"}</span></p>
                {quote.discount > 0 && <p className="store-cart__subtotal"><span>Total</span><strong>{formatPrice(quote.subtotal - quote.discount)}</strong></p>}
              </div>}
              <p>Delivery is calculated at checkout.</p>
              <button className="btn store-cart__checkout" type="button" onClick={() => { close(); navigate("/checkout"); }}>Checkout</button>
            </>}
            <button className="link-btn" type="button" onClick={close}>Continue shopping</button>
          </footer>
        </>
      ) : <div className="store-cart__empty">
        <CartIcon size={44} /><p>Your cart is empty.</p>
        <Link className="btn" to="/shop" onClick={close}>Shop all products</Link>
      </div>}
    </dialog>
  );
}

export function StoreCart({ children }) {
  const { products, isPreview } = useStorefront();
  const dialogRef = useRef(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [cart, setCart] = useState(() => isPreview ? {} : readCart());
  const [discountCode, setDiscountCode] = useState(() => isPreview ? "" : readDiscount());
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
    try {
      if (isPreview) return;
      if (discountCode) window.localStorage.setItem(discountKey, discountCode);
      else window.localStorage.removeItem(discountKey);
    } catch { /* The code still works until the page is closed. */ }
  }, [discountCode, isPreview]);

  useEffect(() => { dialogRef.current.close(); }, [pathname]);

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
    openCart();
  }

  function removeFromCart(key) {
    setCart((current) => {
      const remaining = { ...current };
      delete remaining[key];
      return remaining;
    });
  }

  function setQuantity(key, quantity) {
    setCart((current) => current[key] ? { ...current, [key]: { ...current[key], quantity } } : current);
  }

  function removeItems(keys) {
    setCart((current) => Object.fromEntries(Object.entries(current).filter(([key]) => !keys.includes(key))));
  }

  function addRecovered(recovered) {
    setCart((current) => ({ ...current, ...Object.fromEntries(recovered.map((item) => [itemKey(item), item])) }));
  }

  function openCart() {
    if (!dialogRef.current.open) dialogRef.current.showModal();
  }

  function buyNow({ id, price }) {
    setCart((current) => current[id] ? current : { ...current, [id]: { id, quantity: 1 } });
    if (price == null) openCart();
    else navigate("/checkout");
  }

  return (
    <CartContext.Provider value={{ items, removeItems, addRecovered, cartCount, lastAdded, addToCart, buyNow, openCart, discountCode, setDiscountCode }}>
      {children}
      <span className="visually-hidden" role="status">
        {lastAdded && `${lastAdded.name} added to cart. ${cartCount} ${cartCount === 1 ? "item" : "items"} in cart.`}
      </span>
      <CartDrawer dialogRef={dialogRef} items={items} onRemove={removeFromCart} onQuantity={setQuantity} discountCode={discountCode} onDiscount={setDiscountCode} />
    </CartContext.Provider>
  );
}

export function useCart() {
  return useContext(CartContext);
}
