import { useEffect, useRef, useState } from "react";
import { rupees } from "../../shop/labels.js";

const format = (options) => { const formatter = new Intl.DateTimeFormat("en-GB", { ...options, timeZone: "UTC" }); return (start) => formatter.format(new Date(`${start}Z`)); };
const shortDay = format({ day: "numeric", month: "short" });
const fullDay = format({ day: "numeric", month: "short", year: "numeric" });
const hour = format({ hour: "numeric", hour12: true });
const axisLabels = { hour, day: shortDay, week: shortDay, month: format({ month: "short", year: "2-digit" }), year: format({ year: "numeric" }) };
const fullLabels = { hour: (start) => `${hour(start)}, ${fullDay(start)}`, day: fullDay, week: (start) => `Week of ${fullDay(start)}`, month: format({ month: "long", year: "numeric" }), year: axisLabels.year };

// Drawn in pixels, so it follows the dashboard's text size.
const sizes = (unit) => ({ height: 260 * unit, top: 12 * unit, bottom: 28 * unit, left: 52 * unit });
const compact = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });

// Four round steps that reach the highest bar.
function scale(highest) {
  const rough = Math.max(highest, 4) / 4;
  const power = 10 ** Math.floor(Math.log10(rough));
  const step = [1, 2, 2.5, 5, 10].map((factor) => factor * power).find((value) => value >= rough && Number.isInteger(value)) ?? 10 * power;
  return [0, 1, 2, 3, 4].map((index) => index * step);
}

function column(x, y, width, base) {
  const radius = Math.min(4, width / 2, base - y);
  return `M${x} ${base}V${y + radius}Q${x} ${y} ${x + radius} ${y}H${x + width - radius}Q${x + width} ${y} ${x + width} ${y + radius}V${base}Z`;
}

export default function SalesChart({ series, group }) {
  const frame = useRef(null);
  const [{ width, unit }, setFrame] = useState({ width: 0, unit: 1 });
  const [active, setActive] = useState(null);
  useEffect(() => {
    const observer = new ResizeObserver(([entry]) => setFrame({
      width: Math.floor(entry.contentRect.width), unit: Number.parseFloat(window.getComputedStyle(document.documentElement).fontSize) / 16,
    }));
    observer.observe(frame.current);
    return () => observer.disconnect();
  }, []);
  useEffect(() => { setActive(null); }, [group, series.length]);

  const { height, top, bottom, left } = sizes(unit);
  const ticks = scale(Math.max(0, ...series.map(({ sales }) => sales)));
  const base = height - bottom;
  const y = (value) => base - (value / ticks[4]) * (base - top);
  const band = (width - left) / series.length;
  const barWidth = Math.max(1, Math.min(24 * unit, band - 2, Math.max(band * .7, 3)));
  const center = (index) => left + band * (index + .5);
  const every = Math.max(1, Math.ceil((58 * unit) / band));
  const point = series[active];

  function move(event) {
    const x = event.clientX - event.currentTarget.getBoundingClientRect().left - left;
    setActive(x < 0 ? null : Math.min(series.length - 1, Math.floor(x / band)));
  }
  function step(event) {
    const next = { ArrowLeft: (active ?? series.length) - 1, ArrowRight: (active ?? -1) + 1, Home: 0, End: series.length - 1 }[event.key];
    if (event.key === "Escape") setActive(null);
    if (next === undefined) return;
    event.preventDefault();
    setActive(Math.min(series.length - 1, Math.max(0, next)));
  }

  return <>
    <div className="admin-chart" ref={frame}>
      {width > 0 && <svg width={width} height={height} role="img" tabIndex={0} aria-label="Total sales chart. Use the left and right arrow keys to read each bar, or open the table below."
        onPointerMove={move} onPointerDown={move} onPointerLeave={() => setActive(null)} onKeyDown={step} onBlur={() => setActive(null)}>
        {ticks.map((tick) => <g key={tick}>
          <line x1={left} x2={width} y1={y(tick)} y2={y(tick)} />
          <text x={left - 8 * unit} y={y(tick) + 4 * unit} textAnchor="end">{ticks[4] >= 10_000 ? compact.format(tick) : tick.toLocaleString("en")}</text>
        </g>)}
        {series.map(({ start, sales }, index) => <g key={start}>
          {sales > 0 && <path d={column(center(index) - barWidth / 2, Math.min(y(sales), base - 2), barWidth, base)} data-active={index === active || undefined} />}
          {index % every === 0 && center(index) < width - 16 * unit && <text x={center(index)} y={height - 8 * unit} textAnchor="middle">{axisLabels[group](start)}</text>}
        </g>)}
      </svg>}
      {series.every(({ sales }) => sales === 0) && !point && <p className="admin-chart-empty">No sales in this period.</p>}
      {point && <div className="admin-chart-tip" aria-live="polite" style={{ left: Math.min(Math.max(center(active), 85 * unit), Math.max(85 * unit, width - 85 * unit)) }}>
        <strong>{rupees(point.sales)}</strong><span>{point.orders} {point.orders === 1 ? "order" : "orders"}</span><small>{fullLabels[group](point.start)}</small>
      </div>}
    </div>
    <details className="admin-chart-table"><summary>Show as table</summary>
      <div><table className="admin-report-table">
        <thead><tr><th scope="col">Period</th><th scope="col">Orders</th><th scope="col">Total sales</th></tr></thead>
        <tbody>{series.map(({ start, sales, orders }) => <tr key={start}><td>{fullLabels[group](start)}</td><td>{orders}</td><td>{rupees(sales)}</td></tr>)}</tbody>
      </table></div>
    </details>
  </>;
}
