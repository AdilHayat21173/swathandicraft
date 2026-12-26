import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { adminShopRequest } from "../../shop/api.js";
import { dateTime, rupees } from "../../shop/labels.js";
import { AdminIcon, PageHeading } from "../AdminChrome.jsx";
import { Field, Select } from "../EditorFields.jsx";
import ListPage from "../orders/ListPage.jsx";
import { BackLink, Failure, Remote, Status, useAction, useRemote } from "../orders/remote.jsx";
import "../orders/orders.css";
import "./discounts.css";

export const discountsPath = "/admin/discounts";
export function discountsScreen(pathname) {
  if (pathname !== discountsPath && !pathname.startsWith(`${discountsPath}/`)) return null;
  return { id: pathname.slice(discountsPath.length + 1).split("/")[0] || undefined };
}

const typeLabels = { percentage: "Percentage", fixed: "Fixed amount", buy_x_get_y: "Buy X Get Y", free_shipping: "Free shipping" };
const statusLabels = { active: "Active", scheduled: "Scheduled", expired: "Expired", used_up: "Used up", inactive: "Inactive" };
const tones = { active: "paid", scheduled: "shipped", expired: "cancelled", used_up: "cancelled", inactive: "cancelled" };
const DiscountStatus = ({ status }) => <Status value={tones[status]}>{statusLabels[status]}</Status>;
const usage = ({ used, usageLimit }) => `${used.toLocaleString("en")}${usageLimit ? ` of ${usageLimit.toLocaleString("en")}` : ""}`;

function offerOf({ type, value, buyQuantity, getQuantity }) {
  if (type === "free_shipping") return "Free shipping";
  if (type === "fixed") return `${rupees(value ?? 0)} off`;
  if (type === "percentage") return `${value ?? 0}% off`;
  return `Buy ${buyQuantity ?? 0}, get ${getQuantity ?? 0} ${value === 100 ? "free" : `at ${value ?? 0}% off`}`;
}

function DiscountsList() {
  const [version, setVersion] = useState(0);
  const { busy, error, run } = useAction();
  const toggle = ({ id, active }) => run(id, async () => {
    await adminShopRequest(`/discounts/${id}/active`, { payload: { active: !active } });
    setVersion((value) => value + 1);
  });
  return <>
    <Failure error={error} />
    <ListPage key={version} title="Discounts" detail="Codes customers can use in the cart and at checkout. Dates filter by start date." path="/discounts" searchLabel="Search discount code" empty="No discounts yet. Create your first code."
      action={<Link className="admin-button admin-primary" to={`${discountsPath}/new`}><AdminIcon name="plus" size={20} /> Create discount</Link>}
      linkTo={({ id }) => `${discountsPath}/${id}`}
      filters={[
        { key: "status", label: "Discount status", options: [["", "Status: All"], ...Object.entries(statusLabels)] },
        { key: "type", label: "Discount type", options: [["", "Type: All"], ...Object.entries(typeLabels)] },
      ]}
      columns={[
        { label: "Code", render: (discount) => <span className="admin-order-contact"><strong>{discount.code}</strong><small>{offerOf(discount)}</small></span> },
        { label: "Type", render: ({ type }) => typeLabels[type] },
        { label: "Status", render: DiscountStatus },
        { label: "Used", render: usage },
        { label: "Starts", render: ({ startsAt }) => dateTime(startsAt) },
        { label: "Expires", render: ({ endsAt }) => endsAt ? dateTime(endsAt) : "Never" },
        { label: "Action", render: (discount) => <button type="button" className="admin-button--small" disabled={Boolean(busy)} aria-label={`${discount.active ? "Deactivate" : "Activate"} ${discount.code}`}
          onClick={() => toggle(discount)}>{busy === discount.id ? "Saving…" : discount.active ? "Deactivate" : "Activate"}</button> },
      ]} />
  </>;
}

// Dates are typed and shown in Pakistan time, whatever the computer's own time zone is.
const offset = 5 * 60 * 60 * 1000;
const toInput = (iso) => iso ? new Date(Date.parse(iso) + offset).toISOString().slice(0, 16) : "";
const fromInput = (value) => value ? new Date(`${value}:00+05:00`).toISOString() : null;

const blank = () => ({
  code: "", type: "percentage", value: null, buyQuantity: 1, getQuantity: 1, appliesTo: "all", targetIds: [], getAppliesTo: "same", getIds: [],
  minimumAmount: null, usageLimit: null, oncePerCustomer: false, startsAt: toInput(new Date().toISOString()), endsAt: "", active: true,
});
const formOf = (discount) => ({
  ...Object.fromEntries(Object.keys(blank()).map((key) => [key, discount[key]])),
  minimumAmount: discount.minimumAmount || null, startsAt: toInput(discount.startsAt), endsAt: toInput(discount.endsAt),
});

function randomCode() {
  const letters = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  return Array.from(window.crypto.getRandomValues(new Uint8Array(8)), (value) => letters[value % letters.length]).join("");
}

