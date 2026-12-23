import { lazy, Suspense } from "react";
import { Routes, Route, useMatch } from "react-router-dom";
import TopBar from "./components/TopBar.jsx";
import Header from "./components/Header.jsx";
import Footer from "./components/Footer.jsx";
import WhatsAppButton from "./components/WhatsAppButton.jsx";
import ScrollToTop from "./components/ScrollToTop.jsx";
import { StoreCart } from "./components/StoreCart.jsx";
import Home from "./pages/Home.jsx";
import NotFound from "./pages/NotFound.jsx";

const CategoryPage = lazy(() => import("./pages/CategoryPage.jsx"));
const ProductPage = lazy(() => import("./pages/ProductPage.jsx"));

export default function App() {
  const productPage = useMatch("/product/:id");
  return (
    <StoreCart>
      <ScrollToTop />
      {!productPage && <><TopBar /><Header /></>}
      <main>
        <Suspense fallback={<p className="container route-loading" role="status">Loading products…</p>}>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/shop" element={<CategoryPage />} />
            <Route path="/category/:id" element={<CategoryPage />} />
            <Route path="/product/:id" element={<ProductPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      {!productPage && <><Footer /><WhatsAppButton /></>}
    </StoreCart>
  );
}
