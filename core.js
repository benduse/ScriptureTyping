// Scripture typing: game logic with no DOM or network access.
// Everything here is a plain function, so it can be unit-tested in Node.
// In the browser it is available as `window.ScriptureCore`; in Node, via require().
(function (root, factory) {
  const core = factory();
  if (typeof module === 'object' && module.exports) module.exports = core;
  else root.ScriptureCore = core;
})(typeof self !== 'undefined' ? self : this, function () {
  const ORIGIN = 'https://bible.helloao.org';
  const API = ORIGIN + '/api';

  // Turn an API path into a full URL.
  // '/BSB/books.json'           -> https://bible.helloao.org/api/BSB/books.json
  // '/api/BSB/JHN/4.json'       -> https://bible.helloao.org/api/BSB/JHN/4.json (links the API returns)
  // 'https://…'                 -> unchanged
  function apiUrl(path) {
    if (/^https?:\/\//.test(path)) return path;
    if (path.startsWith('/api/')) return ORIGIN + path;
    return API + (path.startsWith('/') ? path : '/' + path);
  }

  // A verse's `content` mixes strings and objects such as
  // { text, wordsOfJesus }, { noteId }, { lineBreak: true }, { heading }.
  function verseText(content) {
    if (!Array.isArray(content)) return '';
    return content.map(part => {
      if (typeof part === 'string') return part;
      if (part && typeof part.text === 'string') return part.text;
      if (part && part.lineBreak) return ' ';
      return '';                       // footnote markers, headings, etc.
    }).join(' ');
  }

  // Normalise whitespace and, with easyPunct, replace characters that are hard
  // to type (curly quotes, long dashes, ellipsis) with keyboard equivalents.
  function cleanText(s, easyPunct = true) {
    s = String(s).replace(/[\u00a0\u2000-\u200b\u202f]/g, ' ').replace(/¶/g, '');
    if (easyPunct) {
      s = s.replace(/[\u2018\u2019\u201a\u2032]/g, "'")
           .replace(/[\u201c\u201d\u201e\u2033]/g, '"')
           .replace(/[\u2013\u2014\u2015\u2212]/g, '-')
           .replace(/\u2026/g, '...');
    }
    return s.replace(/\s+/g, ' ').replace(/\s+([,.;:!?])/g, '$1').trim();
  }

  // Extract the typeable verses from a chapter response.
  function versesOf(chapterJson) {
    const book = chapterJson.book;
    return chapterJson.chapter.content
      .filter(item => item.type === 'verse')
      .map(item => ({
        book: book.id,
        bookName: book.commonName || book.name,
        chapter: chapterJson.chapter.number,
        number: item.number,
        raw: verseText(item.content),
      }))
      .filter(v => v.raw.trim());
  }

  // English translations first, then alphabetical by English name.
  function sortTranslations(list) {
    const name = t => t.englishName || t.name || t.id;
    return list.slice().sort((a, b) => {
      const ea = a.language === 'eng' ? 0 : 1, eb = b.language === 'eng' ? 0 : 1;
      return ea - eb || name(a).localeCompare(name(b));
    });
  }

  function translationLabel(t) {
    const lang = t.languageEnglishName || t.languageName || t.language || '';
    return `${t.englishName || t.name} (${t.shortName || t.id})${t.language === 'eng' ? '' : ' · ' + lang}`;
  }

  // Which translation to select: the saved one if it exists, else BSB, else the first.
  function chooseTranslation(list, saved) {
    if (list.some(t => t.id === saved)) return saved;
    if (list.some(t => t.id === 'BSB')) return 'BSB';
    return list[0]?.id;
  }

  // Pick a random chapter, weighting books by chapter count so every chapter is
  // equally likely. `rand` returns a number in [0, 1); pass your own to test.
  function pickChapter(books, rand = Math.random) {
    const usable = books.filter(b => b.numberOfChapters > 0);
    if (!usable.length) throw new Error('No books to choose from');
    const total = usable.reduce((n, b) => n + b.numberOfChapters, 0);
    let r = Math.floor(rand() * total);
    for (const b of usable) {
      if (r < b.numberOfChapters) return { book: b, chapter: r + 1 };
      r -= b.numberOfChapters;
    }
    const last = usable[usable.length - 1];
    return { book: last, chapter: last.numberOfChapters };
  }

  function pickIndex(length, rand = Math.random) {
    return Math.min(length - 1, Math.floor(rand() * length));
  }

  // A fresh typing round for one verse.
  function newRound(target) {
    return { target, typed: '', keystrokes: 0, mistakes: 0, done: false };
  }

  // Apply the input box's new value to a round. Returns a new round object.
  // New characters count as keystrokes; wrong ones also count as mistakes and
  // stay counted after Backspace. Input past the verse's end is ignored.
  // The round is done as soon as the last character is typed, right or wrong,
  // so the clock stops there; leftover mistakes lower accuracy and WPM.
  function applyInput(round, value) {
    if (round.done) return round;
    const typed = String(value).slice(0, round.target.length);
    let { keystrokes, mistakes } = round;
    for (let i = round.typed.length; i < typed.length; i++) {
      keystrokes++;
      if (typed[i] !== round.target[i]) mistakes++;
    }
    return { ...round, typed, keystrokes, mistakes, done: typed.length === round.target.length };
  }

  // State of each character: 'c' correct, 'x' wrong, '' not typed yet.
  function charStates(typed, target) {
    return Array.from(target, (ch, i) => (i >= typed.length ? '' : typed[i] === ch ? 'c' : 'x'));
  }

  function correctCount(typed, target) {
    let n = 0;
    for (let i = 0; i < typed.length; i++) if (typed[i] === target[i]) n++;
    return n;
  }

  // A tally is the counts that the stats are built from. Tallies add up, so a
  // chapter's stats are the sum of its verses' tallies over the chapter's time.
  function emptyTally() { return { correct: 0, keystrokes: 0, mistakes: 0 }; }
  function tally(round) {
    return { correct: correctCount(round.typed, round.target), keystrokes: round.keystrokes, mistakes: round.mistakes };
  }
  function addTally(a, b) {
    return { correct: a.correct + b.correct, keystrokes: a.keystrokes + b.keystrokes, mistakes: a.mistakes + b.mistakes };
  }

  // WPM uses the standard "5 characters = 1 word", counting correct characters only.
  // Under half a second WPM is reported as 0 to avoid absurd numbers.
  function statsFromTally(t, secs) {
    const wpm = secs > 0.5 ? Math.round((t.correct / 5) / (secs / 60)) : 0;
    const acc = t.keystrokes ? Math.max(0, Math.round(100 * (t.keystrokes - t.mistakes) / t.keystrokes)) : 100;
    return { wpm, acc, secs };
  }

  function computeStats(round, secs) { return statsFromTally(tally(round), secs); }

  // Saved totals after finishing a verse (or a chapter of `verses` verses).
  function updateBest(saved, wpm, verses = 1) {
    return {
      bestWpm: Math.max(saved.bestWpm || 0, wpm),
      versesDone: (saved.versesDone || 0) + verses,
    };
  }

  return {
    ORIGIN, API, apiUrl, verseText, cleanText, versesOf, sortTranslations, translationLabel,
    chooseTranslation, pickChapter, pickIndex, newRound, applyInput, charStates, correctCount,
    emptyTally, tally, addTally, statsFromTally, computeStats, updateBest,
  };
});
