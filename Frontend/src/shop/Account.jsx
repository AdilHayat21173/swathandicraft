import { useEffect, useState } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { shopRequest } from "./api.js";
import { addressLine, dateTime, fulfillmentLabels, paymentLabels, paymentStatusLabels, rupees } from "./labels.js";
import { AddressFields, OrderLines, TextField, Totals, useTitle } from "./parts.jsx";
import { useShop } from "./ShopContext.jsx";

const loading = <p className="container route-loading" role="status">Loading…</p>;

export function Login() {
  useTitle("Sign in");
  const { status, config, customer, setCustomer } = useShop();
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [code, setCode] = useState("");
  const [sent, setSent] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  if (status === "loading" || (config?.login && customer === undefined)) return loading;
  if (!config?.login) return <section className="section container shop-message"><h1>Sign-in is not available yet</h1><p>You can order without an account.</p><Link className="btn" to="/shop">Shop all products</Link></section>;
  if (customer) return <Navigate to="/account" replace />;

  async function run(action) {
    setBusy(true);
    setError("");
    setMessage("");
    try { await action(); } catch (failure) { setError(failure.message); } finally { setBusy(false); }
  }
  const requestCode = () => run(async () => {
    await shopRequest("/login/code", { payload: { email } });
    setSent(true);
    setCode("");
    setMessage(`We sent a 6-digit code to ${email.trim()}. It expires in 10 minutes.`);
  });
  const verify = () => run(async () => {
    setCustomer(await shopRequest("/login/verify", { payload: { email, code } }));
    navigate("/account", { replace: true });
  });

  return <section className="section container shop-login">
    <h1>Sign in</h1>
    <p>See your orders and saved addresses. No password needed.</p>
    <form className="shop-panel" onSubmit={(event) => { event.preventDefault(); (sent ? verify : requestCode)(); }}>
      {sent ? <TextField key="code" label="6-digit code" inputMode="numeric" autoComplete="one-time-code" pattern="\d{6}" maxLength="6" required autoFocus value={code} onChange={(value) => setCode(value.replace(/\D/g, ""))} />
        : <TextField key="email" label="Email" type="email" autoComplete="email" required maxLength="254" value={email} onChange={setEmail} />}
      {message && <p role="status">{message}</p>}
      {error && <p className="shop-alert" role="alert">{error}</p>}
      <button className="btn" type="submit" disabled={busy}>{busy ? "Please wait…" : sent ? "Sign in" : "Send code"}</button>
      {sent && <div className="shop-actions">
        <button className="link-btn" type="button" disabled={busy} onClick={requestCode}>Send a new code</button>
        <button className="link-btn" type="button" disabled={busy} onClick={() => { setSent(false); setError(""); setMessage(""); }}>Change email</button>
      </div>}
    </form>
  </section>;
}

const blankAddress = { name: "", phone: "", line: "", city: "", province: "", postalCode: "", isDefault: false };

function AddressForm({ initial, onSaved, onCancel }) {
  const [form, setForm] = useState(initial);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const patch = (fields) => setForm((current) => ({ ...current, ...fields }));
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    setError("");
    const { id, name, phone, isDefault, ...address } = form;
    try {
      onSaved(await shopRequest(id ? `/addresses/${id}` : "/addresses", { method: id ? "PUT" : "POST", payload: { name, phone, address, isDefault } }));
    } catch (failure) {
      setError(failure.message);
      setBusy(false);
    }
  }
  return <form className="shop-panel" onSubmit={submit}>
    <div className="shop-fields">
      <TextField label="Full name" autoComplete="name" required maxLength="100" value={form.name} onChange={(name) => patch({ name })} />
      <TextField label="Phone number" type="tel" autoComplete="tel" required maxLength="30" value={form.phone} onChange={(phone) => patch({ phone })} />
      <AddressFields value={form} onChange={patch} />
    </div>
    <label className="shop-check"><input type="checkbox" checked={form.isDefault} onChange={(event) => patch({ isDefault: event.target.checked })} /> Use this address first at checkout</label>
    {error && <p className="shop-alert" role="alert">{error}</p>}
    <div className="shop-actions"><button className="btn" type="submit" disabled={busy}>{busy ? "Saving…" : "Save address"}</button><button className="link-btn" type="button" onClick={onCancel}>Cancel</button></div>
  </form>;
}

