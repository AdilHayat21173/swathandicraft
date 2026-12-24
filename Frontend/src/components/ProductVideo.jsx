import { useEffect, useRef, useState } from "react";

function hasTransparency(video) {
  const canvas = document.createElement("canvas");
  canvas.width = 1;
  canvas.height = 1;
  const context = canvas.getContext("2d");
  if (!context) return true;

  context.drawImage(video, 0, 0, 1, 1, 0, 0, 1, 1);
  return context.getImageData(0, 0, 1, 1).data[3] < 16;
}

export default function ProductVideo({ source, playing, label, priority = false, onComplete }) {
  const videoRef = useRef(null);
  const [startedSource, setStartedSource] = useState(null);
  const [failedSource, setFailedSource] = useState(null);
  const unavailable = failedSource === source.src;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;
    let cancelled = false;

    if (playing) {
      setStartedSource(source.src);
      video.play().catch((error) => {
        if (!cancelled && onComplete && error.name !== "AbortError") setFailedSource(source.src);
      });
    } else if (video.currentTime > 0) video.currentTime = 0;
    return () => {
      cancelled = true;
      video.pause();
    };
  }, [playing, source.src, unavailable, onComplete]);

  useEffect(() => {
    if (unavailable && playing) onComplete?.();
  }, [unavailable, playing, onComplete]);

  if (unavailable || (!playing && startedSource !== source.src)) {
    return source.poster ? (
      <img className="product-video" src={source.poster} alt={label ?? ""}
        loading={priority ? "eager" : "lazy"} fetchPriority={priority ? "high" : undefined} decoding="async" />
    ) : null;
  }

  return (
    <video
      className="product-video"
      ref={videoRef}
      crossOrigin={source.transparent ? "anonymous" : undefined}
      src={source.src}
      poster={source.poster}
      muted
      playsInline
      loop={!onComplete}
      onEnded={onComplete}
      preload="none"
      aria-hidden={!label}
      aria-label={label}
      onLoadedData={source.transparent ? (event) => {
        try {
          if (!hasTransparency(event.currentTarget)) setFailedSource(source.src);
        } catch {
          setFailedSource(source.src);
        }
      } : undefined}
      onError={() => setFailedSource(source.src)}
    />
  );
}
