import { createContext, useCallback, useContext, useEffect, useState } from "react";
import { useStorefront } from "../storefront/StorefrontContent.jsx";
import { shopAvailable, shopRequest } from "./api.js";
import { countVisit } from "./visit.js";

const ShopContext = createContext(null);

export function ShopProvider({ children }) {
  const { isPreview } = useStorefront();
  const enabled = shopAvailable && !isPreview;
  const [config, setConfig] = useState(null);
  const [status, setStatus] = useState(enabled ? "loading" : "unavailable");
  // undefined while checking, null when signed out.
  const [customer, setCustomer] = useState(undefined);

  const refresh = useCallback(async () => {
    if (!enabled) return;
    try {
      const next = await shopRequest("/config");
      setConfig(next);
      setStatus("ready");
      if (!next.login) return setCustomer(null);
      setCustomer((await shopRequest("/me").catch(() => ({}))).customer ?? null);
    } catch {
      setStatus((current) => current === "ready" ? current : "unavailable");
    }
  }, [enabled]);
  useEffect(() => { refresh(); }, [refresh]);
  useEffect(() => { if (enabled) countVisit(); }, [enabled]);

  // Undefined means the stock of this option is not tracked.
  function stockOf(product, color, size) {
    const name = product.colors?.length > 1 ? color ?? "" : "";
    return config?.stock.find((row) => row.productId === product.id && row.color === name && row.size === (size ?? ""))?.stock;
  }

  return <ShopContext.Provider value={{ status, ready: status === "ready", config, customer, setCustomer, refresh, stockOf }}>{children}</ShopContext.Provider>;
}

export const useShop = () => useContext(ShopContext);
