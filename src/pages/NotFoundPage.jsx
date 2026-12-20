// Shown for any address that isn't a page.
import { Link } from "react-router";
import { paths } from "../routes.js";

export default function NotFoundPage() {
  return (
    <section className="board">
      <h2 className="page-title">Page not found</h2>
      <p>
        That address isn't part of Scripture typing. <Link to={paths.practice}>Go to Practice</Link>.
      </p>
    </section>
  );
}
