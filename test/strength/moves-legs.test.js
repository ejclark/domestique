/**
 * Legs group technique pictures (moves/<id>.js, figure-legs.js): checks
 * the shared technique test can't make for these lifts. Feet that hang on
 * purpose (under the leg attachment's pad, a tucked foot) are listed in a
 * move's supports with hang: true; only the lifts below may do that, and
 * every other foot still stands on the floor or a drawn surface. Plus each
 * lift's own positions (depth, shin angle, knee at the seat edge).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MOVES } from '../../src/strength/technique.js';
import { cardsOf, cardOf, cardSvg, stepIndex, scene } from '../../src/strength/card.js';
import { gripOf } from '../../src/strength/grips.js';
import { hand } from '../../src/strength/ink-hands.js';
import { GEAR } from '../../src/strength/rig.js';
import { FLOOR, THICK, joints } from '../../src/strength/figure.js';
import { PLATE } from '../../src/strength/calf-plate.js';

const HANGING = { 'leg-extension': ['near', 'far'], 'leg-curl': ['near', 'far'], 'calf-raise': ['far'], 'reverse-crunch': ['near', 'far'], 'dead-bug': ['near', 'far'] };
const angleAt = (a, o, b) => {
  const u = [a[0] - o[0], a[1] - o[1]];
  const v = [b[0] - o[0], b[1] - o[1]];
  return (Math.acos((u[0] * v[0] + u[1] * v[1]) / (Math.hypot(...u) * Math.hypot(...v))) * 180) / Math.PI;
};
const has = (id) => Boolean(MOVES[id]);

test('only lifts whose feet really leave the floor list hanging feet', () => {
  for (const m of Object.values(MOVES)) {
    const hang = (m.supports ?? []).filter((s) => s.hang);
    if (!HANGING[m.id]) { assert.equal(hang.length, 0, `${m.id} has no hanging feet`); continue; }
    // the sides that don't hang stand on a drawn surface in every card
    const real = (m.supports ?? []).filter((s) => !s.hang);
    for (const c of cardsOf(m)) {
      const j = joints(cardOf(m, c).pose);
      for (const side of ['near', 'far'].filter((s) => !HANGING[m.id].includes(s))) {
        const s = j[side];
        const low = Math.max(s.heel[1], s.toe[1]) + THICK.foot / 2;
        const x = (s.heel[0] + s.toe[0]) / 2;
        const ok = (low <= FLOOR + 0.5 && low >= FLOOR - 4) || real.some((b) => [x, s.toe[0]].some((q) => q >= b.x0 && q <= b.x1) && low <= b.y + 1 && low >= b.y - 4); // or the ball of the foot on its edge
        assert.ok(ok, `${m.id} ${c} ${side}: stands on something`);
      }
    }
  }
});

test('leg attachment: knees in line with the pivot at the bench end, the pad on the lower shin, the rep starts low', () => {
  for (const id of ['leg-extension', 'leg-curl'].filter(has)) {
    const m = MOVES[id];
    assert.equal(m.starts, 'bottom', `${id}: the rep starts at the bottom (Start = the real starting position)`);
    const bench = m.supports.find((s) => !s.hang);
    for (const c of cardsOf(m).filter((k) => stepIndex(m, k) === null)) {
      const j = joints(m.cards[c].pose);
      if (j.hip.out) continue; // the way off: lying short of the roller, knees on the pad (round 6, r9 joint limits)
      assert.ok(Math.abs(j.near.knee[0] - bench.x1) < 10, `${id} ${c}: knee ${j.near.knee[0].toFixed(0)} at the bench end ${bench.x1}`);
      const pad = scene(m, c).find((p) => p.k === 'circle' && p.r === 6);
      assert.ok(pad && Math.hypot(pad.at[0] - j.near.ankle[0], pad.at[1] - j.near.ankle[1]) < 14, `${id} ${c}: pad on the lower shin`);
    }
    // the set-up marks the pivot the knee lines up with (the Start card when the set-up is steps)
    const at = stepIndex(m, 'setup') !== null ? 'start' : 'setup';
    const ring = scene(m, at).find((p) => p.k === 'circle' && p.stroke === 'cyan');
    const k = joints(m.cards[at].pose).near.knee;
    assert.ok(ring && Math.hypot(ring.at[0] - k[0], ring.at[1] - k[1]) < 5, `${id}: pivot ring on the knee`);
    assert.match(m.setup + m.cards.start.say, /pivot/);
    assert.doesNotMatch(JSON.stringify(m.cards) + m.setup, /horn/, `${id}: plain words (weight peg)`);
    // the owner's attachment: a plate on each of its two side pegs; the weight number lives on the start line only
    assert.match(m.setup, /each peg|both pegs|pivot/);
    assert.doesNotMatch(m.setup + JSON.stringify(m.cards), /\d+(-\d+)? lb/, `${id}: no weight number in the card text`);
  }
  if (has('leg-extension')) {
    const m = MOVES['leg-extension'];
    const b = joints(m.cards.start.pose);
    const k = angleAt(b.hip, b.near.knee, b.near.ankle);
    assert.ok(k > 80 && k < 100, `extension starts with the knees at ${k.toFixed(0)}°`);
    const t = joints(m.cards.top.pose);
    assert.ok(angleAt(t.hip, t.near.knee, t.near.ankle) > 165, 'extension top: legs straight');
    assert.ok(m.cards.top.cues.some((q) => /snap/i.test(q.word)), 'no snapping into lockout');
  }
  if (has('leg-curl')) {
    const m = MOVES['leg-curl'];
    const s = joints(m.cards.start.pose);
    assert.ok(angleAt(s.hip, s.near.knee, s.near.ankle) > 160, 'curl starts with the legs long');
    const t = joints(m.cards.top.pose);
    const shin = (Math.atan2(t.near.ankle[0] - t.near.knee[0], t.near.knee[1] - t.near.ankle[1]) * 180) / Math.PI;
    assert.ok(Math.abs(angleAt(t.hip, t.near.knee, t.near.ankle) - 90) < 5, 'curl top: a right angle at the knees, as the caption says');
    assert.ok(shin < -5 && shin > -25, `curl top: on the slope that is a little past upright (${shin.toFixed(0)}°)`);
    assert.match(m.up, /until your knees make a right angle/);
    assert.ok(t.shoulder[1] > t.hip[1] + 8 && t.head[0] < t.hip[0], 'head at the low end');
  }
});

test('reverse lunge: a long step back, back knee just above the floor, front knee a little forward over a flat foot', () => {
  if (!has('reverse-lunge')) return;
  const m = MOVES['reverse-lunge'];
  const b = joints(m.cards.bottom.pose);
  assert.ok(b.far.knee[1] + THICK.shin / 2 < FLOOR && b.far.knee[1] > FLOOR - 18, `back knee at ${b.far.knee[1].toFixed(1)}`);
  const shin = (Math.atan2(b.near.knee[0] - b.near.ankle[0], b.near.ankle[1] - b.near.knee[1]) * 180) / Math.PI;
  assert.ok(shin > 5 && shin < 25, `front shin ${shin.toFixed(0)}° forward`); // technique-sheets/reverse-lunge.js: up to 28 is normal, 14 is typical
  assert.equal(m.cards.bottom.pose.legs.near.foot, 0, 'front foot flat');
  assert.ok(m.cards.mistake.pose.legs.near.foot > 20, 'the Don\'t card lifts the front heel');
});

test('hip thrusts: start hips down, flat from knees to shoulders on top, shins upright, upper back on the bench edge, bench against a wall', () => {
  for (const id of ['ez-hip-thrust', 'db-hip-thrust'].filter(has)) {
    const m = MOVES[id];
    assert.equal(m.starts, 'bottom', `${id}: the rep starts with the hips down`);
    const t = joints(m.cards.top.pose);
    assert.ok(Math.abs(t.shoulder[1] - t.hip[1]) < 4, `${id}: torso level on top`);
    const shin = (Math.atan2(t.near.knee[0] - t.near.ankle[0], t.near.ankle[1] - t.near.knee[1]) * 180) / Math.PI;
    assert.ok(Math.abs(shin) < 10, `${id}: shin ${shin.toFixed(0)}° on top`);
    for (const c of ['start', 'top', 'down']) {
      const j = joints(m.cards[c].pose);
      assert.ok(Math.abs(j.shoulder[0] - 38) < 6 && Math.abs(j.shoulder[1] - 133) < 7, `${id} ${c}: shoulders over the pad, its edge under the shoulder blades`);
    }
    const b = joints(m.cards.start.pose);
    assert.ok(b.hip[1] + 12 < FLOOR && b.hip[1] > FLOOR - 24, `${id}: hips just above the floor at the start`);
    assert.match([m.setup, ...(m.cards.setup.frames ?? []).map((f) => f.say)].join(' '), /long side against a wall/);
    assert.ok(scene(m, 'setup').some((p) => p.k === 'text' && p.s === 'wall'), `${id}: the wall is drawn`);
  }
  if (has('ez-hip-thrust')) {
    // round 6: the set-up names the easier lift first, so the straight-middle words moved to Start
    assert.match(MOVES['ez-hip-thrust'].setup, /bar's middle on a thick hip pad/, 'the bar sits on a thick pad');
    assert.match(MOVES['ez-hip-thrust'].cards.start.say, /Bar's straight middle over your hip bones/);
  }
  // getting in is the hard part (fix list r2): sit with the load on a towel first, then the back onto the edge
  for (const id of ['ez-hip-thrust', 'db-hip-thrust'].filter(has)) {
    const f = MOVES[id].cards.setup.frames;
    const on = f.findIndex((x) => /towel|pad|thighs/.test(x.say));
    assert.ok(on >= 0 && on < f.length - 1 && /(bench|pad) edge/i.test(f.at(-1).say), `${id}: the load goes on, then the back onto the edge`);
    assert.ok(scene(MOVES[id], 'setup').some((p) => p.k === 'poly' && p.stroke === 'kit'), `${id}: the towel is drawn`);
  }
});

test('split squat 1½ keeps the plain version\'s stance and shows the path: half up, down, all the way up', () => {
  if (!has('rfe-1half')) return;
  const m = MOVES['rfe-1half'];
  const base = MOVES['rfe-split-squat'];
  for (const c of ['setup', 'start', 'bottom']) assert.deepEqual(m.cards[c].pose, base.cards[c].pose, `${c} matches the plain split squat`);
  const ups = m.cards.up.arrows;
  assert.equal(ups.length, 3);
  assert.ok(ups[0].b[1] < ups[0].a[1] && ups[1].b[1] > ups[1].a[1] && ups[2].b[1] < ups[2].a[1], 'up, down, up');
  assert.ok(Math.abs(ups[2].a[1] - ups[2].b[1]) > 1.5 * Math.abs(ups[0].a[1] - ups[0].b[1]), 'the last one goes all the way');
  assert.match(m.up, /halfway.*bottom.*all the way.*one rep/);
});

test('split squat: back heel up and back foot fixed, back knee just above the floor, front heel down', () => {
  if (!has('split-squat')) return;
  const m = MOVES['split-squat'];
  for (const c of ['setup', 'start', 'bottom', 'up']) {
    assert.deepEqual(m.cards[c].pose.legs.far.ankle, m.cards.start.pose.legs.far.ankle, `${c}: feet stay put`);
    assert.equal(m.cards[c].pose.legs.near.foot, 0, `${c}: front foot flat`);
    assert.ok(m.cards[c].pose.legs.far.foot > 20, `${c}: back heel up`);
  }
  const b = joints(m.cards.bottom.pose);
  assert.ok(b.far.knee[1] + THICK.shin / 2 < FLOOR && b.far.knee[1] > FLOOR - 18, `back knee at ${b.far.knee[1].toFixed(1)}`);
});

test('calf raises: start with the heels below the plate, up on the balls of the feet on top, knees straight, calves green on the rep cards', () => {
  for (const id of ['calf-raise', 'calf-raise-bw'].filter(has)) {
    const m = MOVES[id];
    assert.equal(m.starts, 'bottom', `${id}: the rep starts low`);
    const s = joints(m.cards.start.pose);
    assert.ok(s.near.heel[1] > s.near.toe[1] + 2, `${id}: the heel starts below the ball of the foot`);
    assert.ok(s.near.heel[1] + THICK.foot / 2 <= FLOOR, `${id}: and stays off the floor`);
    assert.ok(s.near.toe[0] > PLATE.x0 && s.near.heel[0] < PLATE.x0, `${id}: ball on the plate, heel off its edge`);
    assert.ok(m.cards.top.pose.legs.near.foot > 30, `${id}: up on the toes on top`);
    for (const c of ['start', 'top', 'down']) {
      const j = joints(m.cards[c].pose);
      assert.ok(angleAt(j.hip, j.near.knee, j.near.ankle) > 170, `${id} ${c}: knee straight`);
      assert.ok(scene(m, c).some((p) => p.c === 'work'), `${id} ${c}: calf marked`);
    }
    const w = joints(m.cards.mistake.pose);
    assert.ok(angleAt(w.hip, w.near.knee, w.near.ankle) < 160, `${id}: the Don't card bends the knee`);
  }
});

test('glute bridge and bodyweight squat: shoulders stay down / heels stay down, the depth each names', () => {
  if (has('glute-bridge')) {
    const m = MOVES['glute-bridge'];
    for (const c of cardsOf(m)) assert.ok(joints(cardOf(m, c).pose).shoulder[1] > FLOOR - 16, `bridge ${c}: shoulders on the floor`);
    assert.equal(m.starts, 'bottom', 'bridge: the rep starts on the floor');
    const t = joints(m.cards.top.pose);
    const k = angleAt(t.hip, t.near.knee, t.near.ankle);
    assert.ok(k > 60 && k < 100, `bridge top knee ${k.toFixed(0)}°`);
    assert.ok(joints(m.cards.start.pose).hip[1] > FLOOR - 16, 'bridge start: hips just off the floor');
  }
  if (has('bodyweight-squat')) {
    const b = joints(MOVES['bodyweight-squat'].cards.bottom.pose);
    assert.ok(b.hip[1] >= b.near.knee[1] - 2, 'squat bottom: thighs level or lower');
    assert.ok(MOVES['bodyweight-squat'].cards.mistake.pose.legs.near.foot > 20, 'the Don\'t card lifts the heels');
  }
});

test('round 3 legs: hip thrust says where the hands hold and the chin at the top; plain-language load words', () => {
  if (has('ez-hip-thrust')) {
    const m = MOVES['ez-hip-thrust'];
    assert.match(m.cards.start.say, /hands just outside your hips/);
    assert.ok(m.cards.top.cues.some((q) => /Chin tucked/.test(q.word)), 'chin tucked, eyes forward at the top');
    // a small plate at the start load (bar + 10 a side), not a 45
    const ring = scene(m, 'top').filter((p) => p.k === 'circle' && p.stroke === 'kit').map((p) => p.r);
    assert.ok(Math.max(...ring) <= 12, `small plate drawn (r ${Math.max(...ring)})`);
  }
  if (has('rfe-split-squat')) {
    const m = MOVES['rfe-split-squat'];
    assert.match(m.setup, /^After split squats feel easy\./, 'the harder step');
    // round 7: weights first (out of the cradles, picked up off the floor), then the back foot goes up
    assert.match(m.cards.setup.frames[0].say, /^Out of the cradles/);
    assert.match(m.cards.setup.frames[1].say, /^Squat down to pick them up, stand tall/);
    assert.doesNotMatch(m.setup, /shins out/);
    assert.match(m.cards.start.say, /Right foot back on the bench/);
    assert.match(m.depth, /front knee over the middle of your foot is fine, front heel flat/);
    assert.ok(scene(m, 'start').some((p) => p.k === 'text' && /railroad tracks/.test(p.s)), 'railroad tracks drawn');
  }
  for (const id of ['rfe-split-squat', 'leg-extension', 'ez-hip-thrust', 'leg-curl', 'goblet-squat', 'reverse-lunge'].filter(has)) {
    const m = MOVES[id];
    const text = [m.setup, m.depth, m.up, m.down ?? '', m.finish ?? '', ...Object.values(m.cards).map((c) => c.say ?? '')].join(' ');
    assert.doesNotMatch(text, /\d+(\.\d+)?\s?lb/, `${id}: the start line owns the weight number`);
  }
});

test('round 4 legs: every lift ends with a drawn way out, names its bench setting, its own too-heavy step, and no gym slang', () => {
  const LEGS = ['rfe-split-squat', 'leg-extension', 'ez-hip-thrust', 'leg-curl', 'goblet-squat', 'reverse-lunge'].filter(has);
  for (const id of LEGS) {
    const m = MOVES[id];
    // the way out is a picture (a Finish card with a pose and a drawn arrow or cue), not just words
    assert.ok(m.cards.finish?.pose && m.finish, `${id}: a Finish card`);
    assert.ok((m.cards.finish.arrows ?? []).length + (m.cards.finish.cues ?? []).length >= 2, `${id}: the way out is drawn`);
    assert.ok(m.tooHeavy && !/form breaks|lean, twist or shrug/.test(m.tooHeavy), `${id}: its own too-heavy sign and step`);
    const text = [m.setup, m.depth, m.up, m.down ?? '', m.finish, m.mistake.fix, ...Object.values(m.cards).flatMap((c) => [c.say ?? '', ...(c.frames ?? []).map((f) => f.say), ...(c.cues ?? []).map((q) => q.word)])].join(' ');
    assert.doesNotMatch(text, /in the tank/, `${id}: plain words, no gym slang`);
  }
  // bench lifts say the exact setting in words on Set up (Nighthawk notches)
  // (round 7: on the Set up card or the set-up step that sets the bench)
  for (const id of ['rfe-split-squat', 'leg-extension', 'ez-hip-thrust', 'leg-curl'].filter(has)) assert.match([MOVES[id].setup, ...(MOVES[id].cards.setup.frames ?? []).map((f) => f.say)].join(' '), /\b(0|15|30|45|60|75|85)°/, `${id}: bench setting in words`);
  if (has('leg-extension')) {
    const m = MOVES['leg-extension'];
    assert.match(m.setup, /^Back pad to 15°, seat down 15°: one slope, high end at the pivot\./); // the attachment holds that end up: no backrest (technique-sheets/benches.js)
    // getting in is drawn: a plate going onto a peg, then shins under the roller
    assert.ok(m.cards.setup.frames && /peg/.test(m.cards.setup.frames[0].say) && /roller/.test(m.cards.setup.frames[1].say));
    // the roller note's leader ends on the roller, not on the pivot
    const roller = scene(m, 'start').find((p) => p.k === 'circle' && p.r === 6);
    const leader = scene(m, 'start').filter((p) => p.k === 'line' && p.c === 'sub').at(-1);
    assert.ok(roller && leader && Math.hypot(leader.pts[1][0] - roller.at[0], leader.pts[1][1] - roller.at[1]) < 9, 'roller note points at the roller');
  }
  if (has('leg-curl')) {
    assert.match(MOVES['leg-curl'].setup, /one slope, head low\..*just above your heels/);
    // r8: the direction in plain words, the knees placed by what a rider sees, no "toes to shins" puzzle
    assert.match(MOVES['leg-curl'].cards.start.say, /^Knees just past the high end of the bench pad/);
    assert.ok(!MOVES['leg-curl'].cards.start.cues.some((q) => q.word === 'Toes to\nshins'));
    assert.doesNotMatch(JSON.stringify(MOVES['leg-curl'].cards) + MOVES['leg-curl'].setup, /hole|pin\b/, 'both rollers are always on: nothing to swap');
  }
  if (has('rfe-split-squat')) {
    const m = MOVES['rfe-split-squat'];
    const cues = Object.values(m.cards).flatMap((c) => c.cues ?? []).map((q) => q.word);
    assert.ok(!cues.some((w) => /Shin about/.test(w)), 'one front-knee message: no "shin about upright" beside "knee can go forward"');
    assert.match(m.setup, /a stride in front/);
    assert.doesNotMatch(m.setup + m.perSide, /plain split squat/i);
    assert.match(m.finish, /Step the back foot down beside the front one\. Switch: left foot back/);
  }
  if (has('ez-hip-thrust')) {
    const m = MOVES['ez-hip-thrust'];
    assert.ok(scene(m, 'top').some((p) => p.k === 'circle' && p.stroke === 'cyan' && p.r < 6), 'clips drawn on the bar');
    assert.match(m.cards.setup.frames[1].say, /Clips on\. Sit, bar on thighs, slide to hips/);
  }
  if (has('goblet-squat')) {
    const m = MOVES['goblet-squat'];
    // round 7: out of the cradle (dial fully clicked in, drawn as a note), then picked up and shake-tested
    assert.match(m.cards.setup.frames[0].say, /^Out of the cradle/);
    assert.ok(scene(m, 'setup-1').some((p) => p.k === 'text' && /clicked in/.test(p.s)), 'dial fully clicked in, on the picture');
    assert.match(m.cards.setup.frames[1].say, /^Squat down, both hands under its top plate/); // r8: the shake-test leads the set-up words
    assert.match(m.finish, /Never drop it: it breaks the dials/);
    // the pick-up: knees bent, the bell on the floor
    const f = m.cards.setup.frames[0].pose;
    const j = joints(f);
    assert.ok(angleAt(j.hip, j.near.knee, j.near.ankle) < 120, 'knees bent to pick it up');
  }
  if (has('reverse-lunge')) {
    const m = MOVES['reverse-lunge'];
    assert.equal(m.mistake.fix, 'step back farther');
    assert.ok(!(m.cards.mistake.extra?.() ?? []).some((p) => p.k === 'text' && /caves|too far/.test(p.s)), 'one fault on the Don\'t card');
    assert.match(m.up, /feet together, then do the next rep/);
    assert.match(m.setup, /Start with no weights/);
  }
});

test('round 5 legs: exact lighter step, effort rule, getting on the leg attachment drawn', () => {
  const LEGS = ['rfe-split-squat', 'leg-extension', 'ez-hip-thrust', 'leg-curl', 'goblet-squat', 'reverse-lunge'].filter(has);
  // one effort rule everywhere: stop with 2-3 good reps left (said where the set ends)
  for (const id of LEGS) assert.match(MOVES[id].finish, /^Stop while you could still do 2-3 more good reps\./, `${id}: effort rule`);
  if (has('leg-extension')) {
    // the first session starts at 5 lb a peg: two stages down
    assert.match(MOVES['leg-extension'].tooHeavy, /swap to 2\.5 lb on each peg, then the attachment alone/, 'leg-extension: exact lighter step');
  }
  // round 7: curls start at 2.5 lb a peg (weaker than extensions), so the one step down is the attachment alone
  if (has('leg-curl')) assert.match(MOVES['leg-curl'].tooHeavy, /take the plates off and use the attachment alone/, 'leg-curl: exact lighter step');
  if (has('leg-extension')) {
    const m = MOVES['leg-extension'];
    assert.match(m.cards.start.say, /side handles \(or the pad edges\)/);
    // loading: knees bent, the plate close (hands no farther out than the knees reach)
    const j = joints(m.cards.setup.frames[0].pose);
    assert.ok(angleAt(j.hip, j.near.knee, j.near.ankle) < 120, 'knees bent to load the peg');
    assert.ok(Math.abs(j.near.wrist[0] - j.near.knee[0]) < 16, 'the plate held close, in front of the knees');
  }
  if (has('leg-curl')) {
    const m = MOVES['leg-curl'];
    // round 7: kneel, walk the hands forward, lie face down, then slide the heels under the roller;
    // off: heels out (the same lying pose the lie-down step ghosts), legs off the side
    const f = m.cards.setup.frames;
    const [lie, under] = [f.at(-2), f.at(-1)];
    assert.match(lie.say, /lie face down/);
    assert.match(under.say, /Slide back until the upper roller is just above your heels/);
    const k = joints(m.cards.finish.pose);
    // r9 joint limits: face down the knee can't bend backward, so the lower legs never hang below the pad
    assert.ok(m.supports.some((b) => !b.hang && k.near.knee[0] >= b.x0 && k.near.knee[0] < b.x1 && Math.abs(k.near.knee[1] + THICK.thigh / 2 - b.y) < 4), 'lying: the knees on the pad, short of its high end');
    assert.ok(k.near.ankle[0] < joints(under.pose).near.ankle[0] - 15, 'heels short of the roller before sliding back under it');
    assert.match(m.cards.start.say, /low end of the pad \(or the bench legs\)/);
  }
  if (has('ez-hip-thrust')) {
    const m = MOVES['ez-hip-thrust'];
    // first session: bar + 10 a side, so the step down is the empty bar; a practice line on the scary lift
    assert.match(m.tooHeavy, /take off the 10s and use the empty 20 lb bar/);
    assert.match(m.cards.start.say, /^Pad edge just under your shoulder blades/);
    assert.match(m.cards.setup.frames[0].say, /long side against a wall/);
    // set-up step 2 draws the bar on the thighs, above where it sits on the hips
    const f = m.cards.setup.frames[1];
    const bar = m.hold(joints(f.pose), 'setup').near.find((p) => p.k === 'circle' && p.stroke === 'kit' && p.r > 8);
    const onHip = m.hold(joints(m.cards.start.pose), 'setup').near.find((p) => p.k === 'circle' && p.stroke === 'kit' && p.r > 8);
    assert.ok(bar.at[1] < joints(f.pose).hip[1] - 20 && bar.at[0] > joints(f.pose).hip[0] + 15, 'bar drawn on the thighs');
    assert.ok(onHip, 'bar on the hips once the back is on the pad');
  }
  if (has('goblet-squat')) {
    const m = MOVES['goblet-squat'];
    // held by its top plate, half of each palm under it, after a shake-test (the triceps card says SelectTech ends can slide)
    assert.match(m.setup, /^Shake-test the dial first: plates must not move\.$/);
    assert.match(m.cards.setup.frames[1].say, /both hands under its top plate/);
    assert.doesNotMatch(JSON.stringify(m.cards.setup.frames.map((f) => f.say)) + m.cards.start.say, /by the handle|around the handle/, 'one hand is all that fits there');
    assert.match(m.cards.start.say, /^Hug it to your chest: palms half under the top plate\./);
    assert.doesNotMatch(m.cards.start.say, /Loose\?/, 'one grip, the one drawn');
    assert.match(m.cards.start.say, /Feet about shoulder width, toes out a little/);
    assert.match(m.depth, /stop before your back rounds/);
    assert.match(m.tooHeavy, /2\.5 lb lighter\. Put it back in its cradle and turn the dial/);
  }
  // one-sided lifts name the side the picture shows: the far (dim) leg is the lifter's right, the back one
  for (const id of ['rfe-split-squat', 'reverse-lunge'].filter(has)) {
    const m = MOVES[id];
    assert.match(m.cards.start.say, /[Rr]ight foot back/, `${id}: side named on Start`);
    assert.match(m.finish + m.cards.start.say, /switch: left foot back/i, `${id}: then the other side`);
    assert.match(m.tooHeavy, /2\.5 lb lighter\. Put them back in their cradles and turn the dials/, `${id}: exact lighter step`);
    const b = joints(m.cards.bottom.pose);
    assert.ok(b.far.ankle[0] < b.near.ankle[0] - 40, `${id}: the far leg is the back one`);
  }
  if (has('rfe-split-squat')) {
    const m = MOVES['rfe-split-squat'];
    assert.match(m.cards.setup.frames.at(-1).say, /right foot back/);
    assert.match(m.cards.start.say, /Wobbly\? Do your first set with no weights/);
    // "front knee over the middle of your foot": the shin tilts forward at the bottom, the knee near mid-foot
    const b = joints(m.cards.bottom.pose);
    const tilt = (Math.atan2(b.near.knee[0] - b.near.ankle[0], b.near.ankle[1] - b.near.knee[1]) * 180) / Math.PI;
    assert.ok(tilt > 6 && tilt < 20, `front shin tilts forward ${tilt.toFixed(0)}°`);
    const mid = (b.near.heel[0] + b.near.toe[0]) / 2;
    assert.ok(Math.abs(b.near.knee[0] - mid) < 6, `knee ${b.near.knee[0].toFixed(0)} over mid-foot ${mid.toFixed(0)}`);
  }
});

test('round 6 legs: the easier first lifts get the full treatment; the harder ones say when to move up', () => {
  if (has('split-squat')) {
    const m = MOVES['split-squat'];
    // the true start: standing tall in the split stance, dumbbells at the sides, before rep 1
    const s = joints(m.cards.start.pose);
    assert.ok(angleAt(s.hip, s.near.knee, s.near.ankle) > 150, 'start: front leg nearly straight');
    // set-up: the dumbbells start on the floor, picked up with knees bent and a flat back
    const [pick, , step] = m.cards.setup.frames;
    const p = joints(pick.pose);
    assert.ok(angleAt(p.hip, p.near.knee, p.near.ankle) < 100, 'knees bent to pick them up');
    const dbs = m.hold(p, 'setup').near.filter((q) => q.k === 'poly');
    assert.ok(dbs.every((q) => Math.max(...q.pts.map((pt) => pt[1])) <= FLOOR + 0.5 && Math.max(...q.pts.map((pt) => pt[1])) > FLOOR - 1), 'dumbbells resting on the floor');
    assert.match(pick.say, /^Out of the cradles, set them beside your feet/);
    assert.match(m.cards.setup.frames[1].say, /^Squat down to pick them up, stand tall/);
    assert.match(m.setup, /^Right foot stays back, heel up/);
    assert.match(step.say, /long step forward/);
    // sides named, then switch; balance help; one effort rule; its own lighter step
    assert.match(m.cards.start.say, /^Right foot back/);
    assert.match(m.cards.start.say, /Wobbly\? Do your first set with no weights/, 'a hand on a wall is impossible holding two dumbbells');
    assert.match(m.perSide, /switch: left foot back/);
    assert.match(m.finish, /^Stop while you could still do 2-3 more good reps\. All reps on this side, then switch legs\. After the last side, step together/);
    assert.deepEqual(m.cards.finish.pose, pick.pose, 'they go down the way they came up');
    assert.match(m.tooHeavy, /2\.5 lb lighter\. Put them back in their cradles and turn the dials/);
    assert.equal(m.mistake.fix, 'chest tall, hips straight down', 'one fault, one fix');
  }
  if (has('db-hip-thrust')) {
    const m = MOVES['db-hip-thrust'];
    // round 7: the set-up in order, one step a card
    const says = m.cards.setup.frames.map((f) => f.say);
    [/long side against a wall/, /^Shake-test the dial/, /^Sit, back to the bench, dumbbell beside you/, /^Folded towel on your hips, roll it on/, /^Pad edge just under your shoulder blades/]
      .forEach((re, i) => assert.match(says[i], re, `set-up step ${i + 1}`));
    assert.match(m.setup, /Hands on the plates at each end, not the dials/);
    assert.match(m.cards.start.say, /hands on the end plates/);
    assert.ok(m.cards.start.cues.some((q) => /end plates/.test(q.word)), 'hands on the end plates, drawn as a cue');
    assert.match(m.finish, /^Stop while you could still do 2-3 more good reps\. Hips to the floor, roll it down onto your thighs, sit up/);
    // the way out is drawn: sitting, the dumbbell on the thighs, an arrow to where it rests on the floor
    const f = joints(m.cards.finish.pose);
    assert.ok(f.hip[1] > FLOOR - 16, 'hips on the floor');
    const ends = m.hold(f, 'finish').near.filter((q) => q.k === 'poly' && q.sw === 2.6);
    assert.equal(ends.length, 2, 'on the thighs and its spot on the floor');
    assert.match(m.tooHeavy, /2\.5 lb lighter\. Put it back in its cradle and turn the dial/);
  }
  if (has('leg-curl')) {
    const m = MOVES['leg-curl'];
    assert.match(m.finish, /slide forward, then swing your legs off the side/);
    assert.ok(scene(m, 'finish').some((p) => p.k === 'text' && /not past the roller/.test(p.s)), 'never climb down past the roller (from above)');
  }
  if (has('rfe-split-squat')) assert.match(MOVES['rfe-split-squat'].setup, /^After split squats feel easy/);
  if (has('ez-hip-thrust')) assert.match(MOVES['ez-hip-thrust'].setup, /^After dumbbell hip thrusts feel easy/);
  for (const id of ['split-squat', 'db-hip-thrust'].filter(has)) {
    const m = MOVES[id];
    const text = [m.setup, m.depth, m.up, m.down ?? '', m.finish, ...Object.values(m.cards).flatMap((c) => [c.say ?? '', ...(c.frames ?? []).map((x) => x.say)])].join(' ');
    assert.doesNotMatch(text, /\d+(\.\d+)?\s?lb|practice|brace\b/i, `${id}: the start line owns the weight; no practice line, no slang`);
  }
});

test('goblet squat: no picture has a hand on the handle, moving or still, and the how-to sheet shows the grip from in front', { skip: !MOVES['goblet-squat'] }, () => {
  const j = joints(MOVES['goblet-squat'].cards.start.pose);
  const { near } = MOVES['goblet-squat'].hold(j, 'start');
  const { at } = near.find((p) => p[GEAR])[GEAR];
  const told = { ...gripOf('goblet-squat'), load: near };
  const ys = hand(j, 'near', { ...told, tone: 'body' }).flatMap((p) => p.pts ?? []).filter(([x]) => Math.abs(x - at[0]) < 8).map(([, y]) => y);
  assert.ok(Math.max(...ys) < at[1] - 1, 'the palm stays under the plate, above the middle of the handle');
  assert.deepEqual(hand(j, 'far', { ...told, load: [], tone: 'far' }), [], 'and no fist behind it');
  assert.match(cardSvg(MOVES['goblet-squat'], 'setup-2', { mode: 'still' }), /half under it/);
});
