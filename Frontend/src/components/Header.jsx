import { useStorefront } from "../storefront/StorefrontContent.jsx";
import { useRef, useState } from "react";
import { Link, NavLink, useNavigate } from "react-router-dom";
import Icon from "./Icon.jsx";
import { useShop } from "../shop/ShopContext.jsx";
import { CartIcon, useCart } from "./StoreCart.jsx";

export default function Header() {
  const { site, navigationCategories, navigationCollections } = useStorefront();
  const [menuOpen, setMenuOpen] = useState(false);
  const [openGroup, setOpenGroup] = useState(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const [search, setSearch] = useState("");
  const menuButton = useRef(null);
  const navigate = useNavigate();
  const { cartCount, openCart } = useCart();
  const { config } = useShop();
  function close() {
    setMenuOpen(false);
    setOpenGroup(null);
  }

  const submitSearch = (event) => {
    event.preventDefault();
    const query = search.trim();
    if (!query) return;
    navigate(`/shop?search=${encodeURIComponent(query)}`);
    setSearchOpen(false);
    close();
  };

  return (
    <header className="header" onKeyDown={(event) => {
      if (event.key !== "Escape") return;
      if (openGroup) {
        setOpenGroup(null);
        document.getElementById(`nav-toggle-${openGroup}`)?.focus();
      } else if (menuOpen) {
        close();
        menuButton.current?.focus();
      }
    }}>
      <div className="container header__row">
        <div className="header__left">
          <button className="menu-btn" type="button" ref={menuButton} aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen} aria-controls="main-navigation" onClick={() => menuOpen ? close() : setMenuOpen(true)}>
            <Icon size={25}>
              <path d={menuOpen ? "m6 6 12 12M18 6 6 18" : "M4 6h16M4 12h16M4 18h12"} />
            </Icon>
          </button>
        </div>

        <Link className="brand" to="/" onClick={close} aria-label={`${site.name} home`}>
          <span className="brand__name">{site.name}</span>
          <span className="brand__sub">{site.brandSubtitle}</span>
        </Link>

        <div className="header__right">
          <button className="icon-btn" aria-label="Search" aria-expanded={searchOpen} onClick={() => setSearchOpen(!searchOpen)}>
            <Icon size={26}><circle cx="11" cy="11" r="7" /><path d="M20 20l-3.5-3.5" /></Icon>
          </button>
          {config?.login && <Link className="icon-btn header__account" to="/account" onClick={close} aria-label="My account">
            <Icon size={26}><circle cx="12" cy="8" r="4" /><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7" /></Icon>
          </Link>}
          <button className="icon-btn header__cart" type="button" aria-haspopup="dialog"
            aria-label={`Cart, ${cartCount} ${cartCount === 1 ? "item" : "items"}`} onClick={() => { close(); openCart(); }}>
            <CartIcon size={26} />
            {cartCount > 0 && <span aria-hidden="true">{cartCount > 99 ? "99+" : cartCount}</span>}
          </button>
        </div>
      </div>

      {searchOpen && (
        <form className="search container" role="search" onSubmit={submitSearch}>
          <input
            type="search"
            autoFocus
            value={search}
            onChange={(event) => setSearch(event.target.value)}
            placeholder={site.searchPlaceholder}
            aria-label="Search products"
          />
        </form>
      )}

      <nav id="main-navigation" className={`nav ${menuOpen ? "nav--open" : ""}`} aria-label="Main">
        <div className="container nav__row">
          <NavLink to="/" end onClick={close}>{site.homeLabel}</NavLink>
          {navigationCategories.map(({ id, label }) => {
            const subcollections = navigationCollections[id];
            const path = `/category/${id}`;
            if (!subcollections?.length) return <NavLink key={id} to={path} onClick={close}>{label}</NavLink>;

            const hide = () => setOpenGroup((current) => current === id ? null : current);
            const open = openGroup === id;
            return (
              <div className="nav__category" key={id} onPointerEnter={(event) => {
                if (event.pointerType !== "touch" && event.buttons === 0) setOpenGroup(id);
              }} onPointerLeave={(event) => {
                if (event.pointerType !== "touch") hide();
              }} onBlur={(event) => {
                if (!event.currentTarget.contains(event.relatedTarget)) hide();
              }}>
                <NavLink to={path} onClick={close}>{label}</NavLink>
                <button className="nav__toggle" id={`nav-toggle-${id}`} type="button"
                  aria-label={`${label} collection menu`} aria-expanded={open} aria-controls={`nav-collections-${id}`}
                  onClick={() => setOpenGroup(open ? null : id)}>
                  <Icon size={14}><path d="m6 9 6 6 6-6" /></Icon>
                </button>
                <ul className={`nav__dropdown${id === "kids" ? " nav__dropdown--grouped" : ""}`}
                  id={`nav-collections-${id}`} hidden={!open}>
                  {subcollections.map((collection) => (
                    <li key={collection.id}>
                      <Link to={`${path}?collection=${collection.id}`} onClick={close}>{collection.label}</Link>
                      {collection.children && (
                        <ul className="nav__dropdown-children">
                          {collection.children.map((child) => (
                            <li key={child.id}><Link to={`${path}?collection=${child.id}`} onClick={close}>{child.label}</Link></li>
                          ))}
                        </ul>
                      )}
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
          <Link className="pill pill--maroon" to="/shop?view=new-arrivals" onClick={close}>{site.arrivalsLabel}</Link>
          <Link className="pill pill--yellow" to="/shop?view=offers" onClick={close}>{site.offersLabel}</Link>
          <Link to="/#about" onClick={close}>{site.aboutLabel}</Link>
          {config?.login && <Link className="nav__account" to="/account" onClick={close}>My account</Link>}
        </div>
      </nav>
    </header>
  );
}
