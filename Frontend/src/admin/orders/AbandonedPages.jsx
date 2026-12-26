import { useState } from "react";
import { Link } from "react-router-dom";
import { adminShopRequest } from "../../shop/api.js";
import { dateTime, rupees } from "../../shop/labels.js";
import { AdminIcon, PageHeading } from "../AdminChrome.jsx";
import ListPage from "./ListPage.jsx";
import { contactOf, CustomerCard, itemSummary } from "./OrdersPages.jsx";
import { BackLink, Failure, Lines, Remote, Status, Totals, useAction, useRemote } from "./remote.jsx";

const labels = { not_contacted: "Not contacted", contacted: "Contacted", recovered: "Recovered" };
const tones = { not_contacted: "pending", contacted: "shipped", recovered: "paid" };
const Recovery = ({ status }) => <Status value={tones[status]}>{labels[status]}</Status>;

export function AbandonedList() {
  return <ListPage title="Abandoned checkouts" detail="Customers who left their contact details but did not order within 10 minutes." path="/abandoned" searchLabel="Search customer or product" empty="No abandoned checkouts."
    linkTo={({ id }) => `/admin/orders/abandoned/${id}`}
    filters={[{ key: "status", label: "Recovery status", options: [["", "Not recovered"], ["not_contacted", "Not contacted"], ["contacted", "Contacted"], ["recovered", "Recovered"], ["all", "All"]] }]}
    columns={[
      { label: "Customer", render: contactOf },
      { label: "Date", render: ({ lastActivityAt }) => dateTime(lastActivityAt) },
      { label: "Cart", render: ({ items }) => itemSummary(items) },
      { label: "Total", render: ({ total }) => rupees(total) },
      { label: "Recovery", render: Recovery },
    ]} />;
}

export function AbandonedPage({ id, emailReady }) {
  const remote = useRemote(`/abandoned/${id}`);
  const { busy, error, run } = useAction();
  const [link, setLink] = useState("");
  const [message, setMessage] = useState("");
  const back = <BackLink to="/admin/orders/abandoned">Abandoned checkouts</BackLink>;

  const act = (name, done) => run(name, async () => {
    setMessage("");
    const result = await adminShopRequest(`/abandoned/${id}/${name}`, { method: "POST" });
    remote.setData({ ...remote.data, ...result.checkout });
    await done(result);
  });
  const copy = () => act("link", async (result) => {
    setLink(result.link);
    try {
      await navigator.clipboard.writeText(result.link);
      setMessage("Link copied. It works for 7 days.");
    } catch { setMessage("Copy the link below. It works for 7 days."); }
  });
  function whatsapp() {
    // Opened before the request, because browsers block windows opened later.
    const tab = window.open("", "_blank");
    if (tab) tab.opener = null;
    act("whatsapp", (result) => {
      if (tab) tab.location.href = result.whatsapp;
      else { setLink(result.whatsapp); setMessage("Your browser blocked the new tab. Open the link below."); }
    }).finally(() => { try { if (tab?.location.href === "about:blank") window.setTimeout(() => { try { if (tab.location.href === "about:blank") tab.close(); } catch { /* It has moved on to WhatsApp. */ } }, 1500); } catch { /* It has moved on to WhatsApp. */ } });
  }

  return <Remote remote={remote} back={back}>{(checkout) => <>
    {back}
    <PageHeading title={checkout.name || checkout.phone || checkout.email} detail={`Left ${dateTime(checkout.lastActivityAt)}`}><Recovery {...checkout} /></PageHeading>
    <Failure error={error} />
    <div className="admin-order-detail">
      <div><section className="admin-panel admin-order-card"><h2>Cart</h2><Lines items={checkout.items} mediaUrls={checkout.mediaUrls} /><Totals {...checkout} /></section></div>
      <div>
        <section className="admin-panel admin-order-card"><h2>Recover this order</h2>
          {checkout.orderId ? <><p>The customer came back and ordered.</p><Link className="admin-button admin-primary" to={`/admin/orders/${checkout.orderId}`}>Open order #{checkout.orderNumber}</Link></> : <>
            {checkout.contactedAt && <p className="admin-note">Last contacted {dateTime(checkout.contactedAt)} by {checkout.contactedBy === "email" ? "email" : "WhatsApp"}.</p>}
            {checkout.optedOut && <p className="admin-status">This customer asked not to get reminders.</p>}
            <div className="admin-actions">
              <button type="button" disabled={Boolean(busy)} onClick={copy}><AdminIcon name="external" size={17} /> {busy === "link" ? "Creating…" : "Copy recovery link"}</button>
              {!checkout.optedOut && <>
                {emailReady && checkout.email && <button type="button" className="admin-primary" disabled={Boolean(busy)} onClick={() => act("email", () => setMessage("Email sent."))}>{busy === "email" ? "Sending…" : "Send email"}</button>}
                {checkout.phone && <button type="button" disabled={Boolean(busy)} onClick={whatsapp}>Open WhatsApp message</button>}
              </>}
            </div>
            {message && <p role="status">{message}</p>}
            {link && <input readOnly aria-label="Link" value={link} onFocus={(event) => event.target.select()} />}
          </>}
        </section>
        <CustomerCard {...checkout} />
      </div>
    </div>
  </>}</Remote>;
}
