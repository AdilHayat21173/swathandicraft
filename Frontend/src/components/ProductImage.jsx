import { useState } from "react";
import Icon from "./Icon.jsx";

export default function ProductImage({ src, alt, className, loading = "lazy" }) {
  const [status, setStatus] = useState("loading");
  return (
    <span className="product-image" data-status={status}>
      {status === "error" ? (
        <span className="product-image__fallback" role="img" aria-label={alt ? `${alt}, photo unavailable` : "Photo unavailable"}>
          <Icon size={24}><path d="M4 4h16v16H4zM4 16l5-5 4 4 3-3 4 4M15 8h.01" /></Icon>
          <span>Photo unavailable</span>
        </span>
      ) : <img className={className} src={src} alt={alt} loading={loading} decoding="async" fetchPriority={loading === "eager" ? "high" : undefined}
        width="400" height="500" onLoad={() => setStatus("ready")} onError={() => setStatus("error")} />}
    </span>
  );
}
