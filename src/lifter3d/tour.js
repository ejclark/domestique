/**
 * The lesson in the rest before a lift: he does one slow rep, stops where it matters, and the camera goes round to the angle that shows it (Eric's
 * "bullet time", Dec 25). There the line or angle to keep is drawn on him, he shows right, then wrong, then right again in one motion, and the camera
 * goes on. It ends at the set's own view, so the clean reps after it look like the set that is coming.
 *
 * Rules, all Eric's: a step names only what its picture shows. One step at a time, two at most. He moves only while the camera stands still. A lying
 * lifter's head never ends up lower in the picture than his hips. Green and red mean right and wrong form, never load.
 *
 * Data only here, and a clock: nothing draws, nothing loads three.js. live.js draws it, tour-marks.js the lines, ../strength/lesson3d.js puts it in the rest.
 *
 * A stop: { at: which end of the rep he stands still at, 0 its start or 1 its far end, view: { round, up } (swing.js), near(good, all) -> the points to fill the picture with, when it is not all of him (all: round him, right and wrong),
 *   step: the words beside the picture, mark(good, now, gear) -> what to draw (spots.js), good: him doing it right, now: as he is in the picture, gear: what he holds or works,
 *   moves: the mark follows him as he drifts, sore: his shoulder shows it, ok: the word by the green check, wrong: the word by the red cross (left out: only right is shown), cross(now) -> where the crosses go }
 */
import { SIDES, sign } from './rig.js';
import { clamp, mix, add, sub, mul, dot, unit } from './maths.js';
import { elbowAngle, elbowRange, facingOf, kneesOverToes, level, palmsUnder, straightAnkle } from './spots.js';
import { levelAt } from './hold.js';

/** Seconds: a look before he starts, the slow way from one end of the rep to the other, the camera's way to a stop, then right, wrong, right again, or right alone. */
export const PACE = { stand: 0.8, slow: 2.4, go: 2.2, right: 2.6, wrong: 3, again: 1.9, only: 2.4 };
/** Seconds the lines take to come and go, and he takes from right to wrong. */
const SHOW = 0.35, DRIFT = 0.9;

const mid = (a, b) => mul(add(a, b), 0.5);
/** Straight up from the shoulder joints: where the weights end. */
const overShoulders = (good) => { const s = good.joints.L.shoulder, g = good.grip.L.at; return { holds: [[[s[0], s[1] - 0.05, g[2]], [s[0], s[1] + 0.74, g[2]]]], label: [s[0], s[1] + 0.6, g[2]] }; };
/** Through hip and knee, level in the room. */
const thighs = (good) => { const { hip, knee } = good.joints.L; return { ...levelAt(mid(hip, knee), 0, 0.42), label: add(knee, [-0.1, 0, 0]) }; };
/** From hips to neck: the line the back keeps. */
const backLine = (good) => { const { hips, neck } = good.joints, way = unit(sub(neck, hips)), up = [0, 0.13, 0]; return { holds: [[add(add(hips, up), mul(way, -0.16)), add(add(neck, up), mul(way, 0.14))]], label: add(add(neck, up), mul(way, 0.14)) }; };
/** Straight down from the shoulder: where the upper arm hangs. */
const hang = (good) => { const { shoulder: s, elbow: e } = good.joints.L; return { holds: [[s, [s[0], s[1] - 0.4, e[2]]]], dots: [s], label: [s[0], s[1] - 0.3, e[2]] }; };
/** In the gap under his knees, so that what they do stays in sight. */
const between = (now) => [add(mid(now.joints.L.knee, now.joints.R.knee), [0, -0.24, 0])];
/** Out past his elbows, away from the body. */
const pastElbows = (now) => SIDES.map((d) => add(now.joints[d].elbow, [0, 0, sign(d) * 0.14]));

