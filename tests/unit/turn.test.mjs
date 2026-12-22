// The turn of the month, money poured between the parts, payments, wishes and goals
// reached (3.1.0).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp, plain, atTheTurn, TURN } from '../harness.mjs';

const pack = data => Object.fromEntries(Object.entries(data).map(([k, v]) => [k, typeof v === 'string' ? v : JSON.stringify(v)]));
const stored = (app, key) => JSON.parse(app.localStorage.getItem(key));
const at = (more = {}) => loadApp(pack(atTheTurn(more)));

test('a month waits to be closed in its last three days and the first ten of the next', () => {
  const app = loadApp(), spent = [{ name: 'a', amount: 1, cat: 'nutne', ts: 1, day: '2026-12-05' }];
  const wait = (day, reflexe = {}, list = spent) => app.faClosable(day, reflexe, list, []);
  assert.equal(wait('2026-12-28'), null);
  assert.equal(wait('2026-12-29'), '2026-12');
  assert.equal(wait('2027-01-10'), '2026-12');
  assert.equal(wait('2027-01-11'), null);
  assert.equal(wait('2027-01-03', { '2026-12': { closed: '2027-01-01' } }), null, 'closed already');
  assert.equal(wait('2027-01-03', {}, []), null, 'nothing was written down');
  assert.equal(app.faClosable('2027-01-03', {}, [], [{ goal: 1, amount: 5, day: '2026-12-09' }]), '2026-12', 'a deposit is enough');
  assert.equal(app.faCanClose('2026-02', '2026-02-25'), false);
  assert.equal(app.faCanClose('2026-02', '2026-02-26'), true);
});

test('a note, a closing and an answer live side by side, and an emptied note goes away', () => {
  const app = loadApp();
  app.faNoteMonth('2026-12', { note: 'Ahoj' });
  app.faNoteMonth('2026-12', { closed: '2027-01-02' });
  assert.deepEqual(stored(app, 'fa.reflexe'), { '2026-12': { answers: {}, note: 'Ahoj', closed: '2027-01-02' } });
  app.faNoteMonth('2026-12', { note: '', closed: null });
  assert.deepEqual(stored(app, 'fa.reflexe'), { '2026-12': { answers: {} } });
});

test('the numbers of the month say facts, and the tip follows from them', () => {
  const app = at({ 'fa.lang': 'en' });
  const list = stored(app, 'fa.expenses');
  const now = app.faMonthNumbers('2026-12', list), before = app.faMonthNumbers('2026-11', list);
  assert.deepEqual(plain(now.spent), { nutne: 15600, radost: 8700, budouci: 700 });
  const said = app.faMonthFacts(now, before);
  assert.equal(said.facts.length, 3);
  assert.match(said.facts[1], /7,800/);
  assert.match(said.tip, /^Fun: 1,200\sKč over the plan\. It happens/);
  const again = app.faMonthFacts(now, { ...before, spent: { ...before.spent, radost: 9000 } });
  assert.match(again.tip, /second month in a row/);
  const none = app.faMonthFacts({ ...now, spent: { nutne: 1, radost: 0, budouci: 0 }, list: [] }, null);
  assert.match(none.tip, /3,800/, 'a tenth of the income');
  assert.equal(app.faMonthNumbers('2020-01', list), null);
});

test('the rings show closed months only, wider for a larger share put aside', () => {
  const app = at(), rings = app.faRings(stored(app, 'fa.reflexe'), stored(app, 'fa.expenses'));
  assert.deepEqual(plain(rings.map(r => r.month)), ['2026-06', '2026-07', '2026-08', '2026-09', '2026-10', '2026-11']);
  const r = app.faRingRadii([{ share: 0 }, { share: 0.1 }, { share: 0.2 }]);
  assert.ok(r[0] > 7, 'a month without savings still has its line');
  assert.ok(Math.abs((r[2] - r[1]) - (r[1] - r[0]) - 2.4) < 1e-9, 'equal steps for equal shares');
});

