import { useCallback, useEffect, useRef, useState } from "react";
import { Link, Navigate, useLocation, useMatch, useNavigate } from "react-router-dom";
import { settingInitialPassword, storefrontRequest, supabase } from "../storefront/api.js";
import { Field, MediaContext, UploadContext } from "./EditorFields.jsx";
import { CategoriesEditor } from "./CategoriesPage.jsx";
import { AdminChrome, AdminIcon, PageHeading, productsPath, addProductPath, editProductPath } from "./AdminChrome.jsx";
import ProductsList from "./ProductsList.jsx";
import ProductEditor, { productFormId } from "./ProductEditor.jsx";
import { blankProduct, mergeProduct, removeProducts } from "./productData.js";
import { HomeEditor, SettingsEditor } from "./HomeEditor.jsx";
import OrdersSection, { ordersPath, ordersScreen } from "./orders/OrdersSection.jsx";
import AnalyticsSection, { analyticsPath } from "./analytics/AnalyticsSection.jsx";
import DiscountsSection, { discountsScreen } from "./discounts/DiscountsSection.jsx";
import CustomersSection, { customersScreen } from "./customers/CustomersSection.jsx";
import { adminShopRequest, shopAvailable } from "../shop/api.js";
import MediaLibrary from "./MediaLibrary.jsx";
import "./admin.css";

const contentPages = {
  categories: { title: "Categories", detail: "Manage categories, collections, and storefront navigation." },
  homepage: { title: "Homepage", detail: "Manage the content customers see on your storefront." },
  settings: { title: "Store settings", detail: "Manage your store information and online presence." },
  media: { title: "Media Library", detail: "Upload and manage the photos and videos used in your store." },
};

