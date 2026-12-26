import { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useSearchParams } from "react-router-dom";
import { useCart, whatsappLink } from "../components/StoreCart.jsx";
import { useStorefront } from "../storefront/StorefrontContent.jsx";
import { shopRequest } from "./api.js";
import { DiscountCode } from "./DiscountCode.jsx";
import { paymentLabels, rupees } from "./labels.js";
import { AccountDetails, AddressFields, OrderLines, TextField, Totals, useTitle } from "./parts.jsx";
import { useShop } from "./ShopContext.jsx";
import { currentVisit } from "./visit.js";

const sessionKey = "swati-checkout";
export const lastOrderKey = "swati-last-order";
const blank = { name: "", email: "", phone: "", line: "", city: "", province: "", postalCode: "", note: "", optOut: false, paymentMethod: "" };
const emailOk = (value) => /^[^\s@]+@[^\s@]+\.[^\s@.]{2,}$/.test(value.trim());
const phoneOk = (value) => /^[\d\s()+.-]+$/.test(value.trim()) && value.replace(/\D/g, "").length >= 10;

export function readSession(key) {
  try { return JSON.parse(window.sessionStorage.getItem(key)); } catch { return null; }
}
export function writeSession(key, value) {
  try {
    if (value) window.sessionStorage.setItem(key, JSON.stringify(value));
    else window.sessionStorage.removeItem(key);
  } catch { /* Checkout still works; it just will not survive a refresh. */ }
}

