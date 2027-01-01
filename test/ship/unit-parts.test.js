/** The tests in the gate go out over three machines by node's own --test-shard (ADR 0105): together every file, each held to its share. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const root = new URL('../../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
const unit = read('.github/workflows/deploy.yml').match(/^  unit:\n([^]*?)^  e2e:\n/m)[1];
const parts = unit.match(/^        part: \[(.*)\]$/m)[1].split(', ');

test('no part is left out, and without a part `npm test` runs them all', () => {
  assert.deepEqual(parts, parts.map((_, i) => `${i + 1}/${parts.length}`));
  assert.match(unit, /^          TEST_PART: \$\{\{ matrix\.part \}\}$/m);
  assert.match(unit, /fail-fast: false/, 'a part that fails lets the others say what they found');
  const line = JSON.parse(read('package.json')).scripts.test;
  const says = (env) => execFileSync('sh', ['-c', `cd / && ${line.replace(/^node/, 'echo')}`], { env: { PATH: process.env.PATH, ...env }, encoding: 'utf8' }).trim();
  const all = '--test --test-reporter=tap test/*.test.ts test/*/*.test.ts test/*/*/*.test.js';
  assert.equal(says({}), all, 'by hand and in the push tool');
  assert.equal(says({ TEST_PART: '2/3' }), all.replace('=tap ', '=tap --test-shard=2/3 '));
});

test('each part is held to three quarters of an even share of the floor: files are dealt out, so the parts are never even', () => {
  const script = unit.match(/^          (floor=\$\(node -p .*\))$/m)[1];
  const { tests } = JSON.parse(read('test/floor.json'));
  const shares = parts.map((TEST_PART) => Number(execFileSync('sh', ['-c', `${script}; echo $floor`], { cwd: root, env: { PATH: process.env.PATH, TEST_PART }, encoding: 'utf8' })));
  assert.ok(shares.every((s) => s === Math.ceil(0.75 * tests / parts.length)), shares.join());
});
