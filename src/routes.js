// Every page address in the app, in one place.
// Pages and links build addresses with these helpers instead of typing strings,
// so a route can be renamed here without hunting through the components.
//
// The app uses hash routes (#/read/BSB/JHN/3) because GitHub Pages can only
// serve index.html; everything after the # is handled by React.
//
//   #/                                         Practice: random verses
//   #/read                                     -> #/read/BSB/JHN/1
//   #/read/:translationId/:bookId/:chapter     Read: type a chapter verse by verse
//   #/stats                                    Your best WPM and verses typed
//   #/about                                    How to play, credits
//   anything else                              Page not found

export const DEFAULT_CHAPTER = { translationId: "BSB", bookId: "JHN", chapter: 1 };

export const paths = {
  practice: "/",
  readStart: "/read",
  read: "/read/:translationId/:bookId/:chapter",
  stats: "/stats",
  about: "/about",
};

// Address of a chapter page, e.g. readPath("BSB", "JHN", 3) -> "/read/BSB/JHN/3"
export function readPath(translationId, bookId, chapter) {
  return `/read/${encodeURIComponent(translationId)}/${encodeURIComponent(bookId)}/${chapter}`;
}

// Check the parts of a chapter address. Returns the cleaned values, or null
// if the address can't be a real chapter (e.g. /read/BSB/JHN/zero).
export function parseReadParams({ translationId, bookId, chapter }) {
  const number = Number(chapter);
  if (!translationId || !bookId || !Number.isInteger(number) || number < 1) return null;
  return { translationId, bookId: bookId.toUpperCase(), chapter: number };
}
