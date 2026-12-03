// probe: how often WebKit draws a frame after the app loads (rAF intervals), alone and with N pages at once
import http from 'node:http'; import { once } from 'node:events'; import { readFile } from 'node:fs/promises';
import { extname, join, normalize } from 'node:path'; import { root, launchBrowser } from '../tests/harness.mjs';
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.png': 'image/png', '.svg': 'image/svg+xml', '.mp4': 'video/mp4', '.woff2': 'font/woff2' };
const server = http.createServer(async (req, res) => { const p = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^([/\\])+/, '');
  try { const b = await readFile(join(root, p || 'index.html')); res.writeHead(200, { 'Content-Type': TYPES[extname(p || 'index.html')] || 'application/octet-stream' }); res.end(b); } catch { res.writeHead(404); res.end(); } }).listen(0, '127.0.0.1');
await once(server, 'listening'); const base = `http://127.0.0.1:${server.address().port}/`;
const browser = await launchBrowser();
const DAY = 864e5; const m = new Date(); const tm = m.getFullYear() + '-' + String(m.getMonth() + 1).padStart(2, '0');
const person = { 'fa.profile': JSON.stringify({ name: 'Ema', income: 30000, created: Date.now() - 3 * DAY }), 'fa.plans': JSON.stringify({ [tm]: { income: [{ name: 'H', amount: 30000, recurring: true }], items: { nutne: [{ name: 'N', amount: 12000, recurring: true }], budouci: [], radost: [] } } }), 'fa.expenses': '[]', 'fa.goals': '[]', 'fa.lang': 'en' };
async function probe(tag, opts) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 844 }, isMobile: true, hasTouch: true, ...opts });
  await ctx.addInitScript(s => { for (const [k, v] of Object.entries(s)) localStorage.setItem(k, v);
    window.__f = []; const t = () => { window.__f.push(performance.now()); requestAnimationFrame(t); }; requestAnimationFrame(t); }, person);
  const page = await ctx.newPage(); const t0 = Date.now(); await page.goto(base);
  const loadMs = Date.now() - t0; await page.waitForTimeout(6000);
  const f = await page.evaluate(() => window.__f);
  const gaps = f.slice(1).map((x, i) => x - f[i]); const max = Math.max(...gaps);
  const big = gaps.map((g, i) => [Math.round(f[i]), Math.round(g)]).filter(([, g]) => g > 250);
  console.log(`${tag}: load ${loadMs} ms, frames ${f.length} in 6 s, longest gap ${Math.round(max)} ms, gaps>250ms at ${JSON.stringify(big)}`);
  await ctx.close();
}
for (const rm of ['reduce', 'no-preference']) {
  await probe(`alone, ${rm}`, { reducedMotion: rm });
  await Promise.all([1, 2, 3, 4].map(i => probe(`4 at once #${i}, ${rm}`, { reducedMotion: rm })));
}
await browser.close(); server.close();
