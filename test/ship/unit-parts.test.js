/**
 * The tests in the gate go out over two machines (ADR 0105). Nothing may fall between the two: together they run what
 * `npm test` runs, each file once, and each is held to its share of the floor.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { matching, partFiles, testFiles } from '../../tools/ci/unit.mjs';

const root = new URL('../../', import.meta.url);
const read = (f) => readFileSync(new URL(f, root), 'utf8');
const unit = read('.github/workflows/deploy.yml').match(/^  unit:\n([^]*?)^  e2e:\n/m)[1];
const parts = unit.match(/^        part: \[(.*)\]$/m)[1].split(', ');
const run = (...args) => execFileSync('node', ['tools/ci/unit.mjs', ...args], { cwd: root, encoding: 'utf8', stdio: 'pipe' });

test('the parts together are every file `npm test` runs, each once', () => {
  const globs = JSON.parse(read('package.json')).scripts.test.replace(/^node --test /, '');
  const all = execFileSync('sh', ['-c', `ls -d ${globs}`], { cwd: root, encoding: 'utf8' }).trim().split('\n').sort();
  assert.ok(all.length > 400 && all.includes('test/ship/unit-parts.test.js'));
  assert.deepEqual(testFiles(), all, 'the shell and the parts read the same words the same way');
  assert.deepEqual(parts, parts.map((_, i) => `${i + 1}/${parts.length}`), 'none left out');
  assert.deepEqual(parts.flatMap((p) => run('--part', p).trim().split('\n')).sort(), all);
});

test('they are shared by the seconds they take, so the slow ones never meet on one machine', () => {
  const { seconds } = JSON.parse(read('tools/ci/unit-times.json'));
  const sum = (files) => files.reduce((a, f) => a + (seconds[f] ?? 0.5), 0);
  const [a, b] = parts.map((p) => sum(partFiles(p)));
  assert.ok(Math.abs(a - b) < 5, `${a} s against ${b} s`);
  assert.deepEqual(partFiles('1/2', ['a', 'b', 'c', 'd'], { a: 60, b: 40, c: 15 }), ['a']);
  assert.deepEqual(partFiles('2/2', ['a', 'b', 'c', 'd'], { a: 60, b: 40, c: 15 }), ['b', 'c', 'd']);
});

test('a part that has nothing to run, or is no part, stops the gate: node by itself would go and find tests of its own', () => {
  assert.throws(() => partFiles('2/2', ['a']), /no test files/);
  assert.throws(() => matching('node --test'), /names no test files/);
  for (const bad of ['3/2', '', 'one']) assert.throws(() => run('--part', bad), /which of how many/);
  assert.match(unit, /\n {10}files=\$\(node tools\/ci\/unit\.mjs --part \$\{\{ matrix\.part \}\}\)\n/, 'on a line of its own, so a crash stops the job');
  assert.match(unit, /timeout 300 node --test \$files >/);
  assert.match(unit, /fail-fast: false/, 'a part that fails lets the other say what it found');
});

test('each part is held to its share of the floor, and the shares add up to the floor', () => {
  const script = unit.match(/^          floor=\$\(node -p "(.*)"\)$/m)[1];
  const { tests } = JSON.parse(read('test/floor.json'));
  const shares = parts.map((p) => Number(execFileSync('node', ['-p', script.replace('${{ matrix.part }}', p)], { cwd: root, encoding: 'utf8' })));
  assert.ok(shares.every((s) => s === Math.ceil(tests / parts.length)), shares.join());
  assert.ok(shares.reduce((a, s) => a + s) >= tests);
});
