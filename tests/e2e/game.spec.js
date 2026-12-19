// Browser tests: play the real page against the fake API in tests/fixtures/api.
// These are a small set of checks on the main paths through the game. The detailed
// rules (scoring, punctuation, mistakes) are covered by the unit tests.
// Run: npm run test:e2e
const { test, expect } = require('@playwright/test');
const { openGame, verseText, typeText } = require('./helpers');

const GEN_1_1 = 'In the beginning God created the heavens and the earth.';

test('shows a random verse with its reference', async ({ page }) => {
  await openGame(page);
  await expect(page.locator('#ref')).toHaveText('Genesis 1:1 · BSB');
  expect(await verseText(page)).toBe(GEN_1_1);
});

test('shows a clear error when the API is down', async ({ page }) => {
  await openGame(page, { fail: () => true });
  await expect(page.locator('#ref')).toContainText('Could not reach the Bible API');
  await expect(page.locator('#ref')).toHaveClass(/err/);
});

test('marks correct and wrong letters and lowers accuracy on a mistake', async ({ page }) => {
  await openGame(page);
  await typeText(page, 'Ix');
  const spans = page.locator('#text span');
  await expect(spans.nth(0)).toHaveClass('c');
  await expect(spans.nth(1)).toHaveClass('x');
  await expect(spans.nth(2)).toHaveClass('cur');
  await expect(page.locator('#acc')).toHaveText('50%');
});

test('finishing a verse shows results, and Enter goes to the next verse', async ({ page }) => {
  await openGame(page);
  await typeText(page, GEN_1_1);
  await expect(page.locator('#done')).toBeVisible();
  await expect(page.locator('#rTitle')).toHaveText('Genesis 1:1 complete');
  await expect(page.locator('#rAcc')).toHaveText('100%');
  await page.keyboard.press('Enter');
  await expect(page.locator('#done')).toBeHidden();
  await expect(page.locator('#typer')).toHaveValue('');
});

test('the timer stops at the end of a verse, even with a mistake left in it', async ({ page }) => {
  await openGame(page);
  // Type the whole verse with one wrong letter and no correction.
  await typeText(page, 'Ix' + GEN_1_1.slice(2), { delay: 15 });
  await expect(page.locator('#done')).toBeVisible();
  await expect(page.locator('#rAcc')).not.toHaveText('100%');
  const wpm = await page.locator('#wpm').textContent();
  const time = await page.locator('#rTime').textContent();
  expect(Number(wpm)).toBeGreaterThan(0);
  await page.waitForTimeout(1500); // the WPM used to sink while the clock kept running
  await expect(page.locator('#wpm')).toHaveText(wpm);
  await expect(page.locator('#rWpm')).toHaveText(wpm);
  await expect(page.locator('#rTime')).toHaveText(time);
});

test('counts verses typed and saves the best WPM across reloads', async ({ page }) => {
  await openGame(page);
  await expect(page.locator('#versesDone')).toHaveText('0');
  await typeText(page, GEN_1_1, { delay: 20 }); // about 1 second
  await expect(page.locator('#versesDone')).toHaveText('1');
  const best = Number(await page.locator('#bestWpm').textContent());
  expect(best).toBeGreaterThan(0);

  await page.reload();
  await expect(page.locator('#versesDone')).toHaveText('1');
  await expect(page.locator('#bestWpm')).toHaveText(String(best));
});

test('chapter mode goes verse by verse, into the next chapter, then to the end', async ({ page }) => {
  await openGame(page);
  await page.click('#modeChapter');
  await expect(page.locator('#ref')).toHaveText('John 1:1 · BSB · verse 1 of 2');
  await page.click('#skip');
  await expect(page.locator('#ref')).toContainText('verse 2 of 2');
  await page.click('#skip');
  await expect(page.locator('#ref')).toHaveText('John 2:1 · BSB · verse 1 of 1');
  await expect(page.locator('#chapter')).toHaveValue('2');
  await page.click('#skip');
  await expect(page.locator('#ref')).toContainText('end of this translation');
});

test('chapter mode times the whole chapter and shows results only at the end', async ({ page }) => {
  await openGame(page);
  await page.click('#modeChapter');
  await expect(page.locator('#ref')).toContainText('verse 1 of 2');

  // Verse 1: no results card, straight on to verse 2, and the clock keeps running.
  await typeText(page, await verseText(page), { delay: 15 });
  await expect(page.locator('#ref')).toContainText('verse 2 of 2');
  await expect(page.locator('#done')).toBeHidden();
  await page.waitForTimeout(1100);
  expect(Number(await page.locator('#time').textContent().then(t => parseInt(t)))).toBeGreaterThanOrEqual(1);

  // Verse 2 (last): the chapter results appear and stay put.
  await typeText(page, await verseText(page), { delay: 15 });
  await expect(page.locator('#done')).toBeVisible();
  await expect(page.locator('#rTitle')).toHaveText('John 1 complete');
  await expect(page.locator('#rAcc')).toHaveText('100%');
  await expect(page.locator('#next')).toHaveText('Next chapter ↵');
  await expect(page.locator('#versesDone')).toHaveText('2');
  const wpm = await page.locator('#rWpm').textContent();
  const secs = parseFloat(await page.locator('#rTime').textContent());
  expect(secs).toBeGreaterThan(1.5); // the time covers both verses, not just the last one
  await page.waitForTimeout(1500);
  await expect(page.locator('#rWpm')).toHaveText(wpm);
  await expect(page.locator('#wpm')).toHaveText(wpm);

  await page.keyboard.press('Enter');
  await expect(page.locator('#ref')).toHaveText('John 2:1 · BSB · verse 1 of 1');
  await expect(page.locator('#time')).toHaveText('0s');
});

// Regression test for a real bug: switching to chapter mode and quickly picking
// another book let the first chapter finish loading last and replace the choice.
test('a slow chapter load does not overwrite a newer choice', async ({ page }) => {
  await openGame(page);
  // Make John 1 slow, then pick Genesis while it is still loading.
  await page.route('https://bible.helloao.org/api/BSB/JHN/1.json', async route => {
    await new Promise(r => setTimeout(r, 800));
    await route.fallback();
  });
  await page.click('#modeChapter');
  await page.selectOption('#book', 'GEN');
  await expect(page.locator('#ref')).toHaveText('Genesis 1:1 · BSB · verse 1 of 1');
  await page.waitForTimeout(1000); // let the slow John 1 response arrive
  await expect(page.locator('#ref')).toHaveText('Genesis 1:1 · BSB · verse 1 of 1');
  await expect(page.locator('#book')).toHaveValue('GEN');
});

test('changing translation loads its verses and is remembered', async ({ page }) => {
  await openGame(page);
  await page.selectOption('#translation', 'TST');
  await expect(page.locator('#ref')).toHaveText('John 1:1 · TST');
  expect(await verseText(page)).toBe('Test verse one.');

  await page.reload();
  await expect(page.locator('#translation')).toHaveValue('TST');
});
