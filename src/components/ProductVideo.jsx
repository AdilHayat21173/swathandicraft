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

export default function ProductVideo({ source, playing, label, priority = false }) {
  const videoRef = useRef(null);
  const [startedSource, setStartedSource] = useState(null);
  const [failedSource, setFailedSource] = useState(null);
  const unavailable = failedSource === source.src;

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (playing) {
      setStartedSource(source.src);
      video.play().catch(() => {});
    } else if (video.currentTime > 0) video.currentTime = 0;
    return () => video.pause();
  }, [playing, source.src, unavailable]);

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
      src={source.src}
      poster={source.poster}
      muted
      playsInline
      loop
      preload="none"
      aria-hidden={!label}
      aria-label={label}
      onLoadedData={source.transparent ? (event) => {
        if (!hasTransparency(event.currentTarget)) setFailedSource(source.src);
      } : undefined}
      onError={() => setFailedSource(source.src)}
    />
  );
}
