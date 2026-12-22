import { Link } from "react-router-dom";
import { site } from "../data/site.js";
import { navigationCategories } from "../data/categories.js";
import Icon from "./Icon.jsx";
import WhatsAppIcon from "./WhatsAppIcon.jsx";
import "../styles/footer.css";

const exploreLinks = [
  { to: "/shop", label: "All Products" },
  { to: "/shop?view=new-arrivals", label: "New Arrivals" },
  { to: "/shop?view=offers", label: "Offers" },
  { to: "/#about", label: "About Us" },
];

export default function Footer() {
  return (
    <footer id="contact" className="site-footer">
      <div className="site-footer__panel">
        <div className="site-footer__main container">
          <div className="site-footer__brand">
            <Link className="site-footer__wordmark" to="/">{site.name}</Link>
            <p>Handmade in the Swat Valley.</p>
            <div className="site-footer__social">
              <a href={site.instagram} target="_blank" rel="noreferrer" aria-label="Instagram">
                <Icon size={19}>
                  <rect x="3" y="3" width="18" height="18" rx="5" />
                  <circle cx="12" cy="12" r="4" />
                  <path d="M17.5 6.5h.01" />
                </Icon>
              </a>
              <a href={site.facebook} target="_blank" rel="noreferrer" aria-label="Facebook">
                <Icon size={19}><path d="M14 21v-8h3l.5-3H14V8.2c0-1 .3-1.7 1.8-1.7H18V3.8a20 20 0 0 0-2.4-.2C13.1 3.6 11 5 11 8v2H8v3h3v8" /></Icon>
              </a>
            </div>
          </div>

          <nav aria-labelledby="footer-shop">
            <h2 id="footer-shop">Shop</h2>
            <ul className="site-footer__links">
              {navigationCategories.map(({ id, label }) => (
                <li key={id}><Link to={`/category/${id}`}>{label}</Link></li>
              ))}
            </ul>
          </nav>

          <nav aria-labelledby="footer-explore">
            <h2 id="footer-explore">Explore</h2>
            <ul className="site-footer__links">
              {exploreLinks.map(({ to, label }) => <li key={to}><Link to={to}>{label}</Link></li>)}
            </ul>
          </nav>

          <div className="site-footer__contact">
            <h2>Contact</h2>
            <address className="site-footer__links">
              <p>{site.location}</p>
              <a href={`tel:${site.phone.replace(/\s/g, "")}`}>{site.phone}</a>
              <a href={`mailto:${site.email}`}>{site.email}</a>
            </address>
            <a className="site-footer__chat" href={`https://wa.me/${site.whatsapp}`} target="_blank" rel="noreferrer">
              <WhatsAppIcon size={20} />
              <span>Order on WhatsApp</span>
            </a>
          </div>
        </div>
        <div className="site-footer__bottom">
          <div className="site-footer__credits container">
            <p>© {new Date().getFullYear()} {site.name}. All rights reserved.</p>
            <button type="button" className="site-footer__back" onClick={() => window.scrollTo({ top: 0 })}>
              Back to top <Icon size={15}><path d="M12 19V5m-5 5 5-5 5 5" /></Icon>
            </button>
          </div>
        </div>
      </div>
    </footer>
  );
}
