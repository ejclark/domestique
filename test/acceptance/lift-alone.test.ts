/**
 * Nobody to spot, no rack: what the app may lead a lifter to when a weight runs out, and what it tells them when a rep won't go.
 * A lift earns its place as a step up by being named, with its way out, in SAFE_ALONE (library.ts); anything new fails here first.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { EXERCISES, DEFAULT_KIT, SAFE_ALONE } from '../../src/strength/library.ts';
import { resolveDay, ROTATION, SPLITS } from '../../src/strength/program.ts';
import { ceilingStage, nextTime } from '../../src/strength/progression.ts';
import { gearStep } from '../../src/strength/words.ts';
import { STUCK_LINES } from '../../src/strength/put-down.ts';
import { teachingFor } from '../../src/strength/teaching/index.ts';
import { sourceFor } from '../../src/strength/sources.ts';
import { MOVES } from '../../src/strength/technique.ts';

const E = EXERCISES;
/** Its rep holds a bar over the face, the chest or the head, or hangs it from a bent back with nobody to see the back round. */
const RISKY = ['ez-floor-press', 'skull-crusher', 'ez-ohp', 'ez-row'];
const PRESSES = ['db-bench', 'incline-press', 'floor-press', 'close-press'];

test('Q: I outgrew this lift. Does the next one stay safe with nobody here? Every step up is on the list, with its way out', () => {
  for (const ex of Object.values(E)) if (ex.harder) assert.ok(SAFE_ALONE[ex.harder]?.length > 15, `${ex.id} leads to ${ex.harder}, which nobody has called safe alone`);
  for (const id of RISKY) assert.equal(SAFE_ALONE[id], undefined, id);
  for (const id of Object.keys(SAFE_ALONE)) {
    assert.ok(E[id], id);
    assert.ok(!(E[id].load === 'ez' && ['press', 'bar', 'skull', 'overhead'].includes(MOVES[id].bail)), `${id}: a bar over the lifter is no step up`);
  }
});

test('Q: could a swap or the five-week change bring one of those in? No', () => {
  for (const ex of Object.values(E)) if (!RISKY.includes(ex.id)) assert.ok(!RISKY.includes(ex.alt), `${ex.id} swaps to ${ex.alt}`);
  for (const [to] of Object.values(ROTATION) as [string, number][]) assert.ok(!RISKY.includes(to), to);
  for (const { days } of Object.values(SPLITS)) for (const d of days) for (const block of [1, 2]) for (const it of resolveDay(d, { kit: { ...DEFAULT_KIT, preacher: true }, block }).items) assert.ok(!RISKY.includes(it.ex), `${d}: ${it.ex}`);
});

test('Q: my 52.5s are easy on the bench, the incline, overhead and rows. Now what? More reps, then slower, then a set, on the same lift', () => {
  for (const ex of [...PRESSES, 'seated-ohp', 'ohp', 'kickback', 'row', 'cs-row']) {
    assert.deepEqual([{ high: 12 }, { high: 20 }, { high: 20, tempo: true }].map((r) => ceilingStage({ sets: 4, tempo: false, ...r }, E[ex])), ['reps', 'tempo', 'set'], ex);
    const it = { ex, sets: 4, low: 8, high: 20, reps: 20, weight: 52.5, tempo: true };
    assert.equal(nextTime(it, Array(4).fill({ reps: 20, weight: 52.5, rir: 2 }), DEFAULT_KIT).to, undefined, ex);
  }
});

test('Q: my phone already moved me to the bar row. Does it bring me back? Yes, to the lift I came from, at its own weight', () => {
  const lifts = { row: { weight: 52.5, reps: 12, high: 20, to: 'ez-row' }, 'ez-row': { weight: 75, reps: 8, guess: true }, rdl: { weight: 52.5, to: 'ez-rdl' }, 'ez-rdl': { weight: 90, reps: 8 } };
  const slot = (d, id) => resolveDay(d, { kit: DEFAULT_KIT, lifts }).items.find((it) => it.slot === id);
  assert.deepEqual([slot('f3a', 'row').ex, slot('f3a', 'row').weight], ['row', 52.5]);
  assert.deepEqual([slot('f3a', 'rdl').ex, slot('f3a', 'rdl').weight], ['ez-rdl', 90], 'a safe step up stays');
});

test('Q: the last rep of a press won\'t go. How do I get out? To the chest first; if that fails, let go, one out to each side', () => {
  assert.match(STUCK_LINES[0], /Weights to your chest, knees up, sit up/);
  assert.match(STUCK_LINES[1], /Can't\? Let go, one out to each side\.$/);
  for (const id of PRESSES) assert.match(teachingFor(id).down, /^Down to your chest/, id);
  assert.match(sourceFor('let-go').url, /repfitness\.com/);
});

test('Q: where do I load the bar? On the floor: across the end of the bench, one plate can tip it', () => {
  assert.match(gearStep(null, { load: 'ez', weight: 90 }, DEFAULT_KIT), /^Load the bar on the floor: /);
});
