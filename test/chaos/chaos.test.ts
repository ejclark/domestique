/**
 * Chaos for the lifting coach, the part that runs on every change (tools/chaos/, docs/chaos.md): a small fixed set of
 * workouts where things go wrong, on the real page. It goes red for any broken rule, one on file (known.json) too: these
 * workouts break none. And first, that the rules can see at all: bugs we once had, put back as the page is read, have to be caught.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { chaos, known, words } from '../../tools/chaos/run.mts';
import { PLANTS } from '../../tools/chaos/plants.mts';
import { FAULTS, rollFaults, sayFault } from '../../tools/chaos/faults.mts';
import { RULES } from '../../tools/chaos/rules.mts';
import { dice } from '../../tools/chaos/dice.mts';

const FIXED = JSON.parse(readFileSync(new URL('../../tools/chaos/fixed.json', import.meta.url), 'utf8')).cases;
const ids = (r) => r.causes.map((c) => c.id);
const open = known();
const root = (file) => new URL(`../../src/${file}`, import.meta.url);

test('the bugs we once had are caught when they are put back, and not seen without them', { timeout: 120000 }, async () => {
  const lost = Object.values(PLANTS).flatMap((p) => p.edits.filter((e) => !readFileSync(root(e.file), 'utf8').includes(e.from)).map((e) => `${p.name}: "${e.from}" is no longer in src/${e.file}`));
  assert.deepEqual(lost, [], `your change is most likely fine: an old bug is put back by swapping a piece of code, and that piece was reworded.\nPut its new words in tools/chaos/plants.mts:\n${lost.join('\n')}`);
  const all = Object.values(PLANTS), play = (list: typeof all, plant: string|null) => chaos({ cases: list.map((p) => ({ ...p.case, until: p.breaks })), plant, jobs: 1, shrinkEach: 0 }).then(ids);
  // the workouts without a bug go two to a worker, and there are never more workers than cores: all at once they ran out of time on a busy machine
  const well: string[] = [], sick = new Map<string, string[]>(), jobs = [...[0, 1].map((n) => async () => { well.push(...await play(all.filter((_, i) => i % 2 === n), null)); }), ...all.map((p) => async () => { sick.set(p.name, await play([p], p.name)); })];
  await Promise.all(Array.from({ length: Math.min(jobs.length, availableParallelism()) }, async () => { for (let job = jobs.shift(); job; job = jobs.shift()) await job(); }));
  for (const p of all) {
    assert.ok(sick.get(p.name)?.includes(p.breaks), `${p.name} went unseen. ${p.was}`);
    assert.ok(!well.includes(p.breaks), `${p.breaks} fires without the bug too`);
  }
});

test('no rule is broken in a fixed set of workouts where things go wrong and two where nothing does', { timeout: 240000 }, async () => {
  const clean = ['easy', 'f3c'].map((day, i) => ({ seed: `clean${i}`, plan: { day, superset: i === 1, short: true, echo: i === 0, follows: i === 0, usual: 'set' }, faults: [] }));
  const r = await chaos({ cases: [...clean, ...FIXED], jobs: 3, shrinkEach: 0 });
  assert.equal(r.runs, clean.length + FIXED.length);
  assert.ok(r.sets > r.runs * 5, 'they really lift');
  // not even one on file: these workouts break nothing, so what breaks here now is this change's
  assert.deepEqual(r.causes.map((c) => c.id), [], `${words(r)}\n\nPlay one: node tools/chaos/run.mts --case '${JSON.stringify(r.causes[0]?.first[0] && { seed: r.causes[0].first[0].seed, plan: r.causes[0].first[0].plan, faults: r.causes[0].first[0].faults })}'\nEvery workout red at once? Most likely a line on the page was reworded: what is read off it is in tools/chaos/screen.mts.`);
});

test('a seed plays the same twice, and each fault can be told in words', { timeout: 60000 }, async () => {
  const [a, b] = await Promise.all([1, 2].map(() => chaos({ cases: [{ seed: 7, plan: FIXED[0].plan, faults: [{ kind: 'wantsOut', at: 'rest4', after: 20, tap: true, line: '', then: '' }] }], jobs: 1, shrinkEach: 0 })));
  assert.deepEqual([ids(a), a.sets, a.simMin], [ids(b), b.sets, b.simMin]);
  for (let s = 0; s < 300; s++) for (const f of rollFaults(dice(s))) assert.doesNotMatch(sayFault(f), /undefined|NaN/);
  for (const [k, f] of Object.entries(FAULTS)) assert.ok(f.says && f.do && f.on.length && f.likely >= 1 && f.likely <= 3, k);
  for (const id of Object.keys(open)) assert.ok(id.startsWith('*:') || RULES[id.split(':')[0]], `known.json: no rule for ${id}`);
});
