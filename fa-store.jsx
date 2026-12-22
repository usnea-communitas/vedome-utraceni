// fa-store.jsx — persistent user-data layer ("real data" mode).
// While no profile exists, the app shows onboarding; once a profile is saved,
// faHydrate() rewrites the shared APP model from the user's stores each render.
// A profile with {demo:true} keeps the authored demo data (used for design
// preview via Tweaks). All keys live in this browser's localStorage, read and
// written through faStorage (fa-storage.jsx, which keeps a workshop apart);
// there is no server, account or sync by design.

// earlier versions stored the seeded income name translated ("Main income")
faRegisterDataNames(['Hlavní příjem']);

// fa.plan.income and fa.plan.items are the plan before monthly plans (version 1);
// they stay listed so old backups restore, and faMigratePlan() converts them.
// fa.plan.v1 is the copy of that old plan kept by the conversion.
const FA_STORE_KEYS = [
  'fa.profile', 'fa.plans', 'fa.plan.income', 'fa.plan.items', 'fa.expenses', 'fa.deposits',
  'fa.goals', 'fa.yearGoals.custom', 'fa.reflexe', 'fa.ratios', 'fa.month',
  'fa.security', 'fa.reminders', 'fa.plan.v1', 'fa.backup.last', 'fa.backup.reminder', 'fa.wishes', 'fa.seen',
];

function faLoad(key, fallback) {
  try { const v = JSON.parse(faStorage.get(key)); return v == null ? fallback : v; }
  catch (e) { return fallback; }
}
function faSave(key, val) { try { faStorage.set(key, JSON.stringify(val)); } catch (e) {} }

// ── monthly plans: fa.plans = { 'YYYY-MM': { income: [item], items: { nutne, budouci, radost } } }
// A month gets its own entry when its plan is set or changed. A month without
// one follows the latest earlier entry, minus that entry's one-off items
// (recurring: false), so a plan carries over until it is changed; a month
// before the first entry follows the first entry the same way. Expenses and
// goal deposits never change the plan: they show how much of it is used.
const FA_CATS = ['nutne', 'budouci', 'radost'];
const faList = v => (Array.isArray(v) ? v : []);
const faCopyItems = list => faList(list).map(x => ({ ...x }));
const faRecurringOnly = list => faList(list).filter(x => x && x.recurring !== false).map(x => ({ ...x }));
function faEmptyPlan() { return { income: [], items: { nutne: [], budouci: [], radost: [] } }; }

function faLoadPlans() {
  const p = faLoad('fa.plans', {});
  return p && typeof p === 'object' && !Array.isArray(p) ? p : {};
}
const faPlanMonths = plans => Object.keys(plans).filter(k => /^\d{4}-\d{2}$/.test(k)).sort();

// the plan that applies in a month: { income, items, from, own }
function faPlanFor(month, plans) {
  plans = plans || faLoadPlans();
  const keys = faPlanMonths(plans);
  if (!keys.length) return { ...faEmptyPlan(), from: null, own: false };
  const own = !!plans[month];
  const earlier = keys.filter(k => k <= month);
  const from = own ? month : earlier.length ? earlier[earlier.length - 1] : keys[0];
  const src = plans[from] || {};
  const take = own ? faCopyItems : faRecurringOnly;
  const items = src.items || {};
  return { income: take(src.income), items: { nutne: take(items.nutne), budouci: take(items.budouci), radost: take(items.radost) }, from, own };
}

// stores a changed plan as the month's own entry
function faSetPlanFor(month, plan) {
  const plans = faLoadPlans();
  const items = plan.items || {};
  plans[month] = { income: faCopyItems(plan.income), items: { nutne: faCopyItems(items.nutne), budouci: faCopyItems(items.budouci), radost: faCopyItems(items.radost) } };
  faSave('fa.plans', plans);
}

// ── the plan in one tap: the month's income split by the user's ratios ──
// One recurring item per part, kept whole until it is broken down in Plan.
// Rounding goes to "Need", so the three parts add up to the income exactly.
const FA_WHOLE_PART = 'Zatím vcelku';
faRegisterDataNames([FA_WHOLE_PART]);
const faRatioText = r => r.nutne + ' / ' + r.radost + ' / ' + r.budouci;
const faPlanIncome = plan => faList(plan.income).reduce((s, x) => s + (+x.amount || 0), 0);

