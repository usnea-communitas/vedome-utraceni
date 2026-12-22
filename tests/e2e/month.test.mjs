// The turn of the month and what moves money inside it (3.1.0): closing a month,
// payments, pouring, wishes, the search and a goal reached. The clock stands at the
// third day of a new month. Run: npm run test:e2e
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import http from 'node:http';
import { once } from 'node:events';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { extname, join, normalize } from 'node:path';
import { launchBrowser, root, atTheTurn, TURN } from '../harness.mjs';

const axePath = createRequire(import.meta.url).resolve('axe-core/axe.min.js');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.webp': 'image/webp', '.woff2': 'font/woff2' };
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

async function open(more = {}, width = 390) {
  const context = await browser.newContext({ viewport: { width, height: 844 }, isMobile: true, hasTouch: true, reducedMotion: 'reduce', bypassCSP: true });
  const problems = [];
  await context.route(url => !url.href.startsWith(base), r => { problems.push('external request: ' + r.request().url()); return r.abort(); });
  await context.addInitScript(s => {
    if (sessionStorage.getItem('seeded')) return;
    for (const [k, v] of Object.entries(s)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
    sessionStorage.setItem('seeded', '1');
  }, atTheTurn(more));
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  page.on('pageerror', e => problems.push('pageerror: ' + e.message));
  page.on('console', m => { if (m.type() === 'error') problems.push('console: ' + m.text()); });
  await page.clock.setFixedTime(new Date(TURN.now));
  await page.goto(base);
  await page.locator('.fa-fab').waitFor();
  const done = async () => { assert.deepEqual(problems, []); await context.close(); };
  return { page, done };
}
const stored = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem(k)), key);
const tab = (page, i) => page.locator('.fa-nav .fa-tab').nth(i).click();
// waits until the store says so: a tap is written down in the next render
const until = (page, key, test, arg) => page.waitForFunction(([k, t, a]) => new Function('v', 'a', 'return ' + t)(JSON.parse(localStorage.getItem(k)), a), [key, test, arg]);

