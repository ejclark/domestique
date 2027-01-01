/** ADR 0154: what counts as worse, and that it is asked at the end of a turn, before a push and at a release. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { crossed, paired, pile, shown, sorted, words } from '../../tools/coach/ratchet.mts';

const found = (rule_id: string, subject: string, evidence: string, rows = [0], path = 'a.ts') => ({ rule_id, path, subject, evidence, location: { start_row: rows[0] }, related_locations: rows.map((start_row) => ({ location: { start_row } })) });
const knot = (path: string, subject: string, n: number) => found('complexity.cognitive_complexity', subject, `cognitive_complexity=${n}`, [0], path);
type Found = ReturnType<typeof found>;
const by = (was: Found[], now: Found[]) => pile(paired(was, now)).by;

test('an old knot that grows is worse, one that shrinks is better', () => {
  assert.equal(by([knot('a.ts', 'draw', 100)], [knot('a.ts', 'draw', 104)]), 4);
  assert.equal(by([knot('a.ts', 'draw', 100)], [knot('a.ts', 'draw', 90)]), -10);
});
test('another file is no way round it: moved is neither, moved and grown is worse, a copy counts whole, and a move pays for nothing new', () => {
  const was = [knot('a.ts', 'draw', 100)];
  assert.equal(by(was, [knot('b.ts', 'draw', 100)]), 0);
  assert.equal(by(was, [knot('b.ts', 'draw', 160)]), 60);
  assert.equal(by(was, [...was, knot('b.ts', 'draw', 100)]), 70);
  assert.equal(by(was, [knot('b.ts', 'draw', 160), knot('c.ts', 'mess', 300)]), 330);
});
test('a new function is free up to 30, and under that line nothing counts', () => {
  assert.equal(by([], [knot('a.ts', 'pick', 30)]), 0);
  assert.equal(by([], [knot('a.ts', 'pick', 31)]), 1);
  assert.equal(by([knot('a.ts', 'pick', 16)], [knot('a.ts', 'pick', 29)]), 0);
});
test('what is added here may be taken out there', () => {
  assert.equal(by([knot('b.ts', 'marks', 41)], [knot('a.ts', 'pick', 39)]), -2);
});
test('a forbidden import stops it', () => {
  const f = found('architecture.layer_violation', '', 'src/kit/a.ts imports src/home/b.ts (layer kit -> home is forbidden) (lifecycle is "unknown": see …)');
  assert.deepEqual(crossed([f]), ['src/kit/a.ts imports src/home/b.ts (layer kit -> home is forbidden)']);
  assert.match(words({ by: 0, knots: [], over: crossed([f]), look: [], fine: [] })[0], /^STOP /);
});
const code = ['this.seen = new Set();', 'x.stroke();', 'x.price = 0;'], lineOf = (_: string, row: number) => code[row];
const look = (now: Found[], was: Found[] = []) => shown(paired(was, now), lineOf);

test('every rule is shown and none of them stops it; an old number that fell is not news', () => {
  const score = (s: string, n: number) => found('complexity.cognitive_complexity', s, `cognitive_complexity=${n}`);
  const news = look([found('coupling.tight_constructor_init', 'Set', ''), found('complexity.branch_density', '', 'branch_sum=12'), score('f', 19), score('g', 16)], [score('f', 18), score('g', 20)]);
  assert.deepEqual(news.map((l) => [l.subject, l.was]).sort(), [['', undefined], ['Set', undefined], ['f', 18]]);
  assert.equal(words({ by: 0, knots: [], over: [], look: news, fine: [] }).at(-1), 'coach: no worse than it was.');
});
test('a mark covers one finding as it read then: a second write, another line or another rule is shown again', () => {
  const write = (rows: number[], rule = 'state.hidden_input_mutation') => look([found(rule, 'stroke:x', 'writes through parameter x', rows)]);
  const fine = write([1]).map((l) => ({ ...l, why: 'x is the canvas' }));
  assert.deepEqual([sorted(write([1]), fine).look.length, sorted(write([1]), fine).fine[0].why], [0, 'x is the canvas']);
  for (const other of [write([1, 2]), write([2]), write([1], 'coupling.tight_constructor_init')]) assert.equal(sorted(other, fine).look.length, 1);
});

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
test('one script holds the rules, and a push, a release and the end of a turn all ask it', () => {
  const flow = read('.github/workflows/deploy.yml'), job = flow.slice(flow.indexOf('\n  home:'), flow.indexOf('\n  inside:'));
  assert.match(job, /run: node tools\/coach\/ratchet\.mts --base HEAD\^1/);
  assert.match(read('tools/ci/push.mts'), /tools\/coach\/ratchet\.mts/);
  const hooks = JSON.parse(read('.claude/agents/hooks/hooks.json')).hooks;
  assert.deepEqual(Object.keys(hooks), ['Stop', 'SubagentStop']);
  const ask = new RegExp(hooks.SubagentStop[0].matcher); // helpers that only read have nothing to mend
  assert.deepEqual(['domestique:builder', 'builder', 'general-purpose', 'domestique:reviewer', 'domestique:judge', 'blind-rider', 'Explore', ''].filter((a) => ask.test(a)), ['domestique:builder', 'builder', 'general-purpose']);
  assert.match(read('.claude/agents/hooks/review.mjs'), /'run', '--silent', 'review'/);
  assert.match(JSON.parse(read('package.json')).scripts.review, /ratchet\.mts --types/);
});
test('every folder a layer names is there, and every folder of the app is in a layer and read', () => {
  const { layers } = JSON.parse(read('tools/coach/layers.json')) as { layers: { prefixes: string[] }[] }, named = layers.flatMap((l) => l.prefixes);
  for (const p of named) assert.ok(existsSync(new URL(`../../${p}`, import.meta.url)), p);
  const folders = readdirSync(new URL('../../src', import.meta.url), { withFileTypes: true }).filter((d) => d.isDirectory()).map((d) => `src/${d.name}`);
  assert.deepEqual(folders.filter((f) => !named.includes(f)), [], 'say in layers.json what it may not reach into');
  assert.ok(JSON.parse(read('tsconfig.json')).include.includes('src/**/*.mts'), 'a file the checker leaves out, Coach leaves out too');
});
