import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { adminShopRequest } from "../../shop/api.js";
import { optionsOf, rupees } from "../../shop/labels.js";
import { AdminIcon } from "../AdminChrome.jsx";

export function useRemote(path) {
  const [state, setState] = useState({ path: null, data: null, error: "" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    setState((current) => ({ ...current, error: "" }));
    adminShopRequest(path, { signal: controller.signal }).then((data) => {
      if (!controller.signal.aborted) setState({ path, data, error: "" });
    }).catch((failure) => {
      if (!controller.signal.aborted) setState((current) => ({ ...current, error: failure.message }));
    });
    return () => controller.abort();
  }, [path, attempt]);
  return { ...state, loading: state.path !== path && !state.error, reload: () => setAttempt((value) => value + 1), setData: (data) => setState({ path, data, error: "" }),
    updateData: (change) => setState((current) => current.data ? { ...current, data: change(current.data) } : current) };
}

// Runs one action at a time and keeps its error for the page to show.
export function useAction() {
  const [busy, setBusy] = useState("");
  const [error, setError] = useState("");
  const run = useCallback(async (name, action) => {
    setBusy(name);
    setError("");
    try { return await action(); } catch (failure) { setError(failure.message); } finally { setBusy(""); }
  }, []);
  return { busy, error, run };
}

export function Failure({ error, retry }) {
  return error ? <p className="admin-status" role="alert">{error} {retry && <button type="button" onClick={retry}>Try again</button>}</p> : null;
}

export function Remote({ remote, back, children }) {
  const { data, error, loading, reload } = remote;
  if (error) return <><Failure error={error} retry={reload} />{back}</>;
  if (loading || !data) return <p className="admin-panel" role="status">Loading…</p>;
  return children(data);
}

export const BackLink = ({ to, children }) => <Link className="admin-order-back" to={to}><AdminIcon name="left" size={16} /> {children}</Link>;
export const Status = ({ value, children }) => <span className="admin-order-status" data-value={value}>{children}</span>;

export function Lines({ items, mediaUrls = {} }) {
  return <ul className="admin-order-lines">{items.map((item, index) => <li key={index}>
    <span className="admin-cat-thumb">{mediaUrls[item.image] ? <img src={mediaUrls[item.image]} alt="" loading="lazy" /> : <AdminIcon name="image" size={18} />}</span>
    <span className="admin-cat-label"><strong>{item.name}</strong><small>{[optionsOf(item), `${item.quantity} × ${rupees(item.unitPrice)}`].filter(Boolean).join(" · ")}</small></span>
    <span>{rupees(item.unitPrice * item.quantity)}</span>
  </li>)}</ul>;
}

export function Totals({ subtotal, discount = 0, shipping, total, discountCode, shippingDiscount = 0 }) {
  return <dl className="admin-order-totals">
    <div><dt>Subtotal</dt><dd>{rupees(subtotal)}</dd></div>
    {discount > 0 && <div><dt>Discount{discountCode && ` (${discountCode})`}</dt><dd>− {rupees(discount)}</dd></div>}
    {shippingDiscount > 0 && <div><dt>Free shipping ({discountCode})</dt><dd>Saves {rupees(shippingDiscount)}</dd></div>}
    <div><dt>Shipping</dt><dd>{shipping === 0 ? "Free" : rupees(shipping)}</dd></div>
    <div><dt>Total</dt><dd>{rupees(total)}</dd></div>
  </dl>;
}
