/**
 * Where the camera swings to in a rest lesson, a lift: what the main view hides, the moment he stops, the spot, the angle
 * chosen to show that one thing (Eric's rule), and what is said there. At most two spots a lift; one or two lines a spot,
 * one thing a line, each with its own mark on the thing it names. A lift whose main view hides nothing has no spots.
 * A line may also say drift (0 right, 1 too wide: drift.ts), bad (its words get a red rim) and secs. Lines that share a mark keep it up between them.
 * What each view hides, and why it matters, is the technique sheets' (technique-sheets/<id>.js, `views.second`); `ours` where there is no sheet.
 *   main: the home view, { round, up }. when: 'start' of the rep or its 'far' end. seat: see swing.ts.
 *   seat and mark are worked out from the solved body, so they follow any build. No picture cuts through his face.
 *   mark(s, gear) -> { lines, holds (what to keep: thin and dotted), arrows: [[a, b], ..], slices: [[p, ..], ..], dots: [p, ..], label: p or [p, p] (the one
 *   farther right is used), words: [across, down] }: light drawn over the picture, in metres;
 *   fills: [{ pts, tone: good, bad or plan }], faint: thin lines in the background, bright: the one to match, edges: dashed and red, where he is when it is too far,
 *   signs: [{ at, ok }] a check or a cross, so right and wrong never rest on telling green from red, sore: a red spot at the front of his shoulders;
 *   far: { label, words } used instead for a line that says what is wrong, so it points at the wrong,
 *   words: where the line goes, from the label point, in shares of the picture's height, when beside it there is no room.
 */
import { SIDES, sign } from './rig.ts';
import { add, sub, mul, unit, dot, deg, rad } from './maths.ts';
import { angle, levelAt } from './hold.ts';
import { FINE, WIDE } from './drift.ts';
import { BENCH, pads } from './bench.ts';

const mid = (...p) => [0, 1, 2].map((i) => p.reduce((a, v) => a + v[i], 0) / p.length);
const both = (s, name) => mid(s.joints.L[name], s.joints.R[name]);
/** Which way his chest looks along the floor (ahead), his left, and the angle a camera in front of him stands at (swing.ts `round`). */
export function facingOf(s) { const v = sub(s.joints.L.shoulder, s.joints.R.shoulder), left = unit([v[0], 0, v[2]]), ahead = [-left[2], 0, left[0]]; return { left, ahead, front: deg(Math.atan2(-ahead[0], ahead[2])) }; }
/** A seat that holds everything from the floor to the top of his head. */
const whole = (s, more = 0.12) => ({ at: add([s.joints.hips[0], s.joints.crown[1] / 2, s.joints.hips[2]], mul(facingOf(s).ahead, 0.08)), tall: s.joints.crown[1] + 2 * more, slide: 0.36 });

/** A seat close on his hands: chest, hands and weight fill the picture, cut across the throat, never at the chin (Eric: the zoom is for the hands). */
const hands = (s) => { const top = s.joints.neck[1] + 0.012, low = Math.min(...SIDES.map((d) => s.joints[d].elbow[1])) - 0.05; return { at: [both(s, 'wrist')[0], (top + low) / 2, 0], tall: top - low, slide: 0.13 }; };

/** Straight down from the outside of each shoulder to the middle of the foot, and the same width marked on the floor. */
const feetWide = (s) => {
  const x = both(s, 'ankle')[0] - 0.12, z = Math.abs(s.joints.L.ankle[2]), top = s.joints.L.shoulder[1] - 0.02;
  return { holds: SIDES.map((d) => [[x, top, sign(d) * z], [x, 0.02, sign(d) * z]]), arrows: SIDES.map((d) => [[x - 0.12, 0.01, 0], [x - 0.12, 0.01, sign(d) * (z - 0.03)]]), dots: SIDES.map((d) => [x, top, sign(d) * z]), label: SIDES.map((d) => [x - 0.12, 0.01, sign(d) * z]) };
};
/** From the inside of each knee to the weight that hangs between them. */
const betweenKnees = (s, gear) => {
  const low = gear.bell ? add(gear.bell.at, mul(unit(gear.bell.axis), -0.12)) : both(s, 'knee');
  return { holds: SIDES.map((d) => { const k = s.joints[d].knee, v = unit(sub(low, k)); return [add(k, mul(v, 0.075)), sub(low, mul(v, 0.08))]; }), dots: SIDES.map((d) => s.joints[d].knee), label: SIDES.map((d) => s.joints[d].knee) };
};
/** Under the top end of the weight, where the palms push up. */
export const palmsUnder = (s, gear) => {
  const up = unit(gear.bell.axis), under = add(gear.bell.at, mul(up, 0.06));
  return { lines: [], arrows: SIDES.map((d) => { const p = add(under, [0, 0, sign(d) * 0.06]); return [sub(p, mul(up, 0.11)), sub(p, mul(up, 0.02))]; }), dots: [], label: add(under, [0, -0.06, 0.07]) };
};
/** Each hand straight above its elbow. */
const stacked = (s) => ({ holds: SIDES.map((d) => [s.joints[d].elbow, add(s.joints[d].wrist, [0, 0.03, 0])]), dots: SIDES.map((d) => s.joints[d].elbow), label: SIDES.map((d) => s.joints[d].elbow), words: [0.04, 0.1] });

