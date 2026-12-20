// Saved progress in this browser (localStorage). Same "st:" keys as the
// original version, so players keep their scores after the switch to React.
export function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem("st:" + key)) ?? fallback;
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem("st:" + key, JSON.stringify(value));
  } catch {
    // Storage can be full or blocked (private browsing); the game still works.
  }
}
