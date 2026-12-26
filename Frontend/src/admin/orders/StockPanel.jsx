import { useState } from "react";
import { adminShopRequest } from "../../shop/api.js";
import { Field } from "../EditorFields.jsx";
import { Failure, Remote, useAction, useRemote } from "./remote.jsx";

// Matches how the server tracks stock: the color matters only when there is more than one.
function variantsOf({ colors = [], sizes }) {
  return (colors.length ? colors : [{}]).flatMap((color) => (color.sizes ?? sizes ?? [{ label: "" }]).map(({ label }) => ({ color: colors.length > 1 ? color.name : "", size: label })));
}
const keyOf = ({ color, size }) => JSON.stringify([color, size]);

function StockForm({ product, rows, onSaved }) {
  const saved = new Map(rows.map((row) => [keyOf(row), row.stock]));
  const [changes, setChanges] = useState({});
  const { busy, error, run } = useAction();
  const variants = variantsOf(product);
  const entries = variants.filter((variant) => keyOf(variant) in changes && changes[keyOf(variant)] !== (saved.get(keyOf(variant)) ?? null)).map((variant) => ({ ...variant, stock: changes[keyOf(variant)] }));
  const save = () => run("save", async () => {
    onSaved(await adminShopRequest(`/stock/${product.id}`, { method: "PUT", payload: { entries } }));
    setChanges({});
  });
  return <>
    <div className="admin-fields">{variants.map((variant) => {
      const key = keyOf(variant);
      return <Field key={key} label={[variant.color, variant.size && `Size ${variant.size}`].filter(Boolean).join(" · ") || "In stock"} numeric min="0" step="1" placeholder="Not tracked"
        value={key in changes ? changes[key] : saved.get(key)} onChange={(stock) => setChanges({ ...changes, [key]: stock })} />;
    })}</div>
    <Failure error={error} />
    <div className="admin-actions"><button type="button" disabled={Boolean(busy) || !entries.length} onClick={save}>{busy ? "Saving…" : "Save stock"}</button></div>
  </>;
}

export default function StockPanel({ product }) {
  const remote = useRemote(`/stock/${product.id}`);
  return <section className="admin-panel admin-product-card"><h2>Stock</h2>
    <p className="admin-note">Stock is saved right away, without Publish. It goes down with each order. Leave a box empty to sell without a limit.</p>
    <Remote remote={remote}>{(rows) => <StockForm product={product} rows={rows} onSaved={remote.setData} />}</Remote>
  </section>;
}
