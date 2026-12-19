// Shared helpers for the browser tests.
const fs = require('fs');
const path = require('path');
const { expect } = require('@playwright/test');

const FIXTURES = path.join(__dirname, '../fixtures/api');

// Answer every request to bible.helloao.org from tests/fixtures/api.
// /api/BSB/JHN/1.json -> tests/fixtures/api/BSB/JHN/1.json; anything else is a 404.
// Pass `fail` (a function of the path) to simulate errors.
async function mockApi(page, { fail } = {}) {
  const calls = [];
  await page.route('https://bible.helloao.org/**', route => {
    const apiPath = new URL(route.request().url()).pathname.replace(/^\/api\//, '');
    calls.push(apiPath);
    if (fail && fail(apiPath)) return route.fulfill({ status: 500, body: 'Server error' });
    const file = path.join(FIXTURES, apiPath);
    if (!file.startsWith(FIXTURES) || !fs.existsSync(file)) return route.fulfill({ status: 404, body: 'Not found' });
    return route.fulfill({
      status: 200,
      contentType: 'application/json',
      headers: { 'Access-Control-Allow-Origin': '*' },
      body: fs.readFileSync(file, 'utf8'),
    });
  });
  return calls;
}

// Make Math.random always return `value`, so "random" picks are predictable.
// With the fixtures, 0 always picks Genesis 1:1.
async function fixRandom(page, value = 0) {
  await page.addInitScript(v => { Math.random = () => v; }, value);
}

// Open the game with the fake API and wait for a verse.
async function openGame(page, opts = {}) {
  const calls = await mockApi(page, opts);
  await fixRandom(page, opts.random ?? 0);
  await page.goto('/');
  if (!opts.fail) await expect(page.locator('#text span').first()).toBeVisible();
  return calls;
}

// The verse text exactly as shown on the board.
async function verseText(page) {
  return page.locator('#text').evaluate(el => el.textContent);
}

// Type into the game. Uses the hidden input, the same way a keyboard does.
// Pass { delay } (ms per key) to type at a human speed; the game reports
// 0 WPM for anything finished in under half a second.
async function typeText(page, text, { delay = 0 } = {}) {
  await page.locator('#typer').focus();
  await page.keyboard.type(text, { delay });
}

module.exports = { mockApi, fixRandom, openGame, verseText, typeText };
