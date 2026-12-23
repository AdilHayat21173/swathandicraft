export function tiltProductImage(event, frame) {
  if (event.pointerType !== "mouse" || !window.matchMedia("(prefers-reduced-motion: no-preference)").matches) return;

  const bounds = frame.getBoundingClientRect();
  const x = (event.clientX - bounds.left) / bounds.width;
  const y = (event.clientY - bounds.top) / bounds.height;

  if (x < 0 || x > 1 || y < 0 || y > 1) {
    resetProductImageTilt(frame);
    return;
  }

  const rotateX = (0.5 - y) * 20;
  const rotateY = (x - 0.5) * 20;
  frame.style.setProperty("--photo-tilt", `perspective(800px) rotateX(${rotateX}deg) rotateY(${rotateY}deg) scale(1.075)`);
}

export function resetProductImageTilt(frame) {
  frame.style.removeProperty("--photo-tilt");
}
