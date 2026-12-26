import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { adminShopRequest } from "../../shop/api.js";
import { dateTime, paymentLabels, rupees } from "../../shop/labels.js";
import { AdminIcon, PageHeading } from "../AdminChrome.jsx";
import { Field, Select } from "../EditorFields.jsx";
import ListPage from "./ListPage.jsx";
import { contactOf, CustomerCard, itemSummary } from "./OrdersPages.jsx";
import { BackLink, Failure, Lines, Remote, Status, Totals, useAction, useRemote } from "./remote.jsx";

const draftsPath = "/admin/orders/drafts";

export function DraftsList() {
  return <ListPage title="Drafts" detail="Orders you create by hand for WhatsApp and phone customers." path="/drafts" searchLabel="Search draft, customer or product" empty="No drafts yet. Create one for a WhatsApp or phone order."
    action={<Link className="admin-button admin-primary" to={`${draftsPath}/new`}><AdminIcon name="plus" size={20} /> Create draft</Link>}
    linkTo={({ id }) => `${draftsPath}/${id}`}
    filters={[{ key: "status", label: "Draft status", options: [["", "Open drafts"], ["converted", "Converted"], ["all", "All drafts"]] }]}
    columns={[
      { label: "Draft", render: ({ number }) => <strong>D{number}</strong> },
      { label: "Updated", render: ({ updatedAt }) => dateTime(updatedAt) },
      { label: "Customer", render: contactOf },
      { label: "Items", render: ({ items }) => itemSummary(items) },
      { label: "Total", render: ({ total }) => rupees(total) },
      { label: "Status", render: ({ orderNumber }) => <Status value={orderNumber ? "paid" : "pending"}>{orderNumber ? `Order #${orderNumber}` : "Open"}</Status> },
    ]} />;
}

const blank = { name: "", phone: "", email: "", address: {}, items: [], discount: 0, customShipping: null, paymentMethod: "cod", note: "" };
const formOf = (draft) => ({
  ...Object.fromEntries(Object.keys(blank).map((key) => [key, draft[key] ?? blank[key]])),
  items: draft.items.map((item) => ({ id: item.productId, color: item.color, size: item.size, quantity: item.quantity, price: item.unitPrice })),
});

function ItemRow({ item, product, onChange, onRemove }) {
  const color = product?.colors?.find(({ name }) => name === item.color);
  const sizes = color?.sizes ?? product?.sizes ?? [];
  const name = product?.name ?? `Product ${item.id}`;
  return <li>
    <span className="admin-cat-thumb">{product?.image ? <img src={product.image} alt="" loading="lazy" /> : <AdminIcon name="image" size={18} />}</span>
    <strong>{name}</strong>
    <div className="admin-draft-fields">
      {product?.colors?.length > 1 && <Select label="Color" value={item.color} empty="Choose" options={product.colors.map((entry) => ({ id: entry.name, name: entry.name }))} onChange={(value) => onChange({ color: value, size: "" })} />}
      {sizes.length > 0 && <Select label="Size" value={item.size} empty="Choose" options={sizes.map((size) => ({ id: size, name: size }))} onChange={(size) => onChange({ size })} />}
      <Field label="Quantity" numeric min="1" max="99" step="1" value={item.quantity} onChange={(quantity) => onChange({ quantity })} />
      {product?.price == null ? <Field label="Price (PKR)" numeric min="0" step="1" value={item.price} onChange={(price) => onChange({ price })} />
        : <div className="admin-field"><span>Price</span><p>{rupees(product.price)}</p></div>}
    </div>
    <button type="button" className="admin-icon-button" aria-label={`Remove ${name}`} onClick={onRemove}><AdminIcon name="trash" size={16} /></button>
  </li>;
}

