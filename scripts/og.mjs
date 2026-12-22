// The share pictures, og.jpg (English) and og-cs.jpg (Czech, for /cs/): the app's own
// glass vessels in the wood, photographed from the app, with the title beside them.
// Run after changing their look or the wording: npm run compile && node scripts/og.mjs
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { dirname, extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.webp': 'image/webp', '.woff2': 'font/woff2' };
const TEXT = {
  en: { file: 'og.jpg', title: 'Mindful<br>Spending', other: 'Vědomé utrácení', line: 'A calm 50/30/20 money plan.<br>Your data stays in your browser.' },
  cs: { file: 'og-cs.jpg', title: 'Vědomé<br>utrácení', other: 'Mindful Spending', line: 'Klidný plán peněz 50/30/20.<br>Tvoje data zůstávají v prohlížeči.' },
};
const STYLE = `
  .fa-column { display: none !important; }
  .fa-stage3d { left: 0 !important; right: auto !important; width: 720px; padding: 0 0 0 44px !important; }
  .fa-glass[data-wide="true"] { width: 664px !important; }
  .fa-scene-shade { background: linear-gradient(90deg, rgba(18,26,12,.1) 45%, rgba(18,26,12,.62) 72%) !important; }
  .og { position: absolute; left: 748px; top: 150px; color: #F7F1E1; text-shadow: 0 2px 24px rgba(10,16,4,.6); }
  .og h1 { margin: 0; font: 500 82px/82px 'Newsreader Heading', serif; letter-spacing: -.01em; }
  .og i { display: block; margin: 16px 0 26px; font: italic 500 35px/40px 'Newsreader', serif; color: #EFD9A0; }
  .og p { margin: 0; font: 500 24px/36px 'Hanken Grotesk', sans-serif; }`;

const server = createServer(async (req, res) => {
  const path = normalize(decodeURIComponent(new URL(req.url, 'http://x').pathname)).replace(/^[\\/]+/, '') || 'index.html';
  try { const body = await readFile(join(root, path)); res.writeHead(200, { 'Content-Type': TYPES[extname(path)] || 'application/octet-stream' }); res.end(body); }
  catch { res.writeHead(404); res.end(); }
});
await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM_PATH || undefined, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
for (const [lang, t] of Object.entries(TEXT)) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 630 }, reducedMotion: 'reduce' });
  await page.addInitScript(() => { window.FA_3D_ANYWAY = true; });
  await page.goto(`http://127.0.0.1:${server.address().port}/?lang=${lang}`);
  await page.addStyleTag({ content: STYLE });
  await page.evaluate(t => {
    const box = document.createElement('div');
    box.className = 'og'; box.innerHTML = `<h1>${t.title}</h1><i>${t.other}</i><p>${t.line}</p>`;
    document.querySelector('.fa-root').append(box);
  }, t);
  await page.waitForFunction(() => document.querySelector('.fa-scene-img[data-ready="true"]') && FA3D.state === 'ready');
  await page.evaluate(() => document.fonts.ready);
  await page.waitForTimeout(900);
  await page.evaluate(() => FA3D.refresh());
  await page.waitForFunction(() => !FA3D.raf && [...FA3D.views].every(v => v.drawn && !v.dirty));
  await page.screenshot({ path: join(root, t.file), type: 'jpeg', quality: 90 });
  await page.close();
  console.log(t.file + ' written');
}
await browser.close();
server.close();
