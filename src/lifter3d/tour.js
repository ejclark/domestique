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
 * A stop: { at: which end of the rep he stands still at, 0 its start or 1 its far end, view: { round, up } (swing.js), near: true to come in on his upper half,
 *   step: the words beside the picture, mark(good, now) -> what to draw (spots.js), good: him doing it right, now: as he is in the picture,
 *   moves: the mark follows him as he drifts, sore: his shoulder shows it, ok: the word by the green check, wrong: the word by the red cross (left out: only right is shown), cross(now) -> where the crosses go }
 */
import { SIDES, sign } from './rig.js';
import { clamp, mix, add, sub, mul, unit } from './maths.js';
import { elbowRange, kneesOverToes, level } from './spots.js';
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

const elbows = { at: 1, near: true, step: 'Elbows halfway out', mark: elbowRange, ok: '45°', wrong: 'too wide', cross: pastElbows, moves: true, sore: true };
const finish = { at: 0, view: { round: 0, up: 4 }, step: 'Finish over your shoulders', mark: overShoulders };
/** home: where the lesson starts, chosen so that both the weights and all of him show. */
export const TOURS = {
  'db-bench': { home: { round: 38, up: 20 }, stops: [{ ...elbows, view: { round: 90, up: 68 } }, finish] },
  'incline-press': { home: { round: 36, up: 14 }, stops: [{ ...elbows, view: { round: 90, up: 50 } }, finish] },
  'bodyweight-squat': { home: { round: 38, up: 5 }, stops: [
    { at: 1, view: { round: 4, up: 2 }, step: 'Thighs level with the floor', mark: thighs },
    { at: 1, view: { round: 82, up: 6 }, step: 'Knees over your toes', mark: kneesOverToes, wrong: 'caving in', cross: between },
  ] },
  row: { home: { round: -38, up: 9 }, stops: [
    { at: 0, view: { round: 4, up: 6 }, step: 'Back flat as the bench', mark: backLine },
    { at: 1, view: { round: -84, up: 10 }, step: 'Chest faces the floor', mark: level('shoulder', 0.02, -84), wrong: 'twisted', cross: (now) => [add(now.joints.R.elbow, [0, 0.12, 0])] },
  ] },
  curl: { home: { round: 65, up: 3 }, stops: [
    { at: 0, view: { round: 2, up: 3 }, step: 'Arms hang straight down', mark: hang },
    { at: 1, view: { round: 2, up: 3 }, step: 'Only your forearms move', mark: hang, wrong: 'swinging', cross: (now) => [now.joints.L.elbow] },
  ] },
};
/** The step that matters most, for a short rest: the one with a wrong side. */
const main = (stops) => stops.find((s) => s.wrong) ?? stops[0];

const ease = (u) => { const x = clamp(u); return x * x * (3 - 2 * x); };

/**
 * The lesson as a clock, or null for a lift without one.
 * @param {string} ex @param {{room?: number, one?: boolean, cut?: number}} [o] room: the most seconds it may take; one: only the step that matters most;
 *   cut: sent away at this second: the move under way is finished, and the camera goes to the set's view
 * @returns {{ex: string, sec: number, steps: string[], at: (t: number) => object, without: (t: number) => object}|null}
 *   at(t): { k: how far the rep is, 0..1, back: on the way home, from, to: 'home', 'set' or a stop's number, go: 0..1 of the way between them,
 *            stop: whose lines are up or null, show: 0..1 of them, drift: 0..1 from right to wrong, step: which of steps, or -1 }
 */
export function tourOf(ex, { room = Infinity, one = false, cut = Infinity } = {}) {
  const tour = TOURS[ex]; if (!tour) return null;
  const all = tour.stops, whole = one ? null : build(all, all, cut); if (whole && whole.sec <= room) return wrap(whole, false);
  const short = build(all, [main(all)], cut); return short.sec <= room ? wrap(short, true) : null;
  function wrap(b, only) { return { ex, ...b, without: (t) => { const c = Math.min(cut, t); return wrap(build(all, only ? [main(all)] : all, c), only); } }; }
}

function build(all, stops, cut) {
  const beats = []; let t = 0, k = 0, cam = 'home', back = false;
  const push = (secs, b) => { beats.push({ from: t, to: t + secs, k0: k, k1: k, cam0: cam, cam1: cam, back, stop: null, step: -1, ...b }); t += secs; };
  const move = (to) => { if (to === k) return; back = to < k; push(PACE.slow, { k1: to, back }); k = to; };
  const go = (to, more) => { if (to === cam) return; push(PACE.go, { cam1: to, ...more }); cam = to; };
  push(PACE.stand);
  stops.forEach((s, step) => {
    const i = all.indexOf(s), last = stops[step - 1], same = last && last.view.round === s.view.round && last.view.up === s.view.up;
    if (t >= cut) return;
    if (same) cam = i; // the same place: nothing to swing
    const swing = () => go(i, { step });
    // he moves where the camera stands: before it leaves when he must be at the far end, after it has come when he must be back
    if (s.at === 1) { move(1); swing(); } else { swing(); if (t < cut) move(0); }
    if (t >= cut) return;
    const secs = s.wrong ? PACE.right + PACE.wrong + PACE.again : PACE.only;
    push(Math.min(secs, Math.max(cut - t + SHOW, SHOW * 2)), { stop: i, step, whole: secs });
  });
  if (k === 1 && cam !== 'home') { go('set'); move(0); } else { move(0); go('set'); }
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