test('pouring keeps the plan as large as it was, for one month only', () => {
  const app = at(), sum = (p, k) => p.items[k].reduce((s, x) => s + x.amount, 0);
  const plan = app.faPlanFor('2027-01'), all = p => ['nutne', 'radost', 'budouci'].reduce((s, k) => s + sum(p, k), 0);
  const once = app.faPour(plan, 'nutne', 'radost', 1500);
  assert.equal(all(once), all(plan));
  assert.equal(sum(once, 'radost'), sum(plan, 'radost') + 1500);
  const twice = app.faPour(once, 'nutne', 'radost', 500);
  assert.equal(twice.items.radost.filter(x => x.pour).length, 1, 'one line, not two');
  assert.deepEqual(plain(app.faPour(once, 'radost', 'nutne', 1500).items), plain(plan.items), 'and back again');
  assert.equal(all(app.faPour(plan, 'free', 'radost', 1000)), all(plan) + 1000, 'unallocated money joins the plan');
  app.faSetPlanFor('2027-01', once);
  assert.equal(sum(app.faPlanFor('2027-02'), 'radost'), sum(plan, 'radost'), 'the next month starts by the plan');
});

test('naming a piece of an undivided part takes it out of the lump', () => {
  const app = loadApp(), lump = [{ name: 'Zatím vcelku', amount: 16000, recurring: true }], rent = { name: 'Nájem', amount: 12000, recurring: true };
  const one = app.faAddToPart(lump, rent);
  assert.deepEqual(plain(one.map(x => [x.name, x.amount])), [['Nájem', 12000], ['Zatím vcelku', 4000]]);
  assert.deepEqual(plain(app.faAddToPart(one, { name: 'Jídlo', amount: 5000 }).map(x => x.name)), ['Nájem', 'Jídlo'], 'a used-up lump leaves');
  assert.deepEqual(plain(app.faAddToPart([rent], rent).length), 2);
});

test('payments are the repeating items paid at once, and tick off by name', () => {
  const app = at(), plan = app.faPlanFor('2027-01'), goals = stored(app, 'fa.goals');
  const names = (e, d) => app.faPayments(plan, e, d, goals).filter(p => !p.paid).map(p => p.name);
  assert.deepEqual(plain(names([], [])), ['Nájem', 'Energie', 'Nouzová rezerva', 'ETF'], 'food and fun are spread over the month');
  assert.deepEqual(plain(names([{ name: ' nájem', amount: 13900, cat: 'nutne' }], [{ goal: 1, amount: 100 }])), ['Energie', 'ETF']);
  assert.equal(app.faIsBill({ name: 'Jídlo', amount: 1, bill: true }), true, 'the person decides');
  assert.equal(app.faIsBill({ name: 'Festival', amount: 1 }, 'radost'), false);
  assert.equal(app.faIsBill({ name: 'Předplatné', amount: 1 }, 'radost'), true);
  assert.equal(app.faIsBill({ name: 'Zatím vcelku', amount: 1, recurring: true }), false);
});

test('a goal is reached once, by the deposit that gets it over the line', () => {
  const app = at(), move = n => app.faMoveGoalMoney(2, n, '2027-01-03');
  assert.equal(app.faJustReached(2, move(500)), false);
  assert.equal(app.faJustReached(2, move(500)), true);
  assert.equal(app.faJustReached(2, move(10)), false);
});

test('the search finds words in any order, without accents', () => {
  const app = loadApp(), list = [{ name: 'Káva s Eliškou' }, { name: 'Kino' }];
  assert.equal(app.faFindExpenses(list, 'eliskou kava').length, 1);
  assert.equal(app.faFindExpenses(list, '  ').length, 0);
});

test('wishes, notes, poured lines and planted goals go into a backup and back', () => {
  const app = at(), goals = stored(app, 'fa.goals');
  app.faSetPlanFor('2027-01', app.faPour(app.faPlanFor('2027-01'), 'nutne', 'radost', 1500));
  app.saveFaGoals([{ ...goals[0], done: '2027-01-02' }, goals[1]]);
  const file = app.faExportData();
  const text = typeof file === 'string' ? file : JSON.stringify(file);
  const other = loadApp();
  other.faImportData(text);
  for (const k of ['fa.wishes', 'fa.reflexe', 'fa.plans', 'fa.goals']) assert.deepEqual(stored(other, k), stored(app, k), k);
  assert.equal(other.faBackupValueOk('fa.plans', JSON.stringify({ '2027-01': { income: [], items: { nutne: [{ name: 'x', amount: -5 }], budouci: [], radost: [] } } })), false, 'a negative amount only where it was poured');
});
