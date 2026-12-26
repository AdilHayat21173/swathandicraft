import { Navigate, useLocation } from "react-router-dom";
import { AbandonedList, AbandonedPage } from "./AbandonedPages.jsx";
import CheckoutSettings from "./CheckoutSettings.jsx";
import { DraftPage, DraftsList } from "./DraftPages.jsx";
import { OrderPage, OrdersList } from "./OrdersPages.jsx";
import "./orders.css";

export const ordersPath = "/admin/orders";
export function ordersScreen(pathname) {
  if (pathname !== ordersPath && !pathname.startsWith(`${ordersPath}/`)) return null;
  const [first = "", second] = pathname.slice(ordersPath.length + 1).split("/").filter(Boolean);
  if (["drafts", "abandoned"].includes(first)) return { screen: first, id: second };
  return first === "settings" ? { screen: "checkout-settings" } : { screen: "orders", id: first || undefined };
}

export default function OrdersSection({ role, emailReady }) {
  const { screen, id } = ordersScreen(useLocation().pathname) ?? {};
  const admin = role === "admin";
  if (screen === "drafts") return id ? <DraftPage key={id} id={id} /> : <DraftsList />;
  if (screen === "abandoned") return id ? <AbandonedPage key={id} id={id} emailReady={emailReady} /> : <AbandonedList />;
  if (screen === "checkout-settings") return admin ? <CheckoutSettings /> : <Navigate to={ordersPath} replace />;
  return id ? <OrderPage key={id} id={id} admin={admin} /> : <OrdersList admin={admin} />;
}