// the income split by the ratios, in whole crowns; when the ratios add up to
// 100 %, rounding goes to "Need", so the parts add up to the income exactly
function faSplitIncome(income, ratios) {
  const r = ratios || { nutne: 50, budouci: 20, radost: 30 };
  const part = k => Math.round(income * (+r[k] || 0) / 100);
  const budouci = part('budouci'), radost = part('radost');
  const whole = (+r.nutne || 0) + (+r.budouci || 0) + (+r.radost || 0) === 100;
  return { nutne: whole ? income - budouci - radost : part('nutne'), budouci, radost };
}

function faDefaultPlanItems(income, ratios) {
  const parts = faSplitIncome(income, ratios);
  const item = amount => (amount > 0 ? [{ name: FA_WHOLE_PART, amount, recurring: true }] : []);
  return { nutne: item(parts.nutne), budouci: item(parts.budouci), radost: item(parts.radost) };
}

// Naming a piece of a part that is still in one lump takes it out of the lump, so that
// writing the rent down does not make the plan any bigger.
function faAddToPart(list, item) {
  const lump = list.find(x => faDataLabel(x.name) === L(FA_WHOLE_PART) && !x.pour);
  const rest = lump ? Math.max(0, lump.amount - item.amount) : 0;
  return list.filter(x => x !== lump).concat([item], rest ? [{ ...lump, amount: rest }] : []); // what is left of it stays last
}

// offered while the month's plan has an income and no item yet (not in the demo)
function faCanUseDefaultPlan(month) {
  const profile = loadFaProfile();
  if (!profile || profile.demo) return false;
  const plan = faPlanFor(month);
  return faPlanIncome(plan) > 0 && FA_CATS.every(k => !plan.items[k].length);
}

// writes the split into the month's plan; returns what Undo puts back
function faApplyDefaultPlan(month, ratios) {
  let before = null;
  try { before = faStorage.get('fa.plans'); } catch (e) {}
  const plan = faPlanFor(month);
  faSetPlanFor(month, { income: plan.income, items: faDefaultPlanItems(faPlanIncome(plan), ratios) });
  return before;
}
function faRestorePlans(before) {
  try {
    if (before == null) faStorage.remove('fa.plans');
    else faStorage.set('fa.plans', before);
  } catch (e) {}
}

// ── goal deposits, dated, so they count towards "Future me" in their month ──
function loadFaDeposits() { return faList(faLoad('fa.deposits', [])); }
// money taken back out of a goal is a deposit below zero; returns the entry for Undo
function faAddDeposit(goal, amount, day) {
  if (!Number.isFinite(amount) || amount === 0) return null;
  const entry = { goal, amount, day, ts: Date.now() };
  faSave('fa.deposits', loadFaDeposits().concat([entry]));
  return entry;
}
// moves money in a goal and dates it: more than the goal holds cannot leave it
function faMoveGoalMoney(id, amount, day) {
  const goal = loadFaGoals().find(g => g.id === id);
  if (!goal) return null;
  const saved = Math.max(0, +goal.saved || 0);
  const entry = faAddDeposit(id, Math.max(amount, -saved), day);
  if (entry) saveFaGoals(loadFaGoals().map(g => (g.id === id ? { ...g, saved: saved + entry.amount } : g)));
  return entry;
}
// whether a deposit just made is the one that filled the goal
function faJustReached(id, entry) {
  const g = loadFaGoals().find(x => x.id === id);
  return !!g && !g.done && entry.amount > 0 && +g.target > 0 && g.saved >= g.target && g.saved - entry.amount < g.target;
}
// Undo: takes exactly that entry back, whatever happened to the goal since
function faUndoGoalMoney(entry) {
  const list = loadFaDeposits();
  const i = list.findIndex(d => d && d.ts === entry.ts && d.goal === entry.goal && d.amount === entry.amount);
  if (i < 0) return;
  faSave('fa.deposits', list.filter((_, k) => k !== i));
  saveFaGoals(loadFaGoals().map(g => (g.id === entry.goal ? { ...g, saved: Math.max(0, (+g.saved || 0) - entry.amount) } : g)));
}
function faDepositsIn(month) { return loadFaDeposits().filter(d => d && String(d.day).slice(0, 7) === month); }

