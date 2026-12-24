import { useContext, useEffect, useRef, useState } from "react";
import { AdminIcon } from "./AdminChrome.jsx";
import { CategoryProducts, MediaTile, Thumb, VideoTiles } from "./CatalogEditors.jsx";
import { Field, MediaContext, Select, UploadButton } from "./EditorFields.jsx";
import { MediaPicker } from "./ProductMedia.jsx";
import { availableSlug, blankProduct } from "./productData.js";

export const required = (label) => <>{label}<span className="admin-required" aria-hidden="true"> *</span></>;

export function FormDialog({ title, submitLabel, close, onSubmit, children }) {
  const dialog = useRef(null);
  useEffect(() => { dialog.current.showModal(); }, []);
  return <dialog ref={dialog} className="admin-panel admin-media-picker admin-form-dialog" aria-label={title} onCancel={(event) => {
    // Closing the file chooser also sends a cancel event, which must not close the form.
    if (event.target !== event.currentTarget) return;
    event.preventDefault();
    close();
  }}>
    <header><h2>{title}</h2>
      <button type="button" className="admin-icon-button" aria-label="Close form" onClick={close}><AdminIcon name="close" /></button>
    </header>
    <form onSubmit={(event) => { event.preventDefault(); onSubmit(); }}>
      {children}
      <footer className="admin-actions">
        <button type="button" onClick={close}>Cancel</button>
        <button type="submit" className="admin-primary">{submitLabel}</button>
      </footer>
    </form>
  </dialog>;
}

function PriceField({ value, onChange }) {
  return <Field label="Price (PKR)" numeric min="0" step="1" placeholder="Empty = Price on request" value={value} onChange={onChange} />;
}

function TransparentCheck({ video, onChange }) {
  return <label className="admin-check" title="Turn this on when the clip has no background.">
    <input type="checkbox" checked={video.transparent ?? false} onChange={(event) => onChange({ ...video, transparent: event.target.checked })} />
    Transparent 360° clip <AdminIcon name="info" size={17} />
  </label>;
}

export function SlideDialog({ content, close, onChange }) {
  const { products, categories, hero, nextProductId } = content;
  const [mode, setMode] = useState("new");
  const [form, setForm] = useState({ productId: "", name: "", category: "", description: "", color: "", price: null });
  const [error, setError] = useState("");
  const patch = (fields) => { setError(""); setForm((current) => ({ ...current, ...fields })); };
  const available = products.filter(({ id }) => !hero.some((slide) => slide.productId === id));
  const chosen = available.find(({ id }) => String(id) === form.productId);
  const adding = mode === "new";

  function submit() {
    if (!form.name.trim()) return setError("Enter a product name.");
    if (adding && !form.photo) return setError("Add a photo of the product.");
    const productId = adding ? nextProductId : chosen.id;
    const id = availableSlug(`product-${productId}`, hero.map((slide) => slide.id), "slide");
    const details = { name: form.name.trim(), price: form.price };
    // New products keep the photo themselves; an existing product keeps its own and the slide gets this one.
    const slidePhoto = adding ? undefined : form.photo;
    const video = form.video && { ...form.video, poster: slidePhoto };
    onChange({
      ...content,
      products: adding ? [...products, { ...blankProduct(productId), ...details, category: form.category, description: form.description, image: form.photo }]
        : products.map((product) => product.id === productId ? { ...product, ...details } : product),
      nextProductId: nextProductId + Number(adding),
      hero: [...hero, { id, productId, color: form.color, image: slidePhoto, video }],
    });
    close();
  }

  return <FormDialog title="Add a featured product" submitLabel="Add to homepage" close={close} onSubmit={submit}>
    <div className="admin-cat-views" role="group" aria-label="Product source">
      <button type="button" aria-pressed={adding} onClick={() => { setMode("new"); patch({ productId: "", name: "", price: null }); }}>New product</button>
      <button type="button" aria-pressed={!adding} onClick={() => { setMode("existing"); patch({ name: "", price: null }); }}>Product already in my shop</button>
    </div>
    {!adding && <div className="admin-home-choice">
      <Thumb path={chosen?.image} />
      <Select label={required("Choose product")} required value={form.productId} empty="Select a product" options={available.map(({ id, name }) => ({ id, name: name || `Product ${id}` }))}
        onChange={(productId) => {
          const product = available.find(({ id }) => String(id) === productId);
          patch({ productId, name: product?.name ?? "", price: product?.price ?? null });
        }} />
    </div>}
    <h3>Photo and video</h3>
    <div className="admin-cat-media-grid">
      <MediaTile label={adding ? "Photo (required)" : "Photo"} hint={adding ? "Shown in the banner and on the product page." : "Optional. The product’s own photo is used if empty."}
        value={form.photo} onChange={(photo) => patch({ photo })} />
      <MediaTile video label="Video or 360° clip" hint="Optional. Plays in the banner." value={form.video?.src} onChange={(src) => patch({ video: src ? { ...form.video, src } : undefined })} />
    </div>
    {form.video && <TransparentCheck video={form.video} onChange={(video) => patch({ video })} />}
    <h3>Details</h3>
    <div className="admin-fields">
      <Field label={required("Product name")} required value={form.name} onChange={(name) => patch({ name })} />
      <PriceField value={form.price} onChange={(price) => patch({ price })} />
      <Field label="Color description" placeholder="e.g. Ivory with red flowers" value={form.color} onChange={(color) => patch({ color })} />
      {adding && <>
        <Select label={required("Category")} required value={form.category} empty="Select category" options={categories.map(({ id, label }) => ({ id, name: label }))} onChange={(category) => patch({ category })} />
        <Field label="Description" multiline wide value={form.description} onChange={(description) => patch({ description })} />
      </>}
    </div>
    <p className="admin-note">{adding ? "This also adds the product to your shop." : "Changing the name or price here changes it everywhere in your shop."}</p>
    {error && <p className="admin-status" role="alert">{error}</p>}
  </FormDialog>;
}

