/**
 * Technique inside the reps (Eric, Dec 26): what a coach who can't see him could still say, on the screen, at the moment it is about, without a word out loud and
 * without getting in the way of the count.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { SET_CUES, setCueOf, repsWith, cueNow, markOf } from '../../src/strength/set-cues.js';
import { SET_SPOTS } from '../../src/lifter3d/set-spots.js';
import { LIGHTS } from '../../src/lifter3d/light-line.js';
import { OPENS } from '../../src/lifter3d/spots.js';
import { LOOK_REPS } from '../../src/strength/look-round.js';
import { UNDER } from '../../src/strength/teaching/under.js';
import { teachingFor } from '../../src/strength/teaching/index.js';
import { SHARED_SOURCES } from '../../src/strength/teaching/sources.js';
import { SHEETS } from '../../src/strength/technique-sheets/index.js';
import { ROUNDS, partsOf, roundsOf } from '../../src/lifter3d/rounds.js';
import { filmRounds } from '../../src/strength/rounds-film.js';
import { RepCount, repSec } from '../../src/strength/count.js';
import { moveFor } from '../../src/strength/technique.js';
import { opened, unpack } from '../../src/lifter3d/body.js';
import { liftFor } from '../../src/lifter3d/lift.js';
import { parts, warp } from '../../src/lifter3d/live.js';

/** The set cues that no rest shows: where the lift's technique sheet, or the page it was read on, says the same. */
const SHEET = { 'db-bench: Feet flat': /Feet flat, shoulder blades down and back into the bench/, 'incline-press: Wrist over elbow': /wrists over elbows/, 'curl: Wrists straight': /palms forward, wrists straight/, 'curl: Body still': /"measure":"torsoSway"/ };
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
    const n = c.say.split(' ').length;
    assert.ok(n >= 2 && n <= 4, c.say);
    assert.ok(ROUNDS[ex].some((s) => s.say === c.from) || UNDER[ex].includes(c.from) || SHEET[`${ex}: ${c.from}`]?.test(JSON.stringify([SHEETS[ex], teachingFor(ex), SHARED_SOURCES])), `${c.from} is among what the lift is taught with`);
    assert.ok(c.say.toLowerCase().split(' ').every((w) => c.from.toLowerCase().includes(w)) || c.say === 'Heels down', `${c.say} is one of the lift's own cues`);
    assert.doesNotMatch(c.say, /good|great|nice|wrong|came|too |don't|your .* (is|are)/i);
    assert.ok(c.spot ? SET_SPOTS[ex][c.spot] : LIGHTS[ex]?.side, `${c.say}: a place on him, or light beside him that shows it already`);
  }
});

test('Q: "Can I still follow the count?" The number and the cue never change together: it is dark well before a rep is counted, and it is in three reps of a set at most', () => {
  for (const ex of LIFTS) for (const set of [1, 2, 3]) {
    const begin = OPENS[ex] ? LOOK_REPS + 2 : 2, step = stepOf(ex, set), { tempo, starts } = moveFor(ex), count = new RepCount({ ex, reps: 13 }, { now: 0 }), first = count.first, lit = new Set();
    let was = null, lastLit = -Infinity, changed = -Infinity;
    for (let t = first - 3000; t < first + 13 * repSec(ex) * 1000 + 2000; t += 20) {
      const v = count.view(t), now = cueNow(step, v, tempo, { starts, begin });
      if (was !== null && v.n !== was) { changed = t; assert.ok(t - lastLit > 300, `${ex}: ${v.n} comes ${t - lastLit} ms after the cue`); }
      was = v.n;
      if (now) { lastLit = t; lit.add(Math.floor(v.reps + 0.1 / repSec(ex) + 1e-9) + 1); assert.ok(t - changed > 300, 'and the cue leaves the number time to be read'); assert.ok(now.power >= 0 && now.power <= 1); }
    }
    assert.deepEqual([...lit], repsWith(step, 1, setCueOf(step).spot ? begin : 2)); assert.ok(lit.size <= 3 && !lit.has(1) && !lit.has(13));
  }
});

test('Q: "Does it come when it is of use?" The ring has closed as he gets to the bottom, and it all leaves as he stands up', () => {
  const step = stepOf('bodyweight-squat', 1), at = (t) => cueNow(step, { state: 'follow', n: 1, reps: 1 + t / 4, at: t }, { down: 2, up: 1 });
  assert.equal(at(0.2), null); assert.ok(at(0.7).power === 1 && at(0.7).land === 0, 'the words first, so they are read before the moment');
  assert.ok(at(1.9).land === 1, 'at the bottom the ring has closed'); assert.ok(at(2.9).power < 0.5); assert.equal(at(3.2), null);
});

test('Q: "Do I have to look at this forever?" New: three reps. Getting to know it: one. Known: none', () => {
  assert.deepEqual(repsWith(stepOf('x', 1), 1), [2, 3, 10]); assert.deepEqual(repsWith(stepOf('x', 3), 1), [2, 9, 11], 'the last set: late, when it slips');
  assert.deepEqual(repsWith(stepOf('x', 1), 2), [2]); assert.deepEqual(repsWith(stepOf('x', 1), 3), []);
  assert.deepEqual(repsWith(stepOf('x', 1, { reps: 5 })), [2, 3], 'a short set never gets more of it than a long one');
});

