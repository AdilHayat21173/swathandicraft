import { useEffect, useId, useRef, useState } from "react";
import Icon from "./Icon.jsx";

export default function Carousel({ title, variant, children, action, activeItem }) {
  const titleId = useId();
  const viewportId = useId();
  const viewportRef = useRef(null);
  const [canScroll, setCanScroll] = useState({ left: false, right: false });

  function updateControls(viewport) {
    const left = viewport.scrollLeft > 1;
    const right = viewport.scrollLeft < viewport.scrollWidth - viewport.clientWidth - 1;
    setCanScroll((current) => current.left === left && current.right === right ? current : { left, right });
  }

  useEffect(() => {
    const viewport = viewportRef.current;
    const observer = new ResizeObserver(() => updateControls(viewport));
    observer.observe(viewport);
    updateControls(viewport);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const viewport = viewportRef.current;
    const item = viewport.children[activeItem];
    if (!item) return;

    const center = item.offsetLeft - (viewport.clientWidth - item.offsetWidth) / 2;
    if (item.offsetLeft < viewport.scrollLeft ||
        item.offsetLeft + item.offsetWidth > viewport.scrollLeft + viewport.clientWidth) {
      viewport.scrollTo({ left: center, behavior: "instant" });
    }
  }, [activeItem]);

  function scroll(direction) {
    if (!canScroll[direction]) return;

    const viewport = viewportRef.current;
    const [first, second] = viewport.children;
    const distance = second.offsetLeft - first.offsetLeft;
    viewport.scrollBy({ left: direction === "left" ? -distance : distance });
  }

  return (
    <section className={`container carousel carousel--${variant}`} aria-labelledby={titleId}>
      <div className="carousel__head">
        <h2 id={titleId}>{title}</h2>
        <div className="carousel__controls" hidden={!canScroll.left && !canScroll.right}>
          <button type="button" aria-label={`Scroll ${title} left`} aria-controls={viewportId}
            aria-disabled={!canScroll.left} onClick={() => scroll("left")}>
            <Icon size={19}><path d="m15 5-7 7 7 7" /></Icon>
          </button>
          <button type="button" aria-label={`Scroll ${title} right`} aria-controls={viewportId}
            aria-disabled={!canScroll.right} onClick={() => scroll("right")}>
            <Icon size={19}><path d="m9 5 7 7-7 7" /></Icon>
          </button>
        </div>
      </div>
      <div className="carousel__viewport" id={viewportId} ref={viewportRef}
        tabIndex={0} role="group" aria-labelledby={titleId}
        onScroll={(event) => updateControls(event.currentTarget)}>
        {children}
      </div>
      {action && <div className="carousel__action">{action}</div>}
    </section>
  );
}