/** On the floor, a track through each foot, from behind the back one to ahead of the front one. */
const apart = (good) => { const { ahead } = facingOf(good), feet = SIDES.map((d) => good.joints[d].ankle), at = feet.map((p) => dot(p, ahead)), [lo, hi] = [Math.min(...at) - 0.2, Math.max(...at) + 0.45], on = (p, u, to) => { const q = add(p, mul(ahead, to - u)); return [q[0], 0.005, q[2]]; }; return { holds: feet.map((p, i) => [on(p, at[i], lo), on(p, at[i], hi)]), label: on(feet[0], at[0], hi - 0.15) }; };
/** Out the back of him, square to the line from his hips to his neck: up when he is bent over. */
const behind = (s) => { const way = unit(sub(s.joints.neck, s.joints.hips)), { ahead } = facingOf(s); return unit(sub(mul(way, dot(ahead, way)), ahead)); };
/** The line his back keeps, drawn just behind it, from his seat to over his head. */
const spine = (good) => { const { hips, neck } = good.joints, way = unit(sub(neck, hips)), out = mul(behind(good), 0.14), ends = [add(hips, out), add(add(neck, out), mul(way, 0.2))]; return { holds: [ends], label: ends[1] }; };
/** On his upper back. */
const upperBack = (now) => [add(add(now.joints.neck, mul(behind(now), 0.1)), mul(unit(sub(now.joints.hips, now.joints.neck)), 0.1))];
/** Straight up from the ankle he stands on or both: where the shin stays. */
const shins = (good) => { const { ankle: a, knee: n } = good.joints.L, front = mul(facingOf(good).ahead, -0.09), foot = add(a, front); return { holds: [[foot, add(foot, mul(sub(n, a), 1.25))]], label: add(foot, sub(n, a)) }; };
/** Hip, knee and ankle in one line, on the leg he stands on. */
const oneLeg = (good) => { const { hip, ankle } = good.joints.L, back = mul(facingOf(good).ahead, -0.1); return { holds: [[hip, ankle]], label: add(mid(hip, ankle), back) }; };
/** Along the pad under him, from his knees past his seat: what his hips stay on. */
const pad = (up) => (good) => { const { hip, knee } = good.joints.L, way = unit(sub(hip, knee)), z = [0, 0, 0.1], lift = [0, up, 0], a = add(add(knee, z), lift), b = add(add(add(hip, z), lift), mul(way, 0.22)); return { holds: [[a, b]], label: b }; };
/** Along the roller that lies on his shins. which: 0 the one he pushes up with, 1 the one he curls. */
const roller = (which) => (good, now, gear) => { const [a, b] = gear.legs.points.slice(which * 2, which * 2 + 2); return { holds: [[a, b]], label: a[2] > b[2] ? a : b }; };
/** Level across him at a height of his own, as wide as his arms. */
const across = (name, up, half) => (good) => ({ ...levelAt(add(mid(good.joints.L[name], good.joints.R[name]), [0, up, 0]), 90, half), label: add(mid(good.joints.L[name], good.joints.R[name]), [0, up, half]) });
/** Along the forearms, level in the room. */
const forearms = (good) => { const { elbow, wrist } = good.joints.L, m = mid(elbow, wrist); return { ...levelAt(m, 0, 0.32), label: add(m, [0.32, 0, 0]) }; };
/** From one hand to the other. */
const handToHand = (good) => ({ holds: [[good.grip.R.at, good.grip.L.at]], label: good.grip.L.at });
/** One line from shoulders to knees. */
const table = (good) => { const { shoulder, knee } = good.joints.L; return { holds: [[shoulder, knee]], label: knee }; };
/** Straight up beside his head, from each shoulder: where the elbows point. */
const elbowsUp = (good) => ({ holds: SIDES.map((d) => { const { shoulder: s, elbow: e } = good.joints[d], z = sign(d) * 0.07; return [add(s, [0, 0.06, z]), add(s, [0, (e[1] - s[1]) + 0.12, z])]; }), label: add(good.joints.L.elbow, [0, 0.1, 0.07]) });
/** On the floor under the toes of his back foot. */
const backToes = (good) => { const { ankle } = good.joints.R, y = 0.005, z = ankle[2] + 0.05; return { holds: [[[ankle[0] - 0.3, y, z], [ankle[0] + 0.12, y, z]]], label: [ankle[0] + 0.12, y, z] }; };
/** Along his ribs, from hip to shoulder. */
const ribs = (good) => { const { hip, shoulder } = good.joints.L, z = [0, 0, 0.06]; return { holds: [[add(hip, z), add(shoulder, z)]], dots: [good.joints.L.elbow], label: good.joints.L.elbow }; };
/** Flat on the floor under the foot he pushes with. */
const frontFoot = (good) => { const { ankle } = good.joints.L, y = 0.005, z = ankle[2] + 0.06; return { holds: [[[ankle[0] + 0.12, y, z], [ankle[0] - 0.26, y, z]]], label: [ankle[0] - 0.26, y + 0.1, z] }; };
/** Straight up from the hips. */
const overHips = (good) => { const { hip } = good.joints.L; return { holds: [[hip, add(hip, [0, 0.62, 0])]], dots: [hip], label: add(hip, [0, 0.6, 0]) }; };
/** Level under his seat, where it has come up to. */
const underSeat = (good, now) => { const up = now.joints.hips[1] > good.joints.hips[1] - 0.02; const { hips } = good.joints, p = [hips[0], hips[1] - 0.1, hips[2] + 0.18]; return { ...levelAt(p, 0, 0.26), arrows: up ? [[[p[0] - 0.05, 0, p[2]], [p[0] - 0.05, p[1] - 0.01, p[2]]]] : [], label: add(p, [-0.26, 0, 0]) }; };
/** How to come in close: on his hands and what they hold, or on his lower legs. */
const fromKnees = (good, all) => all.filter((p) => p[0] > good.joints.L.knee[0] - 0.02);
const onHands = (good) => SIDES.flatMap((d) => { const { elbow, wrist, shoulder } = good.joints[d], ahead = mul(facingOf(good).ahead, 0.22); return [elbow, shoulder, add(wrist, add(ahead, [0, 0.16, 0])), add(wrist, add(ahead, [0, -0.2, 0]))]; });
const belowHips = (good, all) => [...all.filter((p) => p[1] < good.joints.hips[1] + 0.12), good.joints.hips];
const hipsUp = (good, all) => [...all.filter((p) => p[1] > good.joints.hips[1] - 0.3), ...SIDES.map((d) => good.joints[d].elbow)];
const onHips = (good) => [good.joints.crown, add(good.joints.L.knee, [0, 0.12, 0]), add(good.joints.hips, [-0.42, -0.12, 0]), good.joints.neck];
const onNeck = (good) => [add(good.joints.crown, [0, 0.12, 0]), add(good.joints.hips, [0, 0.2, 0]), ...SIDES.map((d) => good.joints[d].elbow)];
const onShins = (good) => SIDES.flatMap((d) => { const { knee, ankle } = good.joints[d]; return [knee, ankle, add(ankle, [0, -0.1, 0]), add(ankle, mul(facingOf(good).ahead, 0.2)), add(ankle, mul(unit(sub(ankle, knee)), 0.2))]; });

