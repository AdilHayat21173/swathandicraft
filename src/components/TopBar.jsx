import { site } from "../data/site.js";

export default function TopBar() {
  return (
    <div className="topbar">
      <p>Every piece is made by hand.</p>
      <a href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noreferrer">Order on WhatsApp</a>
    </div>
  );
}
