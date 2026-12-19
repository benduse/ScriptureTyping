# Scripture typing

A typing game for practicing Bible verses in the browser. Verses come live from the
[Free Use Bible API](https://bible.helloao.org/docs/) (bible.helloao.org). It needs no
API key, no build step and no backend.

> **New here?** [SETUP.md](SETUP.md) walks through the whole setup: cloning, running,
> testing, automatic tests on GitHub, and publishing with GitHub Pages.

## Features

- **Random verse mode:** picks a random chapter from the whole Bible, then a random verse in it.
  Books are weighted by chapter count, so every chapter is about equally likely.
- **Chapter mode:** choose a book and chapter, then type each verse in order. One timer runs
  for the whole chapter: each verse leads straight into the next, and the results (WPM,
  accuracy, time) appear when the chapter is finished. Then you can go on to the next chapter.
- **1,500+ translations:** any translation the API offers. English ones are listed first,
  and the Berean Standard Bible (BSB) is the default.
- **Live feedback:** correct letters turn dark, mistakes turn red (a missed space gets a wavy
  underline), and a gold cursor shows your place.
- **Stats:** live words per minute (WPM), accuracy and time. The timer stops when you type the
  last character, and the results card keeps those numbers until you move on.
- **Saved progress:** your best WPM, total verses typed, chosen translation and mode are kept
  in the browser's `localStorage`.
- **Simple punctuation (on by default):** turns curly quotes, en/em dashes and `…` into
  `'`, `"`, `-` and `...` so every character is on a normal keyboard.
- **Keyboard shortcuts:** `Esc` restarts the verse, and `Enter` goes to the next one once you finish.
- Works on phones and tablets (the on-screen keyboard opens when you tap the verse), and
  follows the system's light or dark mode.
- Pasting is blocked, so you have to type it yourself.

## Quick start

The game is plain static files, so any web server will run it:

```bash
cd bible-typing
npm start                  # or: python3 -m http.server 8000
```

Open <http://localhost:8000> in a browser. You don't need `npm install` just to play;
that is only for running the tests.

> Opening `index.html` straight from disk (`file://`) usually works too, but some browsers
> limit `fetch` from local files, so a local server is more reliable.

## Hosting it online

The API sends `Access-Control-Allow-Origin: *`, so the game works on any domain.

**GitHub Pages**
1. Push this folder to a GitHub repository.
2. Go to **Settings → Pages**, set **Source** to "Deploy from a branch" and choose `main` / root.
3. Your game goes live at `https://<your-username>.github.io/<repo-name>/`.

**Netlify / Cloudflare Pages:** drag and drop the folder, or connect the repository. You
don't need a build command, and the publish directory is the folder itself.

## How scoring works

| Stat     | Formula |
|----------|---------|
| WPM      | (correct characters ÷ 5) ÷ minutes elapsed. This is the standard "5 characters = 1 word" rule. |
| Accuracy | (keystrokes − mistakes) ÷ keystrokes. A mistake still counts after you fix it with Backspace. |
| Time     | Starts at your first keystroke. Stops at the last character of the verse (random mode) or of the chapter (chapter mode). |

A verse ends when you type its last character, even if a mistake is left in it. Leftover
mistakes lower your accuracy, and wrong characters don't count toward WPM. Capital letters
and punctuation must match to count as correct.

In chapter mode the stats cover the whole chapter: all its correct characters over the whole
chapter's time (not an average of the verses). Skipping a verse leaves it out but keeps the
clock running. **Esc** restarts the current verse, or, once the chapter is finished, the whole
chapter.

## How it uses the API

| Endpoint | Used for |
|----------|----------|
| `GET /api/available_translations.json` | Filling the translation menu |
| `GET /api/{translation}/books.json` | The book list and chapter counts |
| `GET /api/{translation}/{book}/{chapter}.json` | Chapter text |

A chapter's verses are the items in `chapter.content` with `type: "verse"`:

```json
{
  "type": "verse",
  "number": 16,
  "content": [
    "For God so loved the world that He gave His one and only Son, ...",
    { "noteId": 3 }
  ]
}
```

`content` can mix plain strings with objects. The game keeps strings and `{ "text": ... }`
objects, turns `{ "lineBreak": true }` into a space, and drops footnote markers (`noteId`)
and headings. Each response is cached in memory, so going back to a chapter doesn't fetch it again.

Chapter mode follows `nextChapterApiLink` from each response to move on. That link already
starts with `/api/`, so it is joined to the site's origin, not to the API base.

## Project structure

```
bible-typing/
├── index.html            # layout: header, settings, typing board, stats
├── styles.css            # colours, type, light/dark mode, layout
├── core.js               # game rules: pure functions, no DOM or network (unit-tested)
├── app.js                # page wiring: DOM, API calls, saved stats (browser-tested)
├── tests/
│   ├── unit/             # Node tests for core.js
│   ├── e2e/              # Playwright tests that play the real page
│   ├── fixtures/api/     # fake Bible API responses, same paths as the real API
│   └── server.js         # tiny static server used by the tests
├── playwright.config.js
├── package.json
└── .github/workflows/test.yml   # runs all tests on every push and pull request
```

## Testing

The game has two layers of tests. Neither one uses the real network.

| Layer | Command | What it covers | Speed |
|-------|---------|----------------|-------|
| Unit (62 tests) | `npm run test:unit` | `core.js`: verse parsing, punctuation cleaning, random picks, typing and mistakes, WPM and accuracy, best scores | well under a second |
| Browser (10 tests) | `npm run test:e2e` | `index.html` + `app.js` in desktop Chromium: the main paths only (loading, API error, typing, results, the timer stopping, saved stats, chapter mode and its chapter-long timer, changing translation) plus one regression test | a few seconds |

The unit tests cover the detailed rules. The browser tests are a short smoke check that the
page still works end to end, so they need little upkeep when you change the layout.

Run everything with `npm test`.

**First-time setup** (needs Node.js 20 or newer):

```bash
npm install
npx playwright install chromium   # downloads the test browser once
```

**How the browser tests stay predictable**
- Every request to `bible.helloao.org` is answered from `tests/fixtures/api/`. The file paths
  match the API's (for example `/api/BSB/JHN/1.json` → `tests/fixtures/api/BSB/JHN/1.json`).
  The fake Bible has 2 books (Genesis 1, John 1–2), plus a second translation (`TST`) and a
  French one, which test sorting.
- `Math.random` is pinned (`fixRandom`), so "random verse" always gives the same verse.
  With 0 it is Genesis 1:1.
- `mockApi(page, { fail })` makes chosen requests return a server error, for testing error messages.

**Useful commands**

```bash
npm run test:watch                          # rerun unit tests every time you save
npx playwright test -g "chapter mode"       # run only tests whose name matches
npx playwright test --headed                # watch the browser while tests run
npx playwright test --ui                    # step through tests interactively
```

### Working test-first (TDD)

To add a feature or fix a bug:

1. **Write a failing test first.** Put game rules (scoring, text handling, choosing verses)
   in `core.js` and test them in `tests/unit/core.test.js`. Add a browser test to
   `tests/e2e/game.spec.js` only for a new main path through the game, or to reproduce a
   bug that only shows up in the page. If the feature needs new API data, add a JSON file
   under `tests/fixtures/api/` at the same path the real API uses.
2. **Run it and watch it fail** (`npm run test:watch` for unit tests). A test that passes
   before you write the code isn't testing anything new.
3. **Write the smallest code that makes it pass.**
4. **Run the whole suite** (`npm test`) to make sure nothing else broke, then tidy the code
   while the tests stay green.

Keep `core.js` free of `document`, `window`, `fetch` and `localStorage`. That's what lets it
run in Node in milliseconds. `app.js` should only read from the page, call `core.js` and
write the results back.

**Example:** the browser test "a slow chapter load does not overwrite a newer choice" was
written for a real bug these tests found. If you switched to chapter mode and quickly picked
another book, the first chapter could finish loading last and replace your choice. The test
slows down one fake response on purpose. It fails without the fix in `app.js` (`loadId` /
`isStale`) and passes with it.

### Continuous integration

`.github/workflows/test.yml` runs the unit and browser tests on GitHub for every push and
pull request. If a test fails, the run fails and the Playwright report is attached to it.
To block merging when tests fail, turn on branch protection for `main`: **Settings →
Branches → Add rule → Require status checks to pass**, then choose **Tests**.

## Customizing

- **Default translation:** change `'BSB'` in `chooseTranslation()` in `core.js` (and in `loadTranslations()` in `app.js`) to another
  translation ID (for example `ENGWEBP` or `eng_kjv`; the IDs are listed in
  `available_translations.json`).
- **Default book in chapter mode:** change `'JHN'` in `loadBooks()`.
- **Punctuation rules:** edit `cleanText()` in `core.js`, and update its tests in `tests/unit/core.test.js`.
- **Colours and fonts:** the CSS variables at the top of `styles.css` (`--cover` is the
  burgundy, `--gold` is the accent). Fonts load from Google Fonts in `index.html`.
- **Reset saved stats:** open the browser console and run
  `Object.keys(localStorage).filter(k => k.startsWith('st:')).forEach(k => localStorage.removeItem(k))`.

## Troubleshooting

- **"Could not reach the Bible API":** check your internet connection. A school or work
  network might also be blocking `bible.helloao.org`. Press **Skip** or reload to try again.
- **A verse looks empty or is skipped:** some translations leave out certain verses. The game
  skips verses with no text.
- **Right-to-left languages:** these load and can be typed, but the board is laid out
  left to right.

## Credits

- Bible text: [Free Use Bible API](https://bible.helloao.org/) by HelloAO. Each translation
  has its own license, listed in `available_translations.json` (`licenseUrl`, `license`).
  Check it before you use a translation's text commercially.
- Fonts: [Spectral](https://fonts.google.com/specimen/Spectral) and
  [Work Sans](https://fonts.google.com/specimen/Work+Sans) from Google Fonts.