export default function Account() {
  useTitle("My account");
  const { status, customer, setCustomer } = useShop();
  const [account, setAccount] = useState(null);
  const [error, setError] = useState("");
  const [editing, setEditing] = useState(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (!customer) return;
    let active = true;
    setError("");
    shopRequest("/account").then((data) => { if (active) setAccount(data); }).catch((failure) => {
      if (!active) return;
      if (failure.status === 401) setCustomer(null);
      else setError(failure.message);
    });
    return () => { active = false; };
  }, [customer?.id, attempt]);

  if (status === "loading" || (status === "ready" && customer === undefined)) return loading;
  if (!customer) return <Navigate to="/login" replace />;

  async function signOut() {
    try {
      await shopRequest("/logout", { method: "POST" });
      setCustomer(null);
    } catch (failure) { setError(failure.message); }
  }
  async function removeAddress(id) {
    try { setAccount({ ...account, ...await shopRequest(`/addresses/${id}`, { method: "DELETE" }) }); } catch (failure) { setError(failure.message); }
  }

  return <section className="section container shop-account">
    <header><div><h1>My account</h1><p>{customer.email}</p></div><button className="link-btn" type="button" onClick={signOut}>Sign out</button></header>
    {error && <p className="shop-alert" role="alert">{error} <button className="link-btn" type="button" onClick={() => setAttempt(attempt + 1)}>Try again</button></p>}
    {!account ? !error && <p role="status">Loading your orders…</p> : <>
      <h2>Orders</h2>
      {account.orders.length ? <ul className="shop-orders">{account.orders.map((order) => <li key={order.id}><details>
        <summary>
          <span><strong>#{order.number}</strong><small>{dateTime(order.createdAt)}</small></span>
          <span className="shop-status" data-status={order.fulfillmentStatus}>{fulfillmentLabels[order.fulfillmentStatus]}</span>
          <strong>{rupees(order.total)}</strong>
        </summary>
        <OrderLines lines={order.items} />
        <Totals {...order} />
        <p className="shop-privacy">{paymentLabels[order.paymentMethod]} · {paymentStatusLabels[order.paymentStatus]}{addressLine(order.address) && ` · ${addressLine(order.address)}`}</p>
      </details></li>)}</ul> : <p className="shop-panel">You have no orders yet. <Link to="/shop">Shop all products</Link></p>}

      <h2>Saved addresses</h2>
      <ul className="shop-addresses">{account.addresses.map(({ id, name, phone, address, isDefault }) => <li className="shop-panel" key={id}>
        <strong>{name}{isDefault && <small> · Used first</small>}</strong><span>{phone}</span><span>{addressLine(address)}</span>
        <div className="shop-actions">
          <button className="link-btn" type="button" aria-label={`Edit address for ${name}`} onClick={() => setEditing({ ...blankAddress, id, name, phone, isDefault, ...address })}>Edit</button>
          <button className="link-btn" type="button" aria-label={`Delete address for ${name}`} onClick={() => removeAddress(id)}>Delete</button>
        </div>
      </li>)}</ul>
      {editing ? <AddressForm key={editing.id ?? "new"} initial={editing} onCancel={() => setEditing(null)} onSaved={(next) => { setAccount({ ...account, ...next }); setEditing(null); }} />
        : <button className="btn" type="button" onClick={() => setEditing(blankAddress)}>Add address</button>}
    </>}
  </section>;
}

export function StopReminders() {
  useTitle("Stop reminders");
  const { status } = useShop();
  const [params] = useSearchParams();
  const [state, setState] = useState("");
  async function stop() {
    setState("busy");
    try {
      await shopRequest("/reminders/stop", { payload: { token: params.get("token") } });
      setState("done");
    } catch (failure) { setState(failure.message); }
  }
  if (status === "loading") return loading;
  return <section className="section container shop-message">
    <h1>{state === "done" ? "Reminders stopped" : "Stop cart reminders?"}</h1>
    {state === "done" ? <p role="status">We will not send you more reminders about unfinished orders.</p> : <>
      <p>We will not contact you again about orders you did not finish.</p>
      {state && state !== "busy" && <p className="shop-alert" role="alert">{state}</p>}
      <button className="btn" type="button" disabled={state === "busy"} onClick={stop}>Stop reminders</button>
    </>}
  </section>;
}
