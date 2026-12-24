import { useStorefront } from "../storefront/StorefrontContent.jsx";
import { useLocation, useParams } from "react-router-dom";
import ProductDetails from "../components/ProductDetails.jsx";
import NotFound from "./NotFound.jsx";

export default function ProductPage() {
  const { products, bestSellers } = useStorefront();
  const { id } = useParams();
  const { state } = useLocation();
  const product = (state?.featured && bestSellers.find((item) => String(item.id) === id)) ||
    products.find((item) => String(item.id) === id);

  if (!product) return <NotFound />;
  return <ProductDetails key={product.id} product={product} fromListing={Boolean(state?.listingKey)} />;
}
