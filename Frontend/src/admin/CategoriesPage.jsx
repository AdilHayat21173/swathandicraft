import { useContext, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AdminIcon, RowMenu } from "./AdminChrome.jsx";
import { AddNamed, Field, MediaContext } from "./EditorFields.jsx";
import { CategoryProducts, MediaTile, PickedItems, plural, productCount, RowTools, Thumb, VideoTiles } from "./CatalogEditors.jsx";
import { CategoryDialog, FormDialog, required } from "./HomeForms.jsx";
import { availableSlug, categoryCollections } from "./productData.js";

const tabs = [
  { id: "manage", label: "Manage categories" },
  { id: "menu", label: "Header & footer menu" },
  { id: "homepage", label: "Homepage categories" },
];
const choices = (products) => products.map(({ id, name, image }) => ({ id, name: name || `Product ${id}`, image }));
const nameOf = (category) => category.label || "Untitled category";
const newSubcategoryId = (label, category) => availableSlug(label, categoryCollections(category).map(({ id }) => id), "subcategory");

function Tabs({ label, items, current, onSelect }) {
  return <div className="admin-tabs" role="group" aria-label={label}>{items.map((item) => (
    <button key={item.id} type="button" aria-pressed={item.id === current} onClick={() => onSelect(item.id)}>{item.label}</button>
  ))}</div>;
}

function SubcategoryDialog({ category, products, close, onAdd }) {
  const [form, setForm] = useState({ label: "", productIds: [] });
  const patch = (fields) => setForm((current) => ({ ...current, ...fields }));
  function submit() {
    const label = form.label.trim();
    if (!label) return;
    onAdd({ ...form, id: newSubcategoryId(label, category), label });
    close();
  }
  return <FormDialog title={`Add a subcategory to ${nameOf(category)}`} submitLabel="Add subcategory" close={close} onSubmit={submit}>
    <Field label={required("Subcategory name")} required value={form.label} onChange={(label) => patch({ label })} />
    <h3>Photo and video</h3>
    <div className="admin-cat-media-grid">
      <MediaTile label="Photo" hint="The first product’s photo is used if empty." value={form.image} onChange={(image) => patch({ image })} />
      <VideoTiles value={form.video} onChange={(video) => patch({ video })} />
    </div>
    <h3>Products</h3>
    <PickedItems values={form.productIds} options={choices(products)} addLabel="Add a product" empty="No products added yet." onChange={(productIds) => patch({ productIds })} />
  </FormDialog>;
}

function Subcategories({ values, onChange, products, category, nested = false }) {
  const word = nested ? "nested subcategory" : "subcategory";
  return <div className="admin-cat-collections">
    {values.length ? <ul className="admin-cat-rows">{values.map((item, index) => {
      const change = (fields) => onChange(values.map((other) => other.id === item.id ? { ...other, ...fields } : other));
      const children = item.children ?? [];
      return <li key={item.id} className="admin-cat-collection">
        <details>
          <summary>
            <AdminIcon name="right" size={16} />
            <Thumb path={item.image} />
            <span className="admin-cat-label"><strong>{item.label || "Untitled"}</strong>
              <small>{plural(item.productIds.length, "product")}{children.length > 0 && ` · ${children.length} nested`}</small></span>
          </summary>
          <div className="admin-cat-collection-body">
            <Field label="Subcategory name" value={item.label} onChange={(label) => change({ label })} />
            <div className="admin-cat-media-grid">
              <MediaTile label="Cover photo" value={item.image} onChange={(image) => change({ image })} />
              <VideoTiles value={item.video} onChange={(video) => change({ video })} />
            </div>
            <h4>Products</h4>
            <PickedItems values={item.productIds} options={products} addLabel="Add a product" empty="No products added yet." onChange={(productIds) => change({ productIds })} />
            {!nested && <>
              <h4>Nested subcategories</h4>
              <Subcategories nested values={children} products={products} category={category} onChange={(next) => change({ children: next.length ? next : undefined })} />
            </>}
          </div>
        </details>
        <RowTools name={item.label} index={index} values={values} onChange={onChange} onRemove={() => {
          if (window.confirm(`Remove the ${word} “${item.label}” from the draft? Its products are kept.`)) onChange(values.filter((other) => other.id !== item.id));
        }} />
      </li>;
    })}</ul> : <p className="admin-cat-empty">{nested ? "No nested subcategories yet." : "No subcategories yet."}</p>}
    {nested && <AddNamed label="New nested subcategory" onAdd={(label) => onChange([...values, { id: newSubcategoryId(label, category), label, productIds: [] }])} />}
  </div>;
}

