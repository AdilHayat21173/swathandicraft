import { Link } from "react-router-dom";
import { useStorefront } from "../storefront/StorefrontContent.jsx";
import { lastOrderKey, readSession } from "./Checkout.jsx";
import { addressLine, paymentLabels, rupees } from "./labels.js";
import { AccountDetails, OrderLines, Totals, useTitle } from "./parts.jsx";
import { useShop } from "./ShopContext.jsx";

export default function OrderConfirmed() {
  useTitle("Order confirmed");
  const { site } = useStorefront();
  const { config } = useShop();
  const order = readSession(lastOrderKey);
  if (!order) return <section className="section container shop-message">
    <h1>No recent order</h1><p>We could not find an order placed in this window.</p><Link className="btn" to="/shop">Shop all products</Link>
  </section>;

  const method = config?.methods.find(({ id }) => id === order.paymentMethod);
  const transfer = order.paymentMethod !== "cod";
  const message = `Hello, I sent the payment for order #${order.number} (${rupees(order.total)}).`;
  return <section className="section container shop-confirmed">
    <h1>Thank you, {order.name}</h1>
    <p className="shop-notice" role="status">Your order <strong>#{order.number}</strong> is placed. {transfer ? "Payment pending." : "Pay in cash when it arrives."}</p>
    {transfer && <section className="shop-panel">
      <h2>Send {rupees(order.total)} by {paymentLabels[order.paymentMethod]}</h2>
      {method && <AccountDetails method={method} />}
      <p>Write order #{order.number} in the payment note, then send us the receipt.</p>
      <a className="btn" href={`https://wa.me/${site.whatsapp}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">Send receipt on WhatsApp</a>
    </section>}
    <section className="shop-panel">
      <h2>Your order</h2>
      <OrderLines lines={order.items} />
      <Totals {...order} />
      <p className="shop-privacy">Delivery to {addressLine(order.address)}. We will contact you on {order.phone}.</p>
    </section>
    <Link className="btn" to="/shop">Continue shopping</Link>
  </section>;
}