/** The angle between his ribs and each upper arm, as a slice of light. */
export const elbowAngle = (s) => {
  const ribs = sub(s.joints.hips, s.joints.neck), two = SIDES.map((d) => angle(s.joints[d].shoulder, ribs, sub(s.joints[d].elbow, s.joints[d].shoulder)));
  return { slices: two.map((x) => x.slice), holds: two.flatMap((x) => x.holds), label: SIDES.map((d) => s.joints[d].elbow) };
};
/**
 * The range for the elbows: a faint right angle out from the ribs, a bright line halfway, the good range as a soft green wedge. Where the
 * arm goes past it, that part turns red behind a dashed line, and so does a small spot at the front of his shoulder.
 */
export const elbowRange = (s?) => {
  const fills = [], faint = [], bright = [], ends = [], tips = [], edges = [], signs = [], far = 0.33; let wide = false;
  for (const d of SIDES) {
    const S = s.joints[d].shoulder, ribs = unit(sub(s.joints.hips, s.joints.neck)), arm = unit(sub(s.joints[d].elbow, S)), now = deg(Math.acos(dot(ribs, arm))), out = unit(sub(arm, mul(ribs, dot(arm, ribs))));
    const at = (a, r) => add(S, add(mul(ribs, Math.cos(rad(a)) * r), mul(out, Math.sin(rad(a)) * r))), wedge = (a, b, r) => [S, ...Array.from({ length: 13 }, (_, i) => at(a + ((b - a) * i) / 12, r))];
    fills.push({ pts: wedge(FINE.min, FINE.max, 0.3), tone: 'good' }); if (now > FINE.max + 1) { wide = true; fills.push({ pts: wedge(FINE.max, now, 0.3), tone: 'bad' }); edges.push([S, at(now, 0.4)]); signs.push({ at: at(now, 0.45), ok: false }); }
    faint.push([S, at(0, far)], [S, at(90, far)]); ends.push(at(45, 0.41)); tips.push(at(WIDE, 0.45)); bright.push([S, at(45, far)]); signs.push({ at: at(45, 0.4), ok: true });
  }
  return { fills, faint, bright, edges, signs, label: ends, far: { label: tips, words: [0.02, 0.062] }, sore: wide };
};
/** How far the back of the bench is tipped up, seen square from the side: level, the pad, and the arc between them. */
const benchTilt = (set) => () => {
  const { back } = pads(set), z = BENCH.wide / 2 + 0.01, H = [back.from[0], back.from[1], z], along = back.along, r = 0.62, tip = deg(Math.atan2(along[1], along[0])), at = (a, l) => add(H, [Math.cos(rad(a)) * l, Math.sin(rad(a)) * l, 0]);
  return { fills: [{ pts: [H, ...Array.from({ length: 13 }, (_, i) => at((tip * i) / 12, r))], tone: 'plan' }], holds: [[H, at(0, 0.98)], [H, at(tip, 0.98)]], label: at(tip / 2, r + 0.02), words: [0.1, -0.02] };
};
/** Halfway, too wide, and back again. */
const RANGE = [{ line: 'Halfway out, about 45°', mark: elbowRange, secs: 2.4, drift: 0 }, { line: 'Harder on your shoulder', mark: elbowRange, secs: 2.6, drift: 1, bad: true }, { line: 'Back to halfway', mark: elbowRange, secs: 1.8, drift: 0 }];
/** A line across the chest from one weight to the other. */
const beside = (s) => { const y = both(s, 'shoulder')[1] + 0.16, [l, r] = [s.grip.L.at, s.grip.R.at]; return { holds: [[[l[0], y, l[2] - 0.215], [r[0], y, r[2] + 0.215]]], dots: [], label: [r[0] + 0.02, r[1], r[2] - 0.135], words: [0.07, 0.1] }; };

