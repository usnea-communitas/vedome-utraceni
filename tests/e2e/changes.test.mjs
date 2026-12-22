// Changing what is already there (2.2.0): expenses, goals, months, the shortcut and
// a month that turns while the app is open. Run: npm run test:e2e
// (first time on a machine: npx playwright install chromium)
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path';
import { launchBrowser } from '../harness.mjs';
import { root } from '../harness.mjs';

const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.mp4': 'video/mp4' };
let server, base, browser;

before(async () => {
  server = http.createServer(async (req, res) => {
    const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
    try {
      const body = await readFile(join(root, path || 'index.html'));
      res.writeHead(200, { 'Content-Type': TYPES[extname(path || 'index.html')] || 'application/octet-stream' });
      res.end(body);
    } catch { res.writeHead(404); res.end(); }
  }).listen(0, '127.0.0.1');
  await once(server, 'listening');
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await launchBrowser();
});
after(async () => { await browser?.close(); server?.close(); });

// a phone-sized page; any request outside the test server is a problem (fonts are stored with the app)
async function phone(width = 390) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce' });
  const problems = [];
  await context.route(url => !url.href.startsWith(base), r => { problems.push('external request: ' + r.request().url()); return r.abort(); });
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  return { context, page, problems };
}
// today in the browser's own calendar (the app counts this month's expenses)
const today = () => { const d = new Date(); return [d.getFullYear(), d.getMonth() + 1, d.getDate()].map(n => String(n).padStart(2, '0')).join('-'); };
const money = (lang, n) => new Intl.NumberFormat(lang, { maximumFractionDigits: 0 }).format(n) + ' Kč';

const monthsAgo = n => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() - n); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
const seed = (page, more = {}) => page.addInitScript(s => {
  if (sessionStorage.getItem('seeded')) return;
  for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  sessionStorage.setItem('seeded', '1');
}, {
  'fa.profile': { name: 'Jana', income: 30000, created: Date.now() },
  'fa.plans': { [monthsAgo(2)]: { income: [{ name: 'Hlavní příjem', amount: 30000, recurring: true }], items: { nutne: [{ name: 'Nájem', amount: 15000, recurring: true }], budouci: [{ name: 'Spoření', amount: 6000, recurring: true }], radost: [{ name: 'Kino', amount: 9000, recurring: true }] } } },
  'fa.expenses': ['Káva', 'Kino', 'Kniha', 'Oběd', 'Večeře'].map((name, i) => ({ name, amount: 100, cat: i < 2 ? 'nutne' : 'radost', ts: i + 1, day: today() })).concat([{ name: 'Loni', amount: 700, cat: 'nutne', ts: 9, day: monthsAgo(1) + '-03' }]),
  'fa.goals': [{ id: 1, name: 'Nouzová rezerva', target: 48000, saved: 5000, icon: 'shield', accent: 'moss', kind: 'rezerva' }],
  'fa.lang': 'en', ...more,
});
const stored = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);

test('every expense of the month is listed, filtered and can be changed, with Undo and the focus back', async () => {
  const { context, page, problems } = await phone(360);
  await seed(page);
  await page.goto(base);
  await page.locator('.fa-exp-all').focus();
  await page.keyboard.press('Enter');
  const rows = page.locator('.fa-exp-day .fa-exp-row');
  assert.equal(await rows.count(), 5);                        // this month only
  await page.locator('.fa-sheet .fa-chipbtn').nth(1).click(); // Need
  assert.equal(await rows.count(), 2);
  assert.ok((await page.locator('.fa-exp-total').innerText()).includes(money('en', 200)));
  await page.locator('.fa-exp-day .fa-exp-edit').first().click();
  // the sheet is filled in just after it opens
  await page.waitForFunction(() => document.querySelector('.fa-amount')?.value === '100');
  await page.locator('.fa-amount').fill('250');
  await page.locator('.fa-sheet .fa-cta').click();
  await page.locator('.fa-exp-day').first().waitFor();        // back in the list
  const changed = (await stored(page, 'fa.expenses')).filter(e => e.amount === 250);
  assert.deepEqual(changed.map(e => [e.name, e.ts]), [['Kino', 2]], 'the same record, its stored name kept');
  await page.locator('.fa-toast button').click();
  assert.equal((await stored(page, 'fa.expenses')).filter(e => e.amount === 250).length, 0);
  await page.keyboard.press('Escape');
  await page.waitForFunction(() => document.activeElement.classList.contains('fa-exp-all'));
  assert.deepEqual(problems, []);
  await context.close();
});

