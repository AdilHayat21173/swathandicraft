import { useEffect, useId } from "react";
import { useStorefront } from "../storefront/StorefrontContent.jsx";
import { accountFields, optionsOf, rupees } from "./labels.js";
import "../styles/shop.css";

export function useTitle(title) {
  const { site } = useStorefront();
  useEffect(() => {
    const previous = document.title;
    document.title = `${title} | ${site.name}`;
    return () => { document.title = previous; };
  }, [title, site.name]);
}

export function TextField({ label, value, onChange, multiline, optional, wide, ...props }) {
  const id = useId();
  const Control = multiline ? "textarea" : "input";
  return <div className={`shop-field${wide ? " shop-field--wide" : ""}`}>
    <label htmlFor={id}>{label}{optional && <small> (optional)</small>}</label>
    <Control {...props} id={id} value={value} onChange={(event) => onChange(event.target.value)} />
  </div>;
}

export function AddressFields({ value, onChange }) {
  const field = (key) => ({ value: value[key], onChange: (next) => onChange({ [key]: next }) });
  return <>
    <TextField wide label="Address" autoComplete="street-address" placeholder="House, street and area" required maxLength="300" {...field("line")} />
    <TextField label="City" autoComplete="address-level2" required maxLength="100" {...field("city")} />
    <TextField label="Province" optional autoComplete="address-level1" maxLength="100" {...field("province")} />
    <TextField label="Postal code" optional autoComplete="postal-code" inputMode="numeric" maxLength="20" {...field("postalCode")} />
  </>;
}

export function OrderLines({ lines }) {
  const { products } = useStorefront();
  return <ul className="shop-lines">{lines.map((line, index) => {
    const product = products.find(({ id }) => id === line.productId);
    const image = product?.colors?.find(({ name }) => name === line.color)?.images?.[0] ?? product?.image;
    return <li key={index}>
      {image ? <img src={image} alt="" width="56" height="56" loading="lazy" /> : <span className="shop-lines__blank" />}
      <div><strong>{line.name}</strong><span>{[optionsOf(line), `Qty ${line.quantity}`].filter(Boolean).join(" · ")}</span></div>
      <span>{rupees(line.unitPrice * line.quantity)}</span>
    </li>;
  })}</ul>;
}

export function Totals({ subtotal, discount = 0, shipping, total, discountCode, shippingDiscount = 0 }) {
  return <dl className="shop-totals">
    <div><dt>Subtotal</dt><dd>{rupees(subtotal)}</dd></div>
    {discount > 0 && <div><dt>Discount{discountCode && ` (${discountCode})`}</dt><dd>− {rupees(discount)}</dd></div>}
    {shippingDiscount > 0 && <div><dt>Free delivery ({discountCode})</dt><dd>Saves {rupees(shippingDiscount)}</dd></div>}
    <div><dt>Delivery</dt><dd>{shipping === 0 ? "Free" : rupees(shipping)}</dd></div>
    <div className="shop-totals__total"><dt>Total</dt><dd>{rupees(total)}</dd></div>
  </dl>;
}

export function AccountDetails({ method }) {
  return <div className="shop-account-details">
    <dl>{accountFields.filter(([key]) => method[key]).map(([key, label]) => <div key={key}><dt>{label}</dt><dd>{method[key]}</dd></div>)}</dl>
    {method.instructions && <p>{method.instructions}</p>}
  </div>;
}
