// Changing what was recorded, money in and out of goals, the pace of a goal and
// the months side by side (2.2.0).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { loadApp, plain } from '../harness.mjs';

const goal = (saved, more = {}) => ({ id: 1, name: 'Rezerva', target: 10000, saved, ...more });
const stored = (app, key) => JSON.parse(app.localStorage.getItem(key));

test('money moves into a goal and out of it, never below zero, and Undo takes back exactly that', () => {
  const app = loadApp({ 'fa.goals': JSON.stringify([goal(1000), { id: 2, name: 'Jiný', target: 500, saved: 5 }]) });
  const added = app.faMoveGoalMoney(1, 500, '2026-12-05');
  assert.equal(stored(app, 'fa.goals')[0].saved, 1500);
  const out = app.faMoveGoalMoney(1, -9000, '2026-12-06');
  assert.equal(out.amount, -1500, 'only what the goal holds');
  assert.equal(stored(app, 'fa.goals')[0].saved, 0);
  app.faUndoGoalMoney(out);
  assert.equal(stored(app, 'fa.goals')[0].saved, 1500);
  app.faUndoGoalMoney(out); // twice changes nothing
  assert.equal(stored(app, 'fa.goals')[0].saved, 1500);
  app.faUndoGoalMoney(added);
  assert.equal(stored(app, 'fa.goals')[0].saved, 1000);
  assert.deepEqual(stored(app, 'fa.deposits'), []);
  assert.equal(stored(app, 'fa.goals')[1].saved, 5);
  assert.equal(app.faMoveGoalMoney(1, 0, '2026-12-06'), null);
});

test('taking money out lowers what the month put aside, but not below zero', () => {
  const app = loadApp();
  app.APP._baseActuals = [0, 0, 0];
  const future = () => app.APP.categories.find(c => c.key === 'budouci').spent;
  app.applyFaExpenses([], [{ amount: 3000 }, { amount: -1000 }]);
  assert.equal(future(), 2000);
  app.applyFaExpenses([], [{ amount: 3000 }, { amount: -8000 }]);
  assert.equal(future(), 0);
});

test('a backup with money taken out of a goal restores', () => {
  const app = loadApp();
  assert.equal(app.faBackupValueOk('fa.deposits', JSON.stringify([{ goal: 1, amount: -500, day: '2026-12-01', ts: 1 }])), true);
  assert.equal(app.faBackupValueOk('fa.deposits', JSON.stringify([{ goal: 1, amount: '5', day: '2026-12-01' }])), false);
});

test('the pace of a goal needs two months and averages up to three', () => {
  const app = loadApp();
  const d = (month, amount, id = 1) => ({ goal: id, amount, day: month + '-05' });
  const pace = (g, list, now = '2026-12') => plain(app.faGoalPace(g, list, now));
  assert.equal(pace(goal(1000), []), null);
  assert.equal(pace(goal(1000), [d('2026-12', 500), d('2026-12', 500)]), null, 'one month is not a pace');
  assert.deepEqual(pace(goal(4000), [d('2026-11', 2000), d('2026-12', 2000)]), { monthly: 2000, month: '2027-03' });
  // nothing yet this month: it does not drag the average down
  assert.deepEqual(pace(goal(4000), [d('2026-10', 2000), d('2026-11', 2000)]), { monthly: 2000, month: '2027-02' });
  // a skipped month does, and older months than three do not count
  assert.deepEqual(pace(goal(4000), [d('2026-06', 90000), d('2026-10', 3000), d('2026-12', 3000)]), { monthly: 2000, month: '2027-03' });
  assert.equal(pace(goal(10000), [d('2026-11', 5000), d('2026-12', 5000)]), null, 'reached');
  assert.equal(pace(goal(100), [d('2026-11', 500), d('2026-12', -900)]), null, 'going down');
  assert.equal(pace(goal(1000), [d('2026-11', 500, 2), d('2026-12', 500, 2)]), null, 'another goal');
});

test('the last months count expenses, deposits and the reflection, across a new year', () => {
  const app = loadApp();
  const rows = plain(app.faRecentMonths(
    [{ amount: 100, cat: 'nutne', day: '2026-12-31', ts: 1 }, { amount: 40, cat: 'radost', day: '2027-01-01', ts: 2 }, { amount: 9, cat: 'radost', day: '2026-01-01', ts: 3 }],
    [{ goal: 1, amount: 60, day: '2027-01-02' }, { goal: 1, amount: -90, day: '2026-12-02' }],
    { '2026-12': { answers: { 0: { s: 3, sel: 3 } } } }, '2027-01', 6));
  assert.deepEqual(rows.map(r => r.month), ['2026-08', '2026-09', '2026-10', '2026-11', '2026-12', '2027-01']);
  assert.deepEqual([rows[4].nutne, rows[4].budouci, rows[4].total, rows[4].answers.length], [100, 0, 100, 1]);
  assert.deepEqual([rows[5].radost, rows[5].budouci, rows[5].total], [40, 60, 100]);
});

test('Undo of a change puts the expense back as it was', () => {
  const app = loadApp();
  const before = { name: 'Káva', amount: 60, cat: 'radost', ts: 5, day: '2026-12-01' };
  const after = { ...before, amount: 65 };
  assert.deepEqual(plain(app.faUndoExpense([{ ts: 4 }, after], { kind: 'edited', expense: after, before })), [{ ts: 4 }, before]);
});

test('the monthly reminder falls on the last day of the month', () => {
  const app = loadApp();
  const ics = app.faReminderIcs({ freq: 'měsíčně', time: '20:00' });
  assert.match(ics, /RRULE:FREQ=MONTHLY;BYMONTHDAY=-1\r\n/);
  const [, y, m, d] = ics.match(/DTSTART:(\d{4})(\d\d)(\d\d)T200000/).map(Number);
  assert.equal(new Date(y, m, 0).getDate(), d);
  assert.ok(new Date(y, m - 1, d, 20) > new Date());
  assert.match(app.faReminderIcs({ freq: 'týdně', time: '20:00' }), /RRULE:FREQ=WEEKLY\r\n/);
});