// ── months next to each other ───────────────────────────────────────────
function faAddMonths(key, n) {
  const p = faMonthParts(key);
  return faMonthKey(new Date(p.y, p.m - 1 + n, 1));
}

// When a goal could be reached at the pace kept so far: the average of up to
// three months (this one only once something was put in), counted from the
// first deposit. One month is not a pace yet, so it says nothing (null).
function faGoalPace(goal, deposits, current) {
  const missing = (+goal.target || 0) - (+goal.saved || 0);
  if (!(missing > 0)) return null;
  const own = faList(deposits).filter(d => d && d.goal === goal.id && +d.amount && String(d.day).slice(0, 7) <= current);
  const months = new Set(own.map(d => String(d.day).slice(0, 7)));
  if (months.size < 2) return null;
  const last = months.has(current) ? current : faAddMonths(current, -1);
  const first = [...months].sort()[0];
  let sum = 0, n = 0;
  for (let k = last; k >= first && n < 3; k = faAddMonths(k, -1), n += 1) {
    sum += own.reduce((s, d) => s + (String(d.day).slice(0, 7) === k ? +d.amount : 0), 0);
  }
  const monthly = n ? Math.round(sum / n) : 0;
  if (!(monthly > 0)) return null;
  const left = Math.ceil(missing / monthly);
  return left > 600 ? null : { monthly, month: faAddMonths(last, left) };
}

// The last months up to the current one: what each used in the three parts
// (goal deposits count as put aside) and the reflection's result, if answered.
function faRecentMonths(expenses, deposits, reflexe, current, count) {
  const out = [];
  for (let i = (count || 6) - 1; i >= 0; i -= 1) {
    const month = faAddMonths(current, -i);
    const own = faList(expenses).filter(e => faExpenseMonth(e) === month);
    const sum = k => own.reduce((s, e) => s + (e.cat === k ? +e.amount || 0 : 0), 0);
    const saved = faList(deposits).reduce((s, d) => s + (d && String(d.day).slice(0, 7) === month ? +d.amount || 0 : 0), 0);
    const parts = { nutne: sum('nutne'), radost: sum('radost'), budouci: Math.max(0, sum('budouci') + saved) };
    const answers = Object.values((reflexe && reflexe[month] && reflexe[month].answers) || {});
    out.push({ month, ...parts, total: parts.nutne + parts.radost + parts.budouci, answers });
  }
  return out;
}

// ── goals store (Cíle): a goal with a day in `done` was reached and stands in the grove ──────────────────────────────────────────────────
function loadFaGoals() { return faLoad('fa.goals', []); }
function saveFaGoals(list) { faSave('fa.goals', list); }

// ── reflexe store: { [month]: { mood, answers:{} } } ────────────────────
function loadFaReflexe() {
  // older versions keyed months by their Czech label ('Červen 2026'); normalise to 'YYYY-MM'
  const raw = faLoad('fa.reflexe', {});
  const out = {};
  Object.keys(raw).forEach(k => { out[faMonthFromLabel(k) || k] = raw[k]; });
  return out;
}
function saveFaReflexe(obj) { faSave('fa.reflexe', obj); }

// ── one-time data upgrades, run before the first render ─────────────────
// Overview "year goals" used to live in their own store ('fa.yearGoals.custom')
// with no way to deposit into them. They become ordinary goals in 'fa.goals'.
function faMigrateYearGoals() {
  const old = faLoad('fa.yearGoals.custom', null);
  if (old == null) return;
  const valid = Array.isArray(old) ? old.filter(g => g && typeof g.name === 'string' && g.name.trim() && +g.target > 0) : [];
  if (valid.length) {
    const goals = loadFaGoals();
    const base = Date.now();
    saveFaGoals((Array.isArray(goals) ? goals : []).concat(valid.map((g, i) => ({
      id: base + i, name: g.name.trim(), target: Math.round(+g.target), saved: Math.max(0, Math.round(+g.saved || 0)),
      icon: g.icon || 'mountain', accent: g.accent || 'sage', kind: 'custom',
    }))));
  }
  try { faStorage.remove('fa.yearGoals.custom'); } catch (e) {}
}

