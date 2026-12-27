/**
 * Technique inside the reps (Eric, Dec 26): what a coach who can't see him could still say, on the screen, at the moment it is about, without a word out loud and
 * without getting in the way of the count.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SET_CUES, setCueOf, repsWith, cueNow } from '../../src/strength/set-cues.js';
import { wayTo } from '../../src/strength/set-wire.js';
import { SET_SPOTS } from '../../src/lifter3d/set-spots.js';
import { ROUNDS } from '../../src/lifter3d/rounds.js';
import { RepCount, repSec } from '../../src/strength/count.js';
import { moveFor } from '../../src/strength/technique.js';

const LIFTS = Object.keys(SET_CUES), stepOf = (ex, set, o = {}) => ({ ex, kind: 'work', set, of: 3, reps: 13, ...o });

test('Q: "What do I think of in this set?" One thing, another one each set, and the last set has the one that goes first when they are tired', () => {
  for (const ex of LIFTS) {
    const said = [1, 2, 3].map((set) => setCueOf(stepOf(ex, set)).say);
    assert.equal(new Set(said).size, 3, ex);
    assert.equal(said[2], SET_CUES[ex].at(-1).say);
    assert.equal(setCueOf(stepOf(ex, 2, { of: 2 })).say, SET_CUES[ex].at(-1).say, 'two sets: the second is the last');
    assert.equal(setCueOf(stepOf(ex, 1, { of: 1 })).say, SET_CUES[ex][0].say, 'a single set: what matters most');
    assert.equal(setCueOf(stepOf(ex, 1, { kind: 'warmup' })), null);
  }
  assert.equal(setCueOf(stepOf('push-up', 1)), null, 'no cues written: the screen stays as it is');
});

test('Q: "Is it what the rest just told me?" Two to four words, out of the checked cues, and never a verdict: nobody sees how he moves', () => {
  for (const ex of LIFTS) for (const c of SET_CUES[ex]) {
    const n = c.say.split(' ').length, checked = Object.values(moveFor(ex).cards).flatMap((card) => (card.cues ?? []).map((w) => w.word.replace(/\n/g, ' ')));
    assert.ok(n >= 2 && n <= 4, c.say);
    assert.ok(ROUNDS[ex].some((s) => s.say === c.from), `${c.from} is on the rest's list`);
    assert.ok(c.from.startsWith(c.say) || checked.includes(c.say), `${c.say} is one of the lift's own cues`);
    assert.doesNotMatch(c.say, /good|great|nice|wrong|came|too |don't|your .* (is|are)/i);
    assert.ok(SET_SPOTS[ex][c.spot], `${c.spot} is a place on him`);
  }
});

test('Q: "Can I still follow the count?" The number and the cue never change together: it is dark well before a rep is counted, and it is in three reps of a set at most', () => {
  for (const ex of LIFTS) for (const set of [1, 2, 3]) {
    const step = stepOf(ex, set), { tempo, starts } = moveFor(ex), count = new RepCount({ ex, reps: 13 }, { now: 0 }), first = count.first, lit = new Set();
    let was = null, lastLit = -Infinity, changed = -Infinity;
    for (let t = first - 3000; t < first + 13 * repSec(ex) * 1000 + 2000; t += 20) {
      const v = count.view(t), now = cueNow(step, v, tempo, { starts });
      if (was !== null && v.n !== was) { changed = t; assert.ok(t - lastLit > 300, `${ex}: ${v.n} comes ${t - lastLit} ms after the cue`); }
      was = v.n;
      if (now) { lastLit = t; lit.add(Math.floor(v.reps + 1e-9) + 1); assert.ok(t - changed > 300, 'and the cue leaves the number time to be read'); assert.ok(now.power >= 0 && now.power <= 1); }
    }
    assert.deepEqual([...lit], repsWith(step)); assert.ok(lit.size <= 3 && !lit.has(1) && !lit.has(13));
  }
});

test('Q: "Does it come when it is of use?" The ring has closed as he gets to the bottom, and it all leaves as he stands up', () => {
  const step = stepOf('bodyweight-squat', 1), at = (t) => cueNow(step, { state: 'follow', n: 1, reps: 1 + t / 4, at: t }, { down: 2, up: 1 });
  assert.equal(at(0.2), null); assert.ok(at(0.7).power === 1 && at(0.7).land === 0, 'the words first, so they are read before the moment');
  assert.ok(at(2).land === 1 && at(2).way === 1, 'at the bottom the light is there'); assert.ok(at(2.9).power < 0.5); assert.equal(at(3.2), null);
});

test('Q: "Do I have to look at this forever?" New: three reps. Getting to know it: one. Known: none', () => {
  assert.deepEqual(repsWith(stepOf('x', 1), 1), [2, 3, 10]); assert.deepEqual(repsWith(stepOf('x', 3), 1), [2, 9, 11], 'the last set: late, when it slips');
  assert.deepEqual(repsWith(stepOf('x', 1), 2), [2]); assert.deepEqual(repsWith(stepOf('x', 1), 3), []);
  assert.deepEqual(repsWith(stepOf('x', 1, { reps: 5 })), [2, 3], 'a short set never gets more of it than a long one');
});

test('Q: "Which words, which spot?" The light goes on under the words, level, and only then to him', () => {
  const way = wayTo({ left: 100, end: 400, base: 800, spot: [1500, 950], unit: 2 });
  assert.deepEqual(way[0], [100, 800]); assert.equal(way[1][1], 800); assert.ok(way[1][0] > 400 && way[1][0] < 1500); assert.deepEqual(way.at(-1), [1500, 950]);
});