export default function Checkout() {
  useTitle("Checkout");
  const { status, config, customer, refresh } = useShop();
  const { items, addRecovered, removeItems, openCart, discountCode, setDiscountCode } = useCart();
  const { products, site } = useStorefront();
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [form, setForm] = useState(blank);
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState("");
  const pricedCode = useRef(discountCode);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [busy, setBusy] = useState(false);
  const [restored, setRestored] = useState(false);
  const session = useRef(readSession(sessionKey));
  const queue = useRef(Promise.resolve());
  const placing = useRef(false);
  const restoring = useRef(false);
  const alert = useRef(null);
  const recoverToken = useRef(params.get("recover"));

  const priced = items.filter(({ price }) => price != null);
  const unpriced = items.filter(({ price }) => price == null);
  const cartItems = priced.map(({ id, quantity, color, size }) => ({ id, quantity, color, size }));
  const cartKey = JSON.stringify(cartItems);
  const patch = (fields) => setForm((current) => ({ ...current, ...fields }));
  const reachable = emailOk(form.email) || phoneOk(form.phone);
  const methods = config?.methods ?? [];
  const method = methods.find(({ id }) => id === form.paymentMethod) ?? methods[0];

  function remember(value) {
    session.current = value;
    writeSession(sessionKey, value);
  }
  function finish(order) {
    remember(null);
    writeSession(lastOrderKey, order);
    navigate("/order-confirmed", { replace: true });
  }

  // Continue from a recovery link, or from this tab's own checkout after a refresh.
  useEffect(() => {
    if (status !== "ready" || restoring.current) return;
    restoring.current = true;
    async function restore() {
      const token = recoverToken.current;
      if (token) {
        recoverToken.current = null;
        setParams({}, { replace: true });
        try {
          const saved = await shopRequest("/recovery", { payload: { token } });
          remember({ id: saved.id, token: saved.token });
          addRecovered(saved.items.map((line) => ({
            id: line.productId, quantity: line.quantity, size: line.size || undefined,
            color: products.find(({ id }) => id === line.productId)?.colors?.length > 1 ? line.color : undefined,
          })));
          patch({ name: saved.name, email: saved.email ?? "", phone: saved.phone ?? "" });
          setNotice("Welcome back. We saved your cart for you.");
        } catch (failure) {
          setNotice(failure.message);
        }
      } else if (session.current) {
        try {
          const saved = await shopRequest("/checkouts/load", { payload: session.current });
          if (saved.order) return finish(saved.order);
          patch({ name: saved.name, email: saved.email ?? "", phone: saved.phone ?? "", ...saved.address, optOut: saved.optOut });
        } catch (failure) {
          if (failure.status === 404) remember(null);
        }
      }
      setRestored(true);
    }
    restore();
  }, [status]);

  // Fill in a signed-in customer's details, without replacing anything already typed.
  useEffect(() => {
    if (!restored || !customer) return;
    let active = true;
    shopRequest("/account").then(({ email, addresses: [saved] }) => {
      if (!active) return;
      const known = { email, name: saved?.name, phone: saved?.phone, ...saved?.address };
      setForm((current) => ({ ...current, ...Object.fromEntries(Object.entries(known).filter(([key, value]) => value && !current[key])) }));
    }).catch(() => {});
    return () => { active = false; };
  }, [restored, customer?.id]);

  const details = () => ({
    name: form.name, email: emailOk(form.email) ? form.email : "", phone: phoneOk(form.phone) ? form.phone : "", optOut: form.optOut, items: cartItems, discountCode,
    address: { line: form.line, city: form.city, province: form.province, postalCode: form.postalCode },
  });

  // Saves run one after another, so an older one can never replace a newer one.
  function save(payload) {
    const run = queue.current.then(async () => {
      let saved;
      try {
        saved = await shopRequest("/checkouts", { payload: { ...payload, ...session.current } });
      } catch (failure) {
        // The saved checkout was finished or opened on another device, so start a new one.
        if (!session.current || failure.quote || ![404, 409].includes(failure.status)) throw failure;
        remember(null);
        saved = await shopRequest("/checkouts", { payload });
      }
      remember({ id: saved.id, token: saved.token });
      return saved.quote;
    });
    queue.current = run.catch(() => {});
    return run;
  }

  // Nothing is saved on the server until there is a valid email or phone number.
  useEffect(() => {
    if (!restored || placing.current) return;
    if (!cartItems.length) return setQuote(null);
    let active = true;
    const timer = window.setTimeout(async () => {
      if (placing.current) return;
      pricedCode.current = discountCode;
      try {
        const next = reachable ? await save(details()) : await shopRequest("/quote", { payload: { items: cartItems, discountCode } });
        if (active) { setQuote(next); setQuoteError(""); }
      } catch (failure) {
        if (!active) return;
        if (failure.quote) setQuote(failure.quote);
        else setQuoteError(failure.message);
      }
    // Typing waits for a pause; a new or removed code shows its total at once.
    }, quote && pricedCode.current === discountCode ? 700 : 0);
    return () => { active = false; window.clearTimeout(timer); };
  }, [restored, cartKey, discountCode, reachable, form.name, form.email, form.phone, form.line, form.city, form.province, form.postalCode, form.optOut]);

  async function submit(event) {
    event.preventDefault();
    if (placing.current || !quote) return;
    setError("");
    if (!phoneOk(form.phone)) return showError("Enter a valid phone number, for example 0300 1234567.");
    if (form.email.trim() && !emailOk(form.email)) return showError("Enter a valid email address, or leave it empty.");
    placing.current = true;
    setBusy(true);
    try {
      await queue.current;
      if (!session.current) await save(details());
      const order = await shopRequest("/orders", {
        payload: { ...details(), ...session.current, note: form.note, paymentMethod: method?.id, expectedTotal: quote.total, visit: currentVisit() },
      });
      removeItems(priced.map(({ key }) => key));
      setDiscountCode("");
      refresh();
      finish(order);
    } catch (failure) {
      if (failure.quote) setQuote(failure.quote);
      if (failure.status === 404) remember(null);
      showError(failure.message);
      placing.current = false;
      setBusy(false);
    }
  }
  function showError(message) {
    setError(message);
    window.requestAnimationFrame(() => alert.current?.focus());
  }

  if (status === "loading" || (status === "ready" && !restored)) return <p className="container route-loading" role="status">Loading checkout…</p>;
  if (status === "unavailable") return <section className="section container shop-message">
    <h1>Checkout is not available right now</h1><p>Your cart is saved. Try again in a few minutes, or send us your order on WhatsApp.</p>
    <div className="shop-actions"><button className="btn" type="button" onClick={refresh}>Try again</button>{items.length > 0 && <a className="link-btn" href={whatsappLink(site, items, "Hello, I'd like to order:")} target="_blank" rel="noreferrer">Send order on WhatsApp</a>}</div>
  </section>;
  if (!priced.length && !busy) return <section className="section container shop-message">
    <h1>{unpriced.length ? "These products need a price" : "Your cart is empty"}</h1>
    {notice && <p role="status">{notice}</p>}
    <p>{unpriced.length ? "Open your cart to ask us for the price on WhatsApp." : "Add something you like, then come back here."}</p>
    {unpriced.length ? <button className="btn" type="button" onClick={openCart}>Open cart</button> : <Link className="btn" to="/shop">Shop all products</Link>}
  </section>;

  return <section className="section container shop-checkout">
    <h1>Checkout</h1>
    {notice && <p className="shop-notice" role="status">{notice}</p>}
    <form onSubmit={submit}>
      <div className="shop-checkout__form">
        <fieldset disabled={busy}>
          <legend>Contact</legend>
          <div className="shop-fields">
            <TextField label="Phone number" type="tel" autoComplete="tel" placeholder="0300 1234567" required maxLength="30" value={form.phone} onChange={(phone) => patch({ phone })} />
            <TextField label="Email" optional type="email" autoComplete="email" maxLength="254" value={form.email} onChange={(email) => patch({ email })} />
          </div>
          <p className="shop-privacy">When you enter your phone or email, we save this checkout so we can help you finish it. We use it only for your order and never sell it.</p>
          <label className="shop-check"><input type="checkbox" checked={form.optOut} onChange={(event) => patch({ optOut: event.target.checked })} /> Don’t send me reminders if I leave without ordering</label>
          {config.login && !customer && <p className="shop-privacy">Have an account? <Link to="/login">Sign in</Link>. You can also order without one.</p>}
        </fieldset>
        <fieldset disabled={busy}>
          <legend>Delivery</legend>
          <div className="shop-fields">
            <TextField wide label="Full name" autoComplete="name" required maxLength="100" value={form.name} onChange={(name) => patch({ name })} />
            <AddressFields value={form} onChange={patch} />
            <TextField wide multiline label="Note for us" optional rows="2" maxLength="500" value={form.note} onChange={(note) => patch({ note })} />
          </div>
        </fieldset>
        <fieldset disabled={busy}>
          <legend>Payment</legend>
          {methods.length ? <div className="shop-methods">{methods.map((entry) => <div key={entry.id} data-selected={entry.id === method.id}>
            <label><input type="radio" name="payment" checked={entry.id === method.id} onChange={() => patch({ paymentMethod: entry.id })} /> {paymentLabels[entry.id]}</label>
            {entry.id === method.id && (entry.id === "cod" ? <p>Pay in cash when your order arrives.</p>
              : <><AccountDetails method={entry} /><p>Place your order first, then send the payment. We ship it after we receive the payment.</p></>)}
          </div>)}</div> : <p role="alert">No payment method is available right now. Please order on WhatsApp.</p>}
        </fieldset>
      </div>
      <aside className="shop-summary" aria-label="Order summary">
        <header><h2>Order summary</h2><button className="link-btn" type="button" onClick={openCart}>Edit cart</button></header>
        {quote ? <>
          <OrderLines lines={quote.lines} />
          {quote.problems.length > 0 && <div className="shop-alert" role="alert">{quote.problems.map(({ message }) => <p key={message}>{message}</p>)}<p>Remove or change these in your cart.</p></div>}
          <DiscountCode code={discountCode} onChange={setDiscountCode} items={cartItems} quote={quote} />
          <Totals {...quote} />
          {config.freeShippingOver !== null && quote.shipping > 0 && <p className="shop-privacy">Free delivery on orders above {rupees(config.freeShippingOver)}.</p>}
        </> : quoteError ? null : <p role="status">Calculating your total…</p>}
        {quoteError && <p className="shop-alert" role="alert">{quoteError}</p>}
        {unpriced.length > 0 && <p className="shop-privacy">Not included, because we need to confirm the price: {unpriced.map(({ name }) => name).join(", ")}. Ask us on WhatsApp from your cart.</p>}
        {error && <p className="shop-alert" role="alert" tabIndex={-1} ref={alert}>{error}</p>}
        <button className="btn shop-submit" type="submit" disabled={busy || !quote || !quote.lines.length || quote.problems.length > 0 || !method}>{busy ? "Placing your order…" : `Place order${quote ? ` · ${rupees(quote.total)}` : ""}`}</button>
      </aside>
    </form>
  </section>;
}