function Picker({ kind, options, selected, onChange }) {
  const [term, setTerm] = useState("");
  const known = new Set(options.map(({ id }) => id));
  const all = [...options, ...selected.filter((id) => !known.has(id)).map((id) => ({ id, name: `No longer in the catalog (${id})` }))];
  const shown = all.filter(({ name }) => name.toLowerCase().includes(term.trim().toLowerCase()));
  return <div className="admin-discount-picker">
    {all.length > 8 && <input type="search" aria-label={`Search ${kind}`} placeholder={`Search ${kind}`} value={term} onChange={(event) => setTerm(event.target.value)}
      onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />}
    <div role="group" aria-label={`Choose ${kind}`}>{shown.map(({ id, name }) => <label className="admin-check" key={id}>
      <input type="checkbox" checked={selected.includes(id)} onChange={(event) => onChange(event.target.checked ? [...selected, id] : selected.filter((entry) => entry !== id))} /> {name}
    </label>)}{!shown.length && <p className="admin-note">Nothing matches.</p>}</div>
    <p className="admin-note" role="status">{selected.length} selected</p>
  </div>;
}

function Summary({ form, discount }) {
  const scope = (kind, ids) => `${ids.length} selected ${kind === "products" ? (ids.length === 1 ? "product" : "products") : (ids.length === 1 ? "category" : "categories")}`;
  const lines = [
    offerOf(form),
    form.appliesTo === "all" ? "All products" : `${form.type === "buy_x_get_y" ? "Buy from" : "For"} ${scope(form.appliesTo, form.targetIds)}`,
    form.type === "buy_x_get_y" && form.getAppliesTo !== "same" && `Get from ${scope(form.getAppliesTo, form.getIds)}`,
    form.minimumAmount ? `Orders of ${rupees(form.minimumAmount)} or more` : "No minimum order",
    form.usageLimit ? `Can be used ${form.usageLimit.toLocaleString("en")} ${form.usageLimit === 1 ? "time" : "times"}` : "No limit on total uses",
    form.oncePerCustomer && "One use per customer",
    form.endsAt ? `Expires ${dateTime(fromInput(form.endsAt))}` : "Never expires",
  ].filter(Boolean);
  return <section className="admin-panel admin-order-card"><h2>Summary</h2>
    <strong>{form.code || "No code yet"}</strong>
    <ul className="admin-discount-summary">{lines.map((line) => <li key={line}>{line}</li>)}</ul>
    {discount && <p className="admin-note">Used {usage(discount)} {discount.used === 1 && !discount.usageLimit ? "time" : "times"}. Cancelled orders are not counted.</p>}
  </section>;
}