test('the new expense shows what is left of the plan, and what would be left after it', async () => {
  const { context, page, problems } = await phone();
  await seed(page);
  await page.goto(base);
  await page.locator('.fa-fab').click();
  const left = page.locator('.fa-catpick .fa-cat-left');
  assert.deepEqual(await left.allInnerTexts(), [`${money('en', 14800)} left`, `${money('en', 8700)} left`, `${money('en', 6000)} left`]);
  await page.locator('.fa-amount').fill('700');
  assert.equal(await left.nth(1).innerText(), `leaves ${money('en', 8000)}`);
  await page.locator('.fa-amount').fill('9000');
  assert.equal(await left.nth(1).innerText(), `${money('en', 300)} over`);
  assert.deepEqual(problems, []);
  await context.close();
});

test('a goal can be changed, and money taken out of it, with Undo', async () => {
  const { context, page, problems } = await phone(360);
  await seed(page);
  await page.goto(base);
  await page.locator('.fa-nav .fa-tab').nth(2).click();
  await page.locator('.fa-goal-head').click();
  const goal = async () => (await stored(page, 'fa.goals'))[0];
  const withdraw = page.getByRole('button', { name: 'Withdraw' });
  await page.locator('.fa-goal-money input').fill('6000');
  await withdraw.click({ force: true });
  assert.equal((await goal()).saved, 5000, 'not more than it holds');
  await page.locator('.fa-goal-money input').fill('2000');
  await withdraw.click();
  assert.equal((await goal()).saved, 3000);
  await page.locator('.fa-toast button').click();
  assert.equal((await goal()).saved, 5000);
  assert.deepEqual(await stored(page, 'fa.deposits'), []);
  if (!await page.locator('.fa-goal-more').count()) await page.locator('.fa-goal-head').click();
  await page.locator('.fa-goal-more button').first().click();
  await page.locator('.fa-goal-edit input').nth(1).fill('50 000');
  await page.keyboard.press('Enter');
  assert.deepEqual([(await goal()).name, (await goal()).target], ['Nouzová rezerva', 50000], 'the name keeps following the language');
  assert.deepEqual(problems, []);
  await context.close();
});

test('the reflection moves between months, from the picker and the chart', async () => {
  const { context, page, problems } = await phone();
  await seed(page);
  await page.goto(base);
  await page.locator('.fa-nav .fa-tab').nth(4).click();
  const columns = page.locator('.fa-month-col');
  assert.equal(await columns.count(), 2);
  await page.locator('.fa-quiz-opt').first().click();
  assert.equal(await page.locator('.fa-quiz-opt[aria-pressed="true"]').count(), 1);
  await columns.first().click();
  await page.waitForFunction(() => document.querySelector('.fa-month-col').getAttribute('aria-pressed') === 'true');
  assert.equal(await page.locator('.fa-quiz-opt[aria-pressed="true"]').count(), 0);
  assert.ok((await page.locator('.fa-months-legend').innerText()).includes(money('en', 700)));
  assert.deepEqual(Object.keys(await stored(page, 'fa.reflexe')), [monthsAgo(0)], 'looking stores nothing');
  assert.deepEqual(problems, []);
  await context.close();
});

test('?add=1 opens a new expense once, after the PIN if there is one', async () => {
  const { context, page, problems } = await phone();
  await seed(page, { 'fa.security': { mode: 'pin', pin: '1357' } });
  await page.goto(base + '?add=1');
  await page.locator('.fa-lock').waitFor();
  assert.equal(await page.locator('.fa-sheet').count(), 0);
  await page.keyboard.type('1357');
  await page.locator('.fa-amount').waitFor();
  assert.equal(new URL(page.url()).search, '');
  await page.keyboard.press('Escape');
  await page.locator('.fa-sheet').waitFor({ state: 'detached' });
  assert.deepEqual(problems, []);
  await context.close();
});

test('an app left open over the end of a month moves on to the new one', async () => {
  const { context, page, problems } = await phone();
  await page.clock.install({ time: new Date(2026, 10, 30, 22, 0) });
  await seed(page, { 'fa.expenses': [] });
  await page.goto(base);
  await page.locator('.fa-fab').waitFor();
  await page.clock.setSystemTime(new Date(2026, 11, 1, 8, 0));
  await page.locator('.fa-fab').click();
  await page.clock.runFor(500);
  assert.equal(await page.locator('.fa-date').inputValue(), '2026-12-01');
  assert.match(await page.locator('.fa-pill-btn').innerText(), /December 2026/);
  assert.deepEqual(problems, []);
  await context.close();
});
