import { useContext, useState } from "react";
import { AdminIcon } from "./AdminChrome.jsx";
import { AddOption, MediaContext, UploadButton } from "./EditorFields.jsx";
import { MediaPicker } from "./ProductMedia.jsx";
import { categoryCollections } from "./productData.js";

export const plural = (count, word) => `${count} ${word}${count === 1 ? "" : "s"}`;

// Products appear in a category when assigned to it, added to it, or listed in one of its collections.
export function productCount(category, products) {
  return new Set([...products.filter((product) => product.category === category.id).map(({ id }) => id),
    ...(category.productIds ?? []), ...categoryCollections(category).flatMap(({ productIds }) => productIds)]).size;
}

function useAsset(path) {
  return useContext(MediaContext).find((asset) => asset.path === path);
}

export function Thumb({ path }) {
  const asset = useAsset(path);
  return <span className="admin-cat-thumb">{asset?.url ? <img src={asset.url} alt="" loading="lazy" /> : <AdminIcon name="image" size={18} />}</span>;
}

export function MediaTile({ label, hint, value, onChange, video = false }) {
  const [picking, setPicking] = useState(false);
  const asset = useAsset(value);
  return <div className="admin-cat-media" role="group" aria-label={label}>
    <h4>{label}</h4>
    <div className="admin-cat-media-frame">
      {!asset?.url ? <span><AdminIcon name={video ? "video" : "image"} size={28} />{value ? "File unavailable" : "Not set"}</span>
        : video ? <video src={asset.url} aria-label={`${label} preview`} controls muted playsInline preload="metadata" /> : <img src={asset.url} alt={asset.name} loading="lazy" />}
    </div>
    <div className="admin-actions">
      <UploadButton label="Upload" type={video ? "video/" : "image/"} className="admin-button--small" aria-label={`Upload ${label.toLowerCase()}`} onUploaded={onChange} />
      <button type="button" className="admin-button--small" aria-label={`${value ? "Change" : "Choose"} ${label.toLowerCase()}`} onClick={() => setPicking(true)}>{value ? "Change" : "Choose"}</button>
      {value && <button type="button" className="admin-text-button" aria-label={`Remove ${label.toLowerCase()}`} onClick={() => onChange(undefined)}>Remove</button>}
    </div>
    {hint && <p className="admin-note">{hint}</p>}
    {picking && <MediaPicker mode={video ? "video" : "main"} close={() => setPicking(false)} onChoose={(path) => { onChange(path); setPicking(false); }} />}
  </div>;
}

export function VideoTiles({ value, onChange }) {
  return <>
    <MediaTile video label="Video" hint="Optional." value={value?.src} onChange={(src) => onChange(src ? { ...value, src } : undefined)} />
    {value?.src && <MediaTile label="Video poster" hint="Shown before the video plays." value={value.poster} onChange={(poster) => onChange({ ...value, poster })} />}
  </>;
}

export function RowTools({ name, index, values, onChange, onRemove }) {
  function move(offset) {
    const next = [...values];
    [next[index], next[index + offset]] = [next[index + offset], next[index]];
    onChange(next);
  }
  return <div className="admin-cat-tools">
    <button type="button" className="admin-icon-button" aria-label={`Move ${name} up`} disabled={index === 0} onClick={() => move(-1)}><AdminIcon name="up" size={15} /></button>
    <button type="button" className="admin-icon-button" aria-label={`Move ${name} down`} disabled={index === values.length - 1} onClick={() => move(1)}><AdminIcon name="chevron" size={15} /></button>
    <button type="button" className="admin-icon-button" aria-label={`Remove ${name}`} onClick={onRemove}><AdminIcon name="trash" size={16} /></button>
  </div>;
}

// An ordered list of existing items, such as products in a collection or categories in a menu.
export function PickedItems({ values, options, onChange, addLabel, empty }) {
  const available = options.filter(({ id }) => !values.includes(id));
  return <div className="admin-cat-picked">
    {values.length ? <ol className="admin-cat-rows">{values.map((id, index) => {
      const option = options.find((item) => item.id === id);
      const name = option?.name ?? String(id);
      return <li key={id} className="admin-cat-row">
        <Thumb path={option?.image} /><strong>{name}</strong>
        <RowTools name={name} index={index} values={values} onChange={onChange} onRemove={() => onChange(values.filter((item) => item !== id))} />
      </li>;
    })}</ol> : <p className="admin-cat-empty">{empty}</p>}
    {available.length > 0 && <AddOption label={addLabel} options={available} onAdd={(id) => onChange([...values, id])} />}
  </div>;
}

export function CategoryProducts({ category, products, onChange }) {
  const assigned = products.filter((product) => product.category === category.id).length;
  return <>
    {assigned > 0 && <p className="admin-note">{plural(assigned, "product")} already {assigned === 1 ? "belongs" : "belong"} to this category. You can also show others here.</p>}
    <PickedItems values={category.productIds ?? []} addLabel="Add a product" empty={assigned ? "No extra products added." : "No products added yet."} onChange={onChange}
      options={products.filter((product) => product.category !== category.id).map(({ id, name, image }) => ({ id, name: name || `Product ${id}`, image }))} />
  </>;
}
