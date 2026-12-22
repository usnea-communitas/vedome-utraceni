// The 3D views (fa-3d.jsx) and their flat stand-ins: both show the same month. Browsers
// on CI have no graphics card, so the 3D runs in software (FA_3D_ANYWAY) and only as
// still pictures (reduced motion); without that switch the app itself falls back.
// Where an engine has no WebGL 2 at all, the 3D tests expect the flat stand-in; a shader
// the engine refuses is a failure everywhere.
import { test, before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { ENGINE, launchBrowser } from '../harness.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.webp': 'image/webp', '.png': 'image/png', '.svg': 'image/svg+xml', '.woff2': 'font/woff2', '.webmanifest': 'application/manifest+json' };
let server, browser, base;

before(async () => {
  server = createServer(async (req, res) => {
    let path = decodeURIComponent(new URL(req.url, 'http://localhost').pathname);
    if (path.endsWith('/')) path += 'index.html';
    try {
      const body = await readFile(join(root, normalize(path)));
      res.writeHead(200, { 'Content-Type': TYPES[extname(path)] || 'application/octet-stream' }); res.end(body);
    } catch { res.writeHead(404); res.end(); }
  });
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  base = `http://127.0.0.1:${server.address().port}/`;
  browser = await launchBrowser(['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist']);
});
after(async () => { await browser?.close(); server?.close(); });

const now = new Date();
const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
const DATA = {
  'fa.profile': { name: 'Klára', income: 40000, created: Date.now() },
  'fa.plans': { [month]: { income: [{ name: 'Práce', amount: 40000, recurring: true }], items: {
    nutne: [{ name: 'Nájem', amount: 20000, recurring: true }], budouci: [{ name: 'Rezerva', amount: 8000, recurring: true }], radost: [{ name: 'Kultura', amount: 10000 }] } } },
  'fa.expenses': [{ name: 'Nájem', amount: 15000, cat: 'nutne', ts: 1, day: month + '-01' }],
  'fa.goals': [{ id: 1, name: 'Rezerva', target: 1000, saved: 250, icon: 'vault', accent: 'sage' }, { id: 2, name: 'Kolo', target: 1000, saved: 1000, icon: 'mountain', accent: 'honey' }],
  'fa.backup.last': now.toISOString(), 'fa.lang': 'en',
};
async function open({ anyway, viewport = { width: 390, height: 844 } }) {
  const context = await browser.newContext({ viewport, reducedMotion: 'reduce' });
  await context.addInitScript(([data, anyway, engine]) => {
    window.FA_3D_ANYWAY = anyway;
    // Chromium tells that it draws in software; the others do not say, so they get no WebGL 2
    if (!anyway && engine !== 'chromium') {
      const get = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (type, ...rest) { return type === 'webgl2' ? null : get.call(this, type, ...rest); };
    }
    for (const [k, v] of Object.entries(data)) localStorage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  }, [DATA, anyway, ENGINE]);
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  page.on('console', m => m.type() === 'error' && errors.push(m.text()));
  await page.goto(base);
  await page.locator('.fa-plan-actual').waitFor();
  return { context, page, errors };
}
/* global FA3D, FA_GLASS, faGlassLayout, faMonthGlass */
// → true once the 3D stands still; false where the engine has no WebGL 2 (never in Chromium)
const settled = async page => {
  await page.waitForFunction(() => ['ready', 'off'].includes(FA3D.state), null, { timeout: 60000 });
  const [state, fault] = await page.evaluate(() => [FA3D.state, FA3D.fault || null]);
  assert.equal(fault, null, 'the shaders compile');
  if (state === 'off' && ENGINE !== 'chromium') return false;
  await page.waitForFunction(() => FA3D.state === 'ready' && !FA3D.raf && [...FA3D.views].some(v => v.drawn) && [...FA3D.views].every(v => !v.visible || !v.dirty), null, { timeout: 60000 });
  return true;
};