function CategoryCard({ category, onEdit, onAddSubcategory, onSubcategories, menu }) {
  const cover = useContext(MediaContext).find(({ path }) => path === category.image);
  const count = category.collections.length;
  const name = nameOf(category);
  return <li className="admin-panel admin-category-card">
    <div className="admin-category-cover" style={cover?.url && { "--cover": `url("${cover.url}")` }}>{cover?.url ? <img src={cover.url} alt="" loading="lazy" /> : <AdminIcon name="image" size={34} />}</div>
    <RowMenu name={name} icon="more">{menu}</RowMenu>
    <div className="admin-category-title">
      <h3>{name}</h3>
      <button type="button" className="admin-icon-button" aria-label={`Edit ${name}`} onClick={onEdit}><AdminIcon name="edit" size={17} /></button>
    </div>
    <p>/category/{category.id}</p>
    <button type="button" className="admin-category-add" aria-label={`Add subcategory to ${name}`} onClick={onAddSubcategory}><AdminIcon name="plus" size={18} /> Add subcategory</button>
    <button type="button" className="admin-category-subs" aria-label={`Subcategories of ${name}, ${count}`} onClick={onSubcategories}>
      <AdminIcon name="layers" size={20} /> <strong>Subcategories</strong>
      {count > 0 && <span>{count === 1 ? "1 subcategory" : `${count} subcategories`}</span>}<AdminIcon name="right" size={17} />
    </button>
  </li>;
}

function CategoryDetails({ category, content, panel, setPanel, onBack, onPatch, onToggle, onAddSubcategory }) {
  const { products, navigation, shopCategories } = content;
  const { collections } = category;
  return <>
    <header className="admin-category-head">
      <button type="button" className="admin-text-button" onClick={onBack}><AdminIcon name="left" size={16} /> All categories</button>
      <h2>{nameOf(category)}</h2>
      <p className="admin-note">/category/{category.id} · {plural(productCount(category, products), "product")}</p>
    </header>
    <Tabs label="Category sections" current={panel} onSelect={setPanel}
      items={[{ id: "details", label: "Details" }, { id: "subcategories", label: `Subcategories (${collections.length})` }]} />
    {panel === "details" ? <>
      <section className="admin-panel admin-cat-card">
        <Field label="Category name" value={category.label} onChange={(label) => onPatch({ label })} />
        <Field label="Text" multiline placeholder="A short introduction shown on the category page" value={category.description} onChange={(description) => onPatch({ description })} />
        <div className="admin-cat-switches">
          <label className="admin-check"><input type="checkbox" checked={navigation.includes(category.id)} onChange={() => onToggle("navigation")} /> Show in header and footer menu</label>
          <label className="admin-check"><input type="checkbox" checked={shopCategories.includes(category.id)} onChange={() => onToggle("shopCategories")} /> Show on homepage</label>
        </div>
      </section>
      <section className="admin-panel admin-cat-card">
        <h2>Photos and video</h2>
        <div className="admin-cat-media-grid">
          <MediaTile label="Cover photo" hint="Main picture for this category." value={category.image} onChange={(image) => onPatch({ image })} />
          <MediaTile label="Homepage photo" hint="Optional. Replaces the cover on the homepage." value={category.shopImage} onChange={(shopImage) => onPatch({ shopImage })} />
          <VideoTiles value={category.video} onChange={(video) => onPatch({ video })} />
        </div>
        <label className="admin-check"><input type="checkbox" checked={category.cutout ?? false} onChange={(event) => onPatch({ cutout: event.target.checked })} /> Photo has no background (cutout style on homepage)</label>
      </section>
      <section className="admin-panel admin-cat-card">
        <h2>Products</h2>
        <CategoryProducts category={category} products={products} onChange={(productIds) => onPatch({ productIds })} />
      </section>
    </> : <>
      <section className="admin-panel admin-cat-card">
        <header className="admin-cat-card-head">
          <div><h2>Subcategories</h2><p className="admin-note">Open one to edit its photo and products.</p></div>
          <button type="button" className="admin-primary" onClick={onAddSubcategory}><AdminIcon name="plus" size={18} /> Add subcategory</button>
        </header>
        <Subcategories values={collections} products={choices(products)} category={category}
          onChange={(next) => onPatch({ collections: next, menuCollections: category.menuCollections.filter((id) => next.some((item) => item.id === id)) })} />
      </section>
      {collections.length > 0 && <section className="admin-panel admin-cat-card">
        <div><h2>Dropdown menu</h2><p className="admin-note">Subcategories listed under this category in the header menu.</p></div>
        <PickedItems values={category.menuCollections} options={collections.map(({ id, label, image }) => ({ id, name: label, image }))}
          addLabel="Add a subcategory" empty="No subcategories in the dropdown." onChange={(menuCollections) => onPatch({ menuCollections })} />
      </section>}
    </>}
  </>;
}

