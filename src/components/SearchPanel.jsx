import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { products } from "../data/products.js";
import { catalogCategories } from "../data/categories.js";
import { matchesProduct } from "../data/catalogSearch.js";
import { formatPrice } from "../data/commerce.js";

function readSearches() {
  try {
    const data = JSON.parse(localStorage.getItem("swati-searches"));
    return Array.isArray(data) ? data.filter((entry) => typeof entry === "string").slice(0, 5) : [];
  } catch { return []; }
}

export default function SearchPanel({ onClose }) {
  const navigate = useNavigate();
  const [input, setInput] = useState("");
  const [query, setQuery] = useState("");
  const [recent, setRecent] = useState(readSearches);
  useEffect(() => {
    const timer = window.setTimeout(() => setQuery(input.trim()), 120);
    return () => window.clearTimeout(timer);
  }, [input]);

  const matches = query ? products.filter((item) => matchesProduct(item, query)).slice(0, 5) : [];
  const categories = query ? catalogCategories.filter(({ label }) => label.toLowerCase().includes(query.toLowerCase())).slice(0, 3) : [];
  const save = (term) => {
    if (!term) return;
    const next = [term, ...recent.filter((item) => item.toLowerCase() !== term.toLowerCase())].slice(0, 5);
    setRecent(next);
    try { localStorage.setItem("swati-searches", JSON.stringify(next)); } catch { /* Search remains available. */ }
  };

  function submit(term) {
    if (!term) return;
    save(term);
    navigate(`/shop?search=${encodeURIComponent(term)}`);
    onClose();
  }

  return (
    <div className="search-panel">
      <form className="search-panel__form" role="search" onSubmit={(event) => { event.preventDefault(); submit(input.trim()); }}>
        <input type="search" value={input} onChange={(event) => setInput(event.target.value)} autoFocus aria-label="Search products"
          placeholder="Search shawls, bags, knitwear…" />
        {input && <button type="button" className="link-btn" onClick={() => { setInput(""); setQuery(""); }}>Clear</button>}
        <button type="submit" className="btn">Search</button>
      </form>
      <div className="search-panel__results" onKeyDown={(event) => {
        if (!["ArrowDown", "ArrowUp"].includes(event.key)) return;
        const links = [...event.currentTarget.querySelectorAll("a, button")];
        const active = links.indexOf(document.activeElement);
        if (active < 0 || !links.length) return;
        event.preventDefault();
        links[(active + (event.key === "ArrowDown" ? 1 : -1) + links.length) % links.length].focus();
      }}>
        {matches.map((item) => (
          <Link key={item.id} to={`/product/${item.id}`} onClick={() => { save(query); onClose(); }}>
            <img src={item.image} alt="" width="44" height="52" loading="lazy" decoding="async" /><span>{item.name}<small>{formatPrice(item.price)}</small></span>
          </Link>
        ))}
        {categories.map((category) => <Link key={category.id} to={`/category/${category.id}`} onClick={onClose}>{category.label} <small>Collection</small></Link>)}
        {!query && recent.length > 0 && <><p>Recent searches</p>{recent.map((term) => <button key={term} className="link-btn" onClick={() => submit(term)}>{term}</button>)}</>}
        {query && !matches.length && !categories.length && <p role="status">No suggestions for “{query}”. Try a category or product name.</p>}
      </div>
    </div>
  );
}
