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

export default function ProductVideo({ source, playing, label, preload = "auto" }) {
  const videoRef = useRef(null);
  const [unavailable, setUnavailable] = useState(false);

  useEffect(() => {
    const video = videoRef.current;
    if (!video) return;

    if (playing) video.play().catch(() => {});
    else if (video.currentTime > 0) video.currentTime = 0;
    return () => video.pause();
  }, [playing, source.src, unavailable]);

  if (unavailable && source.poster) {
    return <img className="product-video" src={source.poster} alt={label ?? ""} />;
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
      preload={preload}
      aria-hidden={!label}
      aria-label={label}
      onLoadedData={source.transparent ? (event) => {
        if (!hasTransparency(event.currentTarget)) setUnavailable(true);
      } : undefined}
      onError={source.poster ? () => setUnavailable(true) : undefined}
    />
  );
}
