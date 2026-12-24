import { createContext, useContext, useEffect, useId, useRef, useState } from "react";
import { extensions, uploadAsset } from "./uploadMedia.js";

export const MediaContext = createContext([]);
export const UploadContext = createContext(null);

// Uploads one file to the Media Library, then hands its path to the field that asked for it.
export function UploadButton({ label, type, onUploaded, ...props }) {
  const { refreshMedia, trackUpload } = useContext(UploadContext);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const input = useRef(null);
  const attempts = useRef(new WeakMap());
  const finish = useRef(onUploaded);
  const mounted = useRef(true);
  finish.current = onUploaded;
  useEffect(() => { mounted.current = true; return () => { mounted.current = false; }; }, []);

  async function upload(file) {
    setError("");
    setProgress(0);
    trackUpload(1);
    try {
      if (type && !file.type.startsWith(type)) throw new Error(type === "video/" ? "Choose an MP4 or WebM video." : "Choose a JPEG, PNG, WebP, or AVIF photo.");
      const asset = await uploadAsset(file, attempts.current, setProgress);
      await refreshMedia().catch(() => {});
      if (mounted.current) finish.current(asset.path);
    } catch (failure) {
      setError(failure.message || "The upload failed. Try again.");
    } finally {
      setProgress(null);
      trackUpload(-1);
    }
  }

  return <>
    <input hidden ref={input} type="file" accept={Object.keys(extensions).filter((item) => !type || item.startsWith(type)).join(",")} onChange={(event) => {
      const [file] = event.target.files;
      event.target.value = "";
      if (file) upload(file);
    }} />
    <button type="button" {...props} disabled={progress !== null} onClick={() => input.current.click()}>{progress === null ? label : `Uploading ${progress}%`}</button>
    {error && <p className="admin-upload-error" role="alert">{error}</p>}
  </>;
}

export function Field({ label, value, onChange, multiline, numeric, wide, type = "text", ...props }) {
  const id = useId();
  const Control = multiline ? "textarea" : "input";
  return <div className={`admin-field${wide ? " admin-field--wide" : ""}`}>
    <label htmlFor={id}>{label}</label>
    <Control {...(!multiline && { type: numeric ? "number" : type })} {...props} id={id} value={value ?? ""}
      onChange={(event) => onChange(numeric ? (event.target.value ? event.target.valueAsNumber : null) : event.target.value)} />
  </div>;
}

export function Select({ label, value, onChange, options, empty, ...props }) {
  const id = useId();
  return <div className="admin-field">
    <label htmlFor={id}>{label}</label>
    <select {...props} id={id} value={value ?? ""} onChange={(event) => onChange(event.target.value)}>
      {empty !== undefined && <option value="">{empty}</option>}
      {options.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
    </select>
  </div>;
}

export function CopyFields({ data, onChange, fields }) {
  return <div className="admin-fields">{Object.entries(fields).map(([key, label]) => (
    <Field key={key} label={label} value={data[key]} multiline={["aboutIntro", "heroDescription", "description", "metaDescription"].includes(key)}
      wide={key === "pageTitle" || key === "metaDescription"}
      onChange={(value) => onChange({ ...data, [key]: value })} />
  ))}</div>;
}

export function MediaField({ label, type = "images", value, onChange }) {
  const assets = useContext(MediaContext).filter(({ path }) => path.startsWith(`${type}/`));
  const chosen = assets.find(({ path }) => path === value);
  return <div className="admin-media-field">
    <Select label={label} value={value} onChange={(path) => onChange(path || undefined)} empty="Choose from Media Library"
      options={assets.map(({ path, name }) => ({ id: path, name }))} />
    {type === "images" && chosen?.url && <img src={chosen.url} alt="" width="56" height="56" loading="lazy" />}
  </div>;
}

export function VideoFields({ value, onChange, transparent = false }) {
  return <div className="admin-fields">
    <MediaField label="Video" type="videos" value={value?.src} onChange={(src) => onChange(src ? { ...value, src } : undefined)} />
    {value?.src && <>
      <MediaField label="Video poster" value={value.poster} onChange={(poster) => onChange({ ...value, poster })} />
      {transparent && <label className="admin-check"><input type="checkbox" checked={value.transparent ?? false}
        onChange={(event) => onChange({ ...value, transparent: event.target.checked })} /> Transparent 360° clip</label>}
    </>}
  </div>;
}

export function OrderedList({ label, values, onChange, render, keyFor, add }) {
  function move(index, offset) {
    const next = [...values];
    [next[index + offset], next[index]] = [next[index], next[index + offset]];
    onChange(next);
  }
  return <fieldset className="admin-list">
    <legend>{label}</legend>
    {values.map((value, index) => (
      <div className="admin-list__item" key={keyFor?.(value) ?? index}>
        {render(value, (updated) => onChange(values.map((item, position) => position === index ? updated : item)), index)}
        <div className="admin-actions">
          <button type="button" aria-label={`Move ${label} item ${index + 1} up`} disabled={index === 0} onClick={() => move(index, -1)}>↑</button>
          <button type="button" aria-label={`Move ${label} item ${index + 1} down`} disabled={index === values.length - 1} onClick={() => move(index, 1)}>↓</button>
          <button type="button" onClick={() => onChange(values.filter((_, position) => position !== index))}>Remove</button>
        </div>
      </div>
    ))}
    {add}
  </fieldset>;
}

export function AddOption({ label, options, onAdd }) {
  const [selected, select] = useState("");
  const option = options.find(({ id }) => String(id) === selected);
  return <div className="admin-add">
    <Select label={label} value={option ? selected : ""} empty="Choose an item" options={options} onChange={select} />
    <button type="button" disabled={!option} onClick={() => { onAdd(option.id); select(""); }}>Add</button>
  </div>;
}

export function References({ label, values, options, onChange }) {
  return <OrderedList label={label} values={values} onChange={onChange} keyFor={(id) => id}
    render={(id) => <span>{options.find((option) => option.id === id)?.name ?? id}</span>}
    add={<AddOption label={`Add to ${label.toLowerCase()}`} options={options.filter(({ id }) => !values.includes(id))}
      onAdd={(id) => onChange([...values, id])} />} />;
}

export function Images({ values = [], onChange }) {
  const options = useContext(MediaContext).filter(({ path }) => path.startsWith("images/") && !values.includes(path));
  return <OrderedList label="Gallery photos" values={values} onChange={onChange}
    render={(image, change, index) => <MediaField label={`Photo ${index + 1}`} value={image} onChange={(next) => {
      if (next) change(next);
      else onChange(values.filter((_, position) => position !== index));
    }} />}
    add={<AddOption label="Add gallery photo" options={options.map(({ path, name }) => ({ id: path, name }))}
      onAdd={(path) => onChange([...values, path])} />} />;
}

export function AddNamed({ label, onAdd }) {
  const [name, setName] = useState("");
  return <div className="admin-add">
    <Field label={label} value={name} onChange={setName} />
    <button type="button" disabled={!name.trim()} onClick={() => { onAdd(name.trim()); setName(""); }}>Add</button>
  </div>;
}
