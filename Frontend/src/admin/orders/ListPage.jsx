import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { AdminIcon, PageHeading } from "../AdminChrome.jsx";
import { Failure, useRemote } from "./remote.jsx";

const pageSize = 20;

// Search, filters, dates and page live in the address, so Back returns to the same list.
export default function ListPage({ title, detail, action, path, searchLabel, filters, columns, linkTo, empty }) {
  const [params, setParams] = useSearchParams();
  const [term, setTerm] = useState(params.get("search") ?? "");
  const query = params.toString();
  const { data, error, loading, reload, updateData } = useRemote(`${path}${query ? `?${query}` : ""}`);
  const page = Math.max(1, Number(params.get("page")) || 1);
  const pages = Math.max(1, Math.ceil((data?.total ?? 0) / pageSize));
  const filtered = [...params.keys()].some((key) => key !== "page");

  const replaceRow = (row) => updateData((current) => ({ ...current, rows: current.rows.map((entry) => entry.id === row.id ? row : entry) }));

  function change(fields) {
    setParams((current) => {
      const next = new URLSearchParams(current);
      next.delete("page");
      for (const [key, value] of Object.entries(fields)) {
        if (value) next.set(key, value);
        else next.delete(key);
      }
      return next;
    }, { replace: true });
  }
  useEffect(() => {
    if (term.trim() === (params.get("search") ?? "")) return;
    const timer = window.setTimeout(() => change({ search: term.trim() }), 350);
    return () => window.clearTimeout(timer);
  }, [term]);

  return <>
    <PageHeading title={title} detail={detail}>{action}</PageHeading>
    <section className="admin-panel admin-order-list" aria-label={title}>
      <div className="admin-order-filters">
        <div className="admin-product-search"><AdminIcon name="search" size={20} /><input type="search" aria-label={searchLabel} placeholder={searchLabel} value={term} onChange={(event) => setTerm(event.target.value)} /></div>
        {filters.map(({ key, label, options }) => <select key={key} aria-label={label} value={params.get(key) ?? ""} onChange={(event) => change({ [key]: event.target.value })}>
          {options.map(([value, name]) => <option key={value} value={value}>{name}</option>)}
        </select>)}
        <label>From <input type="date" value={params.get("from") ?? ""} max={params.get("to") ?? undefined} onChange={(event) => change({ from: event.target.value })} /></label>
        <label>To <input type="date" value={params.get("to") ?? ""} min={params.get("from") ?? undefined} onChange={(event) => change({ to: event.target.value })} /></label>
        {filtered && <button type="button" className="admin-text-button" onClick={() => { setTerm(""); setParams({}, { replace: true }); }}>Clear filters</button>}
      </div>
      <Failure error={error} retry={reload} />
      {!data ? !error && <p role="status">Loading…</p> : data.rows.length ? <table className="admin-order-table" aria-busy={loading}>
        <thead><tr>{columns.map(({ label }) => <th key={label} scope="col">{label}</th>)}</tr></thead>
        <tbody>{data.rows.map((row) => <tr key={row.id}>{columns.map(({ label, render }, index) => <td key={label} data-label={label}>
          {index === 0 ? <Link to={linkTo(row)}>{render(row)}</Link> : render(row, replaceRow)}
        </td>)}</tr>)}</tbody>
      </table> : <p className="admin-cat-empty">{filtered ? "Nothing matches these filters." : page > 1 ? "This page is empty." : empty}</p>}
      {data && data.total > 0 && <div className="admin-pagination">
        <p role="status">{data.total === 1 ? "1 result" : `${data.total} results`}</p>
        <nav aria-label="Pages">
          <button type="button" disabled={page <= 1} onClick={() => setParams((current) => { current.set("page", Math.min(page - 1, pages)); return current; })}><AdminIcon name="left" size={15} /> Previous</button>
          <span aria-current="page" aria-label={`Page ${page} of ${pages}`}>{page}</span>
          <button type="button" disabled={page >= pages} onClick={() => setParams((current) => { current.set("page", page + 1); return current; })}>Next <AdminIcon name="right" size={15} /></button>
        </nav>
      </div>}
    </section>
  </>;
}
