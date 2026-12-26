import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { answerBeside, jobSheet, worthIt, tokens, QUESTION } from '../../tools/kit/pushback.mjs';

test('a big, lasting or staged plan earns a critic, and says why', () => {
  assert.deepEqual(worthIt({ cap: 500_000 }), ['costs 500,000 tokens or more']);
  assert.equal(worthIt({ data: true }).length, 1);
  assert.equal(worthIt({ wide: true }).length, 1);
  assert.equal(worthIt({ stages: true }).length, 1);
  assert.equal(worthIt({ cap: 3_900_000, stages: true }).length, 2);
});

test('a small idea skips it', () => {
  assert.deepEqual(worthIt({ cap: 499_999 }), []);
  assert.deepEqual(worthIt({}), []);
});

test('the critic gets whole paths of files that are there, since it cannot list a folder', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pushback-')), plan = join(dir, 'plan.md');
  writeFileSync(plan, '# A plan\n');
  const sheet = jobSheet(plan);
  assert.ok(sheet.includes(plan) && sheet.includes(join(dir, 'pushback.json')) && sheet.includes(QUESTION));
  assert.throws(() => jobSheet(join(dir, '*.md')), /not a file/);
  assert.throws(() => jobSheet(dir), /not a file/);
  assert.throws(() => jobSheet('plan.md'), /whole path/);
});

test('a second round never writes over the first', () => {
  const dir = mkdtempSync(join(tmpdir(), 'pushback-')), plan = join(dir, 'plan.md');
  writeFileSync(plan, '# A plan\n');
  writeFileSync(answerBeside(plan), '{}');
  assert.equal(answerBeside(plan), join(dir, 'pushback-2.json'));
  writeFileSync(answerBeside(plan), '{}');
  assert.throws(() => answerBeside(plan), /two rounds/);
});

test('a cap that is not a number is refused, never read as "small"', () => {
  assert.equal(tokens('600_000'), 600_000);
  for (const bad of [undefined, '', 'abc', '--data', '0', '-5', '1.5m']) assert.throws(() => tokens(bad), /needs a number/, String(bad));
});
