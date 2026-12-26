import { useState } from "react";
import { Link, useLocation } from "react-router-dom";
import { addressLine, dateTime, fulfillmentLabels, paymentStatusLabels, rupees } from "../../shop/labels.js";
import { PageHeading } from "../AdminChrome.jsx";
import ListPage from "../orders/ListPage.jsx";
import { itemSummary } from "../orders/OrdersPages.jsx";
import { BackLink, Remote, Status, useRemote } from "../orders/remote.jsx";
import "../orders/orders.css";
import "./customers.css";

export const customersPath = "/admin/customers";
export function customersScreen(pathname) {
  if (pathname !== customersPath && !pathname.startsWith(`${customersPath}/`)) return null;
  return { id: pathname.slice(customersPath.length + 1).split("/")[0] || undefined };
}

const day = new Intl.DateTimeFormat("en-GB", { dateStyle: "medium", timeZone: "Asia/Karachi" });
const none = <span className="admin-customer-none">–</span>;
const nameOf = ({ name, email, phone }) => name || email || phone;
const locationOf = ({ address }) => [address.city, address.province].filter(Boolean).join(", ");
const typeOf = ({ registered }) => registered ? "Registered" : "Guest";

function CustomersList() {
  return <ListPage title="Customers" detail="Everyone who has ordered or signed in. Dates filter by last order." path="/customers"
    searchLabel="Search name, email, phone or city" empty="No customers yet. Customers are added with their first order."
    linkTo={({ id }) => `${customersPath}/${id}`}
    filters={[
      { key: "type", label: "Customer type", options: [["", "Type: All"], ["registered", "Registered"], ["guest", "Guest"]] },
      { key: "orders", label: "Number of orders", options: [["", "Orders: All"], ["returning", "Returning (2 or more)"], ["one", "One order"], ["none", "No orders"]] },
      { key: "sort", label: "Sort customers", options: [["", "Sort: Latest order"], ["last_order_asc", "Oldest order"], ["spent_desc", "Highest spending"], ["spent_asc", "Lowest spending"],
        ["orders_desc", "Most orders"], ["orders_asc", "Fewest orders"], ["name_asc", "Name A–Z"], ["name_desc", "Name Z–A"], ["created_desc", "Newest customer"]] },
    ]}
    columns={[
      { label: "Customer", render: (customer) => <span className="admin-order-contact"><strong>{nameOf(customer)}</strong><small>{typeOf(customer)}{customer.orders > 1 && " · Returning"}</small></span> },
      { label: "Email", render: ({ email }) => email ?? none },
      { label: "Phone", render: ({ phone }) => phone ? <span className="admin-customer-fixed">{phone}</span> : none },
      { label: "Location", render: (customer) => locationOf(customer) || none },
      { label: "Orders", render: ({ orders }) => orders },
      { label: "Total spent", render: ({ spent }) => <span className="admin-customer-fixed">{rupees(spent)}</span> },
      { label: "Last order", render: ({ lastOrderAt }) => lastOrderAt ? <span className="admin-customer-fixed">{day.format(new Date(lastOrderAt))}</span> : none },
    ]} />;
}

export const activityLabels = {
  created: "placed", paid: "marked as paid", unpaid: "payment set back to pending", refunded: "marked as refunded", shipped: "marked as shipped",
  delivered: "marked as delivered", cancelled: "cancelled",
};
function Activity({ type, at, actor, orderId, orderNumber, checkoutId }) {
  return <li>
    <strong>{orderId ? <><Link to={`/admin/orders/${orderId}`}>Order #{orderNumber}</Link> {activityLabels[type] ?? type}</>
      : checkoutId ? <><Link to={`/admin/orders/abandoned/${checkoutId}`}>Checkout</Link> {type === "reminded" ? "reminder sent" : "left without ordering"}</>
      : "Last signed in"}</strong>
    <small>{[dateTime(at), actor].filter(Boolean).join(" · ")}</small>
  </li>;
}

