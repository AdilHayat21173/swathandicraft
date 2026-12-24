import { useRef, useState } from "react";
import { Field } from "./EditorFields.jsx";
import { extensions, uploadAsset } from "./uploadMedia.js";

export default function MediaLibrary({ assets, refresh, alt, onAltChange }) {
  const [file, setFile] = useState(null);
  const [term, setTerm] = useState("");
  const [progress, setProgress] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const input = useRef(null);
  const pending = useRef(new WeakMap());

  async function submit(event) {
    event.preventDefault();
    if (!file) return;
    setError("");
    setMessage("");
    setProgress(0);
    try {
      await uploadAsset(file, pending.current, setProgress);
      await refresh();
      setMessage(`${file.name} is ready to use.`);
      setFile(null);
      if (input.current) input.current.value = "";
    } catch (failure) {
      setError(failure.message || "The upload failed. Try again to resume.");
    } finally {
      setProgress(null);
    }
  }

  const results = assets.filter(({ name }) => name.toLowerCase().includes(term.trim().toLowerCase()));
  return <>
    <form className="admin-upload" onSubmit={submit}>
      <label className="admin-field"><span>Photo or video</span>
        <input ref={input} type="file" accept={Object.keys(extensions).join(",")} disabled={progress !== null} onChange={(event) => setFile(event.target.files[0] ?? null)} />
      </label>
      <p className="admin-note">JPEG, PNG, WebP, or AVIF up to 10 MB. MP4 or WebM up to 50 MB.</p>
      <button type="submit" disabled={!file || progress !== null}>{progress === null ? "Upload file" : `Uploading ${progress}%`}</button>
      {progress !== null && <progress max="100" value={progress} aria-label="Upload progress" />}
      {message && <p role="status">{message}</p>}
      {error && <p role="alert">{error}</p>}
    </form>
    <Field label="Find media" type="search" value={term} onChange={setTerm} />
    {results.length > 0 ? <ul className="admin-assets">{results.map(({ path, name, url }) => <li key={path}>
      {url && (path.startsWith("images/") ? <img src={url} alt="" loading="lazy" /> : <video src={url} controls playsInline preload="none" aria-label={name} />)}
      <strong>{name}</strong>
      {path.startsWith("images/") && <Field label="Image alt text" value={alt[path]} onChange={(value) => onAltChange({ ...alt, [path]: value })} />}
    </li>)}</ul> : <p>No matching media.</p>}
  </>;
}
