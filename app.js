// Scripture typing: page wiring (DOM, network, saved stats).
// The game rules live in core.js (window.ScriptureCore) so they can be unit-tested.
// API docs: https://bible.helloao.org/docs/
{
  const C = window.ScriptureCore;
  const $ = id => document.getElementById(id);

  // ---------- state ----------
  const state = {
    mode: 'random',          // 'random' | 'chapter'
    translation: 'BSB',
    books: [],               // [{ id, name, numberOfChapters, ... }]
    verse: null,             // { book, bookName, chapter, number, raw, text }
    chapterVerses: [],       // verses of the current chapter (chapter mode)
    chapterIndex: 0,
    nextChapterLink: null,
    round: null,             // see C.newRound
    // The clock. Random mode times one verse; chapter mode times the whole chapter.
    startedAt: 0,            // first keystroke (0 = not started)
    endedAt: 0,              // when the verse/chapter was finished (0 = still running)
    doneTally: C.emptyTally(), // verses already finished in this chapter
    doneCount: 0,
  };

  const cache = new Map();   // url -> parsed JSON

  async function getJSON(path) {
    const url = C.apiUrl(path);
    if (cache.has(url)) return cache.get(url);
    const res = await fetch(url);
    if (!res.ok) throw new Error(`Request failed (${res.status})`);
    const data = await res.json();
    cache.set(url, data);
    return data;
  }

  // ---------- saved progress (this browser only) ----------
  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem('st:' + k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem('st:' + k, JSON.stringify(v)); } catch {} },
  };
  function showBest() {
    $('bestWpm').textContent = store.get('bestWpm', 0);
    $('versesDone').textContent = store.get('versesDone', 0);
  }

  // ---------- loading ----------
  async function loadTranslations() {
    const data = await getJSON('/available_translations.json');
    const list = C.sortTranslations(data.translations);
    const sel = $('translation');
    sel.textContent = '';
    for (const t of list) {
      const o = document.createElement('option');
      o.value = t.id;
      o.textContent = C.translationLabel(t);
      sel.append(o);
    }
    sel.value = C.chooseTranslation(list, store.get('translation', 'BSB'));
    state.translation = sel.value;
  }

  async function loadBooks() {
    const data = await getJSON(`/${state.translation}/books.json`);
    state.books = data.books.filter(b => b.numberOfChapters > 0);
    const sel = $('book');
    const prev = sel.value;
    sel.textContent = '';
    for (const b of state.books) {
      const o = document.createElement('option');
      o.value = b.id;
      o.textContent = b.commonName || b.name;
      sel.append(o);
    }
    sel.value = state.books.some(b => b.id === prev) ? prev : (state.books.find(b => b.id === 'JHN') || state.books[0]).id;
    fillChapters();
  }

  function fillChapters() {
    const book = state.books.find(b => b.id === $('book').value);
    const sel = $('chapter');
    sel.textContent = '';
    for (let i = 1; i <= (book?.numberOfChapters || 0); i++) {
      const o = document.createElement('option');
      o.value = o.textContent = i;
      sel.append(o);
    }
  }

  async function randomVerse(tries = 0) {
    const { book, chapter } = C.pickChapter(state.books);
    const verses = C.versesOf(await getJSON(`/${state.translation}/${book.id}/${chapter}.json`));
    if (!verses.length) {
      if (tries >= 5) throw new Error('no verses found');
      return randomVerse(tries + 1);
    }
    return verses[C.pickIndex(verses.length)];
  }

  // Each load gets a number; a load that finishes after a newer one started is
  // ignored, so a slow response can't overwrite what the player chose since.
  let loadId = 0;
  const isStale = id => id !== loadId;

  async function loadChapter(link, id) {
    const data = await getJSON(link);
    if (isStale(id)) return false;
    state.chapterVerses = C.versesOf(data);
    state.chapterIndex = 0;
    state.nextChapterLink = data.nextChapterApiLink || null;
    $('book').value = data.book.id;
    fillChapters();
    $('chapter').value = data.chapter.number;
    return true;
  }

  async function nextVerse() {
    const id = setLoading();
    try {
      if (state.mode === 'random') {
        const verse = await randomVerse();
        if (!isStale(id)) startVerse(verse);
      } else {
        let newChapter = false;
        if (state.chapterIndex >= state.chapterVerses.length) {
          if (!state.nextChapterLink) { showMessage('You reached the end of this translation. Well done!'); return; }
          if (!await loadChapter(state.nextChapterLink, id)) return;
          newChapter = true;
        }
        // Skipping a verse inside a chapter keeps the chapter's clock running.
        startVerse(state.chapterVerses[state.chapterIndex], { keepClock: !newChapter });
      }
    } catch (e) {
      if (!isStale(id)) showMessage(`Could not load a verse: ${e.message}. Check your connection and press Skip to try again.`, true);
    }
  }

  async function startChapterFromPickers() {
    const id = setLoading();
    try {
      if (await loadChapter(`/${state.translation}/${$('book').value}/${$('chapter').value}.json`, id)) {
        startVerse(state.chapterVerses[0]);
      }
    } catch (e) {
      if (!isStale(id)) showMessage(`Could not load that chapter: ${e.message}.`, true);
    }
  }

  // ---------- the round ----------
  // keepClock: carry on timing (the next verse of a chapter); otherwise start fresh.
  function startVerse(v, { keepClock = false } = {}) {
    state.verse = { ...v, text: C.cleanText(v.raw, $('easyPunct').checked) };
    state.round = C.newRound(state.verse.text);
    if (!keepClock) {
      state.startedAt = 0;
      state.doneTally = C.emptyTally();
      state.doneCount = 0;
    }
    state.endedAt = 0;

    const total = state.mode === 'chapter' ? ` · verse ${state.chapterIndex + 1} of ${state.chapterVerses.length}` : '';
    $('ref').textContent = `${v.bookName} ${v.chapter}:${v.number} · ${state.translation}${total}`;
    $('ref').classList.remove('err');

    const box = $('text');
    box.textContent = '';
    for (const ch of state.verse.text) {
      const s = document.createElement('span');
      s.textContent = ch;
      box.append(s);
    }
    $('typer').value = '';
    $('done').hidden = true;
    $('hint').textContent = 'Click the verse and start typing.';
    paint();
    updateStats();
    focusTyper();
  }

  function paint() {
    const spans = $('text').children;
    const { typed, target } = state.round;
    const states = C.charStates(typed, target);
    for (let i = 0; i < spans.length; i++) {
      let cls = states[i];
      if (cls === 'x' && target[i] === ' ') cls += ' sp';
      if (i === typed.length) cls += ' cur';
      spans[i].className = cls.trim();
    }
  }

  // Time stops at endedAt, so the results stay exactly as they were at the finish.
  function elapsed() {
    if (!state.startedAt) return 0;
    return ((state.endedAt || performance.now()) - state.startedAt) / 1000;
  }
  // Stats so far: finished verses of this chapter (if any) plus the current verse.
  function numbers() {
    const total = state.round ? C.addTally(state.doneTally, C.tally(state.round)) : state.doneTally;
    return C.statsFromTally(total, elapsed());
  }

  function updateStats() {
    const { secs, wpm, acc } = numbers();
    $('wpm').textContent = wpm;
    $('acc').textContent = acc + '%';
    $('time').textContent = Math.floor(secs) + 's';
  }
  setInterval(() => { if (state.startedAt && !state.endedAt) updateStats(); }, 250);

  function onInput() {
    if (!state.round || state.round.done) return;
    const before = state.round.typed.length;
    state.round = C.applyInput(state.round, $('typer').value);
    if (!state.startedAt && state.round.typed.length > before) state.startedAt = performance.now();
    $('typer').value = state.round.typed;
    paint();
    updateStats();
    if (!state.round.done) return;

    const lastOfChapter = state.chapterIndex + 1 >= state.chapterVerses.length;
    if (state.mode === 'chapter' && !lastOfChapter) {
      // Bank this verse and go straight on; the chapter clock keeps running.
      state.doneTally = C.addTally(state.doneTally, C.tally(state.round));
      state.doneCount++;
      state.chapterIndex++;
      startVerse(state.chapterVerses[state.chapterIndex], { keepClock: true });
    } else {
      finish();
    }
  }

  // End of a verse (random mode) or of a chapter (chapter mode): stop the clock
  // and show the results, which then stay fixed.
  function finish() {
    state.endedAt = performance.now();
    const { secs, wpm, acc } = numbers();
    updateStats();
    const v = state.verse;
    const chapter = state.mode === 'chapter';
    $('rTitle').textContent = chapter ? `${v.bookName} ${v.chapter} complete` : `${v.bookName} ${v.chapter}:${v.number} complete`;
    $('rWpm').textContent = wpm;
    $('rAcc').textContent = acc + '%';
    $('rTime').textContent = secs.toFixed(1) + 's';
    $('next').textContent = chapter ? 'Next chapter ↵' : 'Next verse ↵';
    $('done').hidden = false;
    $('next').focus();

    const verses = chapter ? state.doneCount + 1 : 1;
    const best = C.updateBest({ bestWpm: store.get('bestWpm', 0), versesDone: store.get('versesDone', 0) }, wpm, verses);
    store.set('bestWpm', best.bestWpm);
    store.set('versesDone', best.versesDone);
    showBest();
  }

  function advance() {
    if (state.mode === 'chapter') state.chapterIndex++;
    nextVerse();
  }

  // Esc / Restart. Random mode: the verse again. Chapter mode: the current verse
  // again with the chapter clock still running, or, once the chapter is finished,
  // the whole chapter again.
  function restart() {
    if (!state.verse) return;
    if (state.mode !== 'chapter') return startVerse(state.verse);
    if (state.endedAt) return startChapterFromPickers();
    startVerse(state.verse, { keepClock: true });
  }

  // ---------- UI helpers ----------
  function setLoading() {
    state.round = null;
    $('ref').textContent = 'Loading…';
    $('ref').classList.remove('err');
    $('text').textContent = '';
    $('done').hidden = true;
    return ++loadId;
  }
  function showMessage(msg, isErr) {
    $('ref').textContent = msg;
    $('ref').classList.toggle('err', !!isErr);
    $('text').textContent = '';
  }
  function focusTyper() { $('typer').focus({ preventScroll: true }); }

  function setMode(mode) {
    state.mode = mode;
    document.body.classList.toggle('chapter-mode', mode === 'chapter');
    $('modeRandom').classList.toggle('on', mode === 'random');
    $('modeChapter').classList.toggle('on', mode === 'chapter');
    $('modeRandom').setAttribute('aria-selected', mode === 'random');
    $('modeChapter').setAttribute('aria-selected', mode === 'chapter');
    store.set('mode', mode);
    mode === 'chapter' ? startChapterFromPickers() : nextVerse();
  }

  // ---------- events ----------
  $('typer').addEventListener('input', onInput);
  $('typer').addEventListener('paste', e => e.preventDefault());
  $('typer').addEventListener('focus', () => $('board').classList.add('focused'));
  $('typer').addEventListener('blur', () => $('board').classList.remove('focused'));
  $('board').addEventListener('click', e => { if (!e.target.closest('button')) focusTyper(); });

  $('next').addEventListener('click', advance);
  $('restart').addEventListener('click', restart);
  $('skip').addEventListener('click', advance);
  $('modeRandom').addEventListener('click', () => setMode('random'));
  $('modeChapter').addEventListener('click', () => setMode('chapter'));

  $('translation').addEventListener('change', async e => {
    state.translation = e.target.value;
    store.set('translation', state.translation);
    const id = setLoading();
    try { await loadBooks(); } catch (err) { if (!isStale(id)) showMessage(`Could not load books: ${err.message}.`, true); return; }
    if (isStale(id)) return;
    state.mode === 'chapter' ? startChapterFromPickers() : nextVerse();
  });
  $('book').addEventListener('change', () => { fillChapters(); startChapterFromPickers(); });
  $('chapter').addEventListener('change', startChapterFromPickers);
  $('easyPunct').addEventListener('change', e => { store.set('easyPunct', e.target.checked); restart(); });

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape') { e.preventDefault(); restart(); }
    else if (e.key === 'Enter' && state.round?.done) { e.preventDefault(); advance(); }
  });

  // ---------- boot ----------
  (async () => {
    showBest();
    $('easyPunct').checked = store.get('easyPunct', true);
    try {
      await loadTranslations();
      await loadBooks();
    } catch (e) {
      showMessage(`Could not reach the Bible API: ${e.message}. Check your connection and reload.`, true);
      return;
    }
    setMode(store.get('mode', 'random'));
  })();
}