// Long histories start short; the button shows the rest.
function useShortList(items, size) {
  const [open, setOpen] = useState(false);
  return [open ? items : items.slice(0, size), items.length > size && !open && <button type="button" className="admin-text-button admin-customer-more" onClick={() => setOpen(true)}>Show all {items.length}</button>];
}

function Profile({ customer }) {
  const [orders, moreOrders] = useShortList(customer.orderHistory, 10);
  const [activity, moreActivity] = useShortList(customer.activity, 10);
  const stats = [["Total spent", rupees(customer.spent)], ["Orders", customer.orders], ["Last order", customer.lastOrderAt ? day.format(new Date(customer.lastOrderAt)) : "–"], ["Customer since", day.format(new Date(customer.createdAt))]];
  return <>
    <PageHeading title={nameOf(customer)} detail={locationOf(customer)}>
      <Status value={customer.registered ? "shipped" : "cancelled"}>{typeOf(customer)}</Status>
      {customer.orders > 1 && <Status value="paid">Returning</Status>}
    </PageHeading>
    <dl className="admin-panel admin-customer-stats">{stats.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>
    <div className="admin-order-detail">
      <div>
        <section className="admin-panel admin-order-card"><h2>Orders</h2>
          {orders.length ? <table className="admin-order-table">
            <thead><tr>{["Order", "Date", "Items", "Status", "Total"].map((label) => <th key={label} scope="col">{label}</th>)}</tr></thead>
            <tbody>{orders.map((order) => <tr key={order.id}>
              <td data-label="Order"><Link to={`/admin/orders/${order.id}`}><strong>#{order.number}</strong></Link></td>
              <td data-label="Date">{day.format(new Date(order.createdAt))}</td>
              <td data-label="Items">{itemSummary(order.items)}</td>
              <td data-label="Status"><span className="admin-customer-status"><Status value={order.paymentStatus}>{paymentStatusLabels[order.paymentStatus]}</Status><Status value={order.fulfillmentStatus}>{fulfillmentLabels[order.fulfillmentStatus]}</Status></span></td>
              <td data-label="Total">{rupees(order.total)}</td>
            </tr>)}</tbody>
          </table> : <p>No orders yet.</p>}
          {moreOrders}
          <p className="admin-note">Cancelled and refunded orders are not counted in total spent.</p>
        </section>
        <section className="admin-panel admin-order-card"><h2>Activity</h2>
          {activity.length ? <ol className="admin-order-history admin-customer-activity">{activity.map((entry, index) => <Activity key={index} {...entry} />)}</ol> : <p>No activity yet.</p>}
          {moreActivity}
        </section>
      </div>
      <div>
        <section className="admin-panel admin-order-card admin-customer-contact"><h2>Contact details</h2>
          <dl>
            <div><dt>Name</dt><dd>{customer.name || "–"}</dd></div>
            <div><dt>Email</dt><dd>{customer.email ? <a href={`mailto:${customer.email}`}>{customer.email}</a> : "–"}</dd></div>
            <div><dt>Phone</dt><dd>{customer.phone ? <a href={`tel:${customer.phone}`}>{customer.phone}</a> : "–"}</dd></div>
            <div><dt>Address</dt><dd>{addressLine(customer.address) || "–"}</dd></div>
          </dl>
        </section>
        {customer.addresses.length > 0 && <section className="admin-panel admin-order-card admin-customer-contact"><h2>Saved addresses</h2>
          <dl>{customer.addresses.map(({ id, name, phone, address, isDefault }) => <div key={id}><dt>{name}{isDefault && " (default)"}</dt><dd>{addressLine(address)}<br />{phone}</dd></div>)}</dl>
        </section>}
      </div>
    </div>
  </>;
}

function CustomerPage({ id }) {
  const remote = useRemote(`/customers/${id}`);
  const back = <BackLink to={customersPath}>Customers</BackLink>;
  return <Remote remote={remote} back={back}>{(customer) => <>{back}<Profile customer={customer} /></>}</Remote>;
}

export default function CustomersSection() {
  const { id } = customersScreen(useLocation().pathname) ?? {};
  return id ? <CustomerPage key={id} id={id} /> : <CustomersList />;
}
