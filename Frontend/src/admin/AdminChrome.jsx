import { useEffect, useRef, useState } from "react";
import { Link, NavLink } from "react-router-dom";

const paths = {
  box: "M12 2 3 7v10l9 5 9-5V7l-9-5ZM3 7l9 5 9-5M12 12v10M7.5 4.5l9 5",
  layers: "m12 2 10 5-10 5L2 7l10-5ZM2 12l10 5 10-5M2 17l10 5 10-5",
  home: "m2 11 10-9 10 9M5 9v12h5v-7h4v7h5V9",
  settings: "M9 3h6l.8 3 2.8 1.6L21.5 7l2 4-2.2 2 0 3 2.2 2-2 4-3-.7-2.7 1.5-.8 3h-6l-.8-3-2.8-1.5-2.9.7-2-4 2.2-2v-3l-2.2-2 2-4 3 .6L8.2 6 9 3Z",
  image: "M3 3h18v18H3zM3 17l5-5 4 4 3-3 6 6M16 8h.01",
  lock: "M5 10h14v12H5zM8 10V6a4 4 0 0 1 8 0v4",
  logout: "M10 4H4v16h6m-1-8h13m-5-5 5 5-5 5",
  external: "M12 5H4v15h15v-8M14 3h7v7m0-7-10 10",
  plus: "M12 4v16M4 12h16",
  search: "M16 16l5 5m-3-10a7 7 0 1 1-14 0 7 7 0 0 1 14 0Z",
  edit: "m15 5 4 4M4 20l1-5L16 4a2.8 2.8 0 0 1 4 4L9 19l-5 1Z",
  menu: "M4 6h16M4 12h16M4 18h16",
  chevron: "m6 9 6 6 6-6",
  up: "m6 15 6-6 6 6",
  left: "m15 5-7 7 7 7",
  right: "m9 5 7 7-7 7",
  close: "M6 6l12 12M18 6 6 18",
  trash: "M4 6h16M9 6V3h6v3M6 6l1 15h10l1-15M10 10v7m4-7v7",
  upload: "M7 19H6a4 4 0 0 1-.7-7.9 6.7 6.7 0 0 1 13-1.1 4.5 4.5 0 0 1-.8 9H17m-5 2V12m-4 4 4-4 4 4",
  video: "M3 6h13v12H3zM16 10l5-3v10l-5-3",
  grip: "M8 5h.01M16 5h.01M8 12h.01M16 12h.01M8 19h.01M16 19h.01",
  monitor: "M3 4h18v13H3zM8 21h8m-4-4v4",
  star: "m12 3 2.7 5.8 6.3.8-4.6 4.4 1.2 6.3L12 17.2l-5.6 3.1 1.2-6.3L3 9.6l6.3-.8L12 3Z",
  heart: "M12 20.5 4 12.6a5 5 0 0 1 8-6 5 5 0 0 1 8 6l-8 7.9Z",
  info: "M12 11v6m0-10h.01M22 12a10 10 0 1 1-20 0 10 10 0 0 1 20 0Z",
  eye: "M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7-10-7-10-7Zm13 0a3 3 0 1 1-6 0 3 3 0 0 1 6 0Z",
  file: "M6 2h8l5 5v15H6zM14 2v5h5M9 13h7m-7 4h7",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21a8 8 0 0 1 16 0",
  users: "M12 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM1 21a7 7 0 0 1 14 0M16 3.2a4 4 0 0 1 0 7.6M18 14.5a7 7 0 0 1 5 6.5",
  chart: "M4 3v18h17M9 17v-5m5 5V7m5 10v-7",
  tag: "M3 3h9l9 9-9 9-9-9V3ZM7.5 7.5h.01",
  more: "M12 5h.01M12 12h.01M12 19h.01",
  receipt: "M5 2v20l3-2 2 2 2-2 2 2 2-2 3 2V2l-3 2-2-2-2 2-2-2-2 2-3-2ZM8 9h8m-8 4h8",
  cart: "M3 4h2l2.4 11h10.2L20 7H6.2M9 20h.01M17 20h.01",
  dots: "M5 12h.01M12 12h.01M19 12h.01",
};

export function AdminIcon({ name, size = 22 }) {
  return <svg width={`${size / 16}rem`} height={`${size / 16}rem`} viewBox={name === "settings" ? "0 1 24 26" : "0 0 24 24"}
    fill="none" stroke="currentColor" strokeWidth={["dots", "more", "grip"].includes(name) ? 3 : 1.8}
    strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" focusable="false">
    <path d={paths[name]} />
    {name === "settings" && <circle cx="12" cy="14.5" r="3" />}
  </svg>;
}

function YarnMark() {
  return <svg width="4.5rem" height="2.5rem" viewBox="0 0 72 40" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" aria-hidden="true" focusable="false">
    <circle cx="36" cy="19" r="16" />
    <path d="M22 12c9-4 20-3 28 3M20.5 17c10-4 22-2 30 5M21 23c9-3 19-1 26 6M27 6c-3 9-1 20 6 28M34 3c-3 10 0 22 8 31M42 4c-2 8 0 17 7 24M4 36c14 2 26 2 38-1M50 27 65 9m0 0a3 3 0 1 1 3-3" />
  </svg>;
}

export const productsPath = "/admin/products";
export const addProductPath = `${productsPath}/new`;
export const editProductPath = (id) => `${productsPath}/${id}/edit`;

