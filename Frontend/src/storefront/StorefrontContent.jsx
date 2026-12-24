import { createContext, useContext, useEffect, useLayoutEffect, useMemo, useState } from "react";
import { prepareCatalog } from "./catalog.js";
import { storefrontRequest } from "./api.js";

const StorefrontContext = createContext(null);
const draftPreview = window.parent !== window && new URLSearchParams(window.location.search).get("admin-preview") === "1";

export function StorefrontContent({ children }) {
  const [result, setResult] = useState(null);
  const [error, setError] = useState("");
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (draftPreview) {
      function receive(event) {
        if (event.source === window.parent && event.origin === window.location.origin && event.data?.type === "storefront-preview") {
          setResult(event.data.snapshot);
        }
      }
      window.addEventListener("message", receive);
      window.parent.postMessage({ type: "storefront-preview-ready" }, window.location.origin);
      return () => window.removeEventListener("message", receive);
    }
    if (!import.meta.env.VITE_SUPABASE_URL || !import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY) {
      let active = true;
      import("../data/storefrontDefaults.js").then(({ storefrontDefaults }) => {
        if (active) setResult({ content: storefrontDefaults });
      }).catch(() => { if (active) setError("The storefront could not be loaded."); });
      return () => { active = false; };
    }
    const controller = new AbortController();
    let loading = false;
    async function load() {
      if (loading) return;
      loading = true;
      try {
        const snapshot = await storefrontRequest("", { signal: controller.signal });
        const now = Date.now();
        if (controller.signal.aborted) return;
        setError("");
        setResult((current) => current?.revision === snapshot.revision && current.expires > now + 300_000
          ? current : { ...snapshot, expires: now + snapshot.mediaLifetime * 1000 });
      } catch (failure) {
        if (!controller.signal.aborted) setError(failure.message);
      } finally {
        loading = false;
      }
    }
    function onVisible() {
      if (document.visibilityState === "visible") load();
    }
    load();
    const timer = window.setInterval(onVisible, 60_000);
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      controller.abort();
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [attempt]);

  const data = useMemo(() => result && { ...prepareCatalog(result.content, result.mediaUrls), isPreview: draftPreview }, [result]);
  useLayoutEffect(() => {
    if (!data) return;
    document.title = `${data.site.name} | ${data.site.pageTitle}`;
    document.querySelector('meta[name="description"]')?.setAttribute("content", data.site.metaDescription);
  }, [data?.site.name, data?.site.pageTitle, data?.site.metaDescription]);

  if (!data) return <div className="container route-loading" role={error ? "alert" : "status"}>
    <p>{error || (draftPreview ? "Loading draft preview…" : "Loading storefront…")}</p>
    {error && <button className="link-btn" type="button" onClick={() => { setError(""); setAttempt((version) => version + 1); }}>Retry</button>}
  </div>;
  return <StorefrontContext.Provider value={data}>{children}</StorefrontContext.Provider>;
}

export function useStorefront() {
  return useContext(StorefrontContext);
}
