// #/read/:translationId/:bookId/:chapter  Type a chapter verse by verse.
// The address says which chapter, so it can be bookmarked or shared,
// e.g. #/read/BSB/JHN/3 is John 3 in the Berean Standard Bible.
import { useParams, Link } from "react-router";
import { parseReadParams, readPath } from "../routes.js";
import NotFoundPage from "./NotFoundPage.jsx";

export default function ReadPage() {
  const params = parseReadParams(useParams());
  if (!params) return <NotFoundPage />;
  const { translationId, bookId, chapter } = params;

  return (
    <section className="board">
      <h2 className="page-title">
        {bookId} {chapter} <span className="muted">· {translationId}</span>
      </h2>
      <p>The chapter picker, typing board and chapter results go here.</p>
      <nav className="pager" aria-label="Chapters">
        {chapter > 1 && <Link to={readPath(translationId, bookId, chapter - 1)}>← Chapter {chapter - 1}</Link>}
        <Link to={readPath(translationId, bookId, chapter + 1)}>Chapter {chapter + 1} →</Link>
      </nav>
    </section>
  );
}
