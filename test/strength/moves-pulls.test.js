/**
 * The pulling lifts' pictures (moves: row, cs-row, ...; helpers in
 * figure-pulls.js). The shared checks live in technique.test.js; these pin
 * what a pull needs on top: the lime it paints itself is a muscle the
 * library says the lift works and shows only on the rep cards, and each
 * lift's key positions (the elbow ends by the ribs, the arm hangs long at
 * the bottom, the support stays put).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { scene, cardsOf, cardOf, farCard, repCards, jointsOf, setupCards } from '../../src/strength/card.js';
import { joints, FLOOR } from '../../src/strength/figure.js';
import { EXERCISES } from '../../src/strength/library.js';
import { PULL_MUSCLES, paint, topView, PAD, ON_PAD, PHONE_WORDS } from '../../src/strength/figure-pulls.js';

/** The back check's words as drawn on a card (fix list r7), joined into one sentence. */
const PHONE_SENTENCE = 'Back flat? Film one set from the side, phone at hip height.';
const phoneWords = (m, c) => scene(m, c).filter((p) => p.k === 'text' && p.c === 'cyan' && PHONE_WORDS.includes(p.s)).map((p) => p.s).join(' ');

const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const painted = Object.values(MOVES).filter((m) => m.paint);
/** The card with the arms long (the rep's start for starts: 'bottom'), and the pulled-in card. */
const longCard = (m) => (m.starts === 'bottom' ? 'start' : 'bottom');
const pulledCard = (m) => (m.starts === 'bottom' ? 'top' : 'start');

test('a pull paints only muscles the library says it works, only on the rep cards', () => {
  assert.ok(painted.length >= 2);
  for (const m of painted) {
    const ex = EXERCISES[m.id];
    for (const name of m.paint) {
      assert.ok(PULL_MUSCLES.includes(name), `${m.id}: ${name} is drawable`);
      assert.ok([...ex.muscles, ...ex.also].includes(name), `${m.id}: ${name} is in the library`);
    }
    for (const c of repCards(m)) assert.ok(scene(m, c).some((p) => p.c === 'lime'), `${m.id} ${c} shows the working muscle`);
    for (const c of ['setup', 'mistake']) assert.ok(!scene(m, c).some((p) => p.c === 'lime'), `${m.id} ${c} has no lime`);
  }
  assert.deepEqual(paint(joints(MOVES.row.cards.setup.pose), 'setup', ['back']), []);
  assert.throws(() => paint(joints(MOVES.row.cards.start.pose), 'start', ['quads']), /unknown pulling muscle/);
});

test('rows: the arm hangs long at the bottom, and at the top the elbow is back by the torso', () => {
  for (const id of ['row', 'cs-row']) {
    const m = MOVES[id];
    assert.equal(m.starts, 'bottom', `${id}: the rep starts with the arm long`);
    const b = joints(m.cards[longCard(m)].pose);
    assert.ok(dist(b.shoulder, b.near.wrist) > 50, `${id}: arm long at the bottom (${dist(b.shoulder, b.near.wrist).toFixed(1)})`);
    assert.ok(Math.abs(b.near.wrist[0] - b.shoulder[0]) < 6, `${id}: the dumbbell hangs under the shoulder`);
    const t = joints(m.cards[pulledCard(m)].pose);
    assert.ok(t.near.elbow[0] < t.shoulder[0] - 15, `${id}: the elbow ends behind the shoulder`);
    assert.ok(Math.abs(t.near.wrist[0] - t.near.elbow[0]) < 8, `${id}: forearm hangs under the elbow at the top`);
    assert.equal(m.tempo.down, 2);
    assert.equal(m.tempo.up, 1);
  }
});