/** Two tracks on the floor, one a foot, so it shows they are not in one line. */
const tracks = (s) => { const { ahead } = facingOf(s), feet = SIDES.map((d) => [s.joints[d].ankle[0], 0.005, s.joints[d].ankle[2]]), m = mid(...feet), ends = feet.map((p) => { const back = dot(sub(p, m), ahead), base = sub(p, mul(ahead, back)); return [add(base, mul(ahead, -0.5)), add(base, mul(ahead, 0.62))]; }); return { holds: ends, dots: [], label: ends.map((e) => e[1]) }; };
/** From each knee (or the front one) down to the toes under it. */
export const kneesOverToes = (s) => { const { ahead, left } = facingOf(s), reach = (d) => dot(s.joints[d].ankle, ahead), apart = Math.abs(reach('L') - reach('R')) > 0.25, legs = SIDES.filter((d) => !apart || reach(d) === Math.max(reach('L'), reach('R'))); return { holds: legs.map((d) => { const a = s.joints[d].ankle; return [s.joints[d].knee, add([a[0], 0.05, a[2]], add(mul(ahead, 0.14), mul(left, sign(d) * 0.025)))]; }), dots: legs.map((d) => s.joints[d].knee), label: legs.map((d) => s.joints[d].knee) }; };
/** A line across him, a little past both sides, to see that he is level. round: where that camera stands, so the line is level in the picture too. */
export const level = (name, up, round) => (s) => levelAt(add(both(s, name), [0, up, 0]), typeof round === 'function' ? round(s) : round, Math.abs(s.joints.L[name][2] - s.joints.R[name][2]) / 2 + 0.13);
/** How far in front of his sides the arms are, from above. */
const inFront = (s) => ({ slices: SIDES.map((d) => { const S = s.joints[d].shoulder, a = [0, 0, sign(d)], b = unit(sub(s.joints[d].wrist, S)), flat = unit([b[0], 0, b[2]]); return [S, ...Array.from({ length: 9 }, (_, i) => add(S, mul(unit(add(mul(a, 1 - i / 8), mul(flat, i / 8))), 0.5)))]; }), dots: SIDES.map((d) => s.joints[d].wrist), label: SIDES.map((d) => s.joints[d].wrist) });
/** Straight out from the shoulders. */
const armsWide = (s) => ({ holds: [[s.joints.R.wrist, s.joints.L.wrist]], dots: [], label: SIDES.map((d) => s.joints[d].wrist) });
/** Each elbow in line with its own shoulder. */
const elbowsIn = (s) => ({ holds: SIDES.map((d) => [s.joints[d].shoulder, s.joints[d].elbow]), dots: SIDES.map((d) => s.joints[d].elbow), label: SIDES.map((d) => s.joints[d].elbow) });
/** Straight down the shin through the ankle, on the foot he stands on. */
export const straightAnkle = (s) => { const d = s.joints.L.ankle[1] < s.joints.R.ankle[1] ? 'L' : 'R', j = s.joints[d]; return { holds: [[add(j.ankle, mul(sub(j.knee, j.ankle), 0.55)), [j.ankle[0], j.ankle[1] - 0.1, j.ankle[2]]]], dots: [j.ankle], label: j.ankle }; };
const standing = (s) => (s.joints.L.ankle[1] < s.joints.R.ankle[1] ? s.joints.L : s.joints.R);

const HEAD_END = { round: -90, up: 87 };
/** All of him from the front, floor to head. */
const front = (more = {}) => (s) => ({ ...whole(s), round: facingOf(s).front - 12, up: 8, ...more });
/** Shoulders, elbows and hands from straight above his chest. */
const above = (more = {}) => (s) => ({ at: add(both(s, 'shoulder'), [0.03, -0.02, 0]), ...HEAD_END, tall: 1.24, slide: 0.32, ...more });
/** From straight above a lifter on his back, all of him from the knees and shoes to the top of the head. */
const aboveAll = (s) => { const x = SIDES.flatMap((d) => [s.joints[d].knee[0] - 0.08, s.joints[d].ankle[0] - 0.24]), lo = Math.min(...x), hi = s.joints.crown[0] + 0.05; return { at: [(lo + hi) / 2, both(s, 'shoulder')[1], 0], ...HEAD_END, tall: hi - lo + 0.12, slide: 0.52 }; };
const lunge = (id?) => ({ main: { round: 38, up: 5 }, spots: [{ when: 'far', seat: front(), say: [{ line: 'Feet on two tracks', mark: tracks }, { line: 'Front knee over your toes', mark: kneesOverToes }] }], id });

