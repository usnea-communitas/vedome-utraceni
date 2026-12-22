// Every feature explains itself (fa-guide.jsx): each explanation is translated, stands
// beside its feature, and is remembered once it was read.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { loadApp, inApp, plain, root } from '../harness.mjs';

const app = loadApp();
const guide = plain(inApp(app, 'FA_GUIDE.map(g => ({ id: g.id, title: g.title, text: g.text }))'));

test('every explanation is short and translated', () => {
  const S = inApp(app, 'S'), missing = [];
  for (const g of guide) {
    assert.ok(g.text.length >= 1 && g.text.length <= 3, g.id + ': one to three sentences or pairs of them');
    for (const t of [g.title, ...g.text]) if (!S[t]) missing.push(t);
  }
  assert.deepEqual(missing, []);
});

test('every explanation stands beside its feature, and every place has one', () => {
  const placed = readdirSync(root).filter(f => /^fa-.*\.jsx$/.test(f) && f !== 'fa-guide.jsx')
    .flatMap(f => [...readFileSync(join(root, f), 'utf8').matchAll(/<FirstTime id="([^"]+)"/g)].map(m => m[1]));
  assert.deepEqual(placed.sort(), guide.map(g => g.id).sort());
});

test('what was read is remembered once, backed up and wiped with the rest', () => {
  const own = loadApp();
  own.faSawGuide('nadoby'); own.faSawGuide('strom'); own.faSawGuide('nadoby');
  assert.deepEqual(JSON.parse(own.localStorage.getItem('fa.seen')), ['nadoby', 'strom']);
  assert.ok(own.FA_BACKUP_KEYS.includes('fa.seen'));
  assert.equal(own.faBackupValueOk('fa.seen', '["nadoby"]'), true);
  assert.equal(own.faBackupValueOk('fa.seen', '{"a":1}'), false);
  own.faResetAll();
  assert.equal(own.localStorage.getItem('fa.seen'), null);
});
