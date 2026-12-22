import { Link } from "react-router-dom";

export default function NotFound() {
  return (
    <section className="section container">
      <h1 className="section__title">Page not found</h1>
      <p>We could not find that page.</p>
      <Link className="btn" to="/">Go to home</Link>
    </section>
  );
}