export function CategoryDialog({ content, close, onChange, chooseHomepage = false }) {
  const { categories, navigation, shopCategories, products } = content;
  const [form, setForm] = useState({ id: "", label: "", description: "", productIds: [] });
  const [inMenu, setInMenu] = useState(false);
  const [onHomepage, setOnHomepage] = useState(true);
  const patch = (fields) => setForm((current) => ({ ...current, ...fields }));

  function submit() {
    const label = form.label.trim();
    if (!label) return;
    const id = availableSlug(label, categories.map((item) => item.id), "category");
    onChange({
      ...content, categories: [...categories, { ...form, id, label, collections: [], menuCollections: [] }],
      shopCategories: onHomepage ? [...shopCategories, id] : shopCategories, navigation: inMenu ? [...navigation, id] : navigation,
    });
    close();
  }

  return <FormDialog title="Add a category" submitLabel="Add category" close={close} onSubmit={submit}>
    <CategoryFields category={form} products={products} onChange={patch} />
    {chooseHomepage && <label className="admin-check"><input type="checkbox" checked={onHomepage} onChange={(event) => setOnHomepage(event.target.checked)} /> Show on homepage</label>}
    <label className="admin-check"><input type="checkbox" checked={inMenu} onChange={(event) => setInMenu(event.target.checked)} /> Also show in header and footer menu</label>
  </FormDialog>;
}

export function CategoryFields({ category, products, onChange }) {
  const photoKey = category.shopImage ? "shopImage" : "image";
  return <>
    <Field label={required("Category name")} required value={category.label} onChange={(label) => onChange({ label })} />
    <Field label="Text" multiline placeholder="A short introduction shown on the category page" value={category.description} onChange={(description) => onChange({ description })} />
    <h3>Photo and video</h3>
    <div className="admin-cat-media-grid">
      <MediaTile label="Photo" hint="Shown in the homepage category row." value={category[photoKey]} onChange={(photo) => onChange({ [photoKey]: photo })} />
      <VideoTiles value={category.video} onChange={(video) => onChange({ video })} />
    </div>
    <label className="admin-check"><input type="checkbox" checked={category.cutout ?? false} onChange={(event) => onChange({ cutout: event.target.checked })} /> Photo has no background</label>
    <h3>Products</h3>
    <CategoryProducts category={category} products={products} onChange={(productIds) => onChange({ productIds })} />
  </>;
}

// The storefront shows a slide's video poster first, then its photo, then the product's main photo.
export function slidePhoto(slide, product) {
  const video = slide.video?.src ? slide.video : product?.video;
  return video?.poster ?? slide.image ?? product?.image ?? null;
}

export function SlideEditor({ slide, product, onChange, onProductChange }) {
  const [picking, setPicking] = useState(false);
  const { video } = slide;
  const clip = useContext(MediaContext).find(({ path }) => path === video?.src);
  const ownPhoto = video?.src ? video.poster : slide.image;
  function choose(path) {
    if (path.startsWith("videos/")) onChange({ video: { ...video, src: path } });
    else if (video?.src) onChange({ video: { ...video, poster: path } });
    else onChange({ image: path });
    setPicking(false);
  }
  return <div className="admin-home-slide">
    <div>
      <Thumb path={slidePhoto(slide, product)} />
      {clip?.url && <video src={clip.url} aria-label="Slide video preview" controls muted playsInline preload="metadata" />}
    </div>
    <div>
      <h3>Media</h3>
      <p>Add a slide photo, video, or 360° clip for this product.</p>
      <div className="admin-home-slide-media">
        <UploadButton label="Upload photo or video" onUploaded={choose} />
        <button type="button" onClick={() => setPicking(true)}><AdminIcon name="image" size={20} /> Change media</button>
        {video?.src && <TransparentCheck video={video} onChange={(next) => onChange({ video: next })} />}
      </div>
      <div className="admin-actions">
        <span className="admin-home-media-state"><AdminIcon name={video?.src ? "video" : "image"} size={17} /> {video?.src ? "Video added" : "Photo only"}</span>
        {video?.src && <button type="button" className="admin-text-button" onClick={() => onChange({ video: undefined, image: slide.image ?? video.poster })}>Remove video</button>}
        {ownPhoto && <button type="button" className="admin-text-button" onClick={() => onChange(video?.src ? { video: { ...video, poster: undefined } } : { image: undefined })}>Use product photo</button>}
      </div>
      <h3>Content</h3>
      <div className="admin-fields">
        {product && <>
          <Field label="Product name" value={product.name} onChange={(name) => onProductChange({ name })} />
          <PriceField value={product.price} onChange={(price) => onProductChange({ price })} />
        </>}
        <Field label="Color description" wide value={slide.color} onChange={(color) => onChange({ color })} />
      </div>
      {product && <p className="admin-note">Changing the name or price here changes it everywhere in your shop.</p>}
    </div>
    {picking && <MediaPicker mode="all" close={() => setPicking(false)} onChoose={choose} />}
  </div>;
}
