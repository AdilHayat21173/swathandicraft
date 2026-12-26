import { supabase } from "../storefront/api.js";
import { shopRequest } from "./api.js";

// One random ID per browser tab, used only to work out how many visits end in an order.
const visitKey = "swati-visit";

export function currentVisit() {
  try { return window.sessionStorage.getItem(visitKey) ?? undefined; } catch { return undefined; }
}

export async function countVisit() {
  try {
    if (currentVisit()) return;
    // The shop's own team is signed in to the dashboard in this browser, so it is not counted.
    if ((await supabase?.auth.getSession())?.data.session || currentVisit()) return;
    const id = window.crypto.randomUUID();
    window.sessionStorage.setItem(visitKey, id);
    await shopRequest("/visits", { payload: { id } }).catch(() => window.sessionStorage.removeItem(visitKey));
  } catch { /* Counting is optional; the shop works without it. */ }
}
