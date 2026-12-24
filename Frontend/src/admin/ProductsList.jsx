import { useContext, useState } from "react";
import { Link } from "react-router-dom";
import { AdminIcon, editProductPath } from "./AdminChrome.jsx";
import { Field, MediaContext } from "./EditorFields.jsx";
import { availability, availabilityOptions, productCollections } from "./productData.js";

const pageSize = 5;
const priceFormat = new Intl.NumberFormat("en-PK");

export default function ProductsList({ content, onRemove, onPreview, view, setView }) {
  const { products, categories } = content;
  const { search, category, subcategory, stock, page } = view;
  const [selected, setSelected] = useState([]);
  const images = new Map(useContext(MediaContext).map((asset) => [asset.path, asset.url]));
  const byCategory = new Map(categories.map((item) => [item.id, item]));
  const entries = products.map((product) => {
    const group = byCategory.get(product.category);
    const collections = productCollections(group, product.id).map(({ label }) => label);
    return { product, category: group?.label ?? "Unassigned", subcategories: [...new Set([...collections, product.sub].filter(Boolean))] };
  });
  const inCategory = entries.filter(({ product }) => !category || product.category === category);
  const subcategories = [...new Set(inCategory.flatMap((item) => item.subcategories))].sort((a, b) => a.localeCompare(b));
  const term = search.trim().toLocaleLowerCase();
  const results = inCategory.filter(({ product, category: label, subcategories }) =>
    (!term || [product.name, product.shortName, label, ...subcategories].join(" ").toLocaleLowerCase().includes(term)) &&
    (!subcategory || subcategories.includes(subcategory)) && (!stock || availability(product) === stock));
  const pageCount = Math.max(1, Math.ceil(results.length / pageSize));
  const current = Math.min(page, pageCount);
  const first = (current - 1) * pageSize;
  const visible = results.slice(first, first + pageSize);
  const visibleIds = visible.map(({ product }) => product.id);
  const checked = visibleIds.length > 0 && visibleIds.every((id) => selected.includes(id));
  const selectedIds = selected.filter((id) => products.some((product) => product.id === id));

  function filter(fields) {
    setView({ ...view, ...fields, page: 1 });
    setSelected([]);
  }

  function remove(ids) {
    if (onRemove(ids)) setSelected((items) => items.filter((id) => !ids.includes(id)));
  }

  return <section className="admin-panel admin-product-list" aria-label="All products">
    <div className="admin-product-filters">
      <div className="admin-product-search"><AdminIcon name="search" size={20} />
        <Field label={<span className="visually-hidden">Search products</span>} type="search" placeholder="Search products" value={search} onChange={(value) => filter({ search: value })} />
      </div>
      <select aria-label="Filter by category" value={category} onChange={(event) => filter({ category: event.target.value, subcategory: "" })}>
        <option value="">Category: All categories</option>
        {categories.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
      </select>
      <select aria-label="Filter by subcategory" value={subcategory} onChange={(event) => filter({ subcategory: event.target.value })}>
        <option value="">Subcategory: All subcategories</option>
        {subcategories.map((label) => <option key={label}>{label}</option>)}
      </select>
      <select aria-label="Filter by availability" value={stock} onChange={(event) => filter({ stock: event.target.value })}>
        <option value="">Availability: All</option>
        {availabilityOptions.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
      </select>
    </div>

    {selectedIds.length > 0 && <div className="admin-selection">
      <span role="status">{selectedIds.length} selected</span>
      <button type="button" onClick={() => remove(selectedIds)}><AdminIcon name="trash" size={17} /> Remove from draft</button>
      <button type="button" onClick={() => setSelected([])}>Clear selection</button>
    </div>}

    <div className="admin-table-scroll">
      <table className="admin-product-table">
        <colgroup><col className="admin-col-select" /><col className="admin-col-name" /><col className="admin-col-category" />
          <col className="admin-col-price" /><col className="admin-col-stock" /><col /></colgroup>
        <thead><tr>
          <th scope="col"><input type="checkbox" aria-label="Select products on this page" checked={checked} disabled={!visibleIds.length}
            onChange={() => setSelected((items) => checked ? items.filter((id) => !visibleIds.includes(id)) : [...new Set([...items, ...visibleIds])])} /></th>
          <th scope="col">Product name</th><th scope="col">Category / Subcategory</th><th scope="col">Price (PKR)</th>
          <th scope="col">Availability</th><th scope="col">Actions</th>
        </tr></thead>
        <tbody>{visible.map(({ product, category, subcategories }) => {
          const state = availability(product);
          const name = product.name || "Untitled product";
          const image = images.get(product.image);
          const editPath = editProductPath(product.id);
          return <tr key={product.id}>
            <td><input type="checkbox" aria-label={`Select ${name}`} checked={selected.includes(product.id)}
              onChange={(event) => setSelected((items) => event.target.checked ? [...items, product.id] : items.filter((id) => id !== product.id))} /></td>
            <td><Link className="admin-product-name" to={editPath}>
              <span className="admin-product-thumb">{image ? <img src={image} alt="" loading="lazy" /> : <AdminIcon name="image" />}</span>
              <strong>{name}</strong>
            </Link></td>
            <td>{category}{subcategories[0] && subcategories[0] !== category && <><span aria-hidden="true"> › </span>{subcategories[0]}</>}</td>
            <td className="admin-product-price">{product.price == null ? "Price on request" : `Rs. ${priceFormat.format(product.price)}`}</td>
            <td><span className="admin-stock" data-stock={state}>{availabilityOptions.find(({ id }) => id === state)?.name}</span></td>
            <td><div className="admin-row-actions">
              <Link className="admin-button admin-button--small" to={editPath} aria-label={`Edit ${name}`}><AdminIcon name="edit" size={17} /> Edit</Link>
              <details className="admin-row-menu" onKeyDown={(event) => {
                if (event.key === "Escape") { event.currentTarget.open = false; event.currentTarget.querySelector("summary").focus(); }
              }}>
                <summary aria-label={`More actions for ${name}`}><AdminIcon name="dots" size={20} /></summary>
                <div>
                  <button type="button" onClick={(event) => { event.currentTarget.closest("details").open = false; onPreview(product.id); }}>Preview product</button>
                  <button type="button" onClick={(event) => { event.currentTarget.closest("details").open = false; remove([product.id]); }}>Remove from draft</button>
                </div>
              </details>
            </div></td>
          </tr>;
        })}</tbody>
      </table>
      {visible.length === 0 && <p className="admin-empty">{products.length ? "No products match these filters." : "Add a product to start your catalog."}</p>}
    </div>

    <div className="admin-pagination">
      <p role="status">{results.length ? `Showing ${first + 1}–${first + visible.length} of ${results.length} products` : "Showing 0 products"}</p>
      <nav aria-label="Product pages">
        <button type="button" disabled={current === 1} onClick={() => setView({ ...view, page: current - 1 })}><AdminIcon name="left" size={15} /> Previous</button>
        <span aria-current="page" aria-label={`Page ${current} of ${pageCount}`}>{current}</span>
        <button type="button" disabled={current === pageCount} onClick={() => setView({ ...view, page: current + 1 })}>Next <AdminIcon name="right" size={15} /></button>
      </nav>
    </div>
  </section>;
}
