import { useContext, useEffect, useRef, useState } from "react";
import { AdminIcon } from "./AdminChrome.jsx";
import { Field, MediaContext } from "./EditorFields.jsx";
import { extensions, uploadAsset } from "./uploadMedia.js";

const accepts = Object.keys(extensions).join(",");
const imagesOnly = Object.keys(extensions).filter((type) => type.startsWith("image/")).join(",");
const videosOnly = "video/mp4,video/webm";

function photoPaths(product) {
  return [...new Set([product.image, ...(product.images ?? [])].filter(Boolean))];
}

function withPhotos(product, photos) {
  return { ...product, image: photos[0], images: photos.length > 1 ? photos : undefined };
}

function attach(product, path, mode) {
  if (mode === "poster") return product.video ? { ...product, video: { ...product.video, poster: path } } : product;
  if (path.startsWith("videos/")) return { ...product, video: { ...product.video, src: path } };
  const photos = photoPaths(product);
  if (mode === "main") return withPhotos(product, [path, ...photos.filter((photo) => photo !== path && photo !== product.image)]);
  return photos.includes(path) ? product : withPhotos(product, [...photos, path]);
}

export function MediaPicker({ mode, close, onChoose }) {
  const dialog = useRef(null);
  const assets = useContext(MediaContext);
  const [term, setTerm] = useState("");
  const shown = assets.filter(({ path, name }) => (mode === "video" ? path.startsWith("videos/")
    : mode === "main" || mode === "poster" ? path.startsWith("images/") : true) && name.toLowerCase().includes(term.trim().toLowerCase()));
  useEffect(() => { dialog.current.showModal(); }, []);
  return <dialog ref={dialog} className="admin-panel admin-media-picker" aria-labelledby="admin-media-picker-title"
    onCancel={(event) => { event.preventDefault(); close(); }}>
    <header><h2 id="admin-media-picker-title">Choose existing media</h2>
      <button type="button" className="admin-icon-button" aria-label="Close media picker" onClick={close}><AdminIcon name="close" /></button>
    </header>
    <Field label="Search media" value={term} type="search" onChange={setTerm} />
    {shown.length ? <div className="admin-picker-grid">{shown.map(({ path, name, url }) => <button key={path} type="button" onClick={() => onChoose(path)}>
      <span>{url && path.startsWith("images/") ? <img src={url} alt="" loading="lazy" /> : <AdminIcon name={path.startsWith("videos/") ? "video" : "image"} />}</span>
      <small title={name}>{name}</small>
    </button>)}</div> : <p>No matching media.</p>}
  </dialog>;
}

