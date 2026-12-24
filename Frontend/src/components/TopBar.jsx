import { useStorefront } from "../storefront/StorefrontContent.jsx";

export default function TopBar() {
  const { site } = useStorefront();
  return (
    <div className="topbar">
      <p>{site.announcement}</p>
      <a href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noreferrer">{site.whatsappLabel}</a>
    </div>
  );
}
