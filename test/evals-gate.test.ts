/**
 * Eval gate: a fast slice of the voice evals (tools/evals, docs/evals.md) in
 * `npm test`, so the shared push (tools/ci/push.mts) and CI both run it and a
 * coach slip fails the push instead of reaching the live site; it guards E-1
 * (F-57) in every reader of the near-max judgment (owner's pick,
 * Dec 19: "1").
 *
 * Why a slice and not the full sweep: the full run is ~4 min. Here every plan
 * x mode x persona rides the quick (demo-length) plan, plus edge riders who
 * reach the places the slice can't: a rider with no threshold heart rate set
 * (the coach then has none), on the full first threshold block, where E-1
 * lived. Sensitivity was checked by planting E-1 twice (the band lift off in
 * heart-guard.ts, and the step argument dropped from the watch line, as
 * 6746b9f did): both fail this file. A gate that can't catch its own bug is
 * decoration, so re-plant after changing the riders or the slice.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { replay } from '../tools/replay/replay.mts';
import { PERSONAS } from '../tools/replay/riders.mts';

const PLANS = ['steady', 'vo2', 'threshold'];
const MODES = ['power', 'hr'] as const;
const at = (l) => `${Math.floor(l.t / 60000)}:${String(Math.floor(l.t / 1000) % 60).padStart(2, '0')}`;

/** Spoken lines that break V-1 (line vs screen) or V-2 (near max over an in-band heart-rate screen). */
function breaks(label, r, mode) {
  const out = r.score.contradicting.map((c) => `${label} ${at(c)} V-1 ${c.why}: ${c.text}`);
  if (mode === 'hr') for (const l of r.lines) if (/near your max/i.test(l.text) && l.screen?.zone === 'in') out.push(`${label} ${at(l)} V-2: ${l.text}`);
  return out;
}

test('V-1, V-2 Given every replay rider on the quick plans, When the coach rides with them, Then no line contradicts its screen', () => {
  const bad = [];
  for (const plan of PLANS) for (const mode of MODES) for (const persona of Object.keys(PERSONAS)) {
    bad.push(...breaks(`${plan}/${mode}/${persona}`, replay({ persona, plan, mode, quick: true, seed: 7 }), mode));
  }
  assert.deepEqual(bad, []);
});

test('V-1, V-2 Given riders with no threshold heart rate set, When they ride the first threshold block in full, Then near max never cuts into the plan\'s own band', () => {
  const bad = [];
  for (const mode of MODES) for (const persona of ['eager', 'fader']) {
    bad.push(...breaks(`threshold/${mode}/${persona}/no-lthr`, replay({ persona, plan: 'threshold', mode, lthr: null, seed: 7, seconds: 1100 }), mode));
  }
  assert.deepEqual(bad, []);
});
