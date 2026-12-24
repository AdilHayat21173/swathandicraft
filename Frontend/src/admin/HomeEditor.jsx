import { useEffect, useRef, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AdminIcon, editProductPath, RowMenu } from "./AdminChrome.jsx";
import { MediaTile, Thumb, VideoTiles } from "./CatalogEditors.jsx";
import { AddOption, CopyFields, Field } from "./EditorFields.jsx";
import { CategoryDialog, CategoryFields, SlideDialog, SlideEditor, slidePhoto } from "./HomeForms.jsx";

const homeSections = [
  { id: "hero", label: "Hero Section", icon: "monitor" },
  { id: "categories", label: "Shop by Categories", icon: "layers" },
  { id: "best-sellers", label: "Best Sellers", icon: "star" },
  { id: "craftsmanship", label: "Craftsmanship", icon: "heart" },
  { id: "about", label: "About", icon: "info" },
];

function Card({ title, detail, action, children }) {
  return <section className="admin-panel admin-home-card">
    <header><div><h2>{title}</h2><p>{detail}</p></div>{action}</header>
    {children}
  </section>;
}

function HomeFields({ home, onChange, columns }) {
  return <div className="admin-home-fields">{columns.map((fields, index) => <div key={index}>
    {fields.map(({ key, label, required, multiline }) => <Field key={key} value={home[key]} multiline={multiline} required={required}
      label={<>{label}{required && <span className="admin-required" aria-hidden="true"> *</span>}</>} onChange={(value) => onChange({ [key]: value })} />)}
  </div>)}</div>;
}

// Rows can be dragged by the grip, or moved from the menu when using a keyboard or touch screen.
function SortableRows({ values, onChange, describe, render, empty, removeLabel = "Remove", keyFor = (_, index) => index }) {
  const [open, setOpen] = useState(-1);
  const [dragged, setDragged] = useState(-1);
  const [target, setTarget] = useState(-1);
  const list = useRef(null);

  function reorder(order) {
    setOpen(order.indexOf(open));
    onChange(order.map((index) => values[index]));
  }
  function move(from, to) {
    const order = values.map((_, index) => index);
    order.splice(to, 0, ...order.splice(from, 1));
    reorder(order);
  }
  function edit(index) {
    setOpen(index);
    window.requestAnimationFrame(() => list.current?.querySelector(".admin-home-row-body :is(input, textarea)")?.focus());
  }
  function endDrag() {
    setDragged(-1);
    setTarget(-1);
  }

  if (!values.length) return <p className="admin-cat-empty">{empty}</p>;
  return <ol className="admin-home-rows" ref={list}>{values.map((value, index) => {
    const { name, detail, image, link } = describe(value);
    const expanded = open === index;
    return <li key={keyFor(value, index)} className="admin-home-row" data-open={expanded} data-dragging={dragged === index} data-target={target === index && dragged !== index}
      onDragOver={(event) => { if (dragged >= 0) { event.preventDefault(); setTarget(index); } }}
      onDrop={(event) => { if (dragged >= 0) { event.preventDefault(); if (dragged !== index) move(dragged, index); endDrag(); } }}>
      <div className="admin-home-row-head">
        <span className="admin-home-grip" draggable title="Drag to reorder" onDragEnd={endDrag} onDragStart={(event) => {
          event.dataTransfer.effectAllowed = "move";
          event.dataTransfer.setData("text/plain", name);
          event.dataTransfer.setDragImage(event.currentTarget.closest("li"), 20, 20);
          setDragged(index);
        }}><AdminIcon name="grip" size={22} /></span>
        {image !== undefined && <Thumb path={image} />}
        <span className="admin-cat-label"><strong>{name}</strong>{detail && <small>{detail}</small>}</span>
        <div className="admin-home-row-actions">
          <button type="button" className="admin-button--small" aria-label={`Edit ${name}`} onClick={() => edit(index)}><AdminIcon name="edit" size={17} /> <span>Edit</span></button>
          <RowMenu name={name}>
            <button type="button" disabled={index === 0} onClick={() => move(index, index - 1)}>Move up</button>
            <button type="button" disabled={index === values.length - 1} onClick={() => move(index, index + 1)}>Move down</button>
            {link && <Link className="admin-button" to={link}>Edit product details</Link>}
            <button type="button" onClick={() => reorder(values.map((_, position) => position).filter((position) => position !== index))}>{removeLabel}</button>
          </RowMenu>
          <button type="button" className="admin-home-toggle" aria-expanded={expanded} aria-label={`${expanded ? "Close" : "Open"} ${name}`}
            onClick={() => setOpen(expanded ? -1 : index)}><AdminIcon name="chevron" size={22} /></button>
        </div>
      </div>
      {expanded && <div className="admin-home-row-body">{render(value, (fields) => onChange(values.map((item, position) => position === index ? { ...item, ...fields } : item)))}</div>}
    </li>;
  })}</ol>;
}

