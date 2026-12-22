import { site } from "../data/site.js";
import WhatsAppIcon from "./WhatsAppIcon.jsx";

export default function WhatsAppButton() {
  return (
    <a className="wa" href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noreferrer" aria-label="Chat on WhatsApp">
      <WhatsAppIcon size={27} />
    </a>
  );
}
