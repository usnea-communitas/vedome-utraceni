// Every feature explains itself at the first encounter (fa-guide.jsx): one explanation per
// screen, put away for good, all of them again under More. Run: npm run test:e2e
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

const guide = (page, id) => page.locator(`[data-guide="${id}"]`);
const move = (page, box, v) => box.locator('.fa-range').fill(String(v));

test('the first look at the Overview explains the vessels, once', async () => {
  const { page, done } = await open();
  await guide(page, 'nadoby').waitFor();
  assert.equal(await page.locator('.fa-guide').count(), 1, 'one explanation at a time');
  // made-up numbers can be moved, the person's own stay as they are
  const own = await stored(page, 'fa.expenses');
  await move(page, guide(page, 'nadoby'), 30);
  assert.match(await guide(page, 'nadoby').locator('.fa-try > p').innerText(), /přes plán/);
  assert.deepEqual(await stored(page, 'fa.expenses'), own);
  await clean(page, 'overview with an explanation');
  await guide(page, 'nadoby').getByRole('button', { name: 'Rozumím' }).click();
  await guide(page, 'nadoby').waitFor({ state: 'detached' });
  assert.equal(await page.locator('.fa-guide').count(), 0, 'closing one does not open the next');
  await until(page, 'fa.seen', "v.join() === 'nadoby'");
  // the next visit has the next one: the regular payments
  await tab(page, 5); await tab(page, 0);
  await guide(page, 'platby').waitFor();
  assert.equal(await page.locator('.fa-guide').count(), 1);
  await done();
});

test('goals, the plan, the Reflection and both sheets explain themselves; an expense is not held up', async () => {
  const { page, done } = await open({}, 360);
  await tab(page, 1); await guide(page, 'plan').waitFor(); await clean(page, 'plan');
  await page.locator('.fa-plan-pour').click();
  await guide(page, 'prelevani').waitFor(); await clean(page, 'pouring');
  assert.equal(await guide(page, 'prelevani').locator('.fa-try').count(), 0, 'the real vessels stand right below');
  await page.keyboard.press('Escape'); await page.locator('.fa-sheet').waitFor({ state: 'detached' });
  await tab(page, 2); await guide(page, 'strom').waitFor();
  await move(page, guide(page, 'strom'), 100);
  assert.match(await guide(page, 'strom').locator('.fa-try > p').innerText(), /kvete/);
  await clean(page, 'goals');
  await tab(page, 4); await guide(page, 'letokruhy').waitFor();
  await move(page, guide(page, 'letokruhy'), 12);
  assert.equal(await guide(page, 'letokruhy').locator('.fa-ring').count(), 12);
  await clean(page, 'reflection');
  await tab(page, 0);
  await page.locator('.fa-fab').click();
  await guide(page, 'zapis').waitFor();
  const [save, help] = await Promise.all([page.locator('.fa-sheet .fa-cta-solid').boundingBox(), guide(page, 'zapis').boundingBox()]);
  assert.ok(help.y > save.y, 'the explanation stands below the button');
  await done();
});

test('More keeps every explanation', async () => {
  const { page, done } = await open({ 'fa.seen': ['nadoby', 'platby'] });
  await tab(page, 5);
  await page.getByText('Jak to funguje', { exact: true }).click();
  const heads = page.locator('.fa-guide-list h3 button');
  assert.equal(await heads.count(), await page.evaluate(() => FA_GUIDE.length));
  for (let i = 0; i < await heads.count(); i += 1) {
    if (i) await heads.nth(i).click();
    assert.equal(await page.locator('.fa-guide-list .fa-guide').count(), 1);
    await clean(page, 'explanation ' + i);
  }
  await done();
});