const elbows = { at: 1, near: fromKnees, step: 'Elbows halfway out', mark: elbowRange, ok: '45°', wrong: 'too wide', cross: pastElbows, moves: true, sore: true };
const finish = { at: 0, view: { round: 0, up: 4 }, step: 'Finish over your shoulders', mark: overShoulders };
const curl = { home: { round: 65, up: 3 }, stops: [
  { at: 0, view: { round: 2, up: 3 }, step: 'Arms hang straight down', mark: hang },
  { at: 1, view: { round: 2, up: 3 }, step: 'Only your forearms move', mark: hang, wrong: 'elbows swing', cross: (now) => [add(now.joints.L.elbow, mul(facingOf(now).ahead, 0.17))] },
] };
/** home: where the lesson starts, chosen so that both the weights and all of him show. */
export const TOURS = {
  'db-bench': { home: { round: 38, up: 20 }, stops: [{ ...elbows, view: { round: 90, up: 68 } }, finish] },
  'incline-press': { home: { round: 36, up: 14 }, stops: [{ ...elbows, view: { round: 90, up: 50 } }, finish] },
  'bodyweight-squat': { home: { round: 38, up: 5 }, stops: [
    { at: 1, view: { round: 4, up: 2 }, step: 'Thighs level with the floor', mark: thighs },
    { at: 1, view: { round: 82, up: 6 }, step: 'Knees over your toes', mark: kneesOverToes, wrong: 'caving in', cross: between },
  ] },
  'db-squat': { home: { round: 38, up: 5 }, stops: [
    { at: 1, view: { round: 82, up: 6 }, step: 'Knees over your toes', mark: kneesOverToes },
    { at: 1, view: { round: 4, up: 3 }, step: 'Keep your chest up', mark: spine, wrong: 'chest drops', cross: upperBack },
  ] },
  'goblet-squat': { home: { round: 38, up: 5 }, stops: [
    { at: 0, near: onHands, view: { round: 66, up: -6 }, step: 'Palms under the top plate', mark: (good, now, gear) => palmsUnder(good, gear) },
    { at: 1, view: { round: 4, up: 3 }, step: 'Keep your chest up', mark: spine, wrong: 'chest drops', cross: upperBack },
  ] },
  'split-squat': { home: { round: 38, up: 5 }, stops: [
    { at: 0, near: belowHips, view: { round: 84, up: 24 }, step: 'Feet hip width apart', mark: apart },
    { at: 1, view: { round: 4, up: 3 }, step: 'Chest tall, hips straight down', mark: spine, wrong: 'folding over', cross: upperBack },
  ] },
  rdl: { home: { round: 30, up: 6 }, stops: [
    { at: 1, view: { round: -36, up: 8 }, step: 'Back stays flat', mark: spine },
    { at: 1, view: { round: 4, up: 3 }, step: 'Shins stay upright', mark: shins, wrong: 'knees bending', cross: (now) => [add(now.joints.L.knee, mul(facingOf(now).ahead, -0.2))] },
  ] },
  'leg-curl': { home: { round: 30, up: 22 }, stops: [
    { at: 0, near: onShins, view: { round: 22, up: 16 }, step: 'Roller just above your ankles', mark: roller(1) },
    { at: 1, view: { round: 4, up: 6 }, step: 'Hips stay on the pad', mark: pad(0.12), wrong: 'hips lift', cross: (now) => [add(now.joints.hips, [0, 0.2, 0])] },
  ] },
  'leg-extension': { home: { round: -30, up: 14 }, stops: [
    { at: 0, near: onShins, view: { round: -24, up: 8 }, step: 'Roller just above your ankles', mark: roller(0) },
    { at: 1, view: { round: 4, up: 6 }, step: 'Hips stay on the pad', mark: pad(-0.1), wrong: 'hips lift', cross: (now) => [add(now.joints.hips, [-0.1, -0.13, 0])] },
  ] },
  'calf-raise': { home: { round: -20, up: 8 }, stops: [
    { at: 1, near: onShins, view: { round: -90, up: 6 }, step: 'Ankle straight over your toes', mark: straightAnkle },
    { at: 1, near: belowHips, view: { round: 4, up: 4 }, step: 'Knee stays straight', mark: oneLeg, wrong: 'knee bends', cross: (now) => [add(now.joints.L.knee, mul(facingOf(now).ahead, 0.17))] },
  ] },
  row: { home: { round: -38, up: 9 }, stops: [
    { at: 0, view: { round: 4, up: 6 }, step: 'Back flat as the bench', mark: backLine },
    { at: 1, view: { round: -84, up: 10 }, step: 'Chest faces the floor', mark: level('shoulder', 0.02, -84), wrong: 'twisted', cross: (now) => [add(now.joints.R.elbow, [0, 0.12, 0])] },
  ] },
  curl, 'hammer-curl': curl,
  'close-press': { home: { round: 38, up: 20 }, stops: [
    { at: 1, near: fromKnees, view: { round: 90, up: 68 }, step: 'Elbows close to your ribs', mark: elbowAngle, wrong: 'flaring out', cross: pastElbows },
    finish,
  ] },
  'lateral-raise': { home: { round: 50, up: 6 }, stops: [
    { at: 1, view: { round: 90, up: 70 }, step: 'Reach a little in front', mark: across('shoulder', 0, 0.74) },
    { at: 1, view: { round: 88, up: 4 }, step: 'Stop at shoulder height', mark: across('shoulder', 0, 0.82), wrong: 'too high', cross: (now) => SIDES.map((d) => add(now.joints[d].wrist, [0, 0.16, 0])) },
  ] },
  'cs-row': { home: { round: 55, up: 22 }, stops: [
    { at: 1, near: hipsUp, view: { round: 4, up: 5 }, step: 'Elbows back past your ribs', mark: ribs },
    { at: 1, view: { round: -34, up: 4 }, step: 'Chest stays on the pad', mark: spine, wrong: 'chest lifts', cross: upperBack },
  ] },
  triceps: { home: { round: 45, up: 6 }, stops: [
    { at: 1, view: { round: 4, up: 4 }, step: 'Stop with forearms level', mark: forearms },
    { at: 1, view: { round: 88, up: 4 }, step: 'Elbows close to your ears', mark: elbowsUp, wrong: 'flaring out', cross: pastElbows },
  ] },
  'band-pull-apart': { home: { round: 60, up: 12 }, stops: [
    { at: 1, view: { round: 90, up: 70 }, step: 'Band touches your chest', mark: handToHand },
    { at: 1, near: onNeck, view: { round: 88, up: 4 }, step: 'Keep your shoulders down', mark: across('shoulder', 0.07, 0.36), wrong: 'shrugging', cross: (now) => SIDES.map((d) => add(now.joints[d].shoulder, [0, 0.17, sign(d) * 0.06])) },
  ] },
  'db-hip-thrust': { home: { round: 44, up: 8 }, stops: [
    { at: 1, near: (good) => onShins(good).concat([-0.34, 0.34].map((z) => add(good.joints.L.ankle, [0, 0.2, z]))), view: { round: -84, up: 6 }, step: 'Shins stand upright', mark: shins },
    { at: 1, view: { round: -88, up: 5 }, step: 'Stop flat like a table', mark: table, wrong: 'back arches', cross: (now) => [add(mid(now.joints.hips, now.joints.hips), [0, -0.15, 0])] },
  ] },
  'reverse-lunge': { home: { round: 38, up: 5 }, stops: [
    { at: 1, view: { round: 80, up: 6 }, step: 'Front knee over the toes', mark: kneesOverToes },
    { at: 1, near: belowHips, view: { round: 4, up: 3 }, step: 'Push through your front heel', mark: frontFoot, wrong: 'heel lifts', cross: (now) => [add(now.joints.L.ankle, [0.17, -0.02, 0])] },
  ] },
  'reverse-crunch': { home: { round: 30, up: 30 }, stops: [
    { at: 0, view: { round: 4, up: 6 }, step: 'Knees over your hips', mark: overHips },
    { at: 1, near: onHips, view: { round: 4, up: 2 }, step: 'Hips curl off the floor', mark: underSeat, wrong: 'hips stay down', cross: (now) => [add(now.joints.hips, [-0.27, 0.06, 0])] },
  ] },
  'sl-rdl': { home: { round: 30, up: 6 }, stops: [
    { at: 1, near: onShins, view: { round: -24, up: 8 }, step: 'Back toes stay down', mark: backToes },
    { at: 1, near: hipsUp, view: { round: 4, up: 3 }, step: 'Stop before your back rounds', mark: spine, wrong: 'back rounds', cross: (now) => [add(mid(now.joints.hips, now.joints.neck), mul(behind(now), 0.36))] },
  ] },
};
/** The step that matters most, for a short rest: the one with a wrong side. */
const main = (stops) => stops.find((s) => s.wrong) ?? stops[0];