test('one-arm row: the dumbbell starts and ends on the floor under the working shoulder, picked up with the standing knee bent', () => {
  const m = MOVES.row;
  for (const c of ['setup', 'finish']) {
    const j = joints(m.cards[c].pose);
    assert.ok(j.near.wrist[1] > FLOOR - 14, `${c}: the dumbbell is down on the floor`);
    assert.ok(Math.abs(j.near.wrist[0] - j.shoulder[0]) < 10, `${c}: under the shoulder`);
    const t = joints(m.cards.start.pose);
    assert.ok(j.hip[1] > t.hip[1] + 6, `${c}: the standing knee bends to get there, not a rounded reach`);
  }
  assert.match(m.setup, /^Back pad flat\. Left knee and hand on the bench, dumbbell in your right hand/, 'sides named (fix list r5)');
  assert.match(m.tooHeavy, /2\.5 lb lighter\. Put it back in its cradle and turn the dial/);
  assert.match(m.finish, /gently/);
});

test('one-arm row: knee and hand on the bench, other foot flat on the floor, in every card', () => {
  const m = MOVES.row;
  const y = m.supports[0].y;
  for (const c of cardsOf(m)) {
    const j = joints(m.cards[c].pose);
    assert.ok(j.far.knee[1] > y - 9 && j.far.knee[1] < y, `${c}: far knee on the pad (${j.far.knee[1].toFixed(1)})`);
    if (c !== 'mistake') assert.ok(j.far.wrist[1] > y - 9 && j.far.wrist[1] < y, `${c}: far hand on the pad`);
    else assert.ok(j.far.wrist[1] < y - 9, 'heaving lifts the hand off the pad: a straight arm can\'t follow the chest up');
    assert.equal(m.cards[c].pose.legs.near.foot, 0, `${c}: near foot flat`);
    assert.ok(j.near.ankle[1] > FLOOR - 7, `${c}: near foot on the floor`);
  }
  const mist = joints(m.cards.mistake.pose);
  const top = joints(m.cards.top.pose);
  assert.ok(mist.shoulder[1] < top.shoulder[1] - 8, 'the Don\'t card swings the chest up');
  const h = joints(m.cards.start.pose);
  const deg = (Math.atan2(h.hip[1] - h.shoulder[1], h.shoulder[0] - h.hip[0]) * 180) / Math.PI;
  assert.ok(deg > 5 && deg < 25, `shoulders a little above the hips, so the support arm fits straight (${deg.toFixed(1)}° up), not a shrug`);
  // r9 joint limits: a little ahead of the shoulder so the support arm stays long, never folded backward
  assert.ok(h.far.wrist[0] >= h.shoulder[0] - 10 && h.far.wrist[0] - h.shoulder[0] < 40, 'support hand at or a little ahead of the shoulder');
  assert.ok(Math.hypot(h.far.wrist[0] - h.shoulder[0], h.far.wrist[1] - h.shoulder[1]) > 48, 'the support arm stays long');
  assert.ok(top.near.wrist[0] < top.shoulder[0] - 15 && top.near.wrist[0] > top.hip[0], 'top: hand by the lower ribs, not up at the chest');
});

test('chest-supported row: the chest stays on the pad through the rep, and leaves it only on the Don\'t card', () => {
  const m = MOVES['cs-row'];
  const lean = (c) => m.cards[c].pose.lean;
  for (const c of cardsOf(m).filter((c) => c !== 'mistake' && c !== 'setup')) assert.equal(lean(c), 45, `${c}: torso along the 45° pad`);
  // set up (fix list r4): step 2, chest on the pad lifting the first dumbbell, is the big figure; step 1 a small panel
  assert.equal(m.cards.setup.pose.lean, 45, 'set up: the big figure is already on the pad');
  assert.ok(scene(m, 'setup').some((p) => p.k === 'text' && p.s === 'stand behind'), 'set up: step 1, standing behind the seat, in its panel');
  assert.match(m.setup, /^Back pad on the 3rd notch up from flat \(45°\), seat flat/, 'back pad as a notch (fix list r5)');
  assert.ok(scene(m, 'top').some((p) => p.k === 'text' && p.s === 'stops here'), 'the dashed line is named: elbow stops here');
  assert.match(m.setup, /45°/);
  assert.match(m.setup, /head clear/);
  assert.ok(lean('mistake') < 40);
});