// The plan used to be one list for every month (fa.plan.income, fa.plan.items).
// It becomes the plan of the current month, which carries over to the months
// after it and stands in for the months before it. A copy of the old plan is
// kept in fa.plan.v1 before anything is rewritten. Runs again after an old
// backup is restored.
function faMigratePlan() {
  const OLD = ['fa.plan.income', 'fa.plan.items'];
  const raw = {};
  OLD.forEach(k => { try { const v = faStorage.get(k); if (v != null) raw[k] = v; } catch (e) {} });
  if (!Object.keys(raw).length) return;
  faSave('fa.plan.v1', { saved: new Date().toISOString(), data: raw });
  const plans = faLoadPlans();
  if (!faPlanMonths(plans).length) {
    const income = faLoad('fa.plan.income', []);
    const items = faLoad('fa.plan.items', {}) || {};
    plans[faCurrentMonth()] = {
      income: faCopyItems(income),
      items: { nutne: faCopyItems(items.nutne), budouci: faCopyItems(items.budouci), radost: faCopyItems(items.radost) },
    };
    faSave('fa.plans', plans);
  }
  OLD.forEach(k => { try { faStorage.remove(k); } catch (e) {} });
}

// ── wipe everything (Více → „Smazat všechna data") ──────────────────────
function faResetAll() {
  FA_STORE_KEYS.forEach(k => { try { faStorage.remove(k); } catch (e) {} });
}

// ── seed stores right after onboarding finishes ─────────────────────────
function faSeedFreshUser(p) {
  // p: { name, income, ratios, goal|null, theme }; the split just chosen is the first plan
  saveFaProfile({ name: p.name, income: p.income, created: Date.now() });
  // the Czech key is stored, so the name follows the interface language
  faSave('fa.plans', { [faCurrentMonth()]: { income: [{ name: 'Hlavní příjem', amount: p.income, recurring: true }], items: faDefaultPlanItems(p.income, p.ratios) } });
  faSave('fa.expenses', []);
  faSave('fa.deposits', []);
  faSave('fa.reflexe', {});
  faSave('fa.ratios', p.ratios);
  saveFaGoals(p.goal ? [p.goal] : []);
}

// load the authored demo as a profile (design preview / Tweaks)
function faLoadDemo() {
  saveFaProfile({ demo: true, name: 'Anička' });
  ['fa.plans', 'fa.plan.income', 'fa.plan.items', 'fa.expenses', 'fa.deposits', 'fa.goals', 'fa.yearGoals.custom', 'fa.reflexe']
    .forEach(k => { try { faStorage.remove(k); } catch (e) {} });
}

const FA_SRC_ACCENTS = ['moss', 'honey', 'blush', 'sage'];

// ── hydrate APP from the user's stores for one month (call before applyFaExpenses) ──
function faHydrate(ratios, month) {
  const profile = loadFaProfile();
  if (!profile || profile.demo) return profile; // demo: keep authored data

  APP.user = profile.name || '';

  // the month's plan: income drives everything
  const plan = faPlanFor(month || APP.month);
  const incomeList = plan.income;
  const total = incomeList.reduce((s, x) => s + (+x.amount || 0), 0) || (+profile.income || 0);
  APP.income = total;
  APP.incomeSources = incomeList.map((x, i) => ({
    name: x.name, amount: +x.amount || 0, recurring: x.recurring !== false, accent: FA_SRC_ACCENTS[i % FA_SRC_ACCENTS.length],
  }));

  // categories: targets from ratios, planned amounts from the plan items
  const items = plan.items;
  const pcts = {};
  APP.categories.forEach(c => { pcts[c.key] = ratios && ratios[c.key] != null ? ratios[c.key] : c.targetPct; });
  const targets = faSplitIncome(total, pcts);
  APP.categories.forEach(c => {
    c.targetPct = pcts[c.key];
    c.target = targets[c.key];
  });
  APP._baseActuals = APP.categories.map(c =>
    (items[c.key] || []).reduce((s, x) => s + (+x.amount || 0), 0));

  // goals / reserves; the reached ones in the grove no longer count
  const goals = loadFaGoals().filter(g => !g.done);
  APP.reserves.goals = goals;
  APP.reserves.grove = loadFaGoals().filter(g => g.done);
  const saved = goals.reduce((s, g) => s + (+g.saved || 0), 0);
  const target = goals.reduce((s, g) => s + (+g.target || 0), 0);
  APP.reserves.total = saved;
  APP.reserves.goalTotal = target;
  APP.reserves.remainingToGoal = Math.max(target - saved, 0);
  const invested = goals.reduce((s, g) => s + (g.kind === 'invest' ? (+g.saved || 0) : 0), 0);
  APP.reserves.investPct = saved > 0 ? Math.round(invested / saved * 100) : 0;

  // extra incomes — not part of fresh accounts yet
  APP.extra = { total: 0, note: '', sources: [] };

  return profile;
}

