import { useState } from "react";
import { adminShopRequest } from "../../shop/api.js";
import { accountFields, paymentLabels } from "../../shop/labels.js";
import { PageHeading } from "../AdminChrome.jsx";
import { Field } from "../EditorFields.jsx";
import { Failure, Remote, useAction, useRemote } from "./remote.jsx";

function SettingsForm({ initial }) {
  const [form, setForm] = useState(initial);
  const [message, setMessage] = useState("");
  const { busy, error, run } = useAction();
  const patch = (fields) => { setMessage(""); setForm((current) => ({ ...current, ...fields })); };
  const patchMethod = (id, fields) => patch({ payments: { ...form.payments, [id]: { ...form.payments[id], ...fields } } });
  const save = () => run("save", async () => {
    setForm(await adminShopRequest("/settings", { method: "PUT", payload: form }));
    setMessage("Saved. Customers see this now.");
  });
  return <form onSubmit={(event) => { event.preventDefault(); save(); }}>
    <PageHeading title="Payment & shipping" detail="These settings go live as soon as you save."><button type="submit" className="admin-primary" disabled={Boolean(busy)}>{busy ? "Saving…" : "Save"}</button></PageHeading>
    <Failure error={error} />
    {message && <p className="admin-status" role="status">{message}</p>}
    <fieldset className="admin-plain-fieldset admin-order-settings" disabled={Boolean(busy)}>
      <section className="admin-panel admin-order-card"><h2>Shipping</h2><div className="admin-fields">
        <Field label="Shipping fee (PKR)" numeric required min="0" step="1" value={form.shippingFee} onChange={(shippingFee) => patch({ shippingFee })} />
        <Field label="Free shipping above (PKR)" numeric min="0" step="1" placeholder="Empty = never free" value={form.freeShippingOver} onChange={(freeShippingOver) => patch({ freeShippingOver })} />
      </div></section>
      {Object.entries(paymentLabels).map(([id, label]) => {
        const method = form.payments[id] ?? {};
        const fields = accountFields.filter(([key]) => id === "bank_transfer" || !["bankName", "iban"].includes(key));
        return <section className="admin-panel admin-order-card" key={id}><h2>{label}</h2>
          <label className="admin-check"><input type="checkbox" checked={method.enabled ?? false} onChange={(event) => patchMethod(id, { enabled: event.target.checked })} /> Offer this at checkout</label>
          {id !== "cod" && <>
            {method.enabled && !method.accountNumber && !method.iban && <p className="admin-status">Add an account number to show this at checkout.</p>}
            <div className="admin-fields">{fields.map(([key, name]) => <Field key={key} label={name} maxLength="100" value={method[key]} onChange={(value) => patchMethod(id, { [key]: value })} />)}
              <Field label="Instructions for the customer" multiline wide maxLength="500" value={method.instructions} onChange={(instructions) => patchMethod(id, { instructions })} />
            </div>
          </>}
        </section>;
      })}
    </fieldset>
  </form>;
}

export default function CheckoutSettings() {
  return <Remote remote={useRemote("/settings")}>{(settings) => <SettingsForm initial={settings} />}</Remote>;
}