export const SPOTS = {
  // from his side and a little from his feet: the bench, the way the weights go and where they end over him. He had lifted a whole workout without once seeing it from here (Dec 30). How far out the elbows go shows from above alone, so the pause and that one step of the rest go up there.
  'db-bench': { main: { round: 28, up: 12 }, spots: [{ when: 'far', seat: aboveAll, say: RANGE }] },
  'close-press': { main: { round: 62, up: 25 }, spots: [{ when: 'far', seat: aboveAll, say: [{ line: 'Elbows close to your ribs', mark: elbowAngle }] }] },
  'floor-press': { main: { round: 55, up: 25 }, ours: 'no sheet yet: the same blind spot as the bench press', spots: [{ when: 'far', seat: aboveAll, say: [{ line: 'Elbows halfway out', mark: elbowAngle }] }] },
  // square on to the tilted pad, so the angle is the true one
  'incline-press': {
    main: { round: 28, up: 10 }, // from his side, as the flat one is
    spots: [
      { when: 'start', seat: () => ({ at: [0.16, 0.86, 0], round: 0, up: 3, tall: 1.95, slide: 0.42 }), say: [{ line: 'Bench 30°', mark: benchTilt({ incline: 30, seat: 10 }) }] },
      { when: 'far', seat: above({ round: 90, up: 60, tall: 1.42, slide: 0.48 }), say: RANGE },
    ],
  },
  'cs-row': { main: { round: 55, up: 22 }, spots: [{ when: 'far', seat: above({ round: 90, up: 80 }), say: [{ line: 'Elbows a little out', mark: elbowAngle }] }] },
  // low and nearly square on, so level thighs look level
  'goblet-squat': {
    main: { round: 32, up: 5 }, // far enough round that both hands show under the plate
    spots: [
      { when: 'start', seat: (s) => ({ ...hands(s), round: 62, up: 12 }), say: [{ line: 'Palms half under the top plate', mark: palmsUnder }] },
      { when: 'far', seat: front({ round: 76, up: 7 }), say: [{ line: 'Feet shoulder width', mark: feetWide }, { line: 'Weight between your knees', mark: betweenKnees }] },
    ],
  },
  'bodyweight-squat': { main: { round: 38, up: 5 }, spots: [{ when: 'far', seat: front(), say: [{ line: 'Feet shoulder width', mark: feetWide }, { line: 'Knees over your toes', mark: kneesOverToes }] }] },
  // two dumbbells at his sides: from halfway round both weights and the depth show
  'db-squat': { main: { round: 34, up: 4 }, ours: 'the sheet is the technique job\'s to write', spots: [{ when: 'far', seat: front(), say: [{ line: 'Feet shoulder width', mark: feetWide }, { line: 'Knees over your toes', mark: kneesOverToes }] }] },
  'split-squat': lunge(), 'reverse-lunge': lunge(),
  // square from the side: his back foot on the bench is half of the set-up
  'rfe-split-squat': { ...lunge(), main: { round: -80, up: 8 } }, 'rfe-1half': { ...lunge(), main: { round: -80, up: 8 } },
  'calf-raise': { main: { round: -20, up: 8 }, spots: [{ when: 'far', seat: (s) => ({ at: add(standing(s).ankle, [0, 0.1, 0]), round: -90, up: 8, tall: 0.62, slide: 0.18 }), say: [{ line: 'Ankle straight over your toes', mark: straightAnkle }] }] },
  // from behind: bent over, his chest hides his hips from the front
  'sl-rdl': { main: { round: -38, up: 8 }, spots: [{ when: 'far', seat: (s) => ({ ...whole(s), round: facingOf(s).front + 168, up: 6 }), say: [{ line: 'Hips stay level', mark: level('hip', 0.03, (s) => facingOf(s).front + 168) }] }] },
  row: { main: { round: 32, up: 24 }, spots: [{ when: 'far', seat: (s) => ({ at: add(both(s, 'shoulder'), [0, -0.22, 0]), round: -84, up: 10, tall: 1.25, slide: 0.36 }), say: [{ line: 'Shoulders stay level', mark: level('shoulder', 0.02, -84) }] }] },
  triceps: { main: { round: 45, up: 6 }, spots: [{ when: 'far', seat: (s) => ({ at: add(both(s, 'shoulder'), [0, 0.12, 0]), round: 80, up: 6, tall: 1.15, slide: 0.33 }), say: [{ line: 'Elbows point forward', mark: elbowsIn }] }] },
  'face-pull': { main: { round: -40, up: 10 }, spots: [{ when: 'far', seat: (s) => ({ at: add(both(s, 'shoulder'), [0, 0.02, 0]), round: 126, up: 10, tall: 1.1, slide: 0.32 }), say: [{ line: 'Hands up over your elbows', mark: stacked }] }] },
  // from the front, though the back of his shoulders does the work: from behind he hides the band
  'band-pull-apart': { main: { round: 68, up: 14 }, spots: [{ when: 'far', seat: above({ round: 90, tall: 1.6, slide: 0.44 }), say: [{ line: 'Arms straight out to a T', mark: armsWide }] }] },
  'lateral-raise': { main: { round: 76, up: 5 }, spots: [{ when: 'far', seat: above({ round: 90, tall: 1.5, slide: 0.42 }), say: [{ line: 'Hands a little in front', mark: inFront }] }] },
  'seated-ohp': { main: { round: 52, up: 10 }, ours: 'no sheet yet: from the side a hand that drifts in or out over the elbow does not show', spots: [{ when: 'start', seat: (s) => ({ at: mid(both(s, 'elbow'), s.joints.crown), round: 78, up: 5, tall: 1.2, slide: 0.36 }), say: [{ line: 'Hands straight above elbows', mark: stacked }] }] },
  ohp: { main: { round: 52, up: 8 }, ours: 'as the seated one', spots: [{ when: 'start', seat: (s) => ({ at: mid(both(s, 'elbow'), s.joints.crown), round: 78, up: 5, tall: 1.2, slide: 0.36 }), say: [{ line: 'Hands straight above elbows', mark: stacked }] }] },
};
/**
 * Lifts with a main view and no swing. Every main view in this file stands where the working muscle's light covers most of the picture that still
 * shows how the lift goes (Eric's rule for a set): measured by tools/lifter3d/worked.mts, from every 30 degrees round him.
 */