// ── backup: export / import all user data as a JSON file ────────────────
// fa.security is left out on purpose — restoring a backup must never lock anyone out.
// Values are kept as the raw localStorage strings so every key round-trips exactly.
// Version 2 (monthly plans) adds fa.plans and fa.deposits; a version 1 backup still
// restores, and its fa.plan.income and fa.plan.items are converted on the next start.
// fa.backup.last is left out too: after a restore it is the backup's own date.
const FA_BACKUP_KEYS = FA_STORE_KEYS.filter(k => k !== 'fa.security' && k !== 'fa.plan.v1' && k !== 'fa.backup.last').concat(['fa.theme', 'fa.lang']);

function faExportData() {
  const data = {};
  FA_BACKUP_KEYS.forEach(k => {
    try { const raw = faStorage.get(k); if (raw != null) data[k] = raw; } catch (e) {}
  });
  return JSON.stringify({ app: 'vedome-utraceni', version: 2, exported: new Date().toISOString(), data }, null, 2);
}

// What each restored key must look like for the app to render. A damaged or
// hand-edited backup is rejected as a whole, before anything is replaced.
const faIsObj = v => v !== null && typeof v === 'object' && !Array.isArray(v);
const faIsNum = v => typeof v === 'number' && isFinite(v);
// only the giving side of a pour (faPour) is below zero
const faIsItem = x => faIsObj(x) && typeof x.name === 'string' && faIsNum(x.amount) && (x.amount >= 0 || x.pour === true);
const FA_BACKUP_CHECKS = {
  'fa.profile': v => faIsObj(v) && (v.name == null || typeof v.name === 'string') && (v.income == null || faIsNum(v.income)),
  'fa.plan.income': v => Array.isArray(v) && v.every(faIsItem),
  'fa.plan.items': v => faIsObj(v) && ['nutne', 'budouci', 'radost'].every(k => v[k] == null || (Array.isArray(v[k]) && v[k].every(faIsItem))),
  'fa.plans': v => faIsObj(v) && Object.keys(v).every(m => /^\d{4}-\d{2}$/.test(m) && faIsObj(v[m])
    && (v[m].income == null || (Array.isArray(v[m].income) && v[m].income.every(faIsItem)))
    && (v[m].items == null || FA_BACKUP_CHECKS['fa.plan.items'](v[m].items))),
  'fa.deposits': v => Array.isArray(v) && v.every(d => faIsObj(d) && faIsNum(d.amount) && /^\d{4}-\d{2}-\d{2}$/.test(d.day)),
  'fa.expenses': v => Array.isArray(v) && v.every(e => faIsObj(e) && typeof e.name === 'string' && faIsNum(e.amount) && e.amount >= 0
    && typeof e.cat === 'string' && faIsNum(e.ts) && (e.day == null || /^\d{4}-\d{2}-\d{2}$/.test(e.day))),
  'fa.goals': v => Array.isArray(v) && v.every(g => faIsObj(g) && typeof g.name === 'string' && faIsNum(g.target) && (g.saved == null || faIsNum(g.saved))),
  'fa.yearGoals.custom': v => Array.isArray(v),
  'fa.reflexe': v => faIsObj(v) && Object.values(v).every(m => faIsObj(m) && (m.answers == null || faIsObj(m.answers)) && (m.note == null || typeof m.note === 'string')),
  'fa.wishes': v => Array.isArray(v) && v.every(w => faIsObj(w) && typeof w.name === 'string' && faIsNum(w.amount) && w.amount >= 0 && typeof w.cat === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(w.day)),
  'fa.seen': v => Array.isArray(v) && v.every(x => typeof x === 'string'),
  'fa.ratios': v => faIsObj(v) && ['nutne', 'budouci', 'radost'].every(k => faIsNum(v[k]) && v[k] >= 0 && v[k] <= 100),
  'fa.month': v => typeof v === 'string',
  'fa.reminders': faIsObj,
  'fa.backup.reminder': faIsObj,
};
// these two are stored as plain strings, not JSON
const FA_BACKUP_RAW_CHECKS = {
  'fa.theme': v => v === 'lesní' || v === 'kouzelnický',
  'fa.lang': v => FA_LANGS.some(l => l.code === v),
};
function faBackupValueOk(key, raw) {
  if (FA_BACKUP_RAW_CHECKS[key]) return FA_BACKUP_RAW_CHECKS[key](raw);
  let v;
  try { v = JSON.parse(raw); } catch (e) { return false; }
  return !FA_BACKUP_CHECKS[key] || FA_BACKUP_CHECKS[key](v);
}

