import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { adminShopRequest } from "../../shop/api.js";
import { dateTime, fulfillmentLabels, paymentStatusLabels, rupees } from "../../shop/labels.js";
import { PageHeading } from "../AdminChrome.jsx";
import { activityLabels } from "../customers/CustomersSection.jsx";
import { Failure, Status } from "../orders/remote.jsx";
import SalesChart from "./SalesChart.jsx";
import "../orders/orders.css";
import "./analytics.css";

export const analyticsPath = "/admin/analytics";
const ranges = [["today", "Today"], ["7d", "Last 7 days"], ["30d", "Last 30 days"], ["year", "This year"], ["custom", "Custom dates"]];
const groupLabels = { hour: "Hourly", day: "Daily", week: "Weekly", month: "Monthly", year: "Yearly" };
const dayFormat = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "UTC" });
const pakistanDay = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Karachi" });
const clock = new Intl.DateTimeFormat("en-GB", { timeStyle: "short", timeZone: "Asia/Karachi" });
const day = (value) => dayFormat.format(new Date(value));
const count = (value, one, many = `${one}s`) => `${value.toLocaleString("en")} ${value === 1 ? one : many}`;
const percent = (value) => `${value.toLocaleString("en", { maximumFractionDigits: 1 })}%`;
const refreshEvery = 30_000;

// Loads again every 30 seconds and when the tab is opened again. The last numbers stay on screen meanwhile.
function useAnalytics(path) {
  const [state, setState] = useState({ path: null, data: null, error: "" });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let loading = false;
    async function load() {
      if (loading) return;
      loading = true;
      try {
        const data = await adminShopRequest(path, { signal: controller.signal });
        if (!controller.signal.aborted) setState({ path, data, error: "" });
      } catch (failure) {
        if (!controller.signal.aborted) setState((current) => ({ ...current, path, error: failure.message }));
      } finally { loading = false; }
    }
    const refresh = () => { if (document.visibilityState === "visible") load(); };
    load();
    const timer = window.setInterval(refresh, refreshEvery);
    document.addEventListener("visibilitychange", refresh);
    return () => { controller.abort(); window.clearInterval(timer); document.removeEventListener("visibilitychange", refresh); };
  }, [path, attempt]);
  return { ...state, loading: state.path !== path, reload: () => setAttempt((value) => value + 1) };
}

function Change({ now, before }) {
  if (now === null || !before) return <small>No earlier data to compare</small>;
  const change = ((now - before) / before) * 100;
  const direction = Math.abs(change) < .05 ? "same" : change > 0 ? "up" : "down";
  return <small><span className="admin-stat-change" data-direction={direction}>{{ same: "No change", up: `↑ ${percent(change)}`, down: `↓ ${percent(-change)}` }[direction]}</span> vs previous period</small>;
}

function Stat({ label, value, detail, ...change }) {
  return <section className="admin-panel admin-stat"><h2>{label}</h2><strong>{value}</strong><Change {...change} /><small>{detail}</small></section>;
}

const Card = ({ title, action, children }) => <section className="admin-panel admin-order-card admin-report"><header><h2>{title}</h2>{action}</header>{children}</section>;

function Bars({ rows, empty }) {
  if (!rows.length) return <p>{empty}</p>;
  const highest = Math.max(1, ...rows.map(({ revenue }) => revenue));
  return <ol className="admin-bars">{rows.map(({ key, name, units, revenue }) => <li key={key}>
    <span><strong>{name}</strong><small>{count(units, "unit")}</small></span><span>{rupees(revenue)}</span>
    <i style={{ inlineSize: `${(revenue / highest) * 100}%` }} />
  </li>)}</ol>;
}

function Customers({ totals: { customers, newCustomers, returningCustomers } }) {
  const parts = [["new", "New", newCustomers], ["returning", "Returning", returningCustomers]];
  return <Card title="New vs returning customers">
    {customers ? <>
      <div className="admin-split" aria-hidden="true">{parts.map(([id, , value]) => value > 0 && <i key={id} data-part={id} style={{ flexGrow: value }} />)}</div>
      <dl className="admin-split-legend">{parts.map(([id, label, value]) => <div key={id}><dt><i data-part={id} />{label}</dt><dd>{value.toLocaleString("en")} <small>{percent((value / customers) * 100)}</small></dd></div>)}</dl>
    </> : <p>No customers ordered in this period.</p>}
    <p className="admin-note">New customers placed their first order in this period. Returning customers had ordered before it.</p>
  </Card>;
}

