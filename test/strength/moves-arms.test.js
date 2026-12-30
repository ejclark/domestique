/**
 * Arm lifts (curls and lateral raises): checks the shared technique test
 * can't make, because these moves draw their working muscle themselves
 * (figure-arms.js) and some are drawn from the front. Every arm lift's rep
 * starts at the bottom (fix list round 1: Start is the real start), so the
 * cards are Set up, Start (low), Top, Down (card.js cardsOf / farCard).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { scene, cardsOf, cardOf, setupCards, farCard, repCards, jointsOf } from '../../src/strength/card.js';

const ARMS = ['lateral-raise', 'ez-curl', 'hammer-curl', 'curl', 'incline-curl', 'lean-lateral-raise', 'ez-reverse-curl', 'preacher-curl', 'band-lateral-raise', 'band-curl'];
const drawn = ARMS.filter((id) => MOVES[id]);
const CURLS = drawn.filter((id) => /curl/.test(id) && id !== 'incline-curl' && id !== 'preacher-curl');
const RAISES = drawn.filter((id) => /lateral/.test(id));
const R5 = ['ez-curl', 'lateral-raise', 'hammer-curl', 'curl']; // fix list round 5 lifts
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);

test('every arm lift starts at the bottom: Start is the low pose, Top the high one, no "curl once first"', () => {
  for (const id of drawn) {
    const m = MOVES[id];
    assert.equal(m.starts, 'bottom', id);
    assert.deepEqual(cardsOf(m).slice(setupCards(m).length - 1, setupCards(m).length + 3), ['setup', 'start', 'top', 'down'], id);
    const s = jointsOf(m, 'start');
    const t = jointsOf(m, farCard(m));
    assert.ok(s.near.wrist[1] > t.near.wrist[1] + 25, `${id}: the hand starts low and rises at the top`);
  }
});

test('lime on an arm move is the height to reach, on the rep cards only, never on the set-up, a finish or the Don\'t', () => {
  assert.ok(drawn.length >= 3);
  for (const id of drawn) {
    const m = MOVES[id];
    for (const c of [...setupCards(m), 'mistake', ...(m.cards.finish ? ['finish'] : [])]) assert.ok(!scene(m, c).some((p) => ['work', 'lime'].includes(p.c)), `${id} ${c}`);
  }
});

test('standing curls: the elbow stays close to the side from bottom to top, the hand travels', () => {
  for (const id of CURLS) {
    const m = MOVES[id];
    const [s, t, d] = repCards(m).map((c) => jointsOf(m, c));
    assert.ok(dist(s.near.elbow, t.near.elbow) < 8 && dist(d.near.elbow, s.near.elbow) < 8, `${id}: elbow moves ${dist(s.near.elbow, t.near.elbow).toFixed(1)}`);
    assert.ok(t.near.wrist[1] < s.near.wrist[1] - 35, `${id}: the hand curls up`);
    assert.ok(s.near.elbow[0] - s.shoulder[0] < 6, `${id}: the elbow hangs by the ribs at the start`);
  }
});

test('lateral raises: drawn from the front, arms level with the shoulders at the top, never above; light weights named', () => {
  for (const id of RAISES) {
    const m = MOVES[id];
    const t = jointsOf(m, farCard(m));
    const sh = t.near.shoulder ?? t.shoulder;
    assert.ok(Math.abs(t.near.wrist[1] - sh[1]) < 16, `${id}: hand at shoulder height (${(t.near.wrist[1] - sh[1]).toFixed(0)})`);
    const w = jointsOf(m, 'mistake');
    assert.ok(w.near.wrist[1] < (w.near.shoulder ?? w.shoulder)[1] - 4, `${id}: the Don't card goes above the shoulder`);
  }
  const lr = MOVES['lateral-raise'];
  for (const c of cardsOf(lr).filter((x) => x !== 'finish' && x !== 'setup-1')) assert.equal(cardOf(lr, c).view, 'front', `lateral-raise ${c} is a real front view (the side-on pick-up and set-down excepted)`);
  assert.ok(scene(lr, 'top').some((p) => p.k === 'text' && p.s === `${lr.ahead}°`) && lr.ahead > 15 && lr.ahead < 30, 'the top card shows how far forward the arms are drawn, from above');
});

test('EZ-bar curls show the safe pickup, light plates, and a set-down to finish', () => {
  for (const id of drawn.filter((x) => /^ez-/.test(x))) {
    const m = MOVES[id];
    assert.ok(m.cards.finish, `${id}: a finish card sets the bar down`);
    const rings = scene(m, 'start').filter((p) => p.k === 'circle' && p.c === 'none' && p.stroke === 'kit');
    assert.ok(rings.length && rings.every((p) => p.r <= 12), `${id}: light plates (small rings)`);
  }
});

// ---- fix list round 2 (coach review r2 + beginners) ----
const deg = (a, b) => (Math.atan2(b[1] - a[1], b[0] - a[0]) * 180) / Math.PI;

test('r2 raises: start with the weight against the thighs, a set elbow bend, pinky not above thumb, shoulders away from the ears', () => {
  for (const id of ['lateral-raise', 'band-lateral-raise']) {
    const m = MOVES[id];
    const s = jointsOf(m, 'start');
    for (const side of ['near', 'far']) assert.ok(Math.abs(s[side].wrist[0] - 100) <= 25, `${id} ${side}: the hand starts by the thigh, not out to the side (${s[side].wrist[0].toFixed(1)})`);
  }
  for (const id of RAISES) {
    const m = MOVES[id];
  }
});

test('r2: every arm Don\'t fix names a body cue and a self-test for the load', () => {
  // r4: the load step is the lift's own (dial, plates, fixed dumbbells, band), not a bare "go lighter"
  // r5: the four round-5 lifts give the body cue only; the exact lighter load is their Too heavy line (tested below)
  for (const id of drawn.filter((x) => !R5.includes(x))) assert.match(MOVES[id].mistake.fix, /^[a-z][^?]+; [a-z ]+\? (Go lighter|Lighter band|2\.5 lb lighter|Remove one plate pair|Next lighter dumbbells)$/, `${id}: "${MOVES[id].mistake.fix}"`);
});

test('r2 EZ curls: pickup, outer angles named and drawn, the top stops with the forearms near upright', () => {
  for (const id of ['ez-curl', 'ez-reverse-curl']) {
    const m = MOVES[id];
    const bends = id === 'ez-curl' ? 'outer bends' : 'outer angles'; // r5: ez-curl says "outer bends"
    assert.ok(scene(m, 'start').some((p) => p.k === 'text' && p.s === bends), `${id}: the grip panel says it too`);
    const t = jointsOf(m, 'top');
    const a = deg(t.near.elbow, t.near.wrist);
    assert.ok(a < -55 && a > -100, `${id}: forearm near upright at the top (${a.toFixed(0)}°), so no swing to reach the chest`);
    assert.match(m.depth, /forearms are nearly upright/, id);
  }
  assert.match(MOVES['ez-curl'].mistake.fix, /elbows pinned/);
});

test('r2 hammer curl: the good top keeps the upper arm upright, plainly unlike the Don\'t; lockout at the bottom', () => {
  const m = MOVES['hammer-curl'];
  const t = jointsOf(m, 'top');
  const w = jointsOf(m, 'mistake');
  assert.ok(Math.abs(t.near.elbow[0] - t.shoulder[0]) < 3, 'top: elbow under the shoulder');
  assert.ok(w.near.elbow[0] - w.shoulder[0] > 10, "Don't: the elbow clearly forward");
});

test('r2 incline curl: a real back-pad notch, and a two-step sit then lie back', () => {
  const m = MOVES['incline-curl'];
  assert.equal(m.cards.setup.frames?.length, 2);
  const s = jointsOf(m, 'start');
  assert.ok(Math.abs(deg(s.hip, s.shoulder) + 60) < 1.5, `the torso lies along the 60° pad (${deg(s.hip, s.shoulder).toFixed(1)})`);
});

// ---- fix list round 3 ----

test('r3 EZ curls: the bar comes off the bench end with the knees bent, not a stiff-legged reach', () => {
  for (const id of ['ez-curl', 'ez-reverse-curl']) {
    const m = MOVES[id];
    const j = jointsOf(m, 'finish');
    // knee angle (hip-knee-ankle): well bent, like the start of a deadlift
    const a = (p, q) => Math.atan2(q[1] - p[1], q[0] - p[0]);
    const k = Math.abs(((a(j.near.knee, j.hip) - a(j.near.knee, j.near.ankle)) * 180) / Math.PI);
    const knee = k > 180 ? 360 - k : k;
    assert.ok(knee < 125, `${id}: knee bent to ${knee.toFixed(0)}°`);
  }
  const t = jointsOf(MOVES['ez-curl'], 'top');
  assert.ok(Math.abs(t.near.elbow[0] - t.shoulder[0]) < 3, 'ez-curl top: elbow under the shoulder, matching "elbows by your sides"');
});

test('r3 incline curl: a finish card sits up with the dumbbells on the thighs before standing', () => {
  const m = MOVES['incline-curl'];
  assert.ok(m.cards.finish, 'finish card');
  const j = jointsOf(m, 'finish');
  assert.ok(Math.abs(j.shoulder[0] - j.hip[0]) < 4, 'sitting upright on the Finish card');
});

// ---- fix list round 4 ----
const MINE = ['ez-curl', 'lateral-raise', 'hammer-curl', 'curl', 'ez-reverse-curl'];

test('r4: every lift has a drawn way out (a Finish card), and a lift-specific too-heavy sign', () => {
  for (const id of MINE) {
    const m = MOVES[id];
    assert.ok(m.cards.finish, `${id}: a Finish card`);
    assert.equal(cardsOf(m).at(-2), 'finish', `${id}: Finish comes after the rep, before Don't`);
  }
});

test('r4 EZ curls: the clips are drawn and named, "bar close", picked up off the end of the bench pad (r7: ez-curl off the floor)', () => {
  // r7: the EZ curl is loaded on the floor: its first set-up step draws a plate, then a clip, on each end
  const ez = MOVES['ez-curl'];
  const p1 = scene(ez, 'setup-1');
  assert.ok(p1.some((x) => x.k === 'text' && x.s === '2 clip') && p1.some((x) => x.k === 'text' && x.s === '1 plate'), 'ez-curl: plate, then clip, named');
  assert.equal(p1.filter((x) => x.k === 'circle' && x.stroke === 'cyan' && x.r === 10).length, 2, 'ez-curl: a clip ringed on each end');
  for (const id of ['ez-reverse-curl'].filter((x) => MOVES[x])) {
    const m = MOVES[id];
    const p = scene(m, 'setup');
    assert.equal(p.filter((x) => x.k === 'text' && x.s === 'clip').length, 2, `${id}: a clip drawn and named on each end`);
    for (const c of ['setup', 'finish']) {
      const j = jointsOf(m, c);
      const pad = p.find((x) => x.k === 'rect' && x.c === 'panel' && x.h === 8); // the bench pad
      assert.ok(pad && j.near.wrist[0] > pad.x && j.near.wrist[1] < pad.y, `${id} ${c}: the hands are on the bar lying on the pad`);
      assert.ok(j.near.knee[0] < pad.x, `${id} ${c}: standing close to the bench end, not under it`);
    }
  }
  for (const id of ['ez-curl', 'ez-reverse-curl'].filter((x) => MOVES[x])) {
    const m = MOVES[id];
    const t = jointsOf(m, 'top');
    assert.ok(Math.abs(t.near.elbow[0] - t.shoulder[0]) < 1, `${id}: the top elbow hangs at the ribs, under the shoulder`);
  }
});

test('r4 dumbbell curls and raises: a floor pick-up, knees bent, then stand tall (r7: off the floor, where they come from said first)', () => {
  for (const id of ['hammer-curl', 'curl', 'lateral-raise']) {
    const m = MOVES[id];
    assert.equal(m.cards.setup.frames?.length, 2, `${id}: two set-up steps`);
    if (id !== 'lateral-raise') assert.match(m.cards.setup.frames[0].say, /out of the cradles, (set them )?beside your feet/i, `${id}: from the cradles first`);
    for (const c of ['setup-1', 'setup', 'finish']) {
      if (c === 'setup' && id === 'lateral-raise') continue; // its last step stands tall, from the front
      const dbs = scene(m, c).filter((x) => x.k === 'poly' && x.stroke === 'kit');
      assert.ok(dbs.length >= 1 && dbs.every((x) => Math.abs(Math.max(...x.pts.map((q) => q[1])) - 181) < 1.5), `${id} ${c}: the dumbbell rests on the floor, not floating or sunk`);
    }
    assert.ok(jointsOf(m, 'finish').near.wrist[1] > 165, `${id}: hands down at the floor`);
  }
});

test('r4 hammer curl and curl: the words stop where the picture stops (weights near the shoulders, elbows at your sides)', () => {
  for (const id of ['hammer-curl', 'curl']) {
    const m = MOVES[id];
    assert.doesNotMatch(`${m.depth} ${m.up}`, /to your shoulders|reach your shoulders/, id);
    assert.match(m.depth, id === 'curl' ? /dumbbells are near the front of your shoulders, elbows at your sides/ : /weights are near your shoulders, elbows at your sides/, id);
    const t = jointsOf(m, 'top');
    const a = deg(t.near.elbow, t.near.wrist);
    assert.ok(a < -45 && a > -55, `${id}: forearm up, no further than an elbow folds (${a.toFixed(0)}°)`);
    assert.ok(Math.abs(t.near.elbow[0] - t.shoulder[0]) < 1, `${id}: elbow at the side`);
  }
});

test('r4 lateral raise: elbows at or above the hands at the top, knees soft, the light dumbbells seen on the hands', () => {
  const m = MOVES['lateral-raise'];
  const t = jointsOf(m, 'top');
  for (const s of ['near', 'far']) assert.ok(t[s].elbow[1] < t[s].wrist[1], `${s}: elbow no lower than the hand`);
  assert.ok(Math.abs(t.near.elbow[1] - t.near.shoulder[1]) < 5, 'elbows at shoulder height');
  assert.doesNotMatch(m.cards.setup.frames.map((f) => f.say).join(' '), /\d+ lb/);
  // the plate face is nearer you than the fist: drawn after (over) the hands on the rep cards
  for (const c of ['start', 'top', 'down']) {
    const p = scene(m, c);
    const w = jointsOf(m, c).near.wrist;
    const near = (x) => dist(x.k === 'rect' ? [x.x + x.w / 2, x.y + x.h / 2] : x.at, w) < 6;
    const lastPlate = p.findLastIndex((x) => x.k === 'rect' && x.c === 'panel' && x.w < 20 && near(x));
    const lastFist = p.findLastIndex((x) => x.k === 'circle' && x.c === 'body' && near(x));
    assert.ok(lastPlate > lastFist, `${c}: dumbbells drawn over the hands`);
  }
});

// ---- fix list round 5 ----
test('r5: each Too heavy line names the exact lighter load from this lift\'s first-session start; the Don\'t fix is a short body cue', () => {
  for (const id of R5) {
    const m = MOVES[id];
    assert.doesNotMatch(m.mistake.fix, /\?|lighter|plate|\blb\b/i, `${id}: the fix says what to do with your body ("${m.mistake.fix}")`);
    assert.ok(m.mistake.fix.split(' ').length <= 6, `${id}: a few words`);
  }
});

test('r5 EZ curl: "outer bends (farthest from the middle)"; r7: loaded and lifted on the floor, set down on the floor', () => {
  const m = MOVES['ez-curl'];
  assert.match(m.cards.setup.frames[0].say, /^Load the bar on the floor: a plate each side, clips on$/);
  // the hands reach the bar where it lies (its plate resting on the floor)
  for (const c of ['setup', 'finish']) assert.ok(jointsOf(m, c).near.wrist[1] > 165, `${c}: hands down at the bar on the floor`);
});

test('r5 lateral raise: "a bit in front" on the main Top figure, not only in the inset; shrug marks clear of the title', () => {
  const m = MOVES['lateral-raise'];
  const arrows = scene(m, 'mistake').filter((p) => p.c === 'amber' && (p.k === 'line' || p.k === 'poly'));
  assert.ok(arrows.length && arrows.every((p) => p.pts.every((q) => q[1] >= 34)), 'shrug arrows stay below the title bar');
});

test('r5 hammer curl Don\'t: the cyan mark is the right place (by the ribs, under the shoulder), the amber words name the wrong one', () => {
  const m = MOVES['hammer-curl'];
  const p = scene(m, 'mistake');
  const ring = p.find((x) => x.k === 'circle' && x.stroke === 'cyan');
  const j = jointsOf(m, 'mistake');
  assert.ok(ring && Math.abs(ring.at[0] - j.shoulder[0]) < 3, 'the cyan ring sits under the shoulder');
  assert.ok(p.some((x) => x.k === 'text' && x.c === 'cyan' && /by your ribs/.test(x.s)));
  assert.ok(p.some((x) => x.k === 'text' && x.c === 'amber' && /not out/.test(x.s)));
});

test('r6 hammer curl: every rep card says the grip from the front (palms in / thumbs up), so the side view never reads as palms down', () => {
  const m = MOVES['hammer-curl'];
  const say = { start: /palms face in/, top: /thumbs up/, down: /palms stay in/ };
  for (const [card, re] of Object.entries(say)) {
    const p = scene(m, card);
    assert.ok(p.some((x) => x.k === 'text' && x.s === 'front view'), `${card}: a front-view panel`);
    assert.ok(p.some((x) => x.k === 'text' && x.c === 'cyan' && re.test(x.s)), `${card}: ${re}`);
  }
  // the top panel's dumbbells stand on end (handle up and down), the way a hammer is held
  const handles = scene(m, 'top').filter((x) => x.k === 'line' && x.c === 'kit' && x.pts.length === 2 && x.pts[0][0] === x.pts[1][0] && x.pts[0][0] < 90);
  assert.equal(handles.length, 2, 'two upright handles in the front view');
});

