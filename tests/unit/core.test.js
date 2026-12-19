// Unit tests for the game rules in core.js.
// Run: npm run test:unit   (or: npm run test:watch while you work)
const { test, describe } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const C = require('../../core.js');

const fixture = p => require(path.join(__dirname, '../fixtures/api', p));

describe('apiUrl', () => {
  test('prefixes a plain path with the API base', () => {
    assert.equal(C.apiUrl('/BSB/books.json'), 'https://bible.helloao.org/api/BSB/books.json');
  });
  test('adds a missing leading slash', () => {
    assert.equal(C.apiUrl('BSB/books.json'), 'https://bible.helloao.org/api/BSB/books.json');
  });
  test('does not double /api/ on links the API returns', () => {
    assert.equal(C.apiUrl('/api/BSB/JHN/4.json'), 'https://bible.helloao.org/api/BSB/JHN/4.json');
  });
  test('leaves full URLs alone', () => {
    assert.equal(C.apiUrl('https://example.com/x.json'), 'https://example.com/x.json');
  });
});

describe('verseText', () => {
  test('joins plain strings', () => {
    assert.equal(C.verseText(['In the', 'beginning']), 'In the beginning');
  });
  test('keeps { text } parts, such as words of Jesus', () => {
    assert.equal(C.verseText(['Jesus said,', { text: 'Follow Me.', wordsOfJesus: true }]), 'Jesus said, Follow Me.');
  });
  test('drops footnote markers and headings', () => {
    assert.equal(C.verseText(['Word.', { noteId: 3 }, { heading: 'Title' }]).trim(), 'Word.');
  });
  test('turns line breaks into spaces', () => {
    assert.equal(C.cleanText(C.verseText(['line one', { lineBreak: true }, 'line two'])), 'line one line two');
  });
  test('returns an empty string for missing content', () => {
    assert.equal(C.verseText(undefined), '');
  });
});

describe('cleanText', () => {
  test('collapses whitespace and trims', () => {
    assert.equal(C.cleanText('  a \n  b\t c  '), 'a b c');
  });
  test('removes space before punctuation left behind by dropped parts', () => {
    assert.equal(C.cleanText('the Word .'), 'the Word.');
    assert.equal(C.cleanText('Hear , O Israel'), 'Hear, O Israel');
  });
  test('turns non-breaking spaces into normal spaces', () => {
    assert.equal(C.cleanText('the\u00a0LORD'), 'the LORD');
  });
  test('removes pilcrows', () => {
    assert.equal(C.cleanText('¶ And it came to pass'), 'And it came to pass');
  });
  test('simple punctuation: curly quotes, dashes and ellipsis become keyboard characters', () => {
    assert.equal(
      C.cleanText('\u201cLook\u2014the Lamb\u2019s\u2026\u201d \u2013 \u2018yes\u2019', true),
      '"Look-the Lamb\'s..." - \'yes\'',
    );
  });
  test('simple punctuation is on by default', () => {
    assert.equal(C.cleanText('\u201chi\u201d'), '"hi"');
  });
  test('keeps the original punctuation when simple punctuation is off', () => {
    assert.equal(C.cleanText('\u201cLook\u2014now\u201d', false), '\u201cLook\u2014now\u201d');
  });
});

describe('versesOf', () => {
  const jhn1 = fixture('BSB/JHN/1.json');

  test('returns only verse items, with reference details', () => {
    const verses = C.versesOf(jhn1);
    assert.equal(verses.length, 2);
    assert.deepEqual(
      { ...verses[0], raw: C.cleanText(verses[0].raw) },
      { book: 'JHN', bookName: 'John', chapter: 1, number: 1, raw: 'In the beginning was the Word.' },
    );
  });
  test('skips headings and line breaks', () => {
    const verses = C.versesOf(fixture('BSB/GEN/1.json'));
    assert.deepEqual(verses.map(v => v.number), [1]);
  });
  test('skips verses with no text', () => {
    const json = { book: { id: 'X', name: 'X' }, chapter: { number: 1, content: [
      { type: 'verse', number: 1, content: [{ noteId: 1 }] },
      { type: 'verse', number: 2, content: ['Real text.'] },
    ] } };
    assert.deepEqual(C.versesOf(json).map(v => v.number), [2]);
  });
  test('falls back to book.name when commonName is missing', () => {
    const json = { book: { id: 'X', name: 'Name' }, chapter: { number: 1, content: [{ type: 'verse', number: 1, content: ['a'] }] } };
    assert.equal(C.versesOf(json)[0].bookName, 'Name');
  });
});

