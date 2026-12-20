// The route table: which page shows for which address. No game logic lives here.
// Addresses are defined in routes.js.
import { Routes, Route, Navigate } from "react-router";
import Layout from "./layout/Layout.jsx";
import PracticePage from "./pages/PracticePage.jsx";
import ReadPage from "./pages/ReadPage.jsx";
import StatsPage from "./pages/StatsPage.jsx";
import AboutPage from "./pages/AboutPage.jsx";
import NotFoundPage from "./pages/NotFoundPage.jsx";
import { paths, readPath, DEFAULT_CHAPTER } from "./routes.js";

const { translationId, bookId, chapter } = DEFAULT_CHAPTER;

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path={paths.practice} element={<PracticePage />} />
        <Route path={paths.readStart} element={<Navigate to={readPath(translationId, bookId, chapter)} replace />} />
        <Route path={paths.read} element={<ReadPage />} />
        <Route path={paths.stats} element={<StatsPage />} />
        <Route path={paths.about} element={<AboutPage />} />
        <Route path="*" element={<NotFoundPage />} />
      </Route>
    </Routes>
  );
}
