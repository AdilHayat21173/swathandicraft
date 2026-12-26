import { useState } from "react";
import { adminShopRequest } from "../../shop/api.js";
import { addressLine, dateTime, fulfillmentLabels, paymentLabels, paymentStatusLabels, rupees } from "../../shop/labels.js";
import { PageHeading } from "../AdminChrome.jsx";
import ListPage from "./ListPage.jsx";
import { BackLink, Failure, Lines, Remote, Status, Totals, useAction, useRemote } from "./remote.jsx";

export const itemSummary = (items) => `${items.reduce((sum, { quantity }) => sum + quantity, 0)} × ${items[0]?.name ?? "–"}${items.length > 1 ? ` + ${items.length - 1} more` : ""}`;
export const contactOf = ({ name, phone, email }) => <span className="admin-order-contact"><strong>{name || "No name"}</strong><small>{phone ?? email ?? "No contact"}</small></span>;
const eventLabels = { created: "Order created", paid: "Marked as paid", unpaid: "Payment set back to pending", refunded: "Marked as refunded", shipped: "Marked as shipped", delivered: "Marked as delivered", cancelled: "Order cancelled", unfulfilled: "Set back to not shipped" };

// What each status can change to. Cancelling stays on the order page, because it asks about stock.
const paymentChoices = ({ paymentStatus, fulfillmentStatus }) => paymentStatus === "pending" ? (fulfillmentStatus === "cancelled" ? ["pending"] : ["pending", "paid"])
  : paymentStatus === "paid" ? ["pending", "paid", "refunded"] : ["paid", "refunded"];
const shippingChoices = ({ fulfillmentStatus }) => fulfillmentStatus === "cancelled" ? ["cancelled"] : ["unfulfilled", "shipped", "delivered"];

// A status in the orders list that can be changed in place.
function StatusSelect({ order, label, value, labels, choices, onSaved }) {
  const { busy, error, run } = useAction();
  if (choices.length < 2) return <Status value={value}>{labels[value]}</Status>;
  const shown = busy || value;
  const save = (next) => run(next, async () => onSaved(await adminShopRequest(`/orders/${order.id}`, { payload: { action: next === "pending" ? "unpaid" : next, from: value } })));
  return <>
    <select className="admin-order-status admin-order-select" data-value={shown} aria-label={`${label} of order #${order.number}`} value={shown} disabled={Boolean(busy)} onChange={(event) => save(event.target.value)}>
      {choices.map((choice) => <option key={choice} value={choice}>{labels[choice]}</option>)}
    </select>
    {error && <small role="alert">{error}</small>}
  </>;
}