const DIR = new URL('../../src/lifter3d/body/', import.meta.url), raw = readFileSync(new URL('body.bin', DIR));
const nothing = () => new Proxy(function () {}, { get: (t, p) => (p === Symbol.toPrimitive ? () => 0 : p === Symbol.iterator ? function* () {} : p === 'then' ? undefined : nothing()), apply: nothing, construct: nothing, set: () => true });

test('Q: "Does the picture show what the words say?" The knee is over the toes of the same foot whenever its line is drawn, and the line under the heel lies flat on the floor', async () => {
  const body = unpack(JSON.parse(readFileSync(new URL('body.json', DIR))), await opened(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.byteLength)));
  const lift = await liftFor('bodyweight-squat', body, nothing(), 'dial'), { tempo, starts } = moveFor('bodyweight-squat'), app = parts(starts, { ...tempo, turn: 0.5, top: 0.5 });
  const step = stepOf('bodyweight-squat', 2), { knee, heel } = SET_SPOTS['bodyweight-squat']; let drawn = 0;
  for (let t = 0; t < 4; t += 0.04) {
    const now = cueNow(step, { state: 'follow', reps: 1 + t / 4, at: t }, tempo, { starts }), s = lift.solved(warp(t, app, parts(lift.starts, lift.beat))), ankles = [s.joints.L.ankle, s.joints.R.ankle];
    if (!now || markOf(now).line <= 0.05) continue;
    drawn++; const [k, toes] = knee.line(s);
    assert.ok(Math.hypot(k[0] - toes[0], k[2] - toes[2]) < 0.06, `${t.toFixed(2)} s: the knee is ${Math.hypot(k[0] - toes[0], k[2] - toes[2]).toFixed(2)} m from over the toes`);
    assert.ok(Math.hypot(toes[0] - ankles[0][0], toes[2] - ankles[0][2]) > 0.15 && toes[1] < 0.08, 'it ends at the toes, not at the ankle');
    const ends = heel.line(s); assert.ok(ends.every((p) => p[1] < 0.01), 'on the floor');
    assert.ok(ends.every((p) => Math.hypot(p[0] - ankles[1][0], p[2] - ankles[1][2]) < 0.14), 'under that heel');
  }
  assert.ok(drawn > 10, 'long enough to be seen');
});

test('Q: "Am I doing it wrong?" The cue is chalk, what they are working on: far from the color that warns and from the paint of what is finished, and lit it stands well out from how it waits', async () => {
  const { contrast, deltaE } = await import('../../tools/audit/vision.mjs'), room = readFileSync(new URL('../../theme.css', import.meta.url), 'utf8').split(':root[data-room="garage"]')[1].split('}')[0], of = (n) => new RegExp(`--${n}: (#[0-9a-f]{6})`).exec(room)[1];
  for (const other of ['bad', 'warn', 'done', 'go']) assert.ok(deltaE(of('cue'), of(other)) >= 25, `--cue and --${other}`);
  assert.ok(contrast(of('cue'), of('muted')) >= 3, 'the words light by getting brighter, and that has to show in gray too'); // the count has the same white: it is told from it by its place and four times the size
  assert.match(readFileSync(new URL('../../src/lifter3d/tour-marks.js', import.meta.url), 'utf8'), new RegExp(`const SAID = '${of('cue')}'`), 'words beside a mark are in the cue\'s white');
});

test('Q: "Where is that on him?" With only the flat figure nothing shows a cue, so the line stays the last one the rest taught; and a set keeps what it began with', () => {
  const main = readFileSync(new URL('../../src/strength/main.js', import.meta.url), 'utf8');
  assert.match(main, /const own = lifting && [^;]*shownOn3d\(v\.step\.ex\) \? setCueOf\(v\.step\) : null/);
  assert.match(main, /if \(cueSet\.run !== run \|\| cueSet\.key !== key\) cueSet = \{ run, key, on: in3d\(ex\) \}/, 'asked once a set: he may come in the middle of one');
});

test('Q: "What will this set be about?" The rest right before it has shown it: the first cue is a step of the walk before the lift, and between two sets the lifter does the coming set\'s own, alone', () => {
  for (const ex of LIFTS) {
    const all = SET_CUES[ex], says = partsOf(ex).map((s) => s.say);
    assert.ok(ROUNDS[ex].some((s) => s.say === all[0].from), `${ex}: ${all[0].from} is one of the three steps before the first set`);
    for (const c of all) assert.ok(says.includes(c.from) && says.indexOf(c.from) !== ROUNDS[ex].length, `${ex}: he can show ${c.from}`);
    for (const set of [2, 3]) for (const level of [1, 2]) {
      const cue = setCueOf(stepOf(ex, set)).from, f = filmRounds(ex, { room: 60, same: true, level, cue }, roundsOf), seen = new Set();
      for (let t = 0; t < f.sec; t += 0.1) if (f.step(t) >= 0) seen.add(f.steps[f.step(t)]);
      assert.deepEqual([...seen], [cue], `${ex}, set ${set}`); assert.equal(f.steps[f.one], cue);
    }
    assert.equal(filmRounds(ex, { room: 60, same: true, level: 3, cue: all[1].from }, roundsOf), null, 'a lift they know: no lesson, and no cue in the set');
  }
});
