import { useEffect, useId, useState } from "react";
import { shopRequest } from "./api.js";
import { rupees } from "./labels.js";
import "../styles/discount.css";

export const savingsOf = ({ discount = 0, shippingDiscount = 0 } = {}) => discount + shippingDiscount;

// The code box for the cart and checkout. The server decides whether a code works; this only shows the answer.
export function DiscountCode({ code, onChange, items, quote }) {
  const id = useId();
  const [value, setValue] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const itemsKey = JSON.stringify(items);
  useEffect(() => { setError(""); }, [itemsKey]);

  async function apply() {
    const candidate = value.trim().toUpperCase();
    if (busy) return;
    if (!candidate) return setError("Enter a discount code.");
    setBusy(true);
    setError("");
    try {
      const next = await shopRequest("/quote", { payload: { items, discountCode: candidate } });
      if (next.discountCode) { onChange(next.discountCode); setValue(""); }
      else setError(next.discountError ?? next.problems[0]?.message ?? "This code cannot be used right now.");
    } catch (failure) { setError(failure.message); } finally { setBusy(false); }
  }

  if (code) {
    const problem = quote?.discountError;
    return <div className="discount-code">
      <p className="discount-code__applied" data-problem={Boolean(problem) || undefined}>
        <span><strong>{code}</strong>{quote?.discountCode === code && <small role="status">You save {rupees(savingsOf(quote))}</small>}</span>
        <button className="link-btn" type="button" aria-label={`Remove discount code ${code}`} onClick={() => onChange("")}>Remove</button>
      </p>
      {problem && <p className="discount-code__error" role="alert">{problem}</p>}
    </div>;
  }
  return <div className="discount-code">
    <label htmlFor={id}>Discount code</label>
    <div>
      <input id={id} value={value} maxLength="40" autoComplete="off" autoCapitalize="characters" spellCheck="false" aria-invalid={Boolean(error)} aria-describedby={error ? `${id}-error` : undefined}
        onChange={(event) => { setValue(event.target.value); setError(""); }}
        onKeyDown={(event) => { if (event.key === "Enter") { event.preventDefault(); apply(); } }} />
      <button className="btn" type="button" disabled={busy} onClick={apply}>{busy ? "Checking…" : "Apply"}</button>
    </div>
    {error && <p className="discount-code__error" id={`${id}-error`} role="alert">{error}</p>}
  </div>;
}