describe('translations', () => {
  const list = fixture('available_translations.json').translations;

  test('sorts English first, then by English name', () => {
    assert.deepEqual(C.sortTranslations(list).map(t => t.id), ['BSB', 'TST', 'fra_tst']);
  });
  test('does not change the original list', () => {
    const before = list.map(t => t.id);
    C.sortTranslations(list);
    assert.deepEqual(list.map(t => t.id), before);
  });
  test('labels English translations without a language suffix', () => {
    assert.equal(C.translationLabel(list[2]), 'Berean Standard Bible (BSB)');
  });
  test('labels other languages with the language name', () => {
    assert.equal(C.translationLabel(list[0]), 'French Test (FRT) · French');
  });
  test('chooses the saved translation when it exists', () => {
    assert.equal(C.chooseTranslation(list, 'TST'), 'TST');
  });
  test('falls back to BSB, then to the first translation', () => {
    assert.equal(C.chooseTranslation(list, 'GONE'), 'BSB');
    assert.equal(C.chooseTranslation([{ id: 'A' }, { id: 'B' }], 'GONE'), 'A');
  });
});

describe('pickChapter', () => {
  const books = [
    { id: 'GEN', numberOfChapters: 2 },
    { id: 'EMPTY', numberOfChapters: 0 },
    { id: 'JHN', numberOfChapters: 3 },
  ];
  const fixed = v => () => v;

  test('rand 0 gives the first chapter of the first book', () => {
    const { book, chapter } = C.pickChapter(books, fixed(0));
    assert.deepEqual([book.id, chapter], ['GEN', 1]);
  });
  test('rand just under 1 gives the last chapter of the last book', () => {
    const { book, chapter } = C.pickChapter(books, fixed(0.9999));
    assert.deepEqual([book.id, chapter], ['JHN', 3]);
  });
  test('every chapter is equally likely (books weighted by chapter count)', () => {
    // 5 chapters in total: each fifth of [0,1) maps to one chapter, in order.
    const got = [0.1, 0.3, 0.5, 0.7, 0.9].map(r => {
      const { book, chapter } = C.pickChapter(books, fixed(r));
      return `${book.id} ${chapter}`;
    });
    assert.deepEqual(got, ['GEN 1', 'GEN 2', 'JHN 1', 'JHN 2', 'JHN 3']);
  });
  test('never picks a book with no chapters', () => {
    for (let r = 0; r < 1; r += 0.01) assert.notEqual(C.pickChapter(books, fixed(r)).book.id, 'EMPTY');
  });
  test('throws when there are no books', () => {
    assert.throws(() => C.pickChapter([]), /No books/);
  });
});

describe('pickIndex', () => {
  test('stays inside the list', () => {
    assert.equal(C.pickIndex(3, () => 0), 0);
    assert.equal(C.pickIndex(3, () => 0.9999), 2);
  });
});

describe('typing a round', () => {
  const type = (round, ...values) => values.reduce(C.applyInput, round);

  test('a new round is empty', () => {
    assert.deepEqual(C.newRound('abc'), { target: 'abc', typed: '', keystrokes: 0, mistakes: 0, done: false });
  });
  test('correct typing counts keystrokes with no mistakes', () => {
    const r = type(C.newRound('abc'), 'a', 'ab');
    assert.deepEqual([r.typed, r.keystrokes, r.mistakes, r.done], ['ab', 2, 0, false]);
  });
  test('finishes when the text matches exactly', () => {
    assert.equal(type(C.newRound('abc'), 'a', 'ab', 'abc').done, true);
  });
  test('capital letters must match (a wrong case is a mistake)', () => {
    const r = type(C.newRound('God'), 'g');
    assert.equal(r.mistakes, 1);
  });
  test('reaching the end finishes the verse, even with mistakes left in it', () => {
    const r = type(C.newRound('God'), 'g', 'go', 'god');
    assert.deepEqual([r.done, r.mistakes, C.correctCount(r.typed, r.target)], [true, 1, 2]);
  });
  test('not finished until the last character is typed', () => {
    assert.equal(type(C.newRound('abc'), 'a', 'ab').done, false);
  });
  test('a wrong character counts as a mistake', () => {
    const r = type(C.newRound('abc'), 'a', 'ax');
    assert.deepEqual([r.keystrokes, r.mistakes], [2, 1]);
  });
  test('a mistake still counts after Backspace fixes it', () => {
    const r = type(C.newRound('abc'), 'a', 'ax', 'a', 'ab', 'abc');
    assert.deepEqual([r.keystrokes, r.mistakes, r.done], [4, 1, true]);
  });
  test('Backspace alone is not a keystroke', () => {
    const r = type(C.newRound('abc'), 'a', 'ab', 'a');
    assert.equal(r.keystrokes, 2);
  });
  test('input past the end of the verse is ignored', () => {
    const r = type(C.newRound('ab'), 'abzzz');
    assert.deepEqual([r.typed, r.keystrokes, r.done], ['ab', 2, true]);
  });
  test('a finished round ignores further input', () => {
    const done = type(C.newRound('ab'), 'ab');
    assert.equal(C.applyInput(done, ''), done);
  });
  test('typing several characters at once (e.g. phone autocomplete) counts each one', () => {
    const r = type(C.newRound('hello'), 'hexlo');
    assert.deepEqual([r.keystrokes, r.mistakes], [5, 1]);
  });
  test('does not change the round it was given', () => {
    const start = C.newRound('abc');
    C.applyInput(start, 'a');
    assert.equal(start.typed, '');
  });
});

