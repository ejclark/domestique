/**
 * The press group's technique pictures (incline and floor presses,
 * shoulder presses, triceps lifts): positions a beginner copies from the
 * picture, so they must be right in the geometry, not only in the words.
 * The shared checks (cards, cues, captions, limbs, feet, colors) live in
 * technique.test.js; these pin each lift's own positions.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { scene, cardsOf, cardOf, repCards, jointsOf, toCard, setupCards, title, poseOf } from '../../src/strength/card.js';
import { joints, FLOOR, THICK } from '../../src/strength/figure.js';

const J = (id, card) => jointsOf(MOVES[id], card);
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const has = (id) => Boolean(MOVES[id]);

test('presses: the working muscle shows green on the Start, Bottom and Up cards only', () => {
  for (const id of ['incline-press', 'seated-ohp', 'skull-crusher', 'triceps', 'ez-floor-press', 'floor-press', 'ohp', 'ez-ohp', 'close-press', 'kickback'].filter(has)) {
    for (const c of repCards(MOVES[id])) assert.ok(scene(MOVES[id], c).some((p) => p.c === 'work'), `${id} ${c}`);
    for (const c of ['setup', 'finish', 'mistake'].filter((c) => cardsOf(MOVES[id]).includes(c))) assert.ok(!scene(MOVES[id], c).some((p) => ['work', 'lime'].includes(p.c)), `${id} ${c}: no lime`);
  }
});

test('incline press: straight arms over the shoulders at the top, forearm upright at the bottom, the Don\'t card flares the elbows', () => {
  const s = J('incline-press', 'start');
  assert.ok(Math.abs(s.near.wrist[0] - s.shoulder[0]) <= 1 && dist(s.shoulder, s.near.wrist) > 54, 'straight arms over the shoulders');
  const b = J('incline-press', 'bottom');
  assert.ok(Math.abs(b.near.wrist[0] - b.near.elbow[0]) <= 3, 'wrist stacked over the elbow');
  const lean = (j) => (Math.atan2(j.shoulder[0] - j.hip[0], j.hip[1] - j.shoulder[1]) * 180) / Math.PI;
  assert.ok(lean(s) > 45 && lean(s) < 62, `torso about 30-45° above flat (lean ${lean(s).toFixed(0)}° from upright)`);
  assert.ok(scene(MOVES['incline-press'], 'mistake').some((x) => x.k === 'text' && x.s === 'from above'), 'the flare shows from above');
  assert.ok(scene(MOVES['incline-press'], 'bottom').some((x) => x.k === 'text' && x.s === '50°'), 'the Bottom card shows 50° from above');
});

test('shoulder presses: start at the shoulders (forearm upright, hands at chin height), arms straight over the shoulders at the top', () => {
  for (const id of ['seated-ohp', 'ohp', 'ez-ohp'].filter(has)) {
    assert.equal(MOVES[id].starts, 'bottom', `${id}: every rep starts at the shoulders`);
    const t = J(id, 'top');
    assert.ok(Math.hypot(dist(t.shoulder, t.near.wrist), t.near.z?.wrist ?? 0) > 54, `${id}: arms straight at the top`);
    assert.ok(Math.abs(t.near.wrist[0] - t.shoulder[0]) <= 3, `${id}: hands over the shoulders`);
    const b = J(id, 'start');
    assert.ok(Math.abs(b.near.wrist[0] - b.near.elbow[0]) <= 3 && b.near.wrist[1] < b.near.elbow[1], `${id}: forearm upright`);
    assert.ok(Math.abs(b.near.wrist[1] - (b.head[1] + 8)) <= 8, `${id}: hands at about chin height`);
    // the figure (scaled) stays under the title bar at the top of the press
    assert.ok(toCard(MOVES[id], t.near.wrist)[1] - 9 > 24, `${id}: the dumbbells clear the top edge`);
  }
});

test('skull crusher: the elbow stays put from top to bottom, the flared-elbow fault seen from above', () => {
  const s = J('skull-crusher', 'start');
  const b = J('skull-crusher', 'bottom');
  const u = J('skull-crusher', 'up');
  assert.ok(dist(b.near.elbow, u.near.elbow) < 3 && dist(b.near.elbow, s.near.elbow) < 3, 'only the forearm turns: the elbow stays where it was');
  assert.ok(b.near.elbow[1] < b.shoulder[1] - 20, 'elbow points up at the bottom');
  assert.ok(b.near.elbow[0] - b.shoulder[0] > 2 && b.near.elbow[0] - b.shoulder[0] < 8, 'upper arm tilted a little back toward the head, not straight up or toward the feet');
  assert.ok(s.near.wrist[1] < s.shoulder[1] - 50, 'arms long at the top');
  assert.ok(b.near.wrist[0] > b.head[0], 'bar ends at the head end, past the forehead');
  const p = scene(MOVES['skull-crusher'], 'mistake');
  assert.ok(p.some((x) => x.k === 'text' && x.s === 'seen from above,') && p.filter((x) => x.stroke === 'amber' && x.k === 'circle' && x.r === 5).length === 2, 'both flared elbows marked, seen from above');
});

test('overhead triceps: seated with the back on the pad, elbows up and still, the flared-elbow fault in a front-view inset', () => {
  const s = J('triceps', 'start');
  const b = J('triceps', 'bottom');
  const u = J('triceps', 'up');
  assert.ok(s.near.wrist[1] < s.shoulder[1] - 48, 'dumbbell straight overhead at the top');
  assert.ok(b.near.elbow[1] < b.shoulder[1] - 24 && dist(b.near.elbow, u.near.elbow) < 3, 'elbow up, and still from bottom to up');
  assert.ok(b.near.wrist[0] > b.head[0], 'the dumbbell goes behind the head');
  const p = scene(MOVES.triceps, 'mistake');
  assert.ok(p.some((x) => x.k === 'text' && x.s === 'front view'), 'front-view inset');
  assert.ok(p.filter((x) => x.c === 'amber' && x.k === 'circle').length >= 2, 'both flared elbows marked');
});

test('floor presses: back on the floor, the upper arm rests on it at the bottom, forearm upright, bar or dumbbells over the shoulders at the top', () => {
  for (const id of ['floor-press', 'ez-floor-press']) {
    const s = J(id, 'start');
    const b = J(id, 'bottom');
    assert.ok(Math.abs(s.hip[1] + 12.5 - FLOOR) < 1, `${id}: lying on the floor`);
    assert.ok(Math.abs(s.near.wrist[0] - s.shoulder[0]) <= 4 && s.near.wrist[1] < s.shoulder[1] - 45, `${id}: over the shoulders`);
    assert.ok(b.near.elbow[1] + THICK.upper / 2 >= FLOOR - 2, `${id}: the elbow is down on the floor`);
    assert.ok(Math.abs(b.near.wrist[0] - b.near.elbow[0]) <= 3, `${id}: wrist stacked over the elbow`);
  }
});

test('close-grip press: dumbbells touch the lower chest with the elbows tucked; the flare shows from above', () => {
  const b = J('close-press', 'bottom');
  assert.ok(b.near.elbow[0] < b.shoulder[0] - 20, 'elbow tucked toward the hips, not out level with the shoulder');
  assert.ok(b.near.wrist[1] > b.shoulder[1] - 26, 'dumbbells down at the chest');
  const p = scene(MOVES['close-press'], 'mistake');
  assert.ok(p.some((x) => x.k === 'text' && /from above/.test(x.s)), 'view-from-above inset');
  assert.ok(p.some((x) => x.k === 'text' && x.s === 'lying down'), 'it says the lifter is lying down');
});

test('kickback (r6, the first triceps step): left knee and hand on the flat bench, upper arm level at the side, only the forearm moves', () => {
  const m = MOVES.kickback;
  assert.equal(m.starts, 'bottom');
  const s = J('kickback', 'start');
  const t = J('kickback', 'top');
  const d = J('kickback', 'down');
  assert.ok(dist(s.near.elbow, d.near.elbow) < 2 && dist(s.near.elbow, t.near.elbow) < 3, 'the elbow stays put through the rep');
  assert.ok(Math.abs(s.near.elbow[1] - s.shoulder[1]) <= 3 && s.shoulder[0] - s.near.elbow[0] > 25, 'upper arm against the side, level with the floor, pointing back');
  assert.ok(Math.abs(s.near.wrist[0] - s.near.elbow[0]) <= 2 && s.near.wrist[1] > s.near.elbow[1] + 24, 'forearm hangs straight down at the start');
  assert.ok(dist(t.shoulder, t.near.wrist) > 54 && Math.abs(t.near.wrist[1] - t.shoulder[1]) <= 3, 'arm straight back, level, at the top');
  // r9 joint limits: the support arm stays long (the hand a little ahead of the shoulder), never folded
  assert.ok(s.far.wrist[0] >= s.shoulder[0] - 3 && s.far.wrist[0] - s.shoulder[0] < 40 && s.far.wrist[1] > s.shoulder[1] + 30, 'left hand on the bench at or a little ahead of the shoulder');
  assert.ok(Math.hypot(s.far.wrist[0] - s.shoulder[0], s.far.wrist[1] - s.shoulder[1]) > 48, 'the support arm stays long');
  assert.ok(s.far.knee[1] < FLOOR - 40, 'left knee up on the bench');
  const k = s.near.knee;
  assert.ok(k[0] < s.near.wrist[0] - 12, 'the hanging dumbbell has room in front of the standing thigh');
  const mi = J('kickback', 'mistake');
  assert.ok(mi.near.elbow[1] > s.near.elbow[1] + 20, 'the Don\'t card drops the elbow');
  assert.match(m.setup, /^Back pad flat\. The fixed 5 lb dumbbell on the floor by the bench\. Left knee and hand on the bench; bend the standing knee to lift it\.$/, 'r7: names the dumbbell (the fixed one)');
  const set = J('kickback', 'setup');
  assert.ok(set.near.wrist[1] > FLOOR - 16 && set.near.knee[1] > set.hip[1], 'Set up: the dumbbell is on the floor; the standing knee bends to reach it');
  assert.equal(m.cards.finish.pose, m.cards.setup.pose, 'the way out is the way in run backwards');
  assert.match(m.finish, /switch: right knee and right hand on the bench/);
  assert.match(m.perSide, /^All reps with the right arm, then switch/);
  assert.match(m.cards.start.say, /^Right upper arm/);
  assert.match(m.cards.start.say, /Stop while you could still do 2-3 more good reps\./);
  assert.match(m.up + m.cards.top.cues.map((q) => q.word).join(' ').replace(/\n/g, ' '), /only the forearm moves/i);
  assert.match(m.up, /Pause 1 s/);
  assert.equal(m.tooHeavy, 'the upper arm drops or swings: use the fixed 3 lb dumbbell.', 'the start is the fixed 5 lb dumbbell; the next one down is 3 lb');
  assert.doesNotMatch(m.finish + m.cards.start.say + m.up + m.down, /\b5 lb\b|practice|brace|or the bench end/i, 'no weight number beyond naming the dumbbell (the start line owns it), no slang, one default');
  assert.doesNotMatch(m.setup, /practice|brace/i);
});

test('every press ends with straight arms over the shoulder joints, and has a Finish card (the safe way out)', () => {
  for (const id of ['db-bench', 'incline-press', 'floor-press', 'ez-floor-press', 'close-press', 'seated-ohp', 'ohp', 'ez-ohp'].filter(has)) {
    const m = MOVES[id];
    const t = J(id, m.starts === 'bottom' ? 'top' : 'start');
    assert.ok(Math.hypot(dist(t.shoulder, t.near.wrist), t.near.z?.wrist ?? 0) > 54, `${id}: arms straight at the top (soft lockout)`);
    assert.ok(Math.abs(t.near.wrist[0] - t.shoulder[0]) <= 3, `${id}: hands right over the shoulder joints`);
    assert.ok(cardsOf(m).includes('finish'), `${id}: a Finish card`);
  }
  for (const id of ['skull-crusher', 'triceps']) assert.ok(cardsOf(MOVES[id]).includes('finish'), `${id}: a Finish card`);
});

test('round 4: bench and incline get in and out on full-size cards, bench settings in words, their own too-heavy sign', () => {
  for (const id of ['db-bench', 'incline-press']) {
    const m = MOVES[id];
    // round 8: each step of the way in is its own full-size card; fix list r7: sit, kick each knee (dumbbells to
    // the chest), press up to straight arms
    assert.deepEqual(setupCards(m), ['setup-1', 'setup-2', 'setup'], `${id}: three full-size steps`);
    assert.deepEqual(['setup-1', 'setup-2', 'setup'].map((c) => title(m, c)), ['Get in 1', 'Get in 2', 'Get in 3']);
    const k = jointsOf(m, 'setup-2');
    assert.ok(k.near.knee[1] < k.hip[1] - 25 && k.far.knee[1] > k.hip[1] - 5, `${id}: Get in 2, one knee kicked up, the other foot down`);
    assert.ok(dist(k.near.wrist, jointsOf(m, 'bottom').near.wrist) < 12, `${id}: Get in 2, the kicked dumbbell is up at the chest`);
    assert.equal(poseOf(m, 'setup'), m.cards.bottom.pose, `${id}: Get in 3 presses up from the chest`);
    assert.equal(cardOf(m, 'setup').ghost, 'start', `${id}: Get in 3 shows straight arms as a ghost`);
    assert.match(cardOf(m, 'setup-2').say, /^Hold both tight\. Lie back and kick the right knee up so that dumbbell rides to your chest, then the left/); // r8: say what the kick does
    const sit = jointsOf(m, 'setup-1');
    assert.ok(sit.hip[1] < FLOOR - 30, `${id}: Get in 1 sits on the bench`);
    const s1 = scene(m, 'setup-1');
    assert.ok(s1.findLastIndex((p) => p.k === 'poly' && p.stroke === 'kit') > s1.findLastIndex((p) => p.k === 'cap' && p.c === 'body' && p.w >= THICK.thigh), `${id}: Get in 1 draws the dumbbell on the thigh over the body`);
    const f = joints(m.cards.finish.pose);
    assert.ok(f.near.knee[1] < f.hip[1] - 25 && Math.abs(f.near.wrist[1] - f.shoulder[1]) < 30, `${id}: way out, dumbbells at the chest, knees up`);
    const fj = joints(m.cards.finish.pose);
    assert.ok(fj.near.knee[1] < fj.hip[1] - 25 && fj.far.knee[1] < fj.hip[1] - 25, `${id}: the way out, both knees up under the dumbbells`);
    const fin = scene(m, 'finish');
    assert.ok(fin.some((p) => p.k === 'text' && p.s === 'sit up') && fin.some((p) => p.k === 'text' && p.s === '2'), `${id}: the Finish card draws step 2, sitting up`);
    assert.ok(!fin.some((p) => ['work', 'lime'].includes(p.c)), `${id}: no lime on the way out`);
    const cues = m.cards.start.cues.map((q) => q.word.replace(/\n/g, ' '));
    assert.ok(cues.includes('Blades back and down') && cues.includes('Feet flat'), `${id}: start cues name the blades and feet`);
    assert.doesNotMatch(m.setup, /or 45°/, `${id}: one bench default`);
    assert.match(m.finish, /Never drop them out to the sides: it breaks the dials\./, `${id}: the reason, so it isn't read as banning the bail (r7)`);
    assert.match(m.cards.start.say, id === 'db-bench' ? /elbows halfway out from your sides/ : /elbows about 45° from your sides/);
    assert.equal(m.cards.bottom.inset.label, `✓ elbows ${id === 'db-bench' ? 60 : 50}°`, `${id}: the inset says which arms are right`);
    assert.match(m.tooHeavy, /^elbows flare or (the dumbbells|they) wobble: 2\.5 lb lighter/);
    assert.doesNotMatch(m.setup, /practice/i, `${id}: one start weight only (r7: a practice weight read as a second start)`);
    assert.match(m.up, /Stop while you could still do 2-3 more good reps\./, `${id}: one reps-in-reserve rule (r5)`);
    assert.match(m.finish, /hold them tight, knees up, rock up to sitting/, `${id}: how to roll up holding two dumbbells (r5)`);
    // r5: the dumbbell on the knee is drawn in front (not hidden behind the thigh or forearm), halo and all
    for (const c of ['setup-2', 'finish']) {
      const P = scene(m, c);
      const halo = P.findIndex((p) => p.k === 'poly' && p.stroke === 'bg');
      assert.ok(halo > P.findLastIndex((p) => p.k === 'cap' && p.c === 'body' && p.w >= THICK.thigh), `${id} ${c}: the dumbbell on the knees is drawn over the body`);
      const w = jointsOf(m, c).near;
      assert.ok(w.wrist[0] > w.knee[0], `${id} ${c}: hands on the dumbbells past the knee, toward the chest`);
    }
  }
  assert.match(MOVES['db-bench'].setup, /^Back pad and seat flat\./);
  // r7: Get in 1 on the incline sits back against the 30° pad, leaning on it, not upright on the seat edge
  const sit = jointsOf(MOVES['incline-press'], 'setup-1');
  const lean = (Math.atan2(sit.shoulder[0] - sit.hip[0], sit.hip[1] - sit.shoulder[1]) * 180) / Math.PI;
  assert.ok(lean > 30 && lean < 60, `incline Get in 1 leans back on the pad (${lean.toFixed(0)}°)`);
  assert.ok(sit.hip[0] > 84, 'incline Get in 1: hips back by the hinge');
  const pad = MOVES['incline-press'].kit().find((p) => p.k === 'cap');
  assert.ok(Math.abs((Math.atan2(pad.a[1] - pad.b[1], pad.b[0] - pad.a[0]) * 180) / Math.PI - 30) < 3, 'the back pad is drawn at about 30°');
  assert.match(MOVES['incline-press'].setup, /^Back pad 2nd notch up from flat \(30°\), seat one notch up \(10°\)/, 'bench settings as notches: 15° is the 1st (r6)');
  const seat = MOVES['incline-press'].kit().find((p) => p.k === 'poly');
  assert.ok(seat && seat.pts[0][1] < seat.pts[1][1] - 8, 'the seat is drawn tilted up at the front (10°)');
});

test('round 3-4: seated press uses the most upright pad (85°), seat 10°, head neutral, head forward a little at the top', () => {
  const m = MOVES['seated-ohp'];
  assert.match(m.setup, /^Back pad all the way up \(85°\), seat one notch up \(10°\)\. Shake-test each dial: plates must not move\. Then set them by the seat\.$/);
  assert.equal(m.tooHeavy, 'back arches off the pad: 2.5 lb lighter (back in its cradle, turn the dial).');
  // r7: three full-size steps, and BOTH dumbbells come up: the right knee kicks one, then the left knee the other
  assert.deepEqual(setupCards(m).map((c) => title(m, c)), ['Get in 1', 'Get in 2', 'Get in 3']);
  assert.ok(!m.scale, 'no shrink: the kick is drawn big');
  const k = jointsOf(m, 'setup-2');
  assert.ok(k.near.knee[1] < k.hip[1] - 30 && k.far.knee[1] > k.hip[1] - 5, 'Get in 2: the right knee high, the left foot down');
  assert.ok(k.near.wrist[1] < k.near.knee[1] && Math.abs(k.near.wrist[0] - k.near.knee[0]) < 10, 'the hand on the dumbbell standing on that knee');
  const k2 = jointsOf(m, 'setup');
  assert.ok(k2.far.knee[1] < k2.hip[1] - 20 && k2.near.knee[1] > k2.hip[1] - 5, 'Get in 3: the left knee up, the right foot down');
  assert.ok(dist(k2.near.wrist, J('seated-ohp', 'start').near.wrist) < 3, 'Get in 3: the right one already at its shoulder');
  assert.match(cardOf(m, 'setup-2').say, /right knee/);
  assert.match(cardOf(m, 'setup').say, /left knee/);
  for (const c of ['setup-2', 'setup']) {
    const set = scene(m, c);
    assert.ok(set.findIndex((p) => p.k === 'poly' && p.stroke === 'bg') > set.findLastIndex((p) => p.k === 'cap' && p.c === 'body' && p.w >= THICK.thigh), `${c}: the kicked dumbbell is drawn over the thigh`);
  }
  const s1 = scene(m, 'setup-1');
  assert.ok(s1.findLastIndex((p) => p.k === 'poly' && p.stroke === 'kit') > s1.findLastIndex((p) => p.k === 'cap' && p.c === 'body' && p.w >= THICK.thigh), 'Get in 1: the near dumbbell on its thigh drawn over the body');
  assert.ok(m.cards.top.cues.some((q) => /forehead/.test(q.word)) && !m.cards.top.cues.some((q) => /neutral/.test(q.word)), 'the head moves once past the forehead, on the Top card only');
  assert.match(m.up, /Once they pass your forehead, move your head slightly forward between your arms\./);
  assert.doesNotMatch(m.setup, /75°/);
  assert.doesNotMatch(m.up, /biceps by your ears/);
  assert.doesNotMatch(m.up, /slightly through/, 'plain words, not gym slang');
  const t = J('seated-ohp', 'top');
  assert.ok(t.head[0] < t.near.elbow[0] - 3, 'the head shows in front of the arm at the top');
  assert.ok(m.cards.start.cues.some((q) => /Head\nneutral/.test(q.word)));
});

test('round 3-5: skull crusher lowers to a hand\'s width past the head, never over the face; empty bar, no clips; in and out with the bar on the chest', () => {
  const m = MOVES['skull-crusher'];
  const b = J('skull-crusher', 'bottom');
  assert.ok(b.near.wrist[0] >= b.head[0] + THICK.head, 'the bar ends past the top of the head, not over the face');
  const gap = dist(b.near.wrist, b.head) - THICK.head;
  assert.ok(gap > 8 && gap < 16, `a hand's width from the head (${gap.toFixed(1)})`);
  assert.match(m.depth, /a hand's width above your head/);
  assert.doesNotMatch(m.depth + m.cards.start.say, /forehead|tilt once/i);
  const start = scene(m, 'start');
  assert.ok(start.some((p) => p.k === 'line' && p.c === 'cyan' && p.dash) && start.some((p) => p.k === 'text' && /set this tilt/.test(p.s)), 'the tilt is drawn as an angle on Start');
  assert.ok(start.some((p) => p.k === 'text' && p.s === 'inner bends') && !start.some((p) => p.k === 'text' && /clips/.test(p.s)), 'the grip panel: inner bends, no clips at an empty bar');
  assert.doesNotMatch(m.setup + m.finish + m.cards.start.say, /clips/i);
  assert.match(m.cards.start.say, /inner bends \(closest to the middle\); outer if elbows ache/);
  assert.match(m.setup, /^After kickbacks feel easy\. Back pad flat\. Bar on the floor by the bench end; lift it with a flat back\.$/, 'r7: where the bar comes from');
  assert.match(cardOf(m, 'setup-1').say, /^Squat to lift it off the floor; sit/, 'r7: picking it up is its own step, before sitting');
  assert.match(m.finish, /lower the bar to your chest, like a close-grip press\. Hold it, sit up, set it on the floor\./, 'never back across the face (coach r6); down on the floor (r7)');
  assert.equal(m.mistake.fix, 'elbows point up, no wider than hands');
  assert.equal(m.tooHeavy, 'elbows flare or upper arms move: use the fixed 8 lb dumbbell instead (the overhead extension).', 'r6: the empty bar is the start, so the lighter step is the overhead extension');
  assert.match(m.up, /Stop while you could still do 2-3 more good reps\./);
  const end = m.hold(J('skull-crusher', 'start'), 'start').near;
  assert.ok(!end.some((p) => p.k === 'circle' && p.r > 9.5), 'an empty bar: the collar round the fist, no plate ring (a 5 lb plate is 10.5)');
  for (const c of ['start', 'bottom', 'up']) assert.ok(m.cards[c].cues.some((q) => /elbows in/i.test(q.word.replace(/\n/g, ' '))), `${c}: pull the elbows in`);
  assert.deepEqual(setupCards(m).map((c) => title(m, c)), ['Get in 1', 'Get in 2'], 'round 8: sitting, then lying back, each full size');
  const lie = J('skull-crusher', 'setup');
  assert.ok(Math.abs(lie.near.wrist[1] - lie.shoulder[1]) < 20 && cardOf(m, 'setup').ghost === 'start', 'lying back with the bar on the chest; the press up drawn as a ghost');
  const sit = jointsOf(m, 'setup-1');
  assert.ok(Math.abs(sit.near.wrist[1] - sit.shoulder[1]) < 30 && sit.hip[1] < FLOOR - 30, 'Get in 1: sitting, the bar held to the chest');
  const fin = scene(m, 'finish');
  assert.ok(fin.some((p) => p.k === 'text' && p.s === 'sit up'), 'the way out: 2 sit up');
  const one = fin.find((p) => p.k === 'text' && /^1 /.test(p.s));
  const two = fin.find((p) => p.k === 'text' && p.s === '2');
  assert.ok(one.at[0] < two.at[0] && one.at[1] <= two.at[1] + 30, 'r7: 1 reads before 2, left to right');
});

test('round 4 / r7: overhead triceps, the fixed dumbbell, one back position (75°), in and out straight up and down in front', () => {
  const m = MOVES.triceps;
  assert.doesNotMatch(m.setup + m.finish, /SelectTech|adjustable|dial/, 'fixed dumbbells only');
  assert.match(m.setup, /^Back pad one notch below the top \(75°\), seat one notch up \(10°\)\. Use a fixed dumbbell: its ends can't slide\.$/);
  assert.doesNotMatch(m.setup, /\d+ lb/, 'r8: the start line owns the weight');
  // r8: one grip phrase on every card that names the grip; the Up card: forearms move, elbows stay up
  assert.match(m.cards.start.say, /both hands cup the top plate, thumbs around the handle/i);
  assert.match(cardOf(m, 'setup-2').say, /both hands cup the top plate/);
  assert.match(m.up, /^only the forearms move; elbows stay pointing up\./);
  assert.match(m.cards.up.cues[0].word.replace(/\n/g, ' '), /^Forearms move, elbows stay up$/);
  assert.match(m.depth, /less is fine/);
  assert.ok(m.cards.bottom.cues.some((q) => /not near neck/.test(q.word.replace(/\n/g, ' '))), 'bottom: behind the head, never near the neck');
  assert.equal(m.tooHeavy, 'elbows flare or your back arches: use the fixed 5 lb dumbbell.');
  assert.match(m.cards.start.say, /^Both hands cup the top plate, thumbs around the handle\./);
  // r7: one back position; never "sit forward" (it fought "back on the pad")
  const all = [m.setup, m.depth, m.up, m.finish, m.cards.start.say, ...cardsOf(m).flatMap((c) => (cardOf(m, c).cues ?? []).map((q) => q.word)), ...cardsOf(m).filter((c) => c.startsWith('setup-')).map((c) => cardOf(m, c).say)].join(' ');
  assert.doesNotMatch(all, /sit forward|85°/i);
  assert.match(m.up, /Stop while you could still do 2-3 more good reps\./);
  assert.equal(m.finish, 'Bend your elbows and bring it down in front to your chest, then onto your thigh.');
  assert.match(m.depth, /forearms about level/);
  assert.match(m.cards.start.say, /ribs down/i);
  const pad = m.kit().find((p) => p.k === 'cap');
  const deg = (Math.atan2(pad.a[1] - pad.b[1], pad.b[0] - pad.a[0]) * 180) / Math.PI;
  assert.ok(Math.abs(deg - 75) < 2, `the back pad is drawn at 75° (${deg.toFixed(0)})`);
  // the back lies along the pad
  const s0 = J('triceps', 'start');
  const lean = (Math.atan2(s0.shoulder[0] - s0.hip[0], s0.hip[1] - s0.shoulder[1]) * 180) / Math.PI;
  assert.ok(Math.abs(lean - 15) < 3, `torso along the 75° pad (${lean.toFixed(0)}° from upright)`);
  // the way in, three steps: on end on the thigh, to the chest, pressed straight up in front of the face
  assert.deepEqual(setupCards(m).map((c) => title(m, c)), ['Get in 1', 'Get in 2', 'Get in 3']);
  const t1 = J('triceps', 'setup-1');
  assert.ok(t1.near.wrist[1] > t1.hip[1] - 30 && t1.near.wrist[0] < t1.hip[0] - 15, 'Get in 1: hands down on the thigh');
  assert.ok(dist(t1.near.wrist, t1.far.wrist) < 6, 'Get in 1: both hands on it');
  const c = J('triceps', 'setup-2');
  assert.ok(c.near.wrist[1] > c.shoulder[1] && c.near.wrist[1] > c.head[1] + 20 && c.near.elbow[1] > c.near.wrist[1], 'Get in 2: held at the chest, elbows down');
  assert.equal(cardOf(m, 'setup').ghost, 'start', 'Get in 3: the top drawn as a ghost');
  const head = J('triceps', 'setup').head;
  for (const a of [...cardOf(m, 'setup').arrows, ...m.cards.finish.arrows.slice(0, 1)]) {
    assert.equal(a.a[0], a.b[0], 'the press up and the way down are straight up and down, no arc');
    assert.ok(a.a[0] < head[0] - 20, 'the path is in front of the face');
  }
  // the dumbbell in front of the chest or face is drawn over the forearm, so it shows
  for (const id of ['setup-2', 'setup', 'finish']) {
    const P = scene(m, id);
    assert.ok(P.findIndex((p) => p.k === 'poly' && p.stroke === 'bg') > P.findLastIndex((p) => p.k === 'cap' && p.c === 'body' && p.w === THICK.fore), `${id}: dumbbell over the forearm`);
  }
  // Finish: 1 to the chest above 2 onto the thigh (labels read top to bottom)
  const [f1, f2] = m.cards.finish.arrows;
  assert.ok(/^1/.test(f1.label) && /^2/.test(f2.label) && f1.at[1] < f2.at[1], 'finish labels in order, top to bottom');
  const f = joints(m.cards.finish.pose);
  assert.ok(f.near.wrist[1] > f.shoulder[1] && m.cards.finish.ghost === 'start', 'finish: from arms straight overhead (ghost) down to the chest');
  const j = J('triceps', 'start');
  const bell = m.hold(j, 'start').near;
  assert.ok(bell.every((p) => (p.pts ?? [p.at ?? [0, Infinity]]).every((q) => q[1] >= j.near.wrist[1] - 6)), 'the dumbbell hangs from the cupped palms, only its top end above the wrists');
  assert.ok(scene(m, 'start').some((p) => p.k === 'text' && p.s === 'cup the top'), 'the grip from the front');
  assert.ok(m.cards.bottom.cues.some((q) => /don't flare/.test(q.word.replace(/\n/g, ' '))));
  // Bottom: the hanging dumbbell clears the pad (it ends above the pad's top end)
  const b = J('triceps', 'bottom');
  const low = Math.max(...m.hold(b, 'bottom').near.flatMap((p) => (p.pts ?? (p.at ? [p.at] : [])).map((q) => q[1])));
  const top = Math.min(pad.a[1], pad.b[1]) - pad.w / 2;
  assert.ok(low < top + 3 || b.near.wrist[0] > Math.max(pad.a[0], pad.b[0]) + pad.w / 2, 'the dumbbell clears the back pad');
});

test('round 6: a dumbbell held over the face or head gets the dial shake-test in Set up', () => {
  for (const id of ['db-bench', 'incline-press', 'seated-ohp']) assert.match(MOVES[id].setup, /Shake-test each dial: plates must not move\./, id);
});