export function CategoriesEditor({ content, onChange }) {
  // The open tab and category live in the address, so they survive a preview or a page refresh.
  const [params, setParams] = useSearchParams();
  const [search, setSearch] = useState("");
  const [adding, setAdding] = useState(null);
  const { categories, products, navigation, shopCategories } = content;
  const tab = tabs.find(({ id }) => id === params.get("tab"))?.id ?? "manage";
  const open = categories.find(({ id }) => id === params.get("category"));
  const parent = categories.find(({ id }) => id === adding);
  const term = search.trim().toLowerCase();
  const shown = categories.filter(({ label, id }) => `${label} ${id}`.toLowerCase().includes(term));
  const options = categories.map(({ id, label, image }) => ({ id, name: label, image }));
  const show = (category, panel = "details") => setParams({ category, panel });
  const patchCategory = (id, fields) => onChange({ ...content, categories: categories.map((item) => item.id === id ? { ...item, ...fields } : item) });
  const toggle = (key, id) => onChange({ ...content, [key]: content[key].includes(id) ? content[key].filter((item) => item !== id) : [...content[key], id] });

  function remove(category) {
    if (!window.confirm(`Remove the category “${nameOf(category)}” from the draft?`)) return;
    onChange({ ...content, categories: categories.filter(({ id }) => id !== category.id), navigation: navigation.filter((id) => id !== category.id),
      shopCategories: shopCategories.filter((id) => id !== category.id) });
  }

  return <div className="admin-cat">
    {open ? <CategoryDetails key={open.id} category={open} content={content} panel={params.get("panel") === "subcategories" ? "subcategories" : "details"}
      setPanel={(panel) => show(open.id, panel)} onBack={() => setParams({})} onPatch={(fields) => patchCategory(open.id, fields)}
      onToggle={(key) => toggle(key, open.id)} onAddSubcategory={() => setAdding(open.id)} /> : <>
      <Tabs label="Category views" items={tabs} current={tab} onSelect={(id) => setParams(id === "manage" ? {} : { tab: id })} />
      {tab === "manage" && <>
        <div className="admin-category-bar">
          <h2>All categories</h2>
          <div className="admin-product-search"><AdminIcon name="search" size={20} />
            <Field label={<span className="visually-hidden">Search categories</span>} type="search" placeholder="Search categories" value={search} onChange={setSearch} />
          </div>
          <button type="button" className="admin-primary" onClick={() => setAdding("@new")}><AdminIcon name="plus" size={20} /> Add category</button>
        </div>
        {shown.length ? <ul className="admin-category-grid">{shown.map((category) => {
          const assigned = products.some((product) => product.category === category.id);
          return <CategoryCard key={category.id} category={category} onEdit={() => show(category.id)} onSubcategories={() => show(category.id, "subcategories")}
            onAddSubcategory={() => setAdding(category.id)} menu={<>
              <button type="button" onClick={() => show(category.id)}>Edit category</button>
              <Link className="admin-button" to={`/category/${category.id}`} target="_blank" rel="noopener">View in shop</Link>
              <button type="button" onClick={() => toggle("navigation", category.id)}>{navigation.includes(category.id) ? "Hide from menu" : "Show in menu"}</button>
              <button type="button" onClick={() => toggle("shopCategories", category.id)}>{shopCategories.includes(category.id) ? "Hide from homepage" : "Show on homepage"}</button>
              <button type="button" disabled={assigned} onClick={() => remove(category)}>Remove category</button>
              {assigned && <p className="admin-note">Move its products to another category before removing it.</p>}
            </>} />;
        })}</ul> : <p className="admin-cat-empty">{categories.length ? "No categories match your search." : "Add a category to get started."}</p>}
      </>}
      {tab === "menu" && <section className="admin-panel admin-cat-card">
        <div><h2>Header &amp; footer menu</h2><p className="admin-note">Categories appear in this order.</p></div>
        <PickedItems values={navigation} options={options} addLabel="Add a category" empty="No categories in the menu." onChange={(value) => onChange({ ...content, navigation: value })} />
      </section>}
      {tab === "homepage" && <section className="admin-panel admin-cat-card">
        <div><h2>Homepage categories</h2><p className="admin-note">Categories appear in this order.</p></div>
        <PickedItems values={shopCategories} options={options} addLabel="Add a category" empty="No categories on the homepage." onChange={(value) => onChange({ ...content, shopCategories: value })} />
      </section>}
    </>}
    {adding === "@new" && <CategoryDialog content={content} close={() => setAdding(null)} onChange={onChange} chooseHomepage />}
    {parent && <SubcategoryDialog category={parent} products={products} close={() => setAdding(null)}
      onAdd={(item) => patchCategory(parent.id, { collections: [...parent.collections, item] })} />}
  </div>;
}