export default function ProductMedia({ product, updateProduct, adding, refreshMedia, onUploadStatus }) {
  const assets = useContext(MediaContext);
  const byPath = new Map(assets.map((asset) => [asset.path, asset]));
  const photos = photoPaths(product);
  const [picker, setPicker] = useState("");
  const [dragOver, setDragOver] = useState(false);
  const [progress, setProgress] = useState(null);
  const [error, setError] = useState("");
  const input = useRef(null);
  const inputMode = useRef("all");
  const dragIndex = useRef(null);
  const attempts = useRef(new WeakMap());
  const failed = useRef([]);
  const uploading = useRef(false);

  async function upload(files, mode = "all") {
    if (uploading.current || !files.length) return;
    uploading.current = true;
    onUploadStatus(true);
    setError("");
    setProgress(0);
    failed.current = [];
    let completed = 0;
    let firstError = "";
    for (const file of files) {
      try {
        if (mode === "video" && !file.type.startsWith("video/")) throw new Error("Choose an MP4 or WebM video.");
        if (mode === "main" && !file.type.startsWith("image/")) throw new Error("Choose a photo for the main image.");
        const asset = await uploadAsset(file, attempts.current, (percent) => setProgress(Math.round((completed * 100 + percent) / files.length)));
        updateProduct((item) => attach(item, asset.path, mode));
      } catch (failure) {
        failed.current.push({ file, mode });
        firstError ||= failure.message || "An upload failed.";
      } finally {
        completed++;
      }
    }
    try { await refreshMedia(); } catch { firstError ||= "The media list could not be refreshed. Try reopening the media picker."; }
    setError(firstError);
    setProgress(null);
    uploading.current = false;
    onUploadStatus(false);
  }

  function openUpload(mode) {
    inputMode.current = mode;
    input.current.accept = mode === "video" ? videosOnly : mode === "main" ? imagesOnly : accepts;
    input.current.multiple = mode === "all";
    input.current.click();
  }

  function move(from, to) {
    if (from === to || to < 0 || to >= photos.length) return;
    const paths = [...photos];
    const [image] = paths.splice(from, 1);
    paths.splice(to, 0, image);
    updateProduct((item) => withPhotos(item, paths));
  }

  function imageTile(path, index, mainLayout = false) {
    const asset = byPath.get(path);
    return <div key={path} className={`admin-photo${mainLayout ? " admin-photo--main" : ""}`} draggable
      onDragStart={(event) => { dragIndex.current = index; event.dataTransfer.setData("text/plain", path); event.dataTransfer.effectAllowed = "move"; }}
      onDragEnd={() => { dragIndex.current = null; }}
      onDragOver={(event) => { if (dragIndex.current !== null) event.preventDefault(); }}
      onDrop={(event) => { if (dragIndex.current !== null) { event.preventDefault(); move(dragIndex.current, index); dragIndex.current = null; } }}>
      {asset?.url ? <img src={asset.url} alt={asset.name} draggable={false} /> : <AdminIcon name="image" size={36} />}
      {adding && index === 0 && <span className="admin-main-photo-tag">Main photo</span>}
      <div className="admin-photo-tools">
        {index > 0 && <button type="button" className="admin-icon-button" aria-label={`Move photo ${index + 1} earlier`} onClick={() => move(index, index - 1)}><AdminIcon name="left" size={15} /></button>}
        {index < photos.length - 1 && <button type="button" className="admin-icon-button" aria-label={`Move photo ${index + 1} later`} onClick={() => move(index, index + 1)}><AdminIcon name="right" size={15} /></button>}
        <button type="button" className="admin-icon-button" aria-label={index === 0 ? "Remove main photo" : `Remove photo ${index + 1}`}
          onClick={() => updateProduct((item) => withPhotos(item, photoPaths(item).filter((photo) => photo !== path)))}>
          <AdminIcon name={adding ? "close" : "trash"} size={16} />
        </button>
      </div>
      {!mainLayout && <span className="admin-photo-grip"><AdminIcon name="grip" size={17} /></span>}
    </div>;
  }

  return <section className="admin-panel admin-product-media">
    <h2>Product media</h2>
    {adding && <p>Add photos and an optional video for this product.</p>}
    <input hidden ref={input} type="file" aria-label="Product media files" accept={accepts} onChange={(event) => {
      const files = Array.from(event.target.files);
      event.target.value = "";
      upload(files, inputMode.current);
    }} />
    {adding && <>
      <div className="admin-dropzone" data-dragging={dragOver} onDragOver={(event) => { event.preventDefault(); setDragOver(true); }}
        onDragLeave={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) setDragOver(false); }}
        onDrop={(event) => { event.preventDefault(); setDragOver(false); upload(Array.from(event.dataTransfer.files)); }}>
        <AdminIcon name="upload" size={50} />
        <strong>Drag &amp; drop photos or videos here</strong>
        <button type="button" disabled={progress !== null} onClick={() => openUpload("all")}>Upload files</button>
      </div>
      <button type="button" className="admin-text-button admin-existing-media" onClick={() => setPicker("all")}>Choose existing media</button>
    </>}
    {progress !== null && <div className="admin-upload-status" role="status"><progress max="100" value={progress} aria-label="Upload progress" /> Uploading {progress}%</div>}
    {error && <p className="admin-status" role="alert">{error} {failed.current.length > 0 && <button type="button"
      onClick={() => upload(failed.current.map(({ file }) => file), failed.current[0].mode)}>Retry upload</button>}</p>}

    {!adding && <div className="admin-main-photo">
      <h3>Main photo <span className="admin-required">*</span></h3>
      {photos[0] ? imageTile(photos[0], 0, true) : <div className="admin-media-placeholder"><AdminIcon name="image" size={38} /><span>No main photo</span></div>}
      <button type="button" className="admin-text-button" onClick={() => setPicker("main")}>{photos[0] ? "Change main photo" : "Choose main photo"}</button>
    </div>}
    <div className="admin-gallery-heading"><h3>{adding ? "Photos" : "Gallery photos"} ({adding ? photos.length : Math.max(0, photos.length - 1)})</h3>
      {photos.length > 1 && <span><AdminIcon name="grip" size={15} /> Drag to reorder</span>}</div>
    {photos.length > (adding ? 0 : 1) && <div className="admin-gallery" data-adding={adding}>
      {photos.map((path, index) => !adding && index === 0 ? null : imageTile(path, index))}
    </div>}
    {!adding && <div className="admin-actions admin-media-actions">
      <button type="button" className="admin-primary" disabled={progress !== null} onClick={() => openUpload("all")}><AdminIcon name="plus" size={20} /> Upload photos or video</button>
      <button type="button" onClick={() => setPicker("all")}>Choose existing media</button>
    </div>}

    <div className="admin-product-video">
      <h3>Video (optional)</h3>
      {product.video?.src ? <>
        {byPath.get(product.video.src)?.url && <video src={byPath.get(product.video.src).url} poster={byPath.get(product.video.poster ?? product.image)?.url}
          aria-label="Product video preview" controls playsInline preload="none" />}
        <div className="admin-actions">
          <button type="button" onClick={() => setPicker("poster")}>Choose poster</button>
          {product.video.poster && <button type="button" onClick={() => updateProduct((item) => ({ ...item, video: { ...item.video, poster: undefined } }))}>Remove poster</button>}
          <button type="button" onClick={() => updateProduct((item) => ({ ...item, video: undefined }))}>Remove video</button>
        </div>
      </> : <div className="admin-video-upload">
        <span><AdminIcon name="video" size={19} /> MP4 or WebM, up to 50 MB</span>
        <button type="button" disabled={progress !== null} onClick={() => openUpload("video")}>Upload file</button>
      </div>}
      <button type="button" className="admin-text-button" onClick={() => setPicker("video")}>{product.video?.src ? "Replace from Media Library" : "Choose an existing video"}</button>
    </div>
    <p className="admin-note">Uploads are saved to the Media Library.</p>
    {picker && <MediaPicker mode={picker} close={() => setPicker("")} onChoose={(path) => { updateProduct((item) => attach(item, path, picker)); setPicker(""); }} />}
  </section>;
}
