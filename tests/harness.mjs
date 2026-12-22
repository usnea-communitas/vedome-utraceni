// tests/harness.mjs — loads the .jsx sources into a Node vm context, the same
// way scripts/compile.mjs joins them for the browser, with small stand-ins for
// React, localStorage and window. Unit tests then call the app's own functions.
import { transformSync } from 'esbuild';
import { readFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

export const root = join(dirname(fileURLToPath(import.meta.url)), '..');

// compile order, without the device frame, the Tweaks panel and the app shell (which mounts React)
const SOURCES = [
  'fa-storage.jsx', 'fa-core.jsx', 'fa-i18n.jsx', 'fa-scene.jsx', 'fa-3d.jsx', 'fa-ui.jsx', 'fa-tree.jsx', 'fa-glass.jsx',
  'fa-invest.jsx', 'fa-prehled.jsx', 'fa-add.jsx', 'fa-screens.jsx', 'fa-plan.jsx', 'fa-store.jsx',
  'fa-onboard.jsx', 'fa-settings.jsx', 'fa-month.jsx', 'fa-flow.jsx', 'fa-guide.jsx', 'fa-workshop.jsx',
];

function memoryStorage(initial = {}) {
  const m = new Map(Object.entries(initial));
  return {
    getItem: k => (m.has(k) ? m.get(k) : null),
    setItem: (k, v) => { m.set(k, String(v)); },
    removeItem: k => { m.delete(k); },
    clear: () => m.clear(),
    key: i => [...m.keys()][i] ?? null,
    get length() { return m.size; },
  };
}

const ReactStub = {
  createElement: () => null, Fragment: 'Fragment', Component: class {},
  useState: v => [typeof v === 'function' ? v() : v, () => {}],
  useEffect: () => {}, useRef: v => ({ current: v ?? null }), useMemo: f => f(), useCallback: f => f, useId: () => 'id',
};

let code;
function compiled() {
  if (!code) {
    const joined = SOURCES.map(f => `// ── ${f} ──\n` + readFileSync(join(root, f), 'utf8')).join('\n;\n');
    code = transformSync(joined, { loader: 'jsx', jsx: 'transform', jsxFactory: 'React.createElement', jsxFragment: 'React.Fragment', target: 'es2019' }).code;
  }
  return code;
}

// a fresh app context; `storage` seeds localStorage (values are stored as given),
// `search` is the query of the address the app opens with (e.g. '?workshop=1')
export function loadApp(storage = {}, { search } = {}) {
  // Web Crypto and the text codecs, as a browser has them (backups with a password)
  const context = { React: ReactStub, localStorage: memoryStorage(storage), navigator: {}, console, Intl, Date, Math, JSON, crypto: globalThis.crypto, TextEncoder, TextDecoder, btoa, atob };
  if (search != null) {
    context.location = { search, pathname: '/', hash: '' };
    context.history = { state: null, replaceState() {} };
    context.URLSearchParams = URLSearchParams;
  }
  context.window = context;
  vm.createContext(context);
  vm.runInContext(compiled(), context, { filename: 'app.js' });
  return context;
}

// evaluate an expression inside the app context (reaches top-level const/let such as S)
export const inApp = (app, expr) => vm.runInContext(expr, app);

// values created in the vm belong to another realm; compare them as plain JSON
export const plain = v => JSON.parse(JSON.stringify(v));

// The browser engine of the end-to-end tests: Chromium by default, WebKit (the
// engine of Safari) or Firefox with BROWSER=webkit or BROWSER=firefox (S-17).
// Firefox has no mobile emulation, so its pages drop isMobile and keep the rest.
export const ENGINE = process.env.BROWSER || 'chromium';
export async function launchBrowser(chromiumArgs = []) {
  const playwright = await import('playwright');
  // CHROMIUM_PATH: a Chromium already on the machine, where Playwright's own cannot be downloaded
  const executablePath = ENGINE === 'chromium' ? process.env.CHROMIUM_PATH : undefined;
  const browser = await playwright[ENGINE].launch({ ...(executablePath && { executablePath }), ...(ENGINE === 'chromium' && { args: chromiumArgs }) });
  if (ENGINE === 'firefox') {
    const newContext = browser.newContext.bind(browser);
    browser.newContext = ({ isMobile, ...options } = {}) => newContext(options);
  }
  return browser;
}
// a test that rests on something an engine (or its emulation in Playwright) lacks:
// skipped there, with the reason, and run everywhere else
export const skipIn = (engines, reason) => (engines.includes(ENGINE) ? { skip: `${ENGINE}: ${reason}` } : {});

// Someone on the third day of a new month with seven months behind them: six of them
// closed, the last one waiting; payments, wishes and a goal one deposit from the top.
// The clock of the page has to be set to `now`.
export const TURN = { now: '2027-01-03T10:00:00', month: '2027-01', before: '2026-12' };
export function atTheTurn(more = {}) {
  const key = n => { const d = new Date(2027, 0 - n, 1); return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0'); };
  const items = {
    nutne: [{ name: 'Nájem', amount: 13500, recurring: true }, { name: 'Energie', amount: 2200, recurring: true }, { name: 'Jídlo', amount: 4200, recurring: true }],
    budouci: [{ name: 'Nouzová rezerva', amount: 4000, recurring: true }, { name: 'ETF', amount: 2600, recurring: true }],
    radost: [{ name: 'Kultura', amount: 3000, recurring: true }, { name: 'Restaurace', amount: 4500, recurring: true }],
  };
  const expenses = [], reflexe = {};
  let ts = 1;
  const add = (n, name, amount, cat, day) => expenses.push({ name, amount, cat, ts: ts++, day: `${key(n)}-${day}` });
  for (let n = 7; n; n -= 1) { add(n, 'Nájem', 13500, 'nutne', '02'); add(n, 'Nákup potravin', 2000 + n * 100, 'nutne', '09'); add(n, 'Restaurace', 900, 'radost', '12'); }
  add(1, 'Lyže', 7800, 'radost', '20');
  add(0, 'Nákup potravin', 890, 'nutne', '02');
  for (let n = 7; n > 1; n -= 1) reflexe[key(n)] = { answers: Object.fromEntries([0, 1, 2, 3].map(i => [i, { s: n % 4, sel: n % 4 }])), closed: `${key(n - 1)}-02`, note: 'Lístky na koncert kupovat s předstihem.' };
  return {
    'fa.profile': { name: 'Jana', income: 38000, created: new Date(2026, 5, 1).getTime() },
    'fa.plans': { [key(7)]: { income: [{ name: 'Hlavní příjem', amount: 38000, recurring: true }], items } },
    'fa.expenses': expenses, 'fa.reflexe': reflexe,
    'fa.deposits': [1, 2, 3, 4, 5, 6, 7].map(n => ({ goal: 1, amount: n * 700, day: `${key(n)}-04`, ts: 900 + n })),
    'fa.goals': [{ id: 1, name: 'Nouzová rezerva', target: 115500, saved: 19600, kind: 'rezerva', icon: 'vault', accent: 'sage' }, { id: 2, name: 'Dovolená u moře', target: 48000, saved: 47000, kind: 'zazitek', icon: 'mountain', accent: 'honey' }],
    'fa.wishes': [{ id: 5, name: 'Sluchátka', amount: 2490, cat: 'radost', day: '2027-01-02' }, { id: 6, name: 'Lampa', amount: 890, cat: 'radost', day: '2027-01-03' }],
    'fa.backup.last': '2027-01-01T08:00:00.000Z', 'fa.lang': 'cs', ...more,
  };
}
