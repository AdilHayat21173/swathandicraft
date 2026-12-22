import Icon from "./Icon.jsx";

const items = [
  { title: "Handmade in Swat", text: "Each piece is hand-stitched, knitted, or woven by local artisans.",
    icon: "M4 20 16.5 4.5a2.1 2.1 0 0 1 3 3L4 20Zm13-12 1-1M8 15c-4-1-6 2-4 4m11-6c2 1 4 1 5-1" },
  { title: "Direct from the maker", text: "Shop directly from the artisans who make each piece.",
    icon: "M4 10v10h16V10M3 10l2-5h14l2 5M3 10a3 3 0 0 0 6 0 3 3 0 0 0 6 0 3 3 0 0 0 6 0M9 20v-5h6v5" },
  { title: "Made to your size", text: "Share your measurements and we’ll tailor your piece to fit.",
    icon: "m3 15 12-12 6 6L9 21l-6-6Zm6-4 2 2m2-6 2 2m-9 5 2 2" },
  { title: "Delivery across Pakistan", text: "Cash on delivery is available.",
    icon: "M5 17H3V6h12v11H9m6-8h4l3 4v4h-2m-5 0h1M9 17a2 2 0 1 1-4 0 2 2 0 1 1 4 0Zm11 0a2 2 0 1 1-4 0 2 2 0 1 1 4 0Z" },
];

export default function WhyChooseUs() {
  return (
    <section id="about" className="why" aria-labelledby="why-title">
      <div className="container">
        <h2 id="why-title">About Swati Handicraft</h2>
        <p className="why__intro">Our shop brings together handwoven, knitted, and crocheted pieces made by local artisans in the Swat Valley.</p>
        <ul className="why__grid">
          {items.map(({ title, text, icon }) => (
            <li key={title}>
              <span className="why__icon"><Icon size={28}><path d={icon} /></Icon></span>
              <h3>{title}</h3>
              <p>{text}</p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
