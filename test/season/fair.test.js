/**
 * Your progress must stay fair in both directions: 500 made-up seasons whose truth is known, kept in a file, read by the page's own
 * rules at the end of every week. Before Dec 26 it told 66 in 100 who got stronger that a lift had stalled and 63 in 100 "Not on track".
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fairness, kept, read } from '../../tools/season/fair.mjs';
import { copyWith, loadRules } from '../../tools/season/rules.js';

const seasons = kept();
const judged = async (dir) => { const R = await loadRules(dir); return fairness(seasons.map((k) => read(R, k))); };
const says = (name, v, most) => assert.ok(v <= most, `${name}: ${Math.round(100 * v)} in 100, at most ${Math.round(100 * most)}. See: node tools/season/fair.mjs`);
/** The most of each mistake that may pass. A better rule lowers them; nothing raises them but a reason in ADR 0104. */
const MOST = { wrongStalled: 0.1, wrongOffTrack: 0.05, wrongEnd: 0.05, praisedIdle: 0, flatOnTrackAt6: 0.35 };
/** And the least of what it must still catch, so it can't get kind by never saying it. */
const LEAST = { stopsCaught: 0.95, stopsSeen: 0.9, flatCaught: 0.7 };

test('somebody who got stronger is not told they stalled, and somebody who stopped is not told they are on track', async () => {
  const f = await judged();
  for (const [k, most] of Object.entries(MOST)) says(k, f[k], most);
  for (const [k, least] of Object.entries(LEAST)) assert.ok(f[k] >= least, `${k}: only ${Math.round(100 * f[k])} in 100, at least ${100 * least}`);
});

const T = 'src/strength/lift-trend.js';
const F = 'src/strength/finish-line.js';
for (const [name, edits, broke] of [
  ['the dumbbell alone decides, reps don’t count', [[T, '* (1 + reps / 30)', '* 1']], (f) => f.wrongStalled > 2 * MOST.wrongStalled],
  ['one stalled lift turns the page', [[F, 'state: all.state, text', "state: stuck ? 'no' : all.state, text"]], (f) => f.wrongOffTrack > MOST.wrongOffTrack],
  ['a stall is never said', [[T, 'const stalled = lately <= 0', 'const stalled = false && lately <= 0']], (f) => f.stopsSeen < LEAST.stopsSeen],
  ['nobody is ever on hold, and a week is judged when it is over', [[F, 'if (workouts.idle >= HOLD', 'if (false'], [F, 'Math.max(0, past + gone)', 'Math.max(0, past)']], (f) => f.praisedIdle > 0.3],
]) test(`broken on purpose, ${name}: the shares show it`, async () => { assert.ok(broke(await judged(copyWith(edits)))); });
