import Hero from "../components/Hero.jsx";
import CategoryGrid from "../components/CategoryGrid.jsx";
import BestSellers from "../components/BestSellers.jsx";
import WhyChooseUs from "../components/WhyChooseUs.jsx";

export default function Home() {
  return (
    <>
      <Hero />
      <CategoryGrid loop />
      <BestSellers />
      <WhyChooseUs />
    </>
  );
}