describe('charStates', () => {
  test('marks correct, wrong and not-yet-typed characters', () => {
    assert.deepEqual(C.charStates('aXc', 'abcd'), ['c', 'x', 'c', '']);
  });
  test('nothing typed means nothing marked', () => {
    assert.deepEqual(C.charStates('', 'ab'), ['', '']);
  });
});

describe('computeStats', () => {
  const round = (typed, target, keystrokes, mistakes) => ({ typed, target, keystrokes, mistakes });

  test('WPM is correct characters / 5 per minute', () => {
    // 50 correct characters in 12 seconds = 10 words in 0.2 min = 50 wpm
    const s = 'a'.repeat(50);
    assert.equal(C.computeStats(round(s, s, 50, 0), 12).wpm, 50);
  });
  test('wrong characters do not count toward WPM', () => {
    const r = round('a'.repeat(25) + 'x'.repeat(25), 'a'.repeat(50), 50, 25);
    assert.equal(C.computeStats(r, 12).wpm, 25);
  });
  test('WPM is 0 in the first half second', () => {
    assert.equal(C.computeStats(round('abc', 'abc', 3, 0), 0.3).wpm, 0);
  });
  test('accuracy is 100% before any typing', () => {
    assert.equal(C.computeStats(round('', 'abc', 0, 0), 0).acc, 100);
  });
  test('accuracy is (keystrokes - mistakes) / keystrokes, rounded', () => {
    assert.equal(C.computeStats(round('abc', 'abc', 3, 1), 5).acc, 67);
  });
  test('passes the elapsed seconds through', () => {
    assert.equal(C.computeStats(round('', 'a', 0, 0), 7.5).secs, 7.5);
  });
});

describe('tallies (adding up several verses, e.g. a chapter)', () => {
  const round = (typed, target, keystrokes, mistakes) => ({ typed, target, keystrokes, mistakes });

  test('a tally counts correct characters, keystrokes and mistakes', () => {
    assert.deepEqual(C.tally(round('aXc', 'abc', 4, 2)), { correct: 2, keystrokes: 4, mistakes: 2 });
  });
  test('an empty tally is all zeros', () => {
    assert.deepEqual(C.emptyTally(), { correct: 0, keystrokes: 0, mistakes: 0 });
  });
  test('tallies add together', () => {
    assert.deepEqual(
      C.addTally({ correct: 10, keystrokes: 12, mistakes: 2 }, { correct: 5, keystrokes: 5, mistakes: 0 }),
      { correct: 15, keystrokes: 17, mistakes: 2 },
    );
  });
  test('stats from a tally use the same formulas as a single verse', () => {
    // 100 correct characters in 30 seconds = 20 words in 0.5 min = 40 wpm; 100/125 = 80%
    assert.deepEqual(C.statsFromTally({ correct: 100, keystrokes: 125, mistakes: 25 }, 30), { wpm: 40, acc: 80, secs: 30 });
  });
  test('a chapter tally gives the overall WPM, not an average of the verses', () => {
    const v1 = C.tally(round('a'.repeat(50), 'a'.repeat(50), 50, 0));
    const v2 = C.tally(round('b'.repeat(25), 'b'.repeat(25), 25, 0));
    // 75 correct characters in 36 seconds = 15 words in 0.6 min = 25 wpm
    assert.equal(C.statsFromTally(C.addTally(v1, v2), 36).wpm, 25);
  });
});

describe('updateBest', () => {
  test('raises the best WPM and counts the verse', () => {
    assert.deepEqual(C.updateBest({ bestWpm: 40, versesDone: 2 }, 55), { bestWpm: 55, versesDone: 3 });
  });
  test('keeps a higher best WPM', () => {
    assert.deepEqual(C.updateBest({ bestWpm: 80, versesDone: 0 }, 55), { bestWpm: 80, versesDone: 1 });
  });
  test('works with nothing saved yet', () => {
    assert.deepEqual(C.updateBest({}, 30), { bestWpm: 30, versesDone: 1 });
  });
  test('a finished chapter counts all of its verses', () => {
    assert.deepEqual(C.updateBest({ bestWpm: 40, versesDone: 2 }, 35, 5), { bestWpm: 40, versesDone: 7 });
  });
});
