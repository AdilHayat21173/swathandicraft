import { useLayoutEffect, useRef } from "react";
import { useStorefront } from "../storefront/StorefrontContent.jsx";
import "../styles/craftsmanship-journey.css";

export default function CraftsmanshipJourney() {
  const { home, altFor } = useStorefront();
  const stackRef = useRef(null);

  useLayoutEffect(() => {
    const stack = stackRef.current;
    const cards = [...stack.children];
    const header = document.querySelector(".header");
    const visualViewport = window.visualViewport;
    const step = Number.parseFloat(getComputedStyle(stack).getPropertyValue("--journey-step"));

    function updateStack() {
      const headerHeight = header?.getBoundingClientRect().height ?? 0;
      const viewportHeight = Math.min(document.documentElement.clientHeight, visualViewport?.height ?? Infinity);
      const fits = cards.every((card, index) => (
        headerHeight + index * step + card.getBoundingClientRect().height <= viewportHeight
      ));

      stack.style.setProperty("--header-height", `${headerHeight}px`);
      stack.dataset.stacking = String(fits);
    }

    const observer = new ResizeObserver(updateStack);
    if (header) observer.observe(header);
    cards.forEach((card) => observer.observe(card));
    window.addEventListener("resize", updateStack);
    visualViewport?.addEventListener("resize", updateStack);
    updateStack();

    return () => {
      observer.disconnect();
      window.removeEventListener("resize", updateStack);
      visualViewport?.removeEventListener("resize", updateStack);
    };
  }, [home.journeySteps]);

  return (
    <section className="journey" aria-labelledby="journey-title">
      <div className="container">
        <h2 className="journey__title" id="journey-title">{home.journeyTitle}</h2>
        <div className="journey__stack" ref={stackRef}>
          {home.journeySteps.map(({ title, description, image, video, alt, bg, color }, index) => (
            <article className="journey-card" key={index} style={{ "--index": index, "--card-bg": bg, "--card-color": color }}>
              <div className="journey-card__copy">
                <span className="journey-card__number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
              <div className="journey-card__media">
                {video ? <video src={video.src} poster={video.poster ?? image} controls playsInline preload="none" aria-label={title} />
                  : image && <img src={image} alt={altFor(image, alt || title)} width="1448" height="1086" loading="lazy" decoding="async" />}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
