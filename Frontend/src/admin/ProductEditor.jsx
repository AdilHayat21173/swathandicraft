import { useId, useState } from "react";
import { AdminIcon } from "./AdminChrome.jsx";
import { Field, Images, Select } from "./EditorFields.jsx";
import StockPanel from "./orders/StockPanel.jsx";
import ProductMedia from "./ProductMedia.jsx";
import { shopAvailable } from "../shop/api.js";
import { availability, availabilityOptions, availableSlug, categoryCollections, productCollections } from "./productData.js";

export const productFormId = "admin-product-editor";

function VariantOrder({ values, index, name, onChange }) {
  function move(offset) {
    const next = [...values];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  }
  if (values.length < 2) return null;
  return <div className="admin-actions admin-variant-order">
    <button type="button" className="admin-icon-button" disabled={index === 0} aria-label={`Move ${name} earlier`} onClick={() => move(-1)}><AdminIcon name="left" size={15} /></button>
    <button type="button" className="admin-icon-button" disabled={index === values.length - 1} aria-label={`Move ${name} later`} onClick={() => move(1)}><AdminIcon name="right" size={15} /></button>
  </div>;
}

function SizeEditor({ sizes = [], onChange }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  function add() {
    const name = label.trim();
    if (!name || sizes.some((item) => item.label === name)) return;
    onChange([...sizes, { label: name }]);
    setLabel("");
  }
  return <div className="admin-variant">
    <h3>Sizes</h3>
    <div className="admin-variant-row">
      <div className="admin-chips">{sizes.map((item, index) => <span className="admin-chip" key={item.label}>
        {item.label}<button type="button" aria-label={`Remove size ${item.label}`} onClick={() => onChange(sizes.filter((_, position) => position !== index))}><AdminIcon name="close" size={13} /></button>
      </span>)}</div>
      <button type="button" className="admin-text-button" aria-expanded={open} onClick={() => setOpen(!open)}><AdminIcon name="plus" size={16} /> Add size</button>
    </div>
    {open && <div className="admin-add">
      <Field label="New size" value={label} onChange={setLabel} />
      <button type="button" disabled={!label.trim() || sizes.some((item) => item.label === label.trim())} onClick={add}>Add</button>
    </div>}
    {sizes.length > 1 && <details className="admin-stock-details">
      <summary>Size order</summary>
      {sizes.map((item, index) => <div className="admin-add" key={item.label}>
        <span>{item.label}</span>
        <VariantOrder values={sizes} index={index} name={`size ${item.label}`} onChange={onChange} />
      </div>)}
    </details>}
  </div>;
}

function ColorsEditor({ colors = [], onChange }) {
  const [open, setOpen] = useState(false);
  const [label, setLabel] = useState("");
  function add() {
    const name = label.trim();
    if (!name || colors.some((item) => item.name === name)) return;
    onChange([...colors, { name, swatch: "#6b0f2a" }]);
    setLabel("");
  }
  function patch(index, fields) {
    onChange(colors.map((color, position) => position === index ? { ...color, ...fields } : color));
  }
  return <div className="admin-variant">
    <h3>Color variants</h3>
    {colors.map((color, index) => <div className="admin-color-row" key={index}>
      <details>
        <summary><span className="admin-swatch" style={{ background: color.swatch }} /> {color.name}
          <AdminIcon name="chevron" size={17} /></summary>
        <div className="admin-fields">
          <Field label="Color name" value={color.name} onChange={(name) => patch(index, { name })} />
          <Field label="Color swatch" type="color" value={color.swatch} onChange={(swatch) => patch(index, { swatch })} />
        </div>
        <Images values={color.images} onChange={(images) => patch(index, { images })} />
        <SizeEditor sizes={color.sizes} onChange={(sizes) => patch(index, { sizes: sizes.length ? sizes : undefined })} />
        <VariantOrder values={colors} index={index} name={`color ${color.name}`} onChange={onChange} />
      </details>
      <button type="button" className="admin-icon-button" aria-label={`Remove color ${color.name}`} onClick={() => onChange(colors.filter((_, position) => index !== position))}><AdminIcon name="trash" size={17} /></button>
    </div>)}
    <button type="button" className="admin-text-button" aria-expanded={open} onClick={() => setOpen(!open)}><AdminIcon name="plus" size={16} /> Add color</button>
    {open && <div className="admin-add">
      <Field label="New color" value={label} onChange={setLabel} />
      <button type="button" disabled={!label.trim() || colors.some((item) => item.name === label.trim())} onClick={add}>Add</button>
    </div>}
  </div>;
}