test('the top-down view draws a T at 90 degrees and arms forward at 0', () => {
  const hands = (s) => topView(0, 0, 80, 80, s).filter((p) => p.k === 'circle' && p.r === 4.5).map((p) => p.at);
  const [l, r] = hands(90);
  assert.ok(Math.abs(l[1] - r[1]) < 1e-9 && r[0] - l[0] > 50, 'a T');
  const [l0, r0] = hands(0);
  assert.ok(Math.abs(r0[0] - l0[0] - 24) < 1e-9, 'forward, shoulder-width');
});

const shinDeg = (s) => (Math.atan2(s.knee[0] - s.ankle[0], s.ankle[1] - s.knee[1]) * 180) / Math.PI;
/** Angle at the knee, hip-knee-ankle: 180 = locked straight. */
const kneeDeg = (j, s) => {
  const u = [j.hip[0] - s.knee[0], j.hip[1] - s.knee[1]];
  const v = [s.ankle[0] - s.knee[0], s.ankle[1] - s.knee[1]];
  return (Math.acos((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))) * 180) / Math.PI;
};

test('hinges (dumbbell RDL, single-leg RDL, bent-over row): weight over mid-foot, knees soft, not a squat', () => {
  for (const id of ['rdl', 'sl-rdl', 'ez-row']) {
    const m = MOVES[id];
    for (const c of id === 'ez-row' ? ['start'] : ['start', 'bottom', 'up']) {
      const j = joints(m.cards[c].pose);
      const midFoot = (j.near.heel[0] + j.near.toe[0]) / 2;
      const hand = id === 'sl-rdl' ? j.far.wrist : j.near.wrist;
      assert.ok(Math.abs(hand[0] - midFoot) <= 10, // in front of the legs, not in them: the legs' own thickness puts it a little ahead of mid-foot
         `${id} ${c}: weight ${hand[0].toFixed(1)} over mid-foot ${midFoot.toFixed(1)}`);
      const k = kneeDeg(j, j.near);
      // r7: the RDLs keep the knee where it is (a small bend, the shin's angle fixed) while the hips go back
      if (id === 'ez-row') assert.ok(k > 135 && k < 176, `${id} ${c}: knee soft (${k.toFixed(1)}°), not locked or squatting`);
      else {
        const shin = (Math.atan2(j.near.knee[0] - j.near.ankle[0], j.near.ankle[1] - j.near.knee[1]) * 180) / Math.PI;
        assert.ok(shin > 8 && shin < 16 && k > 115, `${id} ${c}: knee bent a little and still (shin ${shin.toFixed(1)}°, knee ${k.toFixed(0)}°), not locked or squatting`);
      }
    }
  }
  for (const c of repCards(MOVES['ez-row'])) {
    const j = joints(MOVES['ez-row'].cards[c].pose);
    const k = kneeDeg(j, j.near);
    assert.ok(k > 135 && k < 176, `ez-row ${c}: knee soft (${k.toFixed(1)}°)`);
  }
  const et = joints(MOVES['ez-row'].cards.top.pose);
  const belly = et.hip[1] - (et.hip[1] - et.shoulder[1]) * 0.35;
  assert.ok(Math.abs(et.near.wrist[1] - belly) < 18 && et.near.wrist[0] < et.shoulder[0] - 8, 'ez-row top: the bar at the belly button, not the chest');
  // getting in and out (fix list r4): the knees bend to take the bar off the end of the bench pad; Put it back reverses it
  const er = MOVES['ez-row'];
  const pick = joints(er.cards.setup.pose);
  assert.ok(kneeDeg(pick, pick.near) < 120, `ez-row set up: the knees bend to reach the bar (${kneeDeg(pick, pick.near).toFixed(0)}°)`);
  assert.match(er.setup, /^Later lift: start with the chest-supported row instead/);
  const sq = joints(MOVES.rdl.cards.mistake.pose);
  assert.ok(shinDeg(sq.near) > 30 && kneeDeg(sq, sq.near) < 120, 'the RDL Don\'t card bends the knees into a squat');
  assert.equal(MOVES.rdl.mistake.fault, 'Knees bend into a squat');
});