function ProductPicker({ products, close, onChoose }) {
  const dialog = useRef(null);
  const [term, setTerm] = useState("");
  const shown = products.filter(({ name }) => name.toLowerCase().includes(term.trim().toLowerCase()));
  useEffect(() => { dialog.current.showModal(); }, []);
  return <dialog ref={dialog} className="admin-panel admin-media-picker" aria-labelledby="admin-product-picker-title"
    onCancel={(event) => { event.preventDefault(); close(); }}>
    <header><h2 id="admin-product-picker-title">Add a product</h2>
      <button type="button" className="admin-icon-button" aria-label="Close product picker" onClick={close}><AdminIcon name="close" /></button>
    </header>
    <Field label="Search products" type="search" value={term} onChange={setTerm} />
    {shown.length ? <ul className="admin-home-choices">{shown.map(({ id, name, image }) => <li key={id}>
      <button type="button" onClick={() => onChoose(id)}><Thumb path={image} /> {name}</button>
    </li>)}</ul> : <p>No products to add.</p>}
  </dialog>;
}

function AddProduct({ products, used, onAdd }) {
  const [picking, setPicking] = useState(false);
  return <>
    <button type="button" className="admin-home-add" onClick={() => setPicking(true)}><AdminIcon name="plus" size={20} /> Add product</button>
    {picking && <ProductPicker products={products.filter(({ id }) => !used.includes(id))} close={() => setPicking(false)}
      onChoose={(id) => { onAdd(id); setPicking(false); }} />}
  </>;
}

