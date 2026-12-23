import { useLocation, useParams } from "react-router-dom";
import ProductDetails from "../components/ProductDetails.jsx";
import { products } from "../data/products.js";
import { bestSellers } from "../data/bestSellers.js";
import NotFound from "./NotFound.jsx";

export default function ProductPage() {
  const { id } = useParams();
  const { state } = useLocation();
  const product = (state?.featured && bestSellers.find((item) => String(item.id) === id)) ||
    products.find((item) => String(item.id) === id);

  if (!product) return <NotFound />;
  return <ProductDetails key={product.id} product={product} fromListing={Boolean(state?.listingKey)} />;
}
