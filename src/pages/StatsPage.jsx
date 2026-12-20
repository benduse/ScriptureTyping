// #/stats  The player's saved progress in this browser.
import { load } from "../lib/storage.js";

export default function StatsPage() {
  const stats = [
    { label: "Best speed", value: load("bestWpm", 0), unit: "wpm" },
    { label: "Verses typed", value: load("versesDone", 0), unit: "verses" },
  ];

  return (
    <section className="board">
      <h2 className="page-title">Your stats</h2>
      <div className="stat-grid">
        {stats.map(s => (
          <div key={s.label} className="big">
            <b>{s.value}</b>
            <span>{s.label}</span>
          </div>
        ))}
      </div>
      <p className="muted">Saved in this browser only.</p>
    </section>
  );
}
