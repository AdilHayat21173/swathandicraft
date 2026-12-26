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
import { ShopProvider } from "./shop/ShopContext.jsx";
import { StorefrontContent } from "./storefront/StorefrontContent.jsx";

const CategoryPage = lazy(() => import("./pages/CategoryPage.jsx"));
const ProductPage = lazy(() => import("./pages/ProductPage.jsx"));
const Checkout = lazy(() => import("./shop/Checkout.jsx"));
const OrderConfirmed = lazy(() => import("./shop/OrderConfirmed.jsx"));
const Account = lazy(() => import("./shop/Account.jsx"));
const Login = lazy(() => import("./shop/Account.jsx").then(({ Login }) => ({ default: Login })));
const StopReminders = lazy(() => import("./shop/Account.jsx").then(({ StopReminders }) => ({ default: StopReminders })));
const Admin = lazy(() => import("./admin/Admin.jsx"));

export default function App() {
  const adminPage = useMatch("/admin/*");
  if (adminPage) return <Suspense fallback={<p className="container route-loading" role="status">Loading dashboard…</p>}><Admin /></Suspense>;
  return <StorefrontContent><ShopProvider><Storefront /></ShopProvider></StorefrontContent>;
}

function Storefront() {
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
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/order-confirmed" element={<OrderConfirmed />} />
            <Route path="/login" element={<Login />} />
            <Route path="/account" element={<Account />} />
            <Route path="/reminders/stop" element={<StopReminders />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Suspense>
      </main>
      {!productPage && <><Footer /><WhatsAppButton /></>}
    </StoreCart>
  );
}