const ease = (u) => { const x = clamp(u); return x * x * (3 - 2 * x); };

/**
 * The lesson as a clock, or null for a lift without one.
 * @param {string} ex @param {{room?: number, brief?: number, one?: boolean, cut?: number}} [o] room: the most seconds it may take; one: only the step that matters most;
 *   brief: the seconds there are when no rep has to follow it, as in the short walk to the second lift of a pair: then he is there already, in the place that step is about;
 *   stop: that step alone, from the set's own view and back to it (../strength/part-film.js); cut: sent away at this second: the move under way is finished, and the camera goes to the set's view
 * @returns {{ex: string, sec: number, steps: string[], at: (t: number) => object, without: (t: number) => object}|null}
 *   at(t): { k: how far the rep is, 0..1, back: on the way home, from, to: 'home', 'set' or a stop's number, go: 0..1 of the way between them,
 *            stop: whose lines are up or null, show: 0..1 of them, drift: 0..1 from right to wrong, step: which of steps, or -1 }
 */
export function tourOf(ex, { room = Infinity, brief = 0, one = false, cut = Infinity, stop = null } = {}) {
  const tour = TOURS[ex]; if (!tour) return null;
  const all = tour.stops; if (stop !== null) return wrap(build(all, [all[stop]], cut, false, 'set'), false, false, all[stop]);
  const whole = one ? null : build(all, all, cut); if (whole && whole.sec <= room) return wrap(whole, false);
  const short = build(all, [main(all)], cut); if (short.sec <= room) return wrap(short, true);
  const there = build(all, [main(all)], cut, true); return there.sec <= brief ? wrap(there, true, true) : null;
  function wrap(b, only, quick, its = null) { return { ex, wrong: main(all).wrong, wrongStep: all.findIndex((s) => s.wrong), ...b, without: (t) => { const c = Math.min(cut, t); return its ? wrap(build(all, [its], c, false, 'set'), only, quick, its) : wrap(build(all, only ? [main(all)] : all, c, quick), only, quick); } }; }
}