test('the vessels keep the proportions of the plan, the liquid the share that is left', async () => {
  const { context, page, errors } = await open({ anyway: true });
  const drawn = await settled(page);
  const parts = await page.evaluate(() => { const p = faMonthGlass(); return faGlassLayout(p).map((l, i) => ({ key: l.key, hw: l.hw, level: p[i].level })); });
  const by = Object.fromEntries(parts.map(p => [p.key, p]));
  assert.ok(Math.abs(by.nutne.hw / by.radost.hw - 2) < 1e-9, 'twice the money, twice the width');
  assert.ok(Math.abs(by.free.hw / by.nutne.hw - 0.1) < 1e-9);
  assert.deepEqual([by.nutne.level, by.radost.level, by.budouci.level], [0.25, 1, 0]);

  if (!drawn) { assert.equal(await page.locator('.fa-hero3d .fa-flat-vessel').count(), 4); await context.close(); return; }
  // and so does the picture: the joy vessel is full, the needs vessel is green only at its foot
  // (read beside the face, which stands in the middle)
  const seen = await page.evaluate(() => {
    const c = document.querySelector('.fa-hero3d .fa-glass-view canvas'), g = c.getContext('2d'), p = faGlassLayout(faMonthGlass());
    const at = (key, level) => { const l = p.find(x => x.key === key), u = c.width / FA_GLASS.world; const d = g.getImageData(Math.round((l.x - 0.7 * l.hw + 2) * u), Math.round(c.height - (FA_GLASS.floor + FA_GLASS.bottom + level * (FA_GLASS.full - FA_GLASS.bottom)) * u), 1, 1).data; return [...d]; };
    return { low: at('nutne', 0.1), high: at('nutne', 0.6), joy: at('radost', 0.6) };
  });
  assert.ok(seen.low[1] > seen.low[0] * 1.2 && seen.low[1] > seen.low[2] * 1.2, `green at the foot: ${seen.low}`);
  assert.ok(seen.joy[0] > seen.joy[1] * 1.2, `violet high up: ${seen.joy}`);
  assert.ok(Math.abs(seen.high[1] - seen.high[0]) < 40, `clear glass above the green: ${seen.high}`);
  assert.deepEqual(errors, []);
  await context.close();
});

test('the goals stand as trees and a tap on one opens its card', async () => {
  const { context, page, errors } = await open({ anyway: true });
  const drawn = await settled(page);
  await page.locator('.fa-tab').nth(2).click();
  await (drawn ? page.getByRole('button', { name: 'Kolo: 100 %' }) : page.locator('.fa-goal-head[data-goal="2"]')).click();
  await page.locator('.fa-goal-head[data-goal="2"][aria-expanded="true"]').waitFor();
  assert.equal(await page.locator(drawn ? '.fa-sprout canvas' : '.fa-sprout svg').count(), 2);
  assert.deepEqual(errors, []);
  await context.close();
});

test('without a graphics card the same month is drawn flat, and a tap still lists its expenses', async () => {
  const { context, page, errors } = await open({ anyway: false });
  await page.locator('.fa-hero3d .fa-glass-flat').waitFor();
  const flat = await page.locator('.fa-hero3d .fa-flat-vessel').evaluateAll(els => els.map(e => e.querySelector('i').style.height));
  assert.deepEqual(flat, ['25%', '100%', '0%', '0%']);
  await page.getByRole('button', { name: /^Need: / }).click();
  await page.getByRole('dialog').waitFor();
  assert.equal(await page.locator('.fa-chipbtn[aria-pressed="true"]').innerText(), 'Need');
  assert.deepEqual(errors, []);
  await context.close();
});

test('a wide window shows the month large beside the app, and hides it behind the lock', async () => {
  const { context, page } = await open({ anyway: false, viewport: { width: 1366, height: 768 } });
  await page.locator('#fa-stage3d .fa-glass').waitFor();
  assert.equal(await page.locator('.fa-column .fa-hero3d').count(), 0);
  const [stage, app] = await Promise.all(['#fa-stage3d .fa-glass', '.fa-column'].map(s => page.locator(s).boundingBox()));
  assert.ok(stage.x >= 0 && stage.x + stage.width <= app.x, 'they do not overlap');
  await page.evaluate(() => localStorage.setItem('fa.security', JSON.stringify({ mode: 'pin', pin: '1357' })));
  await page.reload();
  await page.locator('.fa-lock').waitFor();
  assert.equal(await page.locator('#fa-stage3d .fa-glass').count(), 0, 'no money beside the lock');
  await context.close();
});