function Login() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [mode, setMode] = useState("login");
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(event) {
    event.preventDefault();
    setMessage("");
    setError("");
    setBusy(true);
    try {
      const result = mode === "login" ? await supabase.auth.signInWithPassword({ email, password })
        : await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/admin` });
      if (result.error) throw result.error;
      if (mode === "reset") setMessage("Check your email for a password reset link.");
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }

  return <form className="admin-panel admin-login" onSubmit={submit}>
    <h2>{mode === "login" ? "Admin sign-in" : "Reset password"}</h2>
    <Field label="Email" type="email" value={email} onChange={setEmail} autoComplete="username" required />
    {mode === "login" && <Field label="Password" type="password" value={password} onChange={setPassword} autoComplete="current-password" required />}
    {error && <p role="alert">{error}</p>}
    {message && <p role="status">{message}</p>}
    <div className="admin-actions">
      <button className="admin-primary" disabled={busy}>{mode === "login" ? "Sign in" : "Send reset link"}</button>
      <button type="button" disabled={busy} onClick={() => { setMode(mode === "login" ? "reset" : "login"); setError(""); setMessage(""); }}>
        {mode === "login" ? "Forgot password?" : "Back to sign-in"}
      </button>
    </div>
  </form>;
}

function PasswordForm({ onClose }) {
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(event) {
    event.preventDefault();
    setBusy(true);
    try {
      const result = await supabase.auth.updateUser({ password });
      if (result.error) throw result.error;
      onClose();
    } catch (failure) {
      setError(failure.message);
    } finally {
      setBusy(false);
    }
  }
  return <form className="admin-panel admin-login" onSubmit={submit}>
    <h2>Set your password</h2>
    <Field label="New password" type="password" value={password} onChange={setPassword} minLength={8} autoComplete="new-password" required />
    {error && <p role="alert">{error}</p>}
    <div className="admin-actions">
      <button className="admin-primary" disabled={busy}>Save password</button>
      <button type="button" onClick={onClose} disabled={busy}>Back to dashboard</button>
    </div>
  </form>;
}

function DraftPreview({ content, assets, path }) {
  const frame = useRef(null);
  const sendSnapshot = useCallback(() => {
    const mediaUrls = Object.fromEntries(assets.map(({ path, url }) => [path, url]));
    frame.current?.contentWindow?.postMessage({ type: "storefront-preview", snapshot: { content, mediaUrls } }, window.location.origin);
  }, [content, assets]);
  useEffect(() => {
    function send(event) {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow || event.data?.type !== "storefront-preview-ready") return;
      sendSnapshot();
    }
    window.addEventListener("message", send);
    sendSnapshot();
    return () => window.removeEventListener("message", send);
  }, [sendSnapshot]);
  return <iframe ref={frame} className="admin-preview" title="Draft storefront preview" src={`${path}?admin-preview=1`} onLoad={sendSnapshot} />;
}

function Dashboard({ signOut, changePassword, access }) {
  const [saved, setSaved] = useState(null);
  const [draft, setDraft] = useState(null);
  const [assets, setAssets] = useState([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [message, setMessage] = useState("");
  const [preview, setPreview] = useState(null);
  const [reload, setReload] = useState(0);
  const [forms, setForms] = useState({});
  const [uploads, setUploads] = useState({});
  const [listView, setListView] = useState({ search: "", category: "", subcategory: "", stock: "", page: 1 });
  const location = useLocation();
  const navigate = useNavigate();
  const editing = useMatch(`${productsPath}/:id/edit`);
  const route = location.pathname.replace(/\/$/, "");
  const section = route.split("/").at(-1);
  const screen = route === "/admin" || route === productsPath ? "products" : route === addProductPath ? "add"
    : editing ? "edit" : route === `/admin/${section}` && Object.hasOwn(contentPages, section) ? section : "unknown";
  const product = draft?.products.find(({ id }) => String(id) === editing?.params.id);
  const formKey = screen === "add" ? "new" : editing?.params.id;
  const form = forms[formKey] ?? (screen === "add" && draft ? { product: blankProduct(draft.nextProductId) } : product && { product });
  const dirty = Boolean(saved && draft !== saved.content);
  const pendingForms = Object.keys(forms);
  const unsaved = dirty || pendingForms.length > 0;
  const uploading = Boolean(uploads[formKey]);
  const anyUploading = Object.values(uploads).some(Boolean);
  const visiblePreview = preview?.route === route ? preview : null;
  const locationRef = useRef(route);
  const mediaRefresh = useRef(0);
  locationRef.current = route;

  useEffect(() => {
    const controller = new AbortController();
    const options = { admin: true, signal: controller.signal };
    Promise.all([storefrontRequest("/admin", options), storefrontRequest("/admin/media", options)])
      .then(([value, media]) => {
        if (controller.signal.aborted) return;
        setSaved(value);
        setDraft(value.content);
        setAssets(media);
        setError(null);
      }).catch((failure) => { if (!controller.signal.aborted) setError(failure); });
    return () => controller.abort();
  }, [reload]);

  const ready = Boolean(saved);
  useEffect(() => {
    if (!ready) return;
    const timer = window.setInterval(() => refreshMedia().catch(() => {}), 40 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [ready]);

  useEffect(() => {
    if (!unsaved && !anyUploading) return;
    const protect = (event) => event.preventDefault();
    window.addEventListener("beforeunload", protect);
    return () => window.removeEventListener("beforeunload", protect);
  }, [unsaved, anyUploading]);

  useEffect(() => { setPreview(null); }, [route]);

  async function refreshMedia() {
    const request = ++mediaRefresh.current;
    const media = await storefrontRequest("/admin/media", { admin: true });
    if (request === mediaRefresh.current) setAssets(media);
  }

  async function submit(action, content = draft) {
    if (busy || !saved) return false;
    if (action === "restore" && !window.confirm("Restore the previous published version?")) return false;
    setBusy(true);
    setError(null);
    setMessage("");
    try {
      const payload = { version: saved.version, ...(action === "save" && { content }) };
      const path = action === "save" ? "/admin" : `/admin/${action}`;
      const updated = await storefrontRequest(path, { admin: true, method: action === "save" ? "PUT" : "POST", payload });
      setSaved(updated);
      setDraft(updated.content);
      setMessage({ save: "Draft saved", publish: "Changes published", restore: "Previous version restored" }[action]);
      return true;
    } catch (failure) {
      setError(failure);
      return false;
    } finally {
      setBusy(false);
    }
  }

  function reloadDraft() {
    if (anyUploading || (unsaved && !window.confirm("Discard local changes and reload the saved draft?"))) return;
    setError(null);
    setSaved(null);
    setDraft(null);
    setForms({});
    setPreview(null);
    setMessage("");
    setReload((version) => version + 1);
  }

  function changeForm(update) {
    setForms((current) => ({ ...current, [formKey]: update(current[formKey] ?? form) }));
  }

  function clearForm(key) {
    setForms((current) => { const next = { ...current }; delete next[key]; return next; });
  }

  function cancelEdit() {
    clearForm(formKey);
    setError(null);
    navigate(productsPath);
  }

  async function saveProduct() {
    if (uploading) return;
    const content = mergeProduct(draft, form, screen === "add");
    if (!await submit("save", content)) return;
    clearForm(formKey);
    if (locationRef.current === route) navigate(productsPath);
  }

  function removeFromDraft(ids) {
    if (!window.confirm(`Remove ${ids.length === 1 ? "this product" : `these ${ids.length} products`} from the draft?`)) return false;
    setDraft(removeProducts(draft, ids));
    ids.forEach((id) => clearForm(String(id)));
    setMessage("");
    return true;
  }

  const uploader = {
    refreshMedia,
    trackUpload: (change) => setUploads((current) => ({ ...current, fields: (current.fields ?? 0) + change })),
  };

  function seeDraft(content = saved.content, path = "/") {
    setPreview({ content, path, route });
  }

  const releaseActions = draft && <>
    <span className="admin-draft-status" data-ready={!unsaved && !anyUploading} role="status">{anyUploading ? "Uploading media"
      : unsaved ? "Unsaved changes" : message || (saved.revision ? "Draft saved" : "Draft ready")}</span>
    <button type="button" disabled={busy} onClick={() => seeDraft(draft)}><AdminIcon name="eye" size={19} /> Live Preview</button>
    <button type="button" disabled={!dirty || busy} onClick={() => submit("save")}><AdminIcon name="file" size={18} /> Save draft</button>
    <button type="button" className="admin-primary" disabled={unsaved || busy || anyUploading} onClick={() => submit("publish")}><AdminIcon name="upload" size={20} /> Publish</button>
    {saved.canRestore && <button type="button" disabled={unsaved || busy || anyUploading} onClick={() => submit("restore")}>Restore previous</button>}
  </>;

  const orders = ordersScreen(route);
  if (orders) return <AdminChrome screen={orders.screen} signOut={signOut} changePassword={changePassword}><OrdersSection {...access} /></AdminChrome>;
  if (customersScreen(route)) return <AdminChrome screen="customers" signOut={signOut} changePassword={changePassword}><CustomersSection /></AdminChrome>;
  if (discountsScreen(route)) return <AdminChrome screen="discounts" signOut={signOut} changePassword={changePassword}><DiscountsSection /></AdminChrome>;
  if (route === analyticsPath) return <AdminChrome screen="analytics" signOut={signOut} changePassword={changePassword}><AnalyticsSection /></AdminChrome>;
  if (screen === "unknown") return <Navigate to={productsPath} replace />;
  return <AdminChrome screen={screen} signOut={signOut} changePassword={changePassword}>
    {!saved && !error && <p role="status">Loading dashboard…</p>}
    {error && <div className="admin-status" role="alert">{error.message} {(!saved || error.status === 409) && <button type="button" onClick={reloadDraft}>Reload saved draft</button>}</div>}
    {saved && !draft && <div className="admin-panel"><h1>Import the storefront</h1>
      <p>Run the existing-content import from <code>backend/</code>, then reload this dashboard.</p><button type="button" onClick={reloadDraft}>Reload</button></div>}

    {draft && <UploadContext.Provider value={uploader}><MediaContext.Provider value={assets}>
      {visiblePreview ? <>
        <PageHeading title={visiblePreview.path === "/" ? "Preview draft" : "Preview product"}>
          <button type="button" onClick={() => setPreview(null)}>Back to editor</button>
        </PageHeading>
        <DraftPreview content={visiblePreview.content} assets={assets} path={visiblePreview.path} />
      </> : screen === "products" ? <>
        <PageHeading title="Products" detail="Manage your product catalog, availability, and pricing.">
          <Link to={addProductPath} className="admin-button admin-primary"><AdminIcon name="plus" size={22} /> Add product</Link>
        </PageHeading>
        <fieldset className="admin-plain-fieldset" disabled={busy}>
          <ProductsList content={draft} view={listView} setView={setListView} onRemove={removeFromDraft}
            onPreview={(id) => seeDraft(draft, `/product/${id}`)} />
        </fieldset>
        <div className="admin-release admin-actions">
          {releaseActions}
          {pendingForms.length > 0 && <Link className="admin-button" to={pendingForms[0] === "new" ? addProductPath : editProductPath(pendingForms[0])}>Resume product edits</Link>}
        </div>
      </> : screen === "add" || screen === "edit" ? form ? <>
        <PageHeading title={screen === "add" ? "Add product" : "Edit product"}
          detail={product && <><strong>{product.name}</strong> <span className="admin-product-url">/product/{product.id}</span></>}>
          <button type="button" disabled={busy || uploading} onClick={cancelEdit}>Cancel</button>
          <button type="button" disabled={busy || uploading} onClick={() => {
            const content = mergeProduct(draft, form, screen === "add");
            seeDraft(content, `/product/${screen === "add" ? draft.nextProductId : product.id}`);
          }}>{screen === "add" ? "Preview" : "View product"}</button>
          <button type="submit" className="admin-primary" form={productFormId} disabled={busy || uploading}>
            {busy ? "Saving…" : screen === "add" ? "Add product" : "Save changes"}
          </button>
        </PageHeading>
        <fieldset className="admin-plain-fieldset" disabled={busy}>
          <ProductEditor key={formKey} content={draft} form={form} changeForm={changeForm} adding={screen === "add"} onSave={saveProduct}
            refreshMedia={refreshMedia} onUploadStatus={(state) => setUploads((current) => ({ ...current, [formKey]: state }))} />
        </fieldset>
      </> : <PageHeading title="Product not found"><Link className="admin-button" to={productsPath}>All products</Link></PageHeading> : <>
        <PageHeading title={contentPages[screen].title} detail={contentPages[screen].detail}>{releaseActions}</PageHeading>
        <fieldset className={screen !== "media" ? "admin-plain-fieldset" : "admin-panel admin-editor"} disabled={busy} aria-label={contentPages[screen].title}>
          {screen === "categories" && <CategoriesEditor content={draft} onChange={setDraft} />}
          {screen === "homepage" && <HomeEditor content={draft} onChange={setDraft} />}
          {screen === "settings" && <SettingsEditor content={draft} onChange={setDraft} />}
          {screen === "media" && <MediaLibrary assets={assets} refresh={refreshMedia} alt={draft.mediaAlt}
            onAltChange={(mediaAlt) => setDraft({ ...draft, mediaAlt })} />}
        </fieldset>
      </>}
    </MediaContext.Provider></UploadContext.Provider>}
  </AdminChrome>;
}

// Chooses what an account sees. The server checks the role again on every request.
function Workspace({ signOut, changePassword }) {
  const [access, setAccess] = useState(shopAvailable ? null : { role: "admin", emailReady: false });
  const { pathname } = useLocation();
  useEffect(() => {
    if (!shopAvailable) return;
    let active = true;
    // If orders are not set up yet, the dashboard keeps working as before.
    adminShopRequest("/me").catch(() => ({ role: "admin", emailReady: false })).then((value) => { if (active) setAccess(value); });
    return () => { active = false; };
  }, []);
  if (!access) return <p className="admin-auth" role="status">Loading dashboard…</p>;
  if (access.role === "admin") return <Dashboard signOut={signOut} changePassword={changePassword} access={access} />;
  const orders = ordersScreen(pathname.replace(/\/$/, ""));
  if (!orders) return <Navigate to={ordersPath} replace />;
  return <AdminChrome staff screen={orders.screen} signOut={signOut} changePassword={changePassword}><OrdersSection {...access} /></AdminChrome>;
}

export default function Admin() {
  const [session, setSession] = useState(undefined);
  const [changePassword, setChangePassword] = useState(settingInitialPassword);
  const [authError, setAuthError] = useState("");

  useEffect(() => {
    document.title = "Storefront Admin | Swati Handicraft";
    if (!supabase) return;
    const { data: { subscription } } = supabase.auth.onAuthStateChange((event, current) => {
      if (event === "PASSWORD_RECOVERY") setChangePassword(true);
      setSession(current);
    });
    return () => subscription.unsubscribe();
  }, []);

  async function signOut() {
    const { error } = await supabase.auth.signOut({ scope: "local" });
    if (error) setAuthError(error.message);
    else setChangePassword(false);
  }

  return <main className="admin">
    {authError && <p className="admin-status" role="alert">{authError}</p>}
    {session && <div hidden={changePassword}>
      <Workspace key={session.user.id} signOut={signOut} changePassword={() => setChangePassword(true)} />
    </div>}
    {(!session || changePassword) && <div className="admin-auth">
      <header className="admin-auth-heading"><h1>Swati Handicraft Admin</h1><Link to="/">View storefront</Link></header>
      {!supabase ? <div className="admin-panel"><h2>Connect Supabase</h2><p>Add the Supabase URL and publishable key to the frontend environment, then restart the app.</p></div>
        : session === undefined ? <p role="status">Checking session…</p>
        : session ? <PasswordForm onClose={() => setChangePassword(false)} /> : <Login />}
    </div>}
  </main>;
}
