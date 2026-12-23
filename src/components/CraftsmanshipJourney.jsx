import { useLayoutEffect, useRef } from "react";
import discoverImage from "../data/journey/01-discover-your-style.webp";
import craftsmanshipImage from "../data/journey/02-crafted-by-skilled-hands.webp";
import sizingImage from "../data/journey/03-made-for-you.webp";
import deliveryImage from "../data/journey/04-delivered-with-care.webp";
import "../styles/craftsmanship-journey.css";

const steps = [
  {
    title: "Discover Your Style",
    description: "Explore our handmade shawls, crochet bags and knitwear.",
    image: discoverImage,
    alt: "Shawls, a crochet bag and a knitted sweater arranged on a table",
    bg: "#6B0F2A",
    color: "#FFFFFF",
  },
  {
    title: "Crafted by Skilled Hands",
    description: "Discover the craftsmanship behind every stitch.",
    image: craftsmanshipImage,
    alt: "Hands crocheting a burgundy and cream textile",
    bg: "#F4EDE4",
    color: "#29231F",
  },
  {
    title: "Made for You",
    description: "Choose your preferred design, color and sizing options.",
    image: sizingImage,
    alt: "A maker measuring a shawl with a woven border",
    bg: "#4A0B1D",
    color: "#FFFFFF",
  },
  {
    title: "Delivered with Care",
    description: "Bring Swati craftsmanship into your home.",
    image: deliveryImage,
    alt: "A folded shawl and crochet piece packed in an open gift box",
    bg: "#EDE5DA",
    color: "#29231F",
  },
];

export default function CraftsmanshipJourney() {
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
  }, []);

  return (
    <section className="journey" aria-labelledby="journey-title">
      <div className="container">
        <h2 className="journey__title" id="journey-title">From Swat to Your Home</h2>
        <div className="journey__stack" ref={stackRef}>
          {steps.map(({ title, description, image, alt, bg, color }, index) => (
            <article className="journey-card" key={title} style={{ "--index": index, "--card-bg": bg, "--card-color": color }}>
              <div className="journey-card__copy">
                <span className="journey-card__number" aria-hidden="true">{String(index + 1).padStart(2, "0")}</span>
                <h3>{title}</h3>
                <p>{description}</p>
              </div>
              <div className="journey-card__media">
                <img src={image} alt={alt} width="1448" height="1086" loading="lazy" decoding="async" />
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
