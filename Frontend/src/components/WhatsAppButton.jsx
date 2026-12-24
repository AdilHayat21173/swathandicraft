import { useStorefront } from "../storefront/StorefrontContent.jsx";
import { useEffect, useState } from "react";
import WhatsAppIcon from "./WhatsAppIcon.jsx";

export default function WhatsAppButton() {
  const { site } = useStorefront();
  const [footerVisible, setFooterVisible] = useState(false);

  useEffect(() => {
    const footerBottom = document.querySelector(".site-footer__bottom");
    if (!footerBottom) return;

    const observer = new IntersectionObserver(([entry]) => setFooterVisible(entry.isIntersecting));
    observer.observe(footerBottom);
    return () => observer.disconnect();
  }, []);

  return (
    <a className="wa" href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noreferrer"
      aria-label="Chat on WhatsApp" data-footer-visible={footerVisible}>
      <WhatsAppIcon size={27} />
    </a>
  );
}