export function OrdersList({ admin }) {
  return <ListPage title="All orders" detail="Every order from your website and from drafts." path="/orders" searchLabel="Search order, customer or product" empty="No orders yet. New orders appear here."
    linkTo={({ id }) => `/admin/orders/${id}`}
    filters={[
      { key: "payment", label: "Payment status", options: [["", "Payment: All"], ...Object.entries(paymentStatusLabels)] },
      { key: "fulfillment", label: "Fulfillment status", options: [["", "Fulfillment: All"], ...Object.entries(fulfillmentLabels)] },
      { key: "method", label: "Payment method", options: [["", "Method: All"], ...Object.entries(paymentLabels)] },
    ]}
    columns={[
      { label: "Order", render: ({ number }) => <strong>#{number}</strong> },
      { label: "Date", render: ({ createdAt }) => dateTime(createdAt) },
      { label: "Customer", render: contactOf },
      { label: "Total", render: ({ total }) => rupees(total) },
      { label: "Payment", render: (order, onSaved) => <>
        <StatusSelect order={order} label="Payment status" value={order.paymentStatus} labels={paymentStatusLabels} choices={admin ? paymentChoices(order) : []} onSaved={onSaved} /> <small>{paymentLabels[order.paymentMethod]}</small></> },
      { label: "Fulfillment", render: (order, onSaved) => <StatusSelect order={order} label="Fulfillment status" value={order.fulfillmentStatus} labels={fulfillmentLabels} choices={shippingChoices(order)} onSaved={onSaved} /> },
      { label: "Items", render: ({ items }) => itemSummary(items) },
    ]} />;
}

export function CustomerCard({ name, phone, email, address, note }) {
  return <section className="admin-panel admin-order-card"><h2>Customer</h2>
    <strong>{name || "No name"}</strong>{phone && <span>{phone}</span>}{email && <span>{email}</span>}
    <span>{addressLine(address) || "No address"}</span>{note && <p className="admin-note">Note: {note}</p>}
  </section>;
}

export function OrderPage({ id, admin }) {
  const remote = useRemote(`/orders/${id}`);
  const { busy, error, run } = useAction();
  const [cancelling, setCancelling] = useState(false);
  const [restock, setRestock] = useState(true);
  const back = <BackLink to="/admin/orders">All orders</BackLink>;
  const act = (action, fields) => run(action, async () => {
    const from = ["paid", "unpaid", "refunded"].includes(action) ? remote.data.paymentStatus : remote.data.fulfillmentStatus;
    remote.setData(await adminShopRequest(`/orders/${id}`, { payload: { action, from, ...fields } }));
    setCancelling(false);
  });

  return <Remote remote={remote} back={back}>{(order) => {
    const { paymentStatus, fulfillmentStatus } = order;
    const open = ["unfulfilled", "shipped"].includes(fulfillmentStatus);
    const button = (action, label, primary) => <button type="button" className={primary ? "admin-primary" : undefined} disabled={Boolean(busy)} onClick={() => act(action)}>{busy === action ? "Saving…" : label}</button>;
    return <>
      {back}
      <PageHeading title={`Order #${order.number}`} detail={`${dateTime(order.createdAt)} · ${order.source === "draft" ? "Created from a draft" : "Website"}`}>
        <Status value={paymentStatus}>{paymentStatusLabels[paymentStatus]}</Status><Status value={fulfillmentStatus}>{fulfillmentLabels[fulfillmentStatus]}</Status>
      </PageHeading>
      <Failure error={error} retry={remote.reload} />
      <div className="admin-order-detail">
        <div>
          <section className="admin-panel admin-order-card"><h2>Items</h2><Lines items={order.items} mediaUrls={order.mediaUrls} /><Totals {...order} /></section>
          <section className="admin-panel admin-order-card"><h2>History</h2>
            <ol className="admin-order-history">{order.events.map(({ type, actor, at }, index) => <li key={index}><strong>{eventLabels[type]}</strong><small>{dateTime(at)} · {actor}</small></li>)}</ol>
          </section>
        </div>
        <div>
          <section className="admin-panel admin-order-card"><h2>Payment</h2>
            <span>{paymentLabels[order.paymentMethod]} · {paymentStatusLabels[paymentStatus]}</span>
            {admin ? <div className="admin-actions">
              {paymentStatus === "pending" && fulfillmentStatus !== "cancelled" && button("paid", "Mark as paid", true)}
              {paymentStatus === "paid" && <>{button("refunded", "Mark as refunded")}{button("unpaid", "Undo paid")}</>}
              {paymentStatus === "refunded" && button("paid", "Undo refund")}
            </div> : paymentStatus === "pending" && <p className="admin-note">Only an admin can mark this as paid.</p>}
          </section>
          <section className="admin-panel admin-order-card"><h2>Fulfillment</h2>
            <span>{fulfillmentLabels[fulfillmentStatus]}</span>
            {fulfillmentStatus === "delivered" && <div className="admin-actions">{button("shipped", "Undo delivered")}</div>}
            {open && !cancelling && <div className="admin-actions">
              {fulfillmentStatus === "unfulfilled" && button("shipped", "Mark as shipped", true)}
              {button("delivered", "Mark as delivered", fulfillmentStatus === "shipped")}
              {fulfillmentStatus === "shipped" && button("unfulfilled", "Undo shipped")}
              <button type="button" disabled={Boolean(busy)} onClick={() => setCancelling(true)}>Cancel order</button>
            </div>}
            {cancelling && <div className="admin-order-confirm">
              <p>Cancel this order? This cannot be undone.</p>
              <label className="admin-check"><input type="checkbox" checked={restock} onChange={(event) => setRestock(event.target.checked)} /> Put the items back in stock</label>
              <div className="admin-actions"><button type="button" className="admin-primary" disabled={Boolean(busy)} onClick={() => act("cancelled", { restock })}>Yes, cancel order</button><button type="button" onClick={() => setCancelling(false)}>Keep order</button></div>
            </div>}
          </section>
          <CustomerCard {...order} />
        </div>
      </div>
    </>;
  }}</Remote>;
}