test('single-leg RDL: the back toes stay on the floor (kickstand), the dumbbell is in the other hand', () => {
  const m = MOVES['sl-rdl'];
  for (const c of ['setup', 'start', 'bottom', 'up', 'mistake']) {
    const j = joints(m.cards[c].pose);
    assert.ok(j.far.ankle[0] < j.near.ankle[0] - 15, `${c}: back foot behind`);
    assert.ok(j.far.heel[1] < j.far.toe[1] - 8, `${c}: back heel up, toes down`);
  }
  assert.ok(cardOf(m, 'setup').cues.some((q) => /opposite hand/.test(q.word)), 'the dumbbell in the hand opposite the standing leg');
  for (const c of cardsOf(m)) assert.doesNotMatch(`${m.setup} ${m.finish} ${cardOf(m, c).say ?? ''} ${(cardOf(m, c).cues ?? []).map((q) => q.word).join(' ')}`, /front (leg|heel|knee)/i, `${c}: says standing leg, never front leg`);
  assert.match(m.perSide, /^All reps standing on your right foot\. Then put both feet down, pass it/);
  // r5: the kickstand toe just behind the standing heel (not lunge-far), sides named, the hand-over standing tall
  for (const c of ['setup', 'start', 'bottom', 'up', 'mistake']) {
    const j = joints(m.cards[c].pose);
    // r7: the back toe just behind the heel, on the floor
    assert.ok(j.near.heel[0] - j.far.toe[0] > 0 && j.near.heel[0] - j.far.toe[0] < 10, `${c}: back toes just behind the standing heel (${(j.near.heel[0] - j.far.toe[0]).toFixed(1)})`);
    assert.ok(j.far.toe[1] > FLOOR - 5, `${c}: back toes on the floor`);
  }
  assert.match(m.setup, /^The reps start on your right foot, dumbbell in the left hand/); // r8: leads Get in 1, so a preview
  assert.match(m.finish, /^Both feet down, pass it to the other hand\./);
  assert.match(m.setup, /Back toes touch the floor by your standing heel, for balance only\./);
  assert.ok(!scene(m, 'finish').some((p) => p.k === 'text' && /foot up/.test(p.s)), 'no foot-up version on the way out');
  assert.equal(phoneWords(m, 'bottom'), PHONE_SENTENCE, 'the back check in plain words (r7)');
  assert.ok(cardOf(m, 'bottom').cues.some((q) => /Back toes/.test(q.word)), 'Bottom: the back toes stay down');
  // round 4: picked up and set down with bent knees, hips level drawn from above, its own too-heavy sign
  for (const pose of [m.cards.finish.pose]) {
    const j = joints(pose);
    assert.ok(kneeDeg(j, j.near) < 120 && j.far.wrist[1] > FLOOR - 14, 'Finish: knees bent, the dumbbell down by the floor');
  }
  assert.ok(cardOf(m, 'setup-2').cues.some((q) => q.word === 'Knees\nbend'), 'Set up 2: the pick-up, full size, knees bent (round 8)');
  assert.match(cardOf(m, 'setup-1').say, /cradle/, 'Set up 1: where the dumbbell comes from (r7)');
  assert.ok(scene(m, 'bottom').some((p) => p.k === 'text' && p.s === 'hips level'), 'Bottom: hips level from above');
  assert.match(m.tooHeavy, /^hips open or back rounds: 2\.5 lb lighter\. Put it back in its cradle and turn the dial/);
  assert.match(m.cards.start.say, /^Wobbly\? Fingertips on a wall/);
});

