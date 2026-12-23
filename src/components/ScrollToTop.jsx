import { useLayoutEffect, useRef } from "react";
import { useLocation, useNavigationType } from "react-router-dom";

let productListing;

export function rememberProductListing(key) {
  productListing = { key, top: window.scrollY };
}

// Scrolls to the top on every page change, or to #section if the link has one.
export default function ScrollToTop() {
  const location = useLocation();
  const navigationType = useNavigationType();
  const previous = useRef(location);

  useLayoutEffect(() => {
    const from = previous.current;
    previous.current = location;
    const { pathname, hash, key, state } = location;
    if (state?.listingKey === from.key) {
      window.scrollTo({ top: 0, behavior: "instant" });
      return;
    }
    if (navigationType === "POP" && from.pathname.startsWith("/product/") && productListing?.key === key) {
      const { top } = productListing;
      const restore = requestAnimationFrame(() => window.scrollTo({ top, behavior: "instant" }));
      return () => cancelAnimationFrame(restore);
    }
    if (pathname === from.pathname && hash === from.hash && key !== "default") return;
    if (hash) {
      const scroll = setTimeout(() => document.getElementById(hash.slice(1))?.scrollIntoView(), 0);
      return () => clearTimeout(scroll);
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
    }
  }, [location, navigationType]);

  return null;
}