function AddProduct({ products, onAdd }) {
  const [term, setTerm] = useState("");
  const search = term.trim().toLowerCase();
  const shown = search ? products.filter(({ name }) => name.toLowerCase().includes(search)).slice(0, 8) : [];
  return <div className="admin-draft-add">
    <Field label="Add a product" type="search" placeholder="Type a product name" value={term} onChange={setTerm} onKeyDown={(event) => { if (event.key === "Enter") event.preventDefault(); }} />
    {shown.length > 0 && <ul>{shown.map((product) => <li key={product.id}><button type="button" onClick={() => { onAdd(product); setTerm(""); }}>
      <span className="admin-cat-thumb">{product.image && <img src={product.image} alt="" loading="lazy" />}</span>{product.name}<small>{product.price == null ? "No price" : rupees(product.price)}</small>
    </button></li>)}</ul>}
    {search && !shown.length && <p className="admin-note" role="status">No product matches “{term.trim()}”.</p>}
  </div>;
}

function DraftEditor({ draft, products, onSaved }) {
  const navigate = useNavigate();
  const [form, setForm] = useState(() => draft ? formOf(draft) : blank);
  const [saved, setSaved] = useState(form);
  const [quote, setQuote] = useState(null);
  const [quoteError, setQuoteError] = useState("");
  const { busy, error, run } = useAction();
  const converting = useRef(false);
  const byId = new Map(products.map((product) => [product.id, product]));
  const dirty = form !== saved;
  const patch = (fields) => setForm((current) => ({ ...current, ...fields }));
  const patchItem = (index, fields) => setForm((current) => ({ ...current, items: current.items.map((item, position) => position === index ? { ...item, ...fields } : item) }));
  const amounts = JSON.stringify([form.items, form.discount, form.customShipping]);

  useEffect(() => {
    if (!form.items.length) { setQuote(null); setQuoteError(""); return; }
    const controller = new AbortController();
    const timer = window.setTimeout(() => {
      adminShopRequest("/drafts/quote", { payload: { items: form.items, discount: form.discount ?? 0, customShipping: form.customShipping }, signal: controller.signal })
        .then((next) => { setQuote(next); setQuoteError(""); }).catch((failure) => { if (!controller.signal.aborted) { setQuote(null); setQuoteError(failure.message); } });
    }, 300);
    return () => { controller.abort(); window.clearTimeout(timer); };
  }, [amounts]);
  useEffect(() => {
    if (!dirty) return;
    const protect = (event) => event.preventDefault();
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [dirty]);

  const save = () => run("save", async () => {
    const next = await adminShopRequest(draft ? `/drafts/${draft.id}` : "/drafts", { method: draft ? "PUT" : "POST", payload: { ...form, discount: form.discount ?? 0, version: draft?.version } });
    if (!draft) return navigate(`${draftsPath}/${next.id}`, { replace: true });
    const values = formOf(next);
    setForm(values);
    setSaved(values);
    onSaved(next);
  });
  const convert = () => run("convert", async () => {
    if (converting.current) return;
    converting.current = true;
    try {
      const order = await adminShopRequest(`/drafts/${draft.id}/convert`, { payload: { version: draft.version } });
      navigate(`/admin/orders/${order.id}`, { replace: true });
    } finally { converting.current = false; }
  });
  const remove = () => {
    if (window.confirm(`Delete draft D${draft.number}? This cannot be undone.`)) run("delete", async () => {
      await adminShopRequest(`/drafts/${draft.id}`, { method: "DELETE" });
      navigate(draftsPath, { replace: true });
    });
  };
  const addressField = (key, label, props) => <Field label={label} value={form.address[key]} onChange={(value) => patch({ address: { ...form.address, [key]: value } })} {...props} />;

  return <form onSubmit={(event) => { event.preventDefault(); save(); }}>
    <PageHeading title={draft ? `Draft D${draft.number}` : "Create draft"} detail={draft ? `Created by ${draft.createdBy} · updated ${dateTime(draft.updatedAt)}` : "Stock changes only when you convert the draft to an order."}>
      {draft && <button type="button" disabled={Boolean(busy)} onClick={remove}>{busy === "delete" ? "Deleting…" : "Delete"}</button>}
      <button type="submit" className={draft && !dirty ? undefined : "admin-primary"} disabled={Boolean(busy) || (draft && !dirty)}>{busy === "save" ? "Saving…" : "Save draft"}</button>
      {draft && <button type="button" className="admin-primary" disabled={Boolean(busy) || dirty} onClick={convert}>{busy === "convert" ? "Converting…" : "Convert to order"}</button>}
    </PageHeading>
    {draft && dirty && <p className="admin-note" role="status">Save your changes before converting.</p>}
    <Failure error={error} />
    <fieldset className="admin-plain-fieldset admin-order-detail" disabled={Boolean(busy)}>
      <div>
        <section className="admin-panel admin-order-card"><h2>Products</h2>
          <AddProduct products={products} onAdd={({ id, colors, sizes }) => patch({ items: [...form.items, { id, quantity: 1, price: null, color: colors?.length === 1 ? colors[0].name : "", size: sizes?.length === 1 ? sizes[0] : "" }] })} />
          {form.items.length ? <ul className="admin-draft-items">{form.items.map((item, index) => <ItemRow key={index} item={item} product={byId.get(item.id)}
            onChange={(fields) => patchItem(index, fields)} onRemove={() => patch({ items: form.items.filter((_, position) => position !== index) })} />)}</ul>
            : <p className="admin-cat-empty">No products added yet.</p>}
          {quote?.problems.map(({ message }) => <p className="admin-status" key={message}>{message}</p>)}
        </section>
        <section className="admin-panel admin-order-card"><h2>Customer</h2>
          <div className="admin-fields">
            <Field label="Name" maxLength="100" value={form.name} onChange={(name) => patch({ name })} />
            <Field label="Phone" type="tel" placeholder="0300 1234567" value={form.phone} onChange={(phone) => patch({ phone })} />
            <Field label="Email" type="email" value={form.email} onChange={(email) => patch({ email })} />
            {addressField("city", "City")}
            {addressField("line", "Address", { wide: true })}
            {addressField("province", "Province")}{addressField("postalCode", "Postal code")}
            <Field label="Note" multiline wide maxLength="500" value={form.note} onChange={(note) => patch({ note })} />
          </div>
        </section>
      </div>
      <div>
        <section className="admin-panel admin-order-card"><h2>Payment</h2>
          <Field label="Discount (PKR)" numeric min="0" step="1" value={form.discount} onChange={(discount) => patch({ discount })} />
          <Field label="Shipping (PKR)" numeric min="0" step="1" placeholder="Empty = standard shipping" value={form.customShipping} onChange={(customShipping) => patch({ customShipping })} />
          <Select label="Payment method" value={form.paymentMethod} options={Object.entries(paymentLabels).map(([id, name]) => ({ id, name }))} onChange={(paymentMethod) => patch({ paymentMethod })} />
          {quote && <Totals {...quote} />}
          {quoteError && <p className="admin-status" role="alert">{quoteError}</p>}
        </section>
      </div>
    </fieldset>
  </form>;
}

export function DraftPage({ id }) {
  const adding = id === "new";
  const products = useRemote("/products");
  const back = <BackLink to={draftsPath}>Drafts</BackLink>;
  return <Remote remote={products} back={back}>{(list) => <>{back}{adding ? <DraftEditor products={list} /> : <SavedDraft id={id} products={list} />}</>}</Remote>;
}

function SavedDraft({ id, products }) {
  const remote = useRemote(`/drafts/${id}`);
  return <Remote remote={remote}>{(draft) => draft.orderId ? <>
    <PageHeading title={`Draft D${draft.number}`} detail={`Converted ${dateTime(draft.convertedAt)}`}><Link className="admin-button admin-primary" to={`/admin/orders/${draft.orderId}`}>Open order #{draft.orderNumber}</Link></PageHeading>
    <div className="admin-order-detail"><section className="admin-panel admin-order-card"><h2>Items</h2><Lines items={draft.items} mediaUrls={draft.mediaUrls} /></section><CustomerCard {...draft} /></div>
  </> : <DraftEditor draft={draft} products={products} onSaved={remote.setData} />}</Remote>;
}