export function HomeEditor({ content, onChange }) {
  const [params, setParams] = useSearchParams();
  const section = homeSections.find(({ id }) => id === params.get("section"))?.id ?? "hero";
  const { home, hero, bestSellers, shopCategories, categories } = content;
  const products = content.products.map((product) => ({ ...product, name: product.name || `Product ${product.id}` }));
  const [adding, setAdding] = useState("");
  const byCategory = new Map(categories.map((category) => [category.id, category]));
  const byId = new Map(products.map((product) => [product.id, product]));
  const patch = (fields) => onChange({ ...content, ...fields });
  const patchHome = (fields) => patch({ home: { ...home, ...fields } });

  return <div className="admin-home">
    <nav className="admin-panel admin-home-sections" aria-label="Homepage sections">{homeSections.map(({ id, label, icon }) => (
      <button key={id} type="button" aria-current={id === section ? "true" : undefined} onClick={() => setParams({ section: id }, { replace: true })}>
        <AdminIcon name={icon} /> {label}
      </button>
    ))}</nav>
    <div className="admin-home-main" key={section}>
      {section === "hero" && <>
        <Card title="Hero Section" detail="The main banner at the top of your homepage.">
          <HomeFields home={home} onChange={patchHome} columns={[
            [{ key: "heroTitle", label: "Main heading", required: true }, { key: "heroAccent", label: "Heading accent", required: true },
              { key: "heroDescription", label: "Introductory text", required: true, multiline: true }],
            [{ key: "heroButton", label: "Shop button", required: true }, { key: "heroHint", label: "Product hint" }],
          ]} />
        </Card>
        <Card title="Featured products" detail="Choose the products to highlight on your homepage and set their order."
          action={<button type="button" className="admin-home-add" onClick={() => setAdding("slide")}><AdminIcon name="plus" size={20} /> Add product</button>}>
          <SortableRows values={hero} onChange={(value) => patch({ hero: value })} keyFor={({ id }) => id} empty="No featured products yet."
            describe={(slide) => {
              const product = byId.get(slide.productId);
              return { name: product?.name ?? "Missing product", detail: [product?.price == null ? "Price on request" : `Rs. ${product.price.toLocaleString("en-PK")}`, slide.color].filter(Boolean).join(" · "), image: slidePhoto(slide, product), link: editProductPath(slide.productId) };
            }}
            render={(slide, change) => <SlideEditor slide={slide} product={content.products.find(({ id }) => id === slide.productId)} onChange={change}
              onProductChange={(fields) => patch({ products: content.products.map((item) => item.id === slide.productId ? { ...item, ...fields } : item) })} />} />
        </Card>
        {adding === "slide" && <SlideDialog content={content} close={() => setAdding("")} onChange={onChange} />}
      </>}

      {section === "categories" && <>
        <Card title="Shop by Categories" detail="Headings for the category and collection rows.">
          <HomeFields home={home} onChange={patchHome} columns={[
            [{ key: "categoryTitle", label: "Section heading" }, { key: "collectionTitle", label: "Collections heading" }],
            [{ key: "categoryHeadline", label: "Headline" }, { key: "categoryAccent", label: "Headline accent" }],
          ]} />
        </Card>
        <Card title="Categories on the homepage" detail="Add a category, or open one to edit its photo, text and products."
          action={<button type="button" className="admin-home-add" onClick={() => setAdding("category")}><AdminIcon name="plus" size={20} /> Add category</button>}>
          <SortableRows values={shopCategories} onChange={(value) => patch({ shopCategories: value })} keyFor={(id) => id} empty="No categories on the homepage." removeLabel="Remove from homepage"
            describe={(id) => {
              const category = byCategory.get(id);
              return { name: category.label || "Untitled category", detail: category.description, image: category.shopImage ?? category.image ?? null };
            }}
            render={(id) => <CategoryFields category={byCategory.get(id)} products={content.products}
              onChange={(fields) => patch({ categories: categories.map((item) => item.id === id ? { ...item, ...fields } : item) })} />} />
          {categories.some(({ id }) => !shopCategories.includes(id)) && <AddOption label="Show an existing category"
            options={categories.filter(({ id }) => !shopCategories.includes(id)).map(({ id, label }) => ({ id, name: label }))}
            onAdd={(id) => patch({ shopCategories: [...shopCategories, id] })} />}
        </Card>
        {adding === "category" && <CategoryDialog content={content} close={() => setAdding("")} onChange={onChange} />}
      </>}

      {section === "best-sellers" && <>
        <Card title="Best Sellers" detail="The product row that shows your most popular pieces.">
          <HomeFields home={home} onChange={patchHome} columns={[
            [{ key: "bestSellersTitle", label: "Section heading" }], [{ key: "bestSellersButton", label: "Link text" }],
          ]} />
        </Card>
        <Card title="Products" detail="Choose the best sellers and set their order."
          action={<AddProduct products={products} used={bestSellers.map(({ productId }) => productId)} onAdd={(productId) => patch({ bestSellers: [...bestSellers, { productId }] })} />}>
          <SortableRows values={bestSellers} onChange={(value) => patch({ bestSellers: value })} keyFor={({ productId }) => productId} empty="No best sellers yet."
            describe={(item) => {
              const product = byId.get(item.productId);
              return { name: item.name || product?.name || "Missing product", detail: item.name && item.name !== product?.name ? `Product: ${product?.name}` : undefined,
                image: product?.image ?? null, link: editProductPath(item.productId) };
            }}
            render={(item, change) => <>
              <p>Leave these empty to use the product’s own name.</p>
              <CopyFields data={item} onChange={change} fields={{ name: "Name on homepage", shortName: "Short name on homepage" }} />
            </>} />
        </Card>
      </>}

      {section === "craftsmanship" && <>
        <Card title="Craftsmanship" detail="The story of how your pieces are made.">
          <HomeFields home={home} onChange={patchHome} columns={[[{ key: "journeyTitle", label: "Section heading" }]]} />
        </Card>
        <Card title="Story cards" detail="Each card has a picture and a short text."
          action={<button type="button" className="admin-home-add" onClick={() => patchHome({ journeySteps: [...home.journeySteps, { title: "New card", description: "", bg: "#fbf8f4", color: "#000000" }] })}>
            <AdminIcon name="plus" size={20} /> Add card</button>}>
          <SortableRows values={home.journeySteps} onChange={(journeySteps) => patchHome({ journeySteps })} empty="No cards yet."
            describe={({ title, description, image }) => ({ name: title || "Untitled card", detail: description, image: image ?? null })}
            render={(item, change) => <>
              <CopyFields data={item} onChange={change} fields={{ title: "Card heading", alt: "Image description", description: "Card text" }} />
              <div className="admin-cat-media-grid">
                <MediaTile label="Card photo" value={item.image} onChange={(image) => change({ image })} />
                <VideoTiles value={item.video} onChange={(video) => change({ video })} />
              </div>
            </>} />
        </Card>
      </>}

      {section === "about" && <>
        <Card title="About" detail="Introduce your store to customers.">
          <HomeFields home={home} onChange={patchHome} columns={[
            [{ key: "aboutTitle", label: "Section heading" }, { key: "aboutIntro", label: "Introduction", multiline: true }],
          ]} />
        </Card>
        <Card title="Highlights" detail="Short reasons to shop with you."
          action={<button type="button" className="admin-home-add" onClick={() => patchHome({ aboutItems: [...home.aboutItems, { title: "New highlight", text: "" }] })}>
            <AdminIcon name="plus" size={20} /> Add highlight</button>}>
          <SortableRows values={home.aboutItems} onChange={(aboutItems) => patchHome({ aboutItems })} empty="No highlights yet."
            describe={({ title, text }) => ({ name: title || "Untitled highlight", detail: text })}
            render={(item, change) => <>
              <Field label="Heading" value={item.title} onChange={(title) => change({ title })} />
              <Field label="Text" multiline value={item.text} onChange={(text) => change({ text })} />
            </>} />
        </Card>
      </>}
    </div>
  </div>;
}

