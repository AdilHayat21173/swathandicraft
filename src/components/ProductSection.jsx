import { useEffect, useState } from "react";
import { useSearchParams } from "react-router-dom";
import Icon from "./Icon.jsx";
import ProductCard from "./ProductCard.jsx";
import "../styles/catalog.css";

const favoritesKey = "swati-favorites";

const availabilityOptions = [
  { value: "in-stock", label: "In stock", matches: ({ inStock }) => inStock === true },
  { value: "out-of-stock", label: "Out of stock", matches: ({ inStock }) => inStock === false },
  { value: "on-request", label: "Availability on request", matches: ({ inStock }) => inStock == null },
];

const priceOptions = [
  { value: "under-3000", label: "Under Rs. 3,000", matches: ({ price }) => price != null && price < 3000 },
  { value: "3000-4999", label: "Rs. 3,000–4,999", matches: ({ price }) => price >= 3000 && price < 5000 },
  { value: "5000-plus", label: "Rs. 5,000 and above", matches: ({ price }) => price >= 5000 },
  { value: "on-request", label: "Price on request", matches: ({ price }) => price == null },
];

function comparePrice(first, second, direction) {
  if (first.price == null) return second.price == null ? 0 : 1;
  if (second.price == null) return -1;
  return (first.price - second.price) * direction;
}

const sortOptions = [
  { value: "price-asc", label: "Price: low to high", compare: (first, second) => comparePrice(first, second, 1) },
  { value: "price-desc", label: "Price: high to low", compare: (first, second) => comparePrice(first, second, -1) },
  { value: "name-asc", label: "Name: A to Z", compare: (first, second) => first.name.localeCompare(second.name) },
  { value: "name-desc", label: "Name: Z to A", compare: (first, second) => second.name.localeCompare(first.name) },
];

function readFavorites() {
  try {
    const saved = JSON.parse(window.localStorage.getItem(favoritesKey));
    return new Set(Array.isArray(saved) ? saved.filter(Number.isSafeInteger) : []);
  } catch {
    return new Set();
  }
}

function ToolbarSelect({ label, options, selected, onChange }) {
  return (
    <label className="catalog-toolbar__select">
      <span className="visually-hidden">{label}</span>
      <select value={selected?.value ?? ""} onChange={(event) => onChange(event.target.value)}>
        <option value="">{label}</option>
        {options.map(({ value, label: optionLabel }) => <option key={value} value={value}>{optionLabel}</option>)}
      </select>
      <Icon size={16}><path d="m6 9 6 6 6-6" /></Icon>
    </label>
  );
}

export default function ProductSection({ products }) {
  const [favorites, setFavorites] = useState(readFavorites);
  const [searchParams, setSearchParams] = useSearchParams();
  const availability = availabilityOptions.find(({ value }) => searchParams.get("availability") === value);
  const price = priceOptions.find(({ value }) => searchParams.get("price") === value);
  const sort = sortOptions.find(({ value }) => searchParams.get("sort") === value);
  const compact = searchParams.get("grid") === "compact";
  const results = products.filter((product) => (!availability || availability.matches(product)) && (!price || price.matches(product)));
  if (sort) results.sort(sort.compare);

  useEffect(() => {
    try {
      window.localStorage.setItem(favoritesKey, JSON.stringify([...favorites]));
    } catch {
      // Keep favorites usable when browser storage is unavailable.
    }
  }, [favorites]);

  function toggleFavorite(id) {
    setFavorites((current) => {
      const next = new Set(current);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  }

  function updateOptions(options) {
    const next = new URLSearchParams(searchParams);
    for (const [key, value] of Object.entries(options)) {
      if (value) next.set(key, value);
      else next.delete(key);
    }
    setSearchParams(next, { preventScrollReset: true });
  }

  return (
    <section id="shop" className="catalog-products" aria-labelledby="shop-title">
      <h2 id="shop-title" className="visually-hidden">Products</h2>
      <div className="catalog-toolbar">
        <div className="catalog-toolbar__inner container">
          <div className="catalog-toolbar__filters">
            <ToolbarSelect label="Availability" options={availabilityOptions} selected={availability}
              onChange={(value) => updateOptions({ availability: value })} />
            <ToolbarSelect label="Price" options={priceOptions} selected={price}
              onChange={(value) => updateOptions({ price: value })} />
          </div>
          <div className="catalog-toolbar__actions">
            <p className="catalog-toolbar__count" role="status">{results.length} {results.length === 1 ? "item" : "items"}</p>
            <ToolbarSelect label="Sort" options={sortOptions} selected={sort} onChange={(value) => updateOptions({ sort: value })} />
            <div className="catalog-toolbar__views" role="group" aria-label="Product grid size">
              <button type="button" aria-label="Standard grid" title="Standard grid" aria-pressed={!compact} onClick={() => updateOptions({ grid: "" })}>
                <Icon size={19}>
                  <rect x="3" y="3" width="7" height="7" rx="1" /><rect x="14" y="3" width="7" height="7" rx="1" />
                  <rect x="3" y="14" width="7" height="7" rx="1" /><rect x="14" y="14" width="7" height="7" rx="1" />
                </Icon>
              </button>
              <button type="button" aria-label="Compact grid" title="Compact grid" aria-pressed={compact} onClick={() => updateOptions({ grid: "compact" })}>
                <Icon size={19}><path strokeWidth="2.4" d="M4 4h.01M12 4h.01M20 4h.01M4 12h.01M12 12h.01M20 12h.01M4 20h.01M12 20h.01M20 20h.01" /></Icon>
              </button>
            </div>
          </div>
        </div>
      </div>
      <div className="catalog-products__results container">
        {results.length ? (
          <div className={`grid${compact ? " catalog-products__grid--compact" : ""}`}>
            {results.map((product) => (
              <ProductCard key={product.id} product={product} favorite={favorites.has(product.id)} onToggleFavorite={toggleFavorite} />
            ))}
          </div>
        ) : (
          <div className="catalog-products__empty">
            <p>{products.length ? "No products match these filters." : "No products here yet. Please check back soon."}</p>
            {(availability || price) && <button className="link-btn" type="button" onClick={() => updateOptions({ availability: "", price: "" })}>Clear filters</button>}
          </div>
        )}
      </div>
    </section>
  );
}