function build(all, stops, cut, quick = false, begins = 'home') {
  const beats = []; let t = 0, k = quick ? stops[0].at : 0, cam = begins, back = false;
  const push = (secs, b) => { beats.push({ from: t, to: t + secs, k0: k, k1: k, cam0: cam, cam1: cam, back, stop: null, step: -1, ...b }); t += secs; };
  const move = (to) => { if (to === k) return; back = to < k; push(PACE.slow, { k1: to, back }); k = to; };
  const go = (to, more) => { if (to === cam) return; push(PACE.go, { cam1: to, ...more }); cam = to; };
  if (!quick) push(PACE.stand);
  stops.forEach((s, step) => {
    const i = all.indexOf(s), last = stops[step - 1], same = last && last.view.round === s.view.round && last.view.up === s.view.up;
    if (t >= cut) return;
    if (same) cam = i; // the same place: nothing to swing
    const swing = () => go(i, { step });
    // he moves where the camera stands: before it leaves when he must be at the far end, after it has come when he must be back, or when it was too close to follow him
    if (s.at === 1 && !last?.near) { move(1); swing(); } else { swing(); if (t < cut) move(s.at); }
    if (t >= cut) return;
    const secs = s.wrong ? PACE.right + PACE.wrong + PACE.again : PACE.only;
    push(Math.min(secs, Math.max(cut - t + SHOW, SHOW * 2)), { stop: i, step, whole: secs });
  });
  if (quick && k === 1 && !stops[0].near) go('set', { k1: 0, back: true }); // no time for one after the other
  else if (k === 1 && cam !== begins) { go('set'); move(0); } else { move(0); go('set'); }
  const length = t;
  return {
    sec: length, steps: stops.map((s) => s.step),
    at(sec) {
      const now = clamp(sec, 0, length), b = beats.find((x) => now < x.to) ?? beats.at(-1), u = (now - b.from) / (b.to - b.from), s = now - b.from, left = b.to - now;
      const wrong = b.stop != null && all[b.stop].wrong, off = PACE.right, on = off + PACE.wrong;
      return {
        k: mix(b.k0, b.k1, ease(u)), back: b.back, from: b.cam0, to: b.cam1, go: b.cam0 === b.cam1 ? 1 : u, stop: b.stop, step: b.step,
        show: b.stop == null ? 0 : Math.min(ease(s / SHOW), ease(left / SHOW)),
        drift: wrong ? Math.min(ease((s - off + DRIFT / 2) / DRIFT) * (1 - ease((s - on + DRIFT / 2) / DRIFT)), ease(left / DRIFT)) : 0,
      };
    },
  };
}