export function SettingsEditor({ content, onChange }) {
  const change = (site) => onChange({ ...content, site });
  return <div className="admin-settings">
    <section className="admin-panel admin-product-card"><h2>General information</h2>
      <CopyFields data={content.site} onChange={change} fields={{ name: "Store name", domain: "Store domain", brandSubtitle: "Brand subtitle", location: "Location" }} />
    </section>
    <section className="admin-panel admin-product-card"><h2>Contact &amp; social media</h2>
      <CopyFields data={content.site} onChange={change} fields={{ phone: "Phone number", whatsapp: "WhatsApp number", email: "Contact email",
        instagram: "Instagram URL", facebook: "Facebook URL" }} />
    </section>
    <section className="admin-panel admin-product-card"><h2>Storefront SEO</h2>
      <CopyFields data={content.site} onChange={change} fields={{ pageTitle: "Storefront page title", metaDescription: "Page description" }} />
    </section>
    <section className="admin-panel admin-product-card"><h2>Header and footer</h2>
      <CopyFields data={content.site} onChange={change} fields={{ announcement: "Announcement bar", whatsappLabel: "WhatsApp button", searchPlaceholder: "Search placeholder",
        homeLabel: "Home link", arrivalsLabel: "New arrivals link", offersLabel: "Offers link", aboutLabel: "About link", footerTagline: "Footer tagline",
        footerShop: "Footer shop heading", footerExplore: "Footer explore heading", footerContact: "Footer contact heading", footerAll: "Footer all products link",
        footerAbout: "Footer about link", footerCopyright: "Footer rights text" }} />
    </section>
  </div>;
}
