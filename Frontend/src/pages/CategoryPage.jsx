import { useStorefront } from "../storefront/StorefrontContent.jsx";
import { useParams, useSearchParams } from "react-router-dom";
import CategoryGrid from "../components/CategoryGrid.jsx";
import ProductSection from "../components/ProductSection.jsx";
import NotFound from "./NotFound.jsx";

// Used for /shop (all products) and /category/:id (one category).
export default function CategoryPage() {
  const { products, catalogCategories, getCollections, site } = useStorefront();
  const shopViews = { "new-arrivals": { title: site.arrivalsLabel, tag: "New" }, offers: { title: site.offersLabel, tag: "Offer" } };
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const query = (searchParams.get("search") || "").trim().toLowerCase();

  const category = catalogCategories.find((c) => c.id === id);
  if (id && !category) return <NotFound />;

  const collectionId = searchParams.get("collection");
  const collections = category ? getCollections(category).flatMap((collection) => {
    const children = collection.children ?? [];
    if (collection.id === collectionId || children.some((child) => child.id === collectionId)) {
      return [collection, ...children];
    }
    return [collection];
  }) : undefined;
  const selected = collections?.find((collection) => collection.id === collectionId) ?? collections?.[0];
  const viewId = searchParams.get("view");
  const view = !id && Object.hasOwn(shopViews, viewId) ? shopViews[viewId] : undefined;
  const list = (selected?.items ?? products).filter((p) =>
    (!view || p.tag === view.tag) && (!query || `${p.name} ${p.sub} ${p.category}`.toLowerCase().includes(query))
  );
  const title = query ? `Search results for “${searchParams.get("search")}”` : (category?.label ?? view?.title ?? site.footerAll);
  const links = collections?.map((collection) => {
    const params = new URLSearchParams(searchParams);
    if (collection.id === "all") params.delete("collection");
    else params.set("collection", collection.id);
    const search = params.toString();
    return {
      ...collection,
      href: `/category/${id}${search ? `?${search}` : ""}`,
    };
  });

  return (
    <>
      <h1 className={query || view ? "container catalog-title" : "visually-hidden"}>{title}</h1>

      {(category || (!query && !view)) && <CategoryGrid key={id} collections={links} selectedId={selected?.id} />}

      {category?.description && !query && <p className="container catalog-intro">{category.description}</p>}

      <ProductSection products={list} />
    </>
  );
}