test('push-up: one straight line head to heels at the top and bottom, hands under the shoulders, hips sag only on the Don\'t card', () => {
  const m = MOVES['push-up'];
  const off = (j) => {
    // how far the hip sits off the straight line from the ankle to the shoulder
    const a = j.near.ankle;
    const d = [j.shoulder[0] - a[0], j.shoulder[1] - a[1]];
    const h = [j.hip[0] - a[0], j.hip[1] - a[1]];
    return (d[0] * h[1] - d[1] * h[0]) / Math.hypot(...d);
  };
  for (const c of ['setup', 'start', 'bottom', 'up']) assert.ok(Math.abs(off(joints(m.cards[c].pose ?? m.cards[c].frames.at(-1).pose))) < 2, `${c}: straight line`);
  assert.equal(m.cards.setup.frames.length, 2, 'two-step set-up: on all fours, then step back');
  const t = joints(m.cards.start.pose);
  assert.ok(Math.abs(t.near.wrist[0] - t.shoulder[0]) < 4 && t.near.wrist[1] > FLOOR - 8, 'hands on the floor under the shoulders');
  const b = joints(m.cards.bottom.pose);
  assert.ok(b.shoulder[1] > t.shoulder[1] + 25, 'the chest goes down');
  assert.ok(off(joints(m.cards.mistake.pose)) > 8, 'the Don\'t card drops the hips below the line');
});

test('band moves: the band runs from the hand to its anchor, the anchor never moves, and the pull ends by the body', () => {
  const fp = MOVES['face-pull'];
  const br = MOVES['band-row'];
  for (const [m, at] of [[fp, [186, 38]], [br, [130, 165]]]) {
    assert.equal(m.starts, 'bottom', `${m.id}: the rep starts with the arms straight`);
    for (const c of cardsOf(m)) {
      const j = joints(m.cards[c].pose);
      const bands = m.kit(j, c).filter((p) => p.k === 'line' && p.c === 'kit');
      assert.ok(bands.some((p) => dist(p.pts[0], j.near.wrist) < 3 && dist(p.pts.at(-1), at) < 1), `${m.id} ${c}: band from the hand to the anchor`);
    }
  }
  const pulled = joints(fp.cards.top.pose);
  assert.ok(Math.abs(pulled.near.wrist[1] - pulled.head[1]) < 6, 'face pull ends with the hands at face height');
  assert.ok(pulled.near.elbow[1] < pulled.shoulder[1] && pulled.near.elbow[0] < pulled.shoulder[0], 'elbows high and back');
  assert.ok(pulled.near.wrist[1] < pulled.near.elbow[1] - 6, 'hands end higher than the elbows (turned out, knuckles back)');
  // no door anchor strap in the owner's kit: the card says so and gives the post or the pull-apart
  assert.match(fp.setup, /^Needs a door anchor strap \(not in your kit yet\)/);
  assert.match(fp.setup, /sturdy post about face height, never a door handle/);
  assert.match(fp.cards.start.say, /nicks/);
  assert.match(fp.up, /turn your thumbs back as you pull/);
  assert.match(fp.finish, /band goes slack/);
  const row = joints(fp.cards.mistake.pose);
  assert.ok(row.near.elbow[1] > row.shoulder[1] + 15, 'the Don\'t card drops the elbows');
  const seated = joints(br.cards.start.pose);
  assert.ok(seated.hip[1] > FLOOR - 16, 'band row: sitting on the floor');
  assert.ok(joints(br.cards.mistake.pose).shoulder[0] < seated.shoulder[0] - 15, 'the Don\'t card leans back');
});

