/**
 * `npm run info`: an agent starting work gets the project's current picture
 * in one call, read from the sources that own each fact, and every rule it
 * prints names a check that exists.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { info, infoText, adrs, RULES } from '../tools/info.mjs';
import { CATALOG } from '../src/part-catalog.js';

const root = new URL('../', import.meta.url);

test('every rule names a check, and every file it names exists', () => {
  for (const r of RULES) {
    assert.ok(r.rule && r.check, r.rule);
    for (const f of r.check.match(/[\w./-]+\.(?:m?js|md)\b/g) ?? []) assert.ok(existsSync(new URL(f, root)), `${r.rule}: ${f} exists`);
  }
});

test('the picture counts every part and lists what each non-atom is for', () => {
  const i = info();
  assert.equal(i.parts.count, Object.keys(CATALOG).length);
  assert.equal(Object.values(i.parts.byLevel).reduce((a, b) => a + b, 0), i.parts.count);
  assert.ok(i.parts.forNeed.every((p) => p.question && CATALOG[p.id].level !== 'atom'));
  assert.ok(i.commands.some((c) => c.name === 'npm test'));
  assert.ok(i.tokens.count >= 40);
});

test('the ADR index reads with its status, and a malformed row is skipped', () => {
  const rows = adrs('| [0001](0001-a.md) | Ship safety | accepted |\n| [0014](0014-b.md) | Stay a web app | proposed |\n| 0099 | no link | accepted |', ['# 0129 Walk it\n\n- Status: superseded by 0130\n']);
  assert.deepEqual(rows, [{ n: '0001', what: 'Ship safety', status: 'accepted' }, { n: '0014', what: 'Stay a web app', status: 'proposed' }, { n: '0129', what: 'Walk it', status: 'superseded by 0130' }]);
  assert.ok(info().adrs.some((a) => a.n === '0022'));
});

test('text and JSON say the same thing, one fact per line', () => {
  const i = info();
  const lines = infoText(i).split('\n');
  assert.equal(lines.filter((l) => l.startsWith('rule: ')).length, RULES.length);
  assert.equal(lines.filter((l) => l.startsWith('part: ')).length, i.parts.forNeed.length);
  const json = JSON.parse(execFileSync(process.execPath, ['tools/info.mjs', '--json'], { cwd: root }).toString());
  assert.equal(json.parts.count, i.parts.count);
});