const sections = [
  ["Customers", "/admin/customers", "users"],
  ["Discounts", "/admin/discounts", "tag"],
  ["Analytics", "/admin/analytics", "chart"],
  ["Categories", "/admin/categories", "layers"],
  ["Homepage", "/admin/homepage", "home"],
  ["Store settings", "/admin/settings", "settings"],
  ["Media Library", "/admin/media", "image"],
];

const orderSections = [
  ["orders", "All orders", "/admin/orders", "receipt"],
  ["drafts", "Drafts", "/admin/orders/drafts", "file"],
  ["abandoned", "Abandoned checkouts", "/admin/orders/abandoned", "cart"],
  ["checkout-settings", "Payment & shipping", "/admin/orders/settings", "settings"],
];

export function AdminChrome({ screen, signOut, changePassword, staff = false, children }) {
  const [menuOpen, setMenuOpen] = useState(false);
  const productsOpen = ["products", "add", "edit"].includes(screen);
  const orders = orderSections.find(([id]) => id === screen);
  const homePath = staff ? "/admin/orders" : productsPath;
  const page = orders ? orders[1] : screen === "add" ? "Add product" : screen === "edit" ? "Edit product"
    : productsOpen ? "Products" : sections.find(([, path]) => path.endsWith(`/${screen}`))?.[0] ?? "Dashboard";
  const close = () => setMenuOpen(false);
  return <div className="admin-shell" data-menu-open={menuOpen}>
    <aside className="admin-sidebar" id="admin-navigation">
      <Link className="admin-brand" to={homePath} onClick={close}>
        <YarnMark /><strong>Swati Handicraft</strong><span>Handmade in Swat</span>
      </Link>
      <nav className="admin-sections" aria-label="Admin navigation">
        <Link className="admin-nav-link" data-active={Boolean(orders) || undefined} to="/admin/orders" onClick={close}>
          <AdminIcon name="receipt" /> Orders {orders && <AdminIcon name="chevron" size={16} />}
        </Link>
        {orders && <div className="admin-product-nav">{orderSections.filter(([id]) => !staff || id !== "checkout-settings").map(([id, name, path, icon]) => (
          <Link key={id} to={path} onClick={close} aria-current={screen === id ? "page" : undefined}><AdminIcon name={icon} size={17} /> {name}</Link>
        ))}</div>}
        {!staff && <><Link className="admin-nav-link" data-active={productsOpen || undefined} to={productsPath} onClick={close}>
          <AdminIcon name="box" /> Products {productsOpen && <AdminIcon name="chevron" size={16} />}
        </Link>
        {productsOpen && <div className="admin-product-nav">
          <Link to={productsPath} onClick={close} aria-current={screen === "products" || screen === "edit" ? "page" : undefined}>
            <AdminIcon name="menu" size={17} /> All products
          </Link>
          <NavLink to={addProductPath} onClick={close}><AdminIcon name="plus" size={17} /> Add product</NavLink>
        </div>}
        {sections.map(([name, path, icon]) => <NavLink className="admin-nav-link" key={path} to={path} onClick={close}>
          <AdminIcon name={icon} /> {name}
        </NavLink>)}</>}
      </nav>
      <div className="admin-account">
        <strong><AdminIcon name="user" size={20} /> Account</strong>
        <button type="button" onClick={() => { close(); changePassword(); }}><AdminIcon name="lock" size={20} /> Change password</button>
        <button type="button" onClick={signOut}><AdminIcon name="logout" size={20} /> Sign out</button>
      </div>
    </aside>
    <div className="admin-workspace">
      <header className="admin-topbar">
        <button type="button" className="admin-menu-toggle" aria-label={menuOpen ? "Close admin navigation" : "Open admin navigation"}
          aria-controls="admin-navigation" aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}>
          <AdminIcon name={menuOpen ? "close" : "menu"} />
        </button>
        <nav className="admin-breadcrumb" aria-label="Breadcrumb">
          <Link to={homePath}>Admin</Link><span aria-hidden="true">/</span>
          {productsOpen && screen !== "products" && <><Link to={productsPath}>Products</Link><span aria-hidden="true">/</span></>}
          <strong aria-current="page">{page}</strong>
        </nav>
        <Link className="admin-storefront-link" to="/" target="_blank" rel="noopener"><AdminIcon name="external" size={20} /> View storefront</Link>
      </header>
      <div className="admin-content">{children}</div>
    </div>
  </div>;
}

export function RowMenu({ name, icon = "dots", children }) {
  const menu = useRef(null);
  useEffect(() => {
    function closeOutside(event) {
      if (!menu.current?.contains(event.target)) menu.current.open = false;
    }
    document.addEventListener("pointerdown", closeOutside);
    return () => document.removeEventListener("pointerdown", closeOutside);
  }, []);
  return <details ref={menu} className="admin-row-menu" onClick={(event) => { if (event.target.closest("div")) menu.current.open = false; }}
    onKeyDown={(event) => {
      if (event.key === "Escape") { menu.current.open = false; menu.current.querySelector("summary").focus(); }
    }}>
    <summary aria-label={`More actions for ${name}`}><AdminIcon name={icon} size={20} /></summary>
    <div>{children}</div>
  </details>;
}

export function PageHeading({ title, detail, children }) {
  return <header className="admin-page-heading">
    <div><h1>{title}</h1>{detail && <p>{detail}</p>}</div>
    {children && <div className="admin-actions">{children}</div>}
  </header>;
}
