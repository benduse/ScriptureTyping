// The frame around every page: header with navigation, the page itself, footer.
import { NavLink, Outlet } from "react-router";
import { paths } from "../routes.js";

const links = [
  { to: paths.practice, label: "Practice", end: true },
  { to: paths.readStart, label: "Read a chapter" },
  { to: paths.stats, label: "Stats" },
  { to: paths.about, label: "About" },
];

export default function Layout() {
  return (
    <>
      <header className="top">
        <div className="wrap bar">
          <h1>Scripture typing</h1>
          <nav className="nav" aria-label="Main">
            {links.map(link => (
              <NavLink key={link.to} to={link.to} end={link.end}>
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </header>

      <main className="wrap page">
        <Outlet />
      </main>

      <footer className="wrap foot">
        Text from the <a href="https://bible.helloao.org/">Free Use Bible API</a> (bible.helloao.org).
      </footer>
    </>
  );
}