export default function ProductEditor({ content, form, changeForm, adding, onSave, refreshMedia, onUploadStatus }) {
  const { product, subcategory, newSubcategory } = form;
  const [addSubcategory, setAddSubcategory] = useState(false);
  const [subcategoryName, setSubcategoryName] = useState("");
  const typeList = useId();
  const tagList = useId();
  const category = content.categories.find(({ id }) => id === product.category);
  const collections = categoryCollections(category);
  const currentCollections = productCollections(category, product.id);
  const initialCollection = currentCollections.length > 1 ? "@current" : currentCollections[0]?.id ?? "";
  const subOptions = [...collections, ...(newSubcategory ? [newSubcategory] : [])].map(({ id, label }) => ({ id, name: label }));
  if (initialCollection === "@current") subOptions.unshift({ id: "@current", name: "Keep current subcategories" });
  const types = [...new Set(content.products.map(({ sub }) => sub).filter(Boolean))].sort();
  const tags = [...new Set(["New", "Offer", "Best seller", ...content.products.map(({ tag }) => tag).filter(Boolean)])];

  function updateProduct(update) {
    changeForm((current) => ({ ...current, product: update(current.product) }));
  }
  const patch = (fields) => updateProduct((item) => ({ ...item, ...fields }));

  function addCollection() {
    const label = subcategoryName.trim();
    if (!label || !category) return;
    const existing = collections.find((item) => item.label.toLowerCase() === label.toLowerCase());
    const id = existing?.id ?? availableSlug(label, collections.map((item) => item.id), "collection");
    changeForm((current) => ({ ...current, subcategory: id, newSubcategory: existing ? undefined : { id, label, productIds: [] } }));
    setSubcategoryName("");
    setAddSubcategory(false);
  }

  const details = <div className="admin-fields admin-product-fields">
    <Field label={<>Product name {!adding && <span className="admin-required">*</span>}</>} value={product.name} required onChange={(name) => patch({ name })} />
    <Field label="Short name" value={product.shortName} onChange={(shortName) => patch({ shortName })} />
    <Field label="Description" value={product.description} multiline wide onChange={(description) => patch({ description })} />
    <Field label="Product type" value={product.sub} list={typeList} placeholder="Select product type" onChange={(sub) => patch({ sub })} />
    <datalist id={typeList}>{types.map((type) => <option key={type} value={type} />)}</datalist>
    <Select label="Category" value={product.category} empty="Select category" options={content.categories.map(({ id, label }) => ({ id, name: label }))}
      onChange={(value) => { setAddSubcategory(false); changeForm((current) => ({ product: { ...current.product, category: value } })); }} />
  </div>;

  const subcategoryField = <div className="admin-subcategory">
    <div className="admin-subcategory-row">
      <Select label="Subcategory" value={subcategory ?? initialCollection} empty="Select subcategory" options={subOptions} disabled={!category}
        onChange={(value) => changeForm((current) => ({ ...current, subcategory: value === "@current" ? undefined : value }))} />
      <button type="button" className="admin-text-button" disabled={!category} aria-expanded={addSubcategory} onClick={() => setAddSubcategory(!addSubcategory)}>
        <AdminIcon name="plus" size={16} /> <span className={adding ? undefined : "visually-hidden"}>Add subcategory</span>
      </button>
    </div>
    {addSubcategory && <div className="admin-add"><Field label="New subcategory name" value={subcategoryName} onChange={setSubcategoryName} />
      <button type="button" disabled={!subcategoryName.trim()} onClick={addCollection}>Add</button></div>}
  </div>;

  const price = <Field label="Price (PKR)" aria-label="Price (PKR)" numeric min="0" step="1" placeholder="Price on request" value={product.price} onChange={(value) => patch({ price: value })} />;
  const stock = <Select label="Availability" value={availability(product)} options={availabilityOptions}
    onChange={(value) => patch({ inStock: value === "request" ? undefined : value === "available" })} />;
  const tag = <><Field label="Tag" value={product.tag} list={tagList} placeholder="e.g. New, Best seller" onChange={(value) => patch({ tag: value })} />
    <datalist id={tagList}>{tags.map((value) => <option key={value} value={value} />)}</datalist></>;
  const sizeGuide = <Field label="Size guide URL" type="url" placeholder="https://" wide={!adding} value={product.sizeGuide} onChange={(value) => patch({ sizeGuide: value })} />;
  const variants = <div className="admin-fields admin-variants">
    <SizeEditor sizes={product.sizes} onChange={(sizes) => patch({ sizes })} />
    <ColorsEditor colors={product.colors} onChange={(colors) => patch({ colors })} />
  </div>;

  return <form className="admin-product-edit" id={productFormId} onSubmit={(event) => { event.preventDefault(); onSave(); }}>
    <div className="admin-product-edit-details">
      <section className="admin-panel admin-product-card">
        <h2>Product details</h2>
        {details}
        {adding ? subcategoryField : <><div className="admin-fields">{subcategoryField}{price}{stock}{tag}{sizeGuide}</div>{variants}</>}
      </section>
      {adding && <>
        <section className="admin-panel admin-product-card"><h2>Pricing &amp; availability</h2><div className="admin-fields">{price}{stock}{tag}{sizeGuide}</div></section>
        <section className="admin-panel admin-product-card"><h2>Variants</h2>{variants}</section>
      </>}
      {!adding && shopAvailable && <StockPanel product={content.products.find(({ id }) => id === product.id) ?? product} />}
    </div>
    <ProductMedia product={product} adding={adding} updateProduct={updateProduct} refreshMedia={refreshMedia} onUploadStatus={onUploadStatus} />
  </form>;
}