function Payments({ totals }) {
  const rows = [["Completed payments", totals.completed, totals.completedOrders], ["Refunds", -totals.refunds, totals.refundedOrders]];
  return <Card title="Payments">
    <dl className="admin-order-totals">
      {rows.map(([label, amount, orders]) => <div key={label}><dt>{label} <small>{count(orders, "order")}</small></dt><dd>{amount < 0 ? `− ${rupees(-amount)}` : rupees(amount)}</dd></div>)}
      <div><dt>Total revenue</dt><dd>{rupees(totals.revenue)}</dd></div>
    </dl>
    <dl className="admin-pending"><div><dt>Pending payments <small>{count(totals.pendingOrders, "order")}</small></dt><dd>{rupees(totals.pending)}</dd></div></dl>
    <p className="admin-note">Revenue is money received and not refunded. Pending payments are not in it yet.</p>
  </Card>;
}

function ProductReport({ products }) {
  const [sort, setSort] = useState("revenue");
  const [open, setOpen] = useState(false);
  const sorted = [...products].sort((a, b) => b[sort] - a[sort] || b.revenue - a.revenue);
  const rows = open ? sorted : sorted.slice(0, 10);
  return <Card title="Product performance" action={<select aria-label="Sort products" value={sort} onChange={(event) => setSort(event.target.value)}>
    <option value="revenue">Highest revenue</option><option value="units">Most units sold</option>
  </select>}>
    {rows.length ? <table className="admin-order-table admin-report-table">
      <thead><tr>{["Product", "Category", "Orders", "Units sold", "Revenue"].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
      <tbody>{rows.map(({ productId, name, category, orders, units, revenue }) => <tr key={productId}>
        <td data-label="Product"><strong>{name}</strong></td><td data-label="Category">{category}</td><td data-label="Orders">{orders.toLocaleString("en")}</td>
        <td data-label="Units sold">{units.toLocaleString("en")}</td><td data-label="Revenue">{rupees(revenue)}</td>
      </tr>)}</tbody>
    </table> : <p>No products sold in this period.</p>}
    {products.length > 10 && <button type="button" className="admin-text-button" onClick={() => setOpen(!open)}>{open ? "Show fewer" : `Show all ${products.length}`}</button>}
    <p className="admin-note">Product revenue is after discounts and without delivery.</p>
  </Card>;
}

function Report({ data, setGroup }) {
  const { totals, previous, group, groups, series, products, categories, recentOrders, activity, visitsSince } = data;
  const rate = ({ visits, convertedVisits }) => visits ? (convertedVisits / visits) * 100 : null;
  const closed = totals.orders - totals.countedOrders;
  const top = products.slice(0, 5).map(({ productId, ...product }) => ({ ...product, key: productId }));
  return <>
    <div className="admin-stats">
      <Stat label="Total sales" value={rupees(totals.sales)} now={totals.sales} before={previous.sales} detail="Paid and unpaid orders" />
      <Stat label="Total orders" value={totals.orders.toLocaleString("en")} now={totals.orders} before={previous.orders} detail={closed ? `${closed.toLocaleString("en")} cancelled or refunded` : "None cancelled or refunded"} />
      <Stat label="Total customers" value={totals.customers.toLocaleString("en")} now={totals.customers} before={previous.customers} detail={`Who ordered · ${data.allCustomers.toLocaleString("en")} all time`} />
      <Stat label="Average order value" value={totals.average === null ? "–" : rupees(totals.average)} now={totals.average} before={previous.average} detail="Total sales per order" />
      <Stat label="Conversion rate" value={rate(totals) === null ? "–" : percent(rate(totals))} now={rate(totals)} before={data.compareVisits ? rate(previous) : null}
        detail={visitsSince ? `${count(totals.visits, "visit")} · counted since ${pakistanDay.format(new Date(visitsSince))}` : "No visits counted yet"} />
    </div>
    <Card title="Total sales over time" action={<div className="admin-groups" role="group" aria-label="Chart grouping">
      {groups.map((id) => <button key={id} type="button" className="admin-button--small" aria-pressed={id === group} onClick={() => setGroup(id)}>{groupLabels[id]}</button>)}
    </div>}>
      <SalesChart series={series} group={group} />
    </Card>
    <div className="admin-report-pair"><Payments totals={totals} /><Customers totals={totals} /></div>
    <div className="admin-report-pair">
      <Card title="Top-selling products"><Bars rows={top} empty="No products sold in this period." /></Card>
      <Card title="Best-performing categories"><Bars rows={categories.slice(0, 5).map((category) => ({ ...category, key: category.name }))} empty="No products sold in this period." /></Card>
    </div>
    <ProductReport products={products} />
    <div className="admin-report-pair">
      <Card title="Recent sales" action={<Link to="/admin/orders">All orders</Link>}>
        {recentOrders.length ? <ul className="admin-recent">{recentOrders.map((order) => <li key={order.id}>
          <span><Link to={`/admin/orders/${order.id}`}><strong>#{order.number}</strong></Link> {order.name}<small>{dateTime(order.createdAt)}</small></span>
          <span>{rupees(order.total)}</span>
          <span><Status value={order.paymentStatus}>{paymentStatusLabels[order.paymentStatus]}</Status> <Status value={order.fulfillmentStatus}>{fulfillmentLabels[order.fulfillmentStatus]}</Status></span>
        </li>)}</ul> : <p>No orders yet.</p>}
      </Card>
      <Card title="Order activity">
        {activity.length ? <ol className="admin-order-history">{activity.map(({ type, actor, at, orderId, orderNumber }, index) => <li key={index}>
          <strong><Link to={`/admin/orders/${orderId}`}>Order #{orderNumber}</Link> {activityLabels[type] ?? type}</strong><small>{dateTime(at)} · {actor}</small>
        </li>)}</ol> : <p>No activity yet.</p>}
      </Card>
    </div>
  </>;
}

export default function AnalyticsSection() {
  const [params, setParams] = useSearchParams();
  const query = params.toString();
  const { data, error, loading, reload } = useAnalytics(`/analytics${query ? `?${query}` : ""}`);
  const range = ranges.some(([id]) => id === params.get("range")) ? params.get("range") : "30d";
  const change = (fields) => setParams((current) => ({ ...Object.fromEntries(current), ...fields }), { replace: true });

  function changeRange(next) {
    // Custom dates start from what is on screen. A new range picks its own best grouping.
    setParams(next === "custom" && data ? { range: next, from: data.from, to: data.to } : { range: next }, { replace: true });
  }

  return <div className="admin-analytics">
    <PageHeading title="Analytics" detail={data ? `${data.from === data.to ? day(data.from) : `${day(data.from)} – ${day(data.to)}`} · Updated ${clock.format(new Date(data.updatedAt))}` : "Your store's sales, customers and products."}>
      <div className="admin-order-filters">
        <select aria-label="Date range" value={range} onChange={(event) => changeRange(event.target.value)}>{ranges.map(([id, label]) => <option key={id} value={id}>{label}</option>)}</select>
        {range === "custom" && <>
          <label>From <input type="date" value={params.get("from") ?? ""} max={params.get("to") ?? undefined} onChange={(event) => change({ from: event.target.value })} /></label>
          <label>To <input type="date" value={params.get("to") ?? ""} min={params.get("from") ?? undefined} onChange={(event) => change({ to: event.target.value })} /></label>
        </>}
      </div>
    </PageHeading>
    <Failure error={error} retry={reload} />
    {data ? <div className="admin-analytics-body" aria-busy={loading}><Report data={data} setGroup={(group) => change({ group })} />
      <p className="admin-note">Each order counts once, on the day it was placed (Pakistan time), using its status now. Total sales leaves out cancelled and refunded orders.</p></div>
      : !error && <p className="admin-panel" role="status">Loading…</p>}
  </div>;
}