async function clean(page, where) {
  if (!(await page.evaluate(() => !!window.axe))) await page.addScriptTag({ path: axePath });
  const found = await page.evaluate(async () => (await window.axe.run(document, { runOnly: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'] })).violations.flatMap(v => v.nodes.map(n => v.id + ' ' + n.target.join(' '))));
  assert.deepEqual(found, [], where);
  const over = await page.evaluate(() => { const w = document.documentElement.clientWidth; return [...document.querySelectorAll('.fa-screen *, .fa-sheet *, .fa-toast')].filter(e => !e.closest('svg') && e.getBoundingClientRect().width && e.getBoundingClientRect().right > w + 0.5).map(e => e.className || e.tagName); });
  assert.deepEqual(over, [], where + ' fits');
  const levels = await page.evaluate(() => [...document.querySelectorAll('.fa-screen :is(h1,h2,h3,h4)')].map(h => +h.tagName[1]));
  assert.equal(levels.filter(l => l === 1).length, 1, where + ': one h1');
  levels.forEach((l, i) => assert.ok(!i || l <= levels[i - 1] + 1, `${where}: headings ${levels}`));
}

for (const theme of ['lesní', 'kouzelnický']) {
  test(`a month is closed from the Overview: answers, a note, a ring (${theme})`, async () => {
    const { page, done } = await open({ 'fa.theme': theme }, 360);
    await clean(page, 'overview');
    await page.locator('.fa-turn .fa-cta').click();
    // the Reflection of December, with the note written in November
    await page.locator('.fa-letter').waitFor();
    assert.match(await page.locator('.fa-letter').innerText(), /Lístky na koncert/);
    assert.equal(await page.locator('.fa-ring:not(.fa-try .fa-ring)').count(), 6);
    for (let i = 0; i < 4; i += 1) {
      const head = page.locator('#fa-quiz-' + i);
      await page.waitForFunction(n => document.getElementById('fa-quiz-' + n).getAttribute('aria-expanded') === 'true', i);
      assert.equal(await page.locator('.fa-quiz-opts').count(), 1, 'one question at a time');
      await page.locator('.fa-quiz-opt').nth(2).click();
      await page.waitForFunction(n => document.getElementById('fa-quiz-' + n).getAttribute('aria-expanded') === 'false', i);
      assert.equal(await head.locator('em').count(), 1, 'the answer stays to be read');
    }
    await page.locator('#fa-close-note').fill('Lyže plánovat už v říjnu.');
    await page.locator('.fa-close > .fa-cta').click();
    await page.locator('.fa-close-done').waitFor();
    const month = (await stored(page, 'fa.reflexe'))[TURN.before];
    assert.deepEqual([month.closed, month.note, Object.keys(month.answers).length], ['2027-01-03', 'Lyže plánovat už v říjnu.', 4]);
    assert.equal(await page.locator('.fa-ring:not(.fa-try .fa-ring)').count(), 7);
    await clean(page, 'reflection, closed');
    // the Overview brings the note instead of the invitation; put away, it stays away
    await tab(page, 0);
    assert.equal(await page.locator('.fa-turn').count(), 0);
    assert.match(await page.locator('.fa-letter').innerText(), /Lyže plánovat/);
    await page.locator('.fa-letter-x').click();
    await page.reload();
    await page.locator('.fa-fab').waitFor();
    assert.equal(await page.locator('.fa-letter').count(), 0);
    await done();
  });
}

test('a payment of the plan is written down with one tap, and Undo takes it back', async () => {
  const { page, done } = await open();
  const rows = page.locator('.fa-pay');
  assert.equal(await rows.count(), 4);
  const before = (await stored(page, 'fa.expenses')).length;
  await rows.first().getByRole('button').click();
  await until(page, 'fa.expenses', 'v.length === a', before + 1);
  assert.deepEqual((({ name, amount, cat, day }) => [name, amount, cat, day])((await stored(page, 'fa.expenses')).find(e => e.day === '2027-01-03')), ['Nájem', 13500, 'nutne', '2027-01-03']);
  assert.equal(await rows.count(), 3);
  await page.locator('.fa-toast button').click();
  await until(page, 'fa.expenses', 'v.length === a', before);
  assert.equal(await rows.count(), 4);
  // savings with the name of a goal go into the goal
  await page.getByRole('button', { name: /Zapsat platbu: Nouzová rezerva/ }).click();
  await until(page, 'fa.goals', 'v[0].saved === 23600');
  assert.equal((await stored(page, 'fa.expenses')).length, before);
  await done();
});

test('money pours from one vessel to another, for this month only', async () => {
  const { page, done } = await open({}, 360);
  await tab(page, 1);
  await page.getByRole('button', { name: 'Přelít mezi nádobami' }).click();
  await clean(page, 'pour sheet');
  const rows = page.locator('.fa-pour-row');
  await rows.nth(0).getByRole('button', { name: 'Radost' }).click();
  await rows.nth(1).getByRole('button', { name: 'Potřebné' }).click();
  await page.locator('.fa-pour-amount .fa-input').fill('1 200');
  await page.locator('.fa-sheet .fa-cta').click();
  await until(page, 'fa.plans', "!!v['2027-01']");
  const items = (await stored(page, 'fa.plans'))[TURN.month].items;
  assert.deepEqual([items.nutne.at(-1).amount, items.radost.at(-1).amount], [-1200, 1200]);
  await page.locator('.fa-toast button').click();
  await until(page, 'fa.plans', "!v['2027-01'] || !v['2027-01'].items.radost.some(x => x.pour)");
  await done();
});

test('a new expense: today by default, no name needed, straight into a goal, or onto the shelf', async () => {
  const { page, done } = await open({}, 360);
  await page.locator('.fa-fab').click();
  // the sheet is filled in just after it opens
  await page.waitForFunction(() => document.querySelector('.fa-date')?.value === '2027-01-03');
  await page.locator('.fa-amount').fill('120');
  await page.locator('.fa-catpick button').nth(1).click();
  await page.locator('.fa-sheet .fa-cta').click();
  await until(page, 'fa.expenses', 'v.some(e => e.amount === 120)');
  // "Future me" offers the goals that are not full yet
  await page.locator('.fa-fab').click();
  await page.locator('.fa-amount').fill('400');
  await page.locator('.fa-catpick button').nth(2).click();
  await page.locator('.fa-sheet').getByRole('button', { name: 'Dovolená u moře' }).click();
  await clean(page, 'add sheet with goals');
  await page.locator('.fa-sheet .fa-cta').click();
  await until(page, 'fa.goals', 'v[1].saved === 47400');
  // something that may wait until tomorrow
  await page.locator('.fa-fab').click();
  await page.locator('.fa-amount').fill('990');
  await page.locator('.fa-sheet input.fa-field[type=text]').fill('Termoska');
  await page.locator('.fa-catpick button').nth(1).click();
  await page.getByRole('button', { name: 'Ještě to nemám, rozmyslím si to' }).click();
  await until(page, 'fa.wishes', 'v.length === 3');
  assert.ok(!(await stored(page, 'fa.expenses')).some(e => e.amount === 990), 'a wish is not an expense');
  await page.getByRole('button', { name: 'Nechat být: Sluchátka' }).click();
  await until(page, 'fa.wishes', "v.find(w => w.id === 5).gone === '2027-01-03'");
  assert.match(await page.locator('.fa-wish-sum').innerText(), /2\s490/);
  await done();
});

test('the search looks through every month and keeps its words after a change', async () => {
  const { page, done } = await open();
  await page.locator('.fa-exp-all').click();
  await page.locator('.fa-find').fill('lyze');
  assert.equal(await page.locator('.fa-exp-day .fa-exp-row').count(), 1);
  await page.locator('.fa-exp-day .fa-exp-edit').click();
  await page.waitForFunction(() => /^7\s?800$/.test(document.querySelector('.fa-amount')?.value || ''));
  await page.keyboard.press('Escape');
  await page.locator('.fa-exp-day').first().waitFor();
  assert.equal(await page.locator('.fa-find').inputValue(), 'lyze');
  await done();
});

test('the deposit that fills a goal gets its moment, and the tree moves to the grove and back', async () => {
  const { page, done } = await open({}, 360);
  await tab(page, 2);
  await page.locator('.fa-goal-head').nth(1).click();
  await page.locator('.fa-goal-money input').fill('1000');
  await page.locator('.fa-goal-money').getByRole('button', { name: 'Vložit' }).click();
  await page.locator('.fa-reached').waitFor();
  await clean(page, 'goal reached');
  await page.locator('.fa-reached .fa-cta').click();
  await until(page, 'fa.goals', "v[1].done === '2027-01-03'");
  assert.equal(await page.locator('.fa-goal-head').count(), 1);
  await clean(page, 'goals with a grove');
  await page.getByRole('button', { name: 'Vrátit mezi cíle: Dovolená u moře' }).click();
  await until(page, 'fa.goals', '!v[1].done');
  assert.equal(await page.locator('.fa-goal-head').count(), 2);
  await done();
});

test('the add button steps aside on the way down and returns on the way up', async () => {
  const { page, done } = await open();
  const away = v => page.waitForFunction(a => document.querySelector('.fa-fab').dataset.away === a, v);
  const scroll = y => page.evaluate(t => { document.querySelector('.fa-scroll').scrollTop = t; }, y);
  await scroll(400); await away('true');
  await scroll(300); await away('false');
  await scroll(600); await away('true');
  await scroll(99999); await away('false');
  await done();
});