function faImportData(text) {
  let obj;
  try { obj = JSON.parse(text); } catch (e) { return { ok: false, error: 'format' }; }
  if (!obj || obj.app !== 'vedome-utraceni' || !obj.data || typeof obj.data !== 'object') return { ok: false, error: 'app' };
  const keys = Object.keys(obj.data).filter(k => FA_BACKUP_KEYS.includes(k) && typeof obj.data[k] === 'string');
  if (!keys.includes('fa.profile')) return { ok: false, error: 'profile' };
  const bad = keys.find(k => !faBackupValueOk(k, obj.data[k]));
  if (bad) return { ok: false, error: 'shape', key: bad };
  FA_BACKUP_KEYS.forEach(k => { try { faStorage.remove(k); } catch (e) {} });
  keys.forEach(k => { try { faStorage.set(k, obj.data[k]); } catch (e) {} });
  // the data here is now the backup's, so the backup reminder counts from its date
  const made = typeof obj.exported === 'string' && !isNaN(Date.parse(obj.exported)) ? obj.exported : new Date().toISOString();
  faStorage.set('fa.backup.last', made);
  return { ok: true, count: keys.length };
}

// ── reminding of a backup ───────────────────────────────────────────────
// A quiet line on the Overview: two days after the first data while there is
// no backup yet, and 30 days after the last one. Hiding it keeps it away for
// 14 days; More → Data turns it off. A workshop never shows it.
const FA_DAY = 24 * 60 * 60 * 1000;
function faBackupDue({ hasData, since, last, hiddenAt, off, now }) {
  if (off || !hasData) return null;
  if (hiddenAt != null && now - hiddenAt < 14 * FA_DAY) return null;
  if (last == null) return since != null && now - since >= 2 * FA_DAY ? { never: true } : null;
  const days = Math.floor((now - last) / FA_DAY);
  return days >= 30 ? { days } : null;
}
function loadFaBackupReminder() { const v = faLoad('fa.backup.reminder', {}); return faIsObj(v) ? v : {}; }
function saveFaBackupReminder(v) { faSave('fa.backup.reminder', v); }
function faLastBackup() { const t = Date.parse(faStorage.get('fa.backup.last') || ''); return isNaN(t) ? null : t; }
// whether a backup would keep anything
function faHasData() {
  const p = loadFaProfile();
  if (!p || p.demo) return false;
  return faPlanMonths(faLoadPlans()).length > 0 || faList(faLoad('fa.expenses', [])).length > 0 || faList(faLoad('fa.goals', [])).length > 0;
}
// when the data began: the profile's creation, else the first expense
function faDataSince() {
  const p = loadFaProfile();
  if (p && faIsNum(p.created)) return p.created;
  const first = faList(faLoad('fa.expenses', [])).map(e => e && e.ts).filter(faIsNum).sort((a, b) => a - b)[0];
  return first == null ? null : first;
}
function faBackupReminderNow(now) {
  if (FA_IN_WORKSHOP) return null;
  const r = loadFaBackupReminder();
  return faBackupDue({
    hasData: faHasData(), since: faDataSince(), last: faLastBackup(),
    hiddenAt: faIsNum(r.hiddenAt) ? r.hiddenAt : null, off: !!r.off, now: now == null ? Date.now() : now,
  });
}
function faNoteBackup() { faStorage.set('fa.backup.last', new Date().toISOString()); }
// downloads a backup and notes the day for the reminder
function faSaveBackup() {
  const ok = faDownload('vedome-utraceni-zaloha-' + faTodayIso() + '.json', faExportData(), 'application/json');
  if (ok) faNoteBackup();
  return ok;
}