function Editor({ discount, options, onSaved }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(() => discount ? formOf(discount) : blank());
  const [saved, setSaved] = useState(form);
  const [message, setMessage] = useState("");
  const { busy, error, run } = useAction();
  const dirty = form !== saved;
  const patch = (fields) => { setMessage(""); setForm((current) => ({ ...current, ...fields })); };
  const offer = form.type === "buy_x_get_y";
  useEffect(() => {
    if (!dirty) return;
    const protect = (event) => event.preventDefault();
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty]);

  function accept(next) {
    const values = formOf(next);
    setForm(values);
    setSaved(values);
    onSaved(next);
  }
  const save = () => run("save", async () => {
    const payload = { ...form, startsAt: fromInput(form.startsAt), endsAt: fromInput(form.endsAt), version: discount?.version };
    const next = await adminShopRequest(discount ? `/discounts/${discount.id}` : "/discounts", { method: discount ? "PUT" : "POST", payload });
    if (!discount) return navigate(`${discountsPath}/${next.id}`, { replace: true });
    accept(next);
    setMessage("Discount saved.");
  });
  const toggle = () => run("toggle", async () => {
    accept(await adminShopRequest(`/discounts/${discount.id}/active`, { payload: { active: !discount.active } }));
    setMessage(discount.active ? "Discount deactivated. Customers can no longer use it." : "Discount activated.");
  });
  const remove = () => {
    if (window.confirm(`Delete ${discount.code}? Orders that used it keep their discount. This cannot be undone.`)) run("delete", async () => {
      await adminShopRequest(`/discounts/${discount.id}`, { method: "DELETE" });
      navigate(discountsPath, { replace: true });
    });
  };
  const scopes = [{ id: "products", name: "Specific products" }, { id: "categories", name: "Specific categories" }];

  return <form onSubmit={(event) => { event.preventDefault(); save(); }}>
    <PageHeading title={discount ? discount.code : "Create discount"} detail={discount ? offerOf(discount) : "Customers type this code in the cart or at checkout."}>
      {discount && <><DiscountStatus {...discount} />
        <button type="button" disabled={Boolean(busy)} onClick={remove}>{busy === "delete" ? "Deleting…" : "Delete"}</button>
        <button type="button" disabled={Boolean(busy) || dirty} onClick={toggle}>{busy === "toggle" ? "Saving…" : discount.active ? "Deactivate" : "Activate"}</button></>}
      <button type="submit" className="admin-primary" disabled={Boolean(busy) || (discount && !dirty)}>{busy === "save" ? "Saving…" : discount ? "Save changes" : "Create discount"}</button>
    </PageHeading>
    <Failure error={error} />
    {message && <p className="admin-status" role="status">{message}</p>}
    <fieldset className="admin-plain-fieldset admin-order-detail" disabled={Boolean(busy)}>
      <div>
        <section className="admin-panel admin-order-card"><h2>Discount code</h2>
          <div className="admin-add">
            <Field label="Code" required minLength="3" maxLength="40" pattern="[A-Za-z0-9_\-]+" title="Letters, numbers, dashes and underscores" autoComplete="off" value={form.code} onChange={(code) => patch({ code: code.toUpperCase() })} />
            <button type="button" onClick={() => patch({ code: randomCode() })}>Generate code</button>
          </div>
        </section>
        <section className="admin-panel admin-order-card"><h2>Discount</h2>
          <div className="admin-fields">
            <Select label="Type" value={form.type} options={Object.entries(typeLabels).map(([id, name]) => ({ id, name }))} onChange={(type) => patch({ type, value: type === "buy_x_get_y" ? 100 : null })} />
            {form.type === "percentage" && <Field label="Percentage off (%)" numeric required min="1" max="100" step="1" value={form.value} onChange={(value) => patch({ value })} />}
            {form.type === "fixed" && <Field label="Amount off (PKR)" numeric required min="1" step="1" value={form.value} onChange={(value) => patch({ value })} />}
            {offer && <>
              <Field label="Discount on the products they get (%)" numeric required min="1" max="100" step="1" value={form.value} onChange={(value) => patch({ value })} />
              <Field label="Customer buys (quantity)" numeric required min="1" max="99" step="1" value={form.buyQuantity} onChange={(buyQuantity) => patch({ buyQuantity })} />
              <Field label="Customer gets (quantity)" numeric required min="1" max="99" step="1" value={form.getQuantity} onChange={(getQuantity) => patch({ getQuantity })} />
            </>}
          </div>
          {offer && <p className="admin-note">100% means free. The offer always goes on the cheapest matching products, and repeats for every full set in the cart.</p>}
        </section>
        <section className="admin-panel admin-order-card"><h2>Products</h2>
          <Select label={offer ? "Customer buys from" : "Applies to"} value={form.appliesTo} options={[{ id: "all", name: "All products" }, ...scopes]} onChange={(appliesTo) => patch({ appliesTo, targetIds: [] })} />
          {form.appliesTo !== "all" && <Picker key={form.appliesTo} kind={form.appliesTo} options={options[form.appliesTo]} selected={form.targetIds} onChange={(targetIds) => patch({ targetIds })} />}
          {offer && <>
            <Select label="Customer gets from" value={form.getAppliesTo} options={[{ id: "same", name: "The same products" }, ...scopes]} onChange={(getAppliesTo) => patch({ getAppliesTo, getIds: [] })} />
            {form.getAppliesTo !== "same" && <Picker key={form.getAppliesTo} kind={form.getAppliesTo} options={options[form.getAppliesTo]} selected={form.getIds} onChange={(getIds) => patch({ getIds })} />}
          </>}
        </section>
        <section className="admin-panel admin-order-card"><h2>Limits</h2>
          <div className="admin-fields">
            <Field label="Minimum order (PKR)" numeric min="0" step="1" placeholder="Empty = no minimum" value={form.minimumAmount} onChange={(minimumAmount) => patch({ minimumAmount })} />
            <Field label="Total number of uses" numeric min="1" step="1" placeholder="Empty = no limit" value={form.usageLimit} onChange={(usageLimit) => patch({ usageLimit })} />
          </div>
          <label className="admin-check"><input type="checkbox" checked={form.oncePerCustomer} onChange={(event) => patch({ oncePerCustomer: event.target.checked })} /> Limit to one use per customer</label>
        </section>
      </div>
      <div>
        <Summary form={form} discount={discount} />
        <section className="admin-panel admin-order-card"><h2>Active dates</h2>
          <Field label="Starts" type="datetime-local" required value={form.startsAt} onChange={(startsAt) => patch({ startsAt })} />
          <Field label="Expires" type="datetime-local" min={form.startsAt} value={form.endsAt} onChange={(endsAt) => patch({ endsAt })} />
          <p className="admin-note">Pakistan time. Leave “Expires” empty for a code that never expires.</p>
        </section>
      </div>
    </fieldset>
  </form>;
}

function SavedDiscount({ id, options }) {
  const remote = useRemote(`/discounts/${id}`);
  return <Remote remote={remote}>{(discount) => <Editor discount={discount} options={options} onSaved={remote.setData} />}</Remote>;
}

function DiscountPage({ id }) {
  const options = useRemote("/discounts/options");
  const back = <BackLink to={discountsPath}>Discounts</BackLink>;
  return <Remote remote={options} back={back}>{(lists) => <>{back}{id === "new" ? <Editor options={lists} /> : <SavedDiscount id={id} options={lists} />}</>}</Remote>;
}

export default function DiscountsSection() {
  const { id } = discountsScreen(useLocation().pathname) ?? {};
  return id ? <DiscountPage key={id} id={id} /> : <DiscountsList />;
}