test('band pull-apart: from the front, arms straight in front at the start, a T at the top with the band on the chest', () => {
  const m = MOVES['band-pull-apart'];
  assert.equal(m.starts, 'bottom');
  for (const c of repCards(m)) assert.equal(m.cards[c].view, 'front', `${c} drawn from the front`);
  for (const c of cardsOf(m)) {
    const j = jointsOf(m, c);
    const band = m.hold(j, c).near.filter((p) => p.c === 'kit');
    assert.ok(band.some((p) => dist(p.pts[0], j.far.wrist) < 3 && dist(p.pts[1], j.near.wrist) < 3), `${c}: the band runs hand to hand`);
  }
  const s = jointsOf(m, 'start');
  const t = jointsOf(m, 'top');
  assert.ok(s.near.wrist[0] - s.far.wrist[0] < 80, 'start: hands not far past the shoulders');
  assert.ok(Math.abs(t.near.wrist[1] - t.near.shoulder[1]) < 12 && t.near.wrist[0] - t.near.shoulder[0] > 45, 'top: a T');
  assert.ok(jointsOf(m, 'mistake').head[1] > t.head[1] + 4, 'the Don\'t card sinks the head between hiked shoulders');
  // Peloton bands are tubes with handles (fix list r4): the hands grip the tube, the handles hang outside them
  assert.equal(m.cards.setup.view, 'front', 'set up: the grip shown big from the front');
  for (const c of ['setup', 'start', 'top']) {
    const j = jointsOf(m, c);
    const handles = m.hold(j, c).near.filter((p) => p.k === 'cap');
    assert.equal(handles.length, 2, `${c}: two handles`);
    for (const h of handles) assert.ok(h.a[1] > j.near.wrist[1] + 15, `${c}: the handles hang below the hands`);
  }
  assert.match(m.setup, /Grip the tube, not the handles/);
  assert.match(m.cards.start.say, /Can't reach your chest\? Hands wider/);
  assert.match(m.setup, /^Check the tube for nicks by the handles/, 'r5: check the tube first');
  assert.match(m.cards.start.say, /2-3 more good reps/, 'one effort rule');
  assert.match(m.up, /comes to your chest, arms almost straight, elbows soft/); // r7: one claim on every card
  assert.ok(m.cards.finish, 'a way out: arms down');
});

test('rear-delt fly: chest-supported on the 45° pad, face down, arms hang then open wide (fix list r5)', () => {
  const m = MOVES['rear-delt-fly'];
  assert.equal(m.starts, 'bottom');
  // set up, finish and Don't from the side: the chest on the incline pad, the toes on the floor behind
  for (const c of ['setup', 'finish']) {
    const p = m.cards[c].pose;
    assert.equal(p.lean, 45, `${c}: torso along the 45° pad`);
    const j = joints(p);
    assert.ok(Math.abs(j.near.wrist[0] - j.shoulder[0]) < 6, `${c}: dumbbell under the shoulder`);
  }
  assert.ok(m.cards.mistake.pose.lean < 40, 'the Don\'t card lifts the chest off the pad');
  assert.equal(m.mistake.fault, 'Chest lifts off the pad');
  // the rep from the bench's top end: never the standing, bent-over figure riders read as a lateral raise
  for (const c of ['start', 'top', 'down']) {
    assert.equal(m.cards[c].view, 'front', `${c}: from the bench's top end`);
    const j = jointsOf(m, c);
    assert.ok(j.near.ankle[1] < FLOOR - 20, `${c}: legs behind the bench, hidden by the pad (not standing)`);
    assert.ok(m.hold(j, c).near.some((p) => p.k === 'rect' && p.c === 'panel' && p.stroke === 'kit'), `${c}: the pad end drawn over the body`);
  }
  const s = jointsOf(m, 'start');
  const t = jointsOf(m, 'top');
  assert.ok(Math.abs(s.near.wrist[0] - s.near.shoulder[0]) < 8, 'start: arms hang under the shoulders');
  assert.ok(t.near.wrist[0] - t.near.shoulder[0] > 40 && Math.abs(t.near.wrist[1] - t.near.shoulder[1]) < 12, 'top: arms out wide, about level');
  assert.ok(scene(m, 'start').some((p) => p.k === 'text' && p.s === 'from the side'), 'the Start card also shows it from the side');
  assert.ok(m.cards.top.cues.some((q) => /Out wide,\nnot back/.test(q.word)), 'out wide, not back');
  assert.match(m.setup, /3rd notch up from flat \(45°\)/, 'back pad as a notch');
  assert.match(m.setup, /one, then the other/);
  assert.match(m.cards.start.say, /2-3 more good reps/, 'one effort rule');
  assert.match(m.tooHeavy, /: use the 3 lb pair instead\.$/, 'the exact lighter step from the 5 lb start');
});

test('EZ-bar lifts: small plates (the start load), outer-angle grip in words, knees bend to get the bar on and off the bench', () => {
  for (const id of ['ez-rdl', 'ez-row']) {
    const m = MOVES[id];
    const plates = scene(m, 'start').filter((p) => p.k === 'circle' && p.c === 'none' && p.stroke === 'kit');
    assert.ok(plates.length && plates.every((p) => p.r <= 11), `${id}: a small plate, not a 45`);
    assert.match(m.setup, /angled grips|outer bends/i);
    assert.equal(m.tempo.down, 2, `${id}: lowers in 2 s like the others`);
    const put = joints(m.cards.finish.pose);
    assert.ok(kneeDeg(put, put.near) < 120, `${id}: the bar goes back with the knees bent`);
    // the bar sits on the end of the REP bench's pad (fix list r4: never a post stand), close to the shins
    assert.ok(scene(m, 'finish').some((p) => p.k === 'rect' && p.x === PAD.x0 && p.w === PAD.x1 - PAD.x0), `${id} finish: the bench pad`);
    const w = joints(m.cards.finish.pose).near.wrist;
    assert.ok(Math.abs(w[0] - ON_PAD[0]) < 3 && Math.abs(w[1] - ON_PAD[1]) < 3, `${id} finish: hands on the bar on the pad end`);
    assert.ok(scene(m, 'setup').some((p) => p.k === 'text' && p.s === 'clips on'), `${id}: the clips are drawn and named`);
    assert.ok(scene(m, 'setup').some((p) => p.k === 'text' && p.s === 'the ends'), `${id}: clips label kept apart from the grip label (r5)`);
    assert.match(m.setup, /Clips on/);
    assert.ok(scene(m, 'setup').some((p) => p.k === 'text' && /^bar close$/i.test(p.s ?? '')), `${id}: says bar close where it lifts the bar`);
    assert.match(m.tooHeavy, /: take off the 5s, 40 lb total\.$/, `${id}: the exact lighter step from the 50 lb start`);
  }
  // r5: hinges film the back from the side; the first session's depth; practice first
  const rdl = MOVES['ez-rdl'];
  assert.equal(phoneWords(rdl, 'bottom'), PHONE_SENTENCE, 'ez-rdl bottom: the back check in plain words (r7)');
  assert.equal(rdl.depth, MOVES.rdl.depth, 'ez-rdl: the dumbbell RDL\'s hard stop (r7)');
  assert.doesNotMatch(rdl.cards.start.say, /practice/i);
  assert.ok(scene(rdl, 'setup').some((p) => p.k === 'text' && p.s === 'outer bends'), 'ez-rdl: hands on the outer bends');
  assert.ok(!/3 s/.test(MOVES['ez-rdl'].cards.start.say));
});

test('chest-supported row: the dumbbells start on the floor, are picked up and put down one at a time', () => {
  const m = MOVES['cs-row'];
  assert.match(m.setup, /on the floor/);
  assert.match(m.setup, /one at a time/);
  assert.match(m.finish, /one at a time/);
  assert.match(m.tooHeavy, /2\.5 lb lighter\. Put them back in the cradles and turn the dials\.$/);
  assert.match(m.depth, /elbows back past your ribs/);
  assert.ok(m.cards.top.cues.some((q) => /past your ribs/.test(q.word)), 'one phrase for the elbows');
  assert.equal(m.cards.finish.pose.lean, 45, 'put them down with the chest still on the pad');
});

test('dumbbell RDL (r6, the easier first hinge): floor pick-up and set-down with bent knees, phone side-check, one effort rule', () => {
  const m = MOVES.rdl;
  assert.match(m.setup, /^The reps start standing tall, palms facing you, feet hip-width\.$/); // r8: leads Get in 1, so a preview
  // r7: three numbered steps: out of the cradles, the pick-up on its own, stand tall
  assert.deepEqual(setupCards(m), ['setup-1', 'setup-2', 'setup']);
  assert.match(cardOf(m, 'setup-1').say, /cradles/);
  assert.ok(scene(m, 'setup-1').some((p) => p.k === 'text' && p.s === 'cradles'), 'set up 1: the cradles drawn');
  assert.match(m.finish, /Never drop them: it breaks the dials\./);
  const put = joints(m.cards.finish.pose);
  assert.ok(kneeDeg(put, put.near) < 120, `finish: the dumbbells go down with the knees bent (${kneeDeg(put, put.near).toFixed(0)}°)`);
  assert.ok(Math.abs(put.near.wrist[1] - 171) < 3, 'finish: hands down at the floor beside the feet');
  assert.ok(cardOf(m, 'setup-2').cues.some((q) => q.word === 'Knees\nbend'), 'set up 2: the pick-up, full size, knees bent (round 8)');
  assert.equal(phoneWords(m, 'bottom'), PHONE_SENTENCE, 'bottom: the back check in plain words (r7)');
  assert.ok(scene(m, 'bottom').some((p) => p.k === 'rect' && p.stroke === 'cyan' && p.w === 13), 'bottom: a phone on a stand');
  assert.ok(!scene(m, 'bottom').some((p) => p.k === 'circle' && p.c === 'cyan' && p.r < 2), 'bottom: no lens dot (the film icon)');
  assert.match(m.depth, /^stop when you feel a strong stretch behind your knees, or hands just below your knees, whichever comes first$/);
  // r7: knees bent a little, drawn: the knee about a hand's width forward of the ankle on Start, the same bend on every rep card
  const st = joints(m.cards.start.pose);
  assert.ok(st.near.knee[0] - st.near.ankle[0] >= 6 && st.near.knee[0] - st.near.ankle[0] <= 11, `start: knee a hand's width forward (${(st.near.knee[0] - st.near.ankle[0]).toFixed(1)})`);
  const knees = ['start', 'bottom', 'up'].map((c) => joints(m.cards[c].pose).near.knee);
  assert.ok(knees.every((k) => Math.hypot(k[0] - knees[0][0], k[1] - knees[0][1]) < 1.5), 'the knee stays where it is on every rep card');
  assert.match(m.cards.start.say, /Stop while you could still do 2-3 more good reps\./);
  assert.match(m.tooHeavy, /: 2\.5 lb lighter\. Put them back in the cradles and turn the dials\.$/);
  assert.equal(m.tempo.down, 2);
  for (const id of ['rdl', 'ez-rdl']) {
    const t = MOVES[id];
    const words = [t.setup, t.finish, ...cardsOf(t).map((c) => `${cardOf(t, c).say ?? ''} ${(cardOf(t, c).cues ?? []).map((q) => q.word).join(' ')}`)].join(' ');
    assert.doesNotMatch(words, /practice|\bbrace\b/i, `${id}: no practice line, no gym slang`);
    assert.doesNotMatch(`${t.setup} ${t.cards.start.say}`, /\d+ lb/, `${id}: the start line owns the weight`);
  }
  assert.match(MOVES['ez-rdl'].setup, /^After the dumbbell RDL feels easy\./);
});