// ── keeping the data: persistent storage ────────────────────────────────
// A browser may clear a site's data when space runs short, unless the site's
// storage is persistent. Safari and Chromium browsers decide by themselves how
// the site is used, without a prompt; Firefox asks the person in a prompt, so
// there the app asks only after a tap (More → How we protect your data).
function faPersistAsks() { try { return /\bFirefox\//.test(navigator.userAgent || ''); } catch (e) { return false; } }
async function faPersisted() {
  try { return navigator.storage && navigator.storage.persisted ? await navigator.storage.persisted() : null; } catch (e) { return null; }
}
async function faAskPersist() {
  try { return navigator.storage && navigator.storage.persist ? await navigator.storage.persist() : null; } catch (e) { return null; }
}
// asked once there is something to lose, where the browser shows no prompt
async function faKeepQuietly() {
  if (FA_IN_WORKSHOP || faPersistAsks() || !faHasData()) return null;
  const kept = await faPersisted();
  return kept === false ? faAskPersist() : kept;
}

// ── backup with a password ──────────────────────────────────────────────
// The backup above, encrypted in this browser before it is saved. PBKDF2
// (SHA-256, 600 000 rounds, a random salt) turns the password into a key and
// AES-256-GCM (a random nonce) seals the backup. The file keeps only what
// decryption needs; the password is never stored, so nobody can open the file
// without it. GCM checks the whole file: a wrong password or a changed byte is
// refused before anything in the browser is touched.
const FA_BACKUP_ROUNDS = 600000;
const FA_BACKUP_MIN_PASSWORD = 8;
const FA_BACKUP_CIPHER = 'AES-256-GCM';
const FA_BACKUP_KDF = 'PBKDF2-SHA-256';

function faCanEncrypt() {
  try { return !!(crypto && crypto.subtle && crypto.getRandomValues && typeof TextEncoder === 'function'); } catch (e) { return false; }
}
function faBytesToB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}
function faB64ToBytes(text) {
  const s = atob(String(text));
  const out = new Uint8Array(s.length);
  for (let i = 0; i < s.length; i++) out[i] = s.charCodeAt(i);
  return out;
}
// the same password typed on another device gives the same key (NFC: "č" is one character)
async function faBackupKey(password, salt, rounds) {
  const raw = new TextEncoder().encode(String(password).normalize('NFC'));
  const base = await crypto.subtle.importKey('raw', raw, 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: rounds }, base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

// the backup file, encrypted with the password
async function faExportEncrypted(password) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await faBackupKey(password, salt, FA_BACKUP_ROUNDS);
  const sealed = new Uint8Array(await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(faExportData())));
  return JSON.stringify({ app: 'vedome-utraceni', version: 2, encrypted: {
    cipher: FA_BACKUP_CIPHER, kdf: FA_BACKUP_KDF, rounds: FA_BACKUP_ROUNDS,
    salt: faBytesToB64(salt), iv: faBytesToB64(iv), data: faBytesToB64(sealed),
  } }, null, 2);
}

// what a chosen file is: 'plain' or 'encrypted' (a backup of this app), else null
function faBackupKind(text) {
  let obj;
  try { obj = JSON.parse(text); } catch (e) { return null; }
  if (!obj || obj.app !== 'vedome-utraceni') return null;
  return faIsObj(obj.encrypted) ? 'encrypted' : 'plain';
}

