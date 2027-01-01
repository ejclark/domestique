/** ADR 0154: what counts as worse, and that it is asked at the end of a turn, before a push and at a release. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { crossed, pile, shown, sorted, words } from '../../tools/coach/ratchet.mts';

const knot = (lifecycle: string, path: string, subject: string, n: number) => ({ rule_id: 'complexity.cognitive_complexity', lifecycle, path, subject, evidence: `cognitive_complexity=${n}`, location: {} });
const by = (...f: ReturnType<typeof knot>[]) => pile(f).by;

test('an old knot that grows is worse, one that shrinks is better, and one that only moved is neither', () => {
  assert.equal(by(knot('resolved', 'a.ts', 'draw', 100), knot('introduced', 'a.ts', 'draw', 104)), 4);
  assert.equal(by(knot('resolved', 'a.ts', 'draw', 100), knot('introduced', 'a.ts', 'draw', 90)), -10);
  assert.equal(by(knot('resolved', 'a.ts', 'draw', 100), knot('introduced', 'b.ts', 'draw', 100)), 0);
});
test('a new function is free up to 30, and under that line nothing counts', () => {
  assert.equal(by(knot('introduced', 'a.ts', 'pick', 30)), 0);
  assert.equal(by(knot('introduced', 'a.ts', 'pick', 31)), 1);
  assert.equal(by(knot('resolved', 'a.ts', 'pick', 16), knot('introduced', 'a.ts', 'pick', 29)), 0);
});
test('what is added here may be taken out there', () => {
  assert.equal(by(knot('introduced', 'a.ts', 'pick', 39), knot('resolved', 'b.ts', 'marks', 41)), -2);
});
test('a forbidden import stops it even when Coach can\'t tell if it is new', () => {
  const f = { rule_id: 'architecture.layer_violation', lifecycle: 'unknown', path: 'src/kit/a.ts', evidence: 'src/kit/a.ts imports src/home/b.ts (layer kit -> home is forbidden) (lifecycle is "unknown": see …)', location: {} };
  assert.deepEqual(crossed([f]), ['src/kit/a.ts imports src/home/b.ts (layer kit -> home is forbidden)']);
  assert.match(words({ by: 0, knots: [], over: crossed([f]), look: [], fine: [] })[0], /^STOP /);
});
const found = (rule_id: string, subject: string, evidence: string, rows = [0], lifecycle = 'introduced') => ({ rule_id, lifecycle, path: 'a.ts', subject, evidence, location: { start_row: rows[0] }, related_locations: rows.map((start_row) => ({ location: { start_row } })) });
const code = ['this.seen = new Set();', 'x.stroke();', 'x.price = 0;'], lineOf = (_: string, row: number) => code[row];

test('every rule is shown and none of them stops it; an old number that fell is not news', () => {
  const look = shown([found('coupling.tight_constructor_init', 'Set', ''), found('complexity.branch_density', '', 'branch_sum=12'), found('complexity.cognitive_complexity', 'f', 'cognitive_complexity=19'), found('complexity.cognitive_complexity', 'f', 'cognitive_complexity=18', [0], 'resolved'),
    found('complexity.cognitive_complexity', 'g', 'cognitive_complexity=16'), found('complexity.cognitive_complexity', 'g', 'cognitive_complexity=20', [0], 'resolved')], lineOf);
  assert.deepEqual(look.map((l) => [l.subject, l.was]), [['Set', undefined], ['', undefined], ['f', 18]]);
  assert.equal(words({ by: 0, knots: [], over: [], look, fine: [] }).at(-1), 'coach: no worse than it was.');
});
test('a mark covers one finding as it read then: a second write, another line or another rule is shown again', () => {
  const canvas = shown([found('state.hidden_input_mutation', 'stroke:x', 'writes through parameter x', [1])], lineOf), fine = canvas.map((l) => ({ ...l, why: 'x is the canvas' }));
  assert.deepEqual([sorted(canvas, fine).look.length, sorted(canvas, fine).fine[0].why], [0, 'x is the canvas']);
  assert.equal(sorted(shown([found('state.hidden_input_mutation', 'stroke:x', 'writes through parameter x', [1, 2])], lineOf), fine).look.length, 1);
  assert.equal(sorted(shown([found('state.hidden_input_mutation', 'stroke:x', 'writes through parameter x', [2])], lineOf), fine).look.length, 1);
  assert.equal(sorted(shown([found('coupling.tight_constructor_init', 'stroke:x', 'writes through parameter x', [1])], lineOf), fine).look.length, 1);
});

const read = (p: string) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
test('one script holds the rules, and a push, a release and the end of a turn all ask it', () => {
  const flow = read('.github/workflows/deploy.yml'), job = flow.slice(flow.indexOf('\n  home:'), flow.indexOf('\n  inside:'));
  assert.match(job, /run: node tools\/coach\/ratchet\.mts --base HEAD\^1/);
  assert.match(read('tools/ci/push.mts'), /tools\/coach\/ratchet\.mts/);
  const hooks = JSON.parse(read('.claude/agents/hooks/hooks.json')).hooks;
  assert.deepEqual(Object.keys(hooks), ['Stop', 'SubagentStop']);
  assert.match(read('.claude/agents/hooks/review.mjs'), /'run', '--silent', 'review'/);
  assert.match(JSON.parse(read('package.json')).scripts.review, /ratchet\.mts --types/);
});
test('every folder a layer names is there, so no rule guards a folder that moved', () => {
  const { layers } = JSON.parse(read('tools/coach/layers.json')) as { layers: { prefixes: string[] }[] };
  for (const p of layers.flatMap((l) => l.prefixes)) assert.ok(existsSync(new URL(`../../${p}`, import.meta.url)), p);
});