const only = (views: Record<string, [number, number]>) => { for (const [id, [round, up]] of Object.entries(views)) SPOTS[id] = { main: { round, up }, spots: [] }; };
// both biceps stay in sight all the way up, under the weights (the motion's own camera, lifts/curl.ts)
only({ curl: [65, 3], 'hammer-curl': [65, 3], 'ez-curl': [62, 8], 'ez-reverse-curl': [62, 8], 'band-curl': [62, 8], 'incline-curl': [60, 12], 'preacher-curl': [50, 14] });
// from behind: hamstrings and glutes, calves, back and the back of the shoulders
only({ rdl: [-38, 8], 'ez-rdl': [-38, 8], 'calf-raise-bw': [-20, 8], 'ez-row': [-45, 15], 'band-row': [-45, 12], 'rear-delt-fly': [60, 15], 'pull-up': [-58, 4], 'chin-up': [-58, 4] });
// the front of him, the weight clear of his face
only({ 'ez-ohp': [60, 8], 'band-lateral-raise': [66, 8], 'lean-lateral-raise': [64, 5], 'push-up': [48, 6], 'ez-floor-press': [20, 25], 'skull-crusher': [38, 14], kickback: [6, 8] });
// on the leg attachment, and hips across the bench
only({ 'leg-extension': [-30, 14], 'leg-curl': [30, 22], 'db-hip-thrust': [44, 8], 'ez-hip-thrust': [80, 14], 'glute-bridge': [22, 10] });
// on his back on the mat: from higher up, or his own legs hide his stomach
only({ 'reverse-crunch': [16, 40], 'dead-bug': [22, 45] });
/** The main view of a lift whose main view hides nothing: no swing, the set and the rest look the same. */
export const PLAIN = { main: { round: 14, up: 5 }, spots: [] };

/**
 * Where the camera stands while he still learns it: in a rest, and in the first reps of a set (Eric, Dec 27: from the diagonal he "couldn't quite tell" how wide the stance was, nor
 * whether the back knee touched). It is the side from which each technique sheet says the lift is judged (views.main; a test holds them together); then it goes round to the main view, where
 * the working muscle and the number on the weight show. Left out: a main view that stands there already, the two presses he sees from above (his own rule), and the squat with no weight, whose one cue in a set is read from the main view.
 */
export const OPENS = Object.fromEntries(['row', 'cs-row', 'ez-row', 'band-row', 'split-squat', 'reverse-lunge', 'goblet-squat', 'db-squat', 'rdl', 'ez-rdl', 'sl-rdl', 'db-hip-thrust', 'leg-extension', 'leg-curl',
  'curl', 'hammer-curl', 'ez-curl', 'ez-reverse-curl', 'band-curl', 'incline-curl', 'preacher-curl', 'triceps', 'skull-crusher', 'close-press', 'face-pull', 'pull-up', 'chin-up'].map((id) => [id, 'side']));