// opens a backup with a password and restores it like faImportData. Errors:
// 'password' (wrong password, or the file was changed), 'format' (not a backup
// with a password), 'unsupported' (this browser cannot decrypt), and those of
// faImportData. Nothing changes until the file has opened and passed its checks.
async function faImportEncrypted(text, password) {
  if (!faCanEncrypt()) return { ok: false, error: 'unsupported' };
  let box;
  try { box = JSON.parse(text).encrypted; } catch (e) { return { ok: false, error: 'format' }; }
  // a file must not keep a phone busy for minutes: the rounds stay within reason
  if (!faIsObj(box) || box.cipher !== FA_BACKUP_CIPHER || box.kdf !== FA_BACKUP_KDF
    || !Number.isInteger(box.rounds) || box.rounds < 100000 || box.rounds > 5000000) return { ok: false, error: 'format' };
  let salt, iv, data;
  try { salt = faB64ToBytes(box.salt); iv = faB64ToBytes(box.iv); data = faB64ToBytes(box.data); } catch (e) { return { ok: false, error: 'format' }; }
  if (salt.length < 16 || iv.length !== 12 || data.length <= 16) return { ok: false, error: 'format' };
  let plain;
  try {
    const key = await faBackupKey(password == null ? '' : password, salt, box.rounds);
    plain = new TextDecoder().decode(await crypto.subtle.decrypt({ name: 'AES-GCM', iv }, key, data));
  } catch (e) { return { ok: false, error: 'password' }; }
  return faImportData(plain);
}

// ── expenses as a table (CSV) ───────────────────────────────────────────
// For Excel, LibreOffice or Numbers. A byte-order mark tells them the file is
// UTF-8, so Czech letters arrive intact. Languages that write decimals with a
// comma (Czech, Polish, Ukrainian, Spanish) separate columns with a semicolon,
// as their spreadsheets expect; English with a comma. Every expense of every
// month, oldest first, in whole Kč.
function faCsvSeparator() { return getFaLang() === 'en' ? ',' : ';'; }
function faCsvCell(value, sep) {
  let s = String(value == null ? '' : value);
  // a text that starts like a formula stays text in the spreadsheet
  if (typeof value === 'string' && /^[=+\-@\t\r]/.test(s)) s = "'" + s;
  return s.includes(sep) || /["\r\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
}
function faExpensesCsv(expenses) {
  const sep = faCsvSeparator();
  const names = {};
  APP.categories.forEach(c => { names[c.key] = L(c.name); });
  const rows = (expenses || [])
    .map((e, i) => ({ e, i, day: faExpenseDay(e) }))
    .sort((a, b) => (a.day < b.day ? -1 : a.day > b.day ? 1 : ((+a.e.ts || 0) - (+b.e.ts || 0)) || a.i - b.i))
    .map(({ e, day }) => [day, faDataLabel(e.name), names[e.cat] || String(e.cat || ''), Math.round(+e.amount || 0)]);
  const head = [L('Datum'), L('Název'), L('Kategorie'), L('Částka (Kč)')];
  return '﻿' + [head].concat(rows).map(r => r.map(c => faCsvCell(c, sep)).join(sep)).join('\r\n') + '\r\n';
}

// derived overview stats; call AFTER applyFaExpenses
function faDerive() {
  const allocated = APP.categories.reduce((s, c) => s + (+c.actual || 0), 0);
  APP.allocated = allocated;
  APP.remaining = Math.max(APP.income - allocated, 0);
  APP.plannedPct = APP.income > 0 ? Math.min(Math.round(allocated / APP.income * 100), 999) : 0;
}

Object.assign(window, {
  faLoad, faSave, loadFaGoals, saveFaGoals, loadFaReflexe, saveFaReflexe,
  faResetAll, faSeedFreshUser, faLoadDemo, faHydrate, faDerive, faMigrateYearGoals, faMigratePlan,
  faLoadPlans, faPlanFor, faSetPlanFor, loadFaDeposits, faAddDeposit, faDepositsIn, faMoveGoalMoney, faUndoGoalMoney, faAddMonths, faGoalPace, faRecentMonths,
  faRatioText, faSplitIncome, faDefaultPlanItems, faAddToPart, faCanUseDefaultPlan, faApplyDefaultPlan, faRestorePlans,
  FA_BACKUP_KEYS, faExportData, faImportData, faBackupValueOk,
  FA_BACKUP_ROUNDS, FA_BACKUP_MIN_PASSWORD, faCanEncrypt, faExportEncrypted, faBackupKind, faImportEncrypted,
  faCsvSeparator, faExpensesCsv,
  faBackupDue, loadFaBackupReminder, saveFaBackupReminder, faLastBackup, faHasData, faDataSince, faBackupReminderNow,
  faNoteBackup, faSaveBackup, faPersistAsks, faPersisted, faAskPersist, faKeepQuietly,
});
