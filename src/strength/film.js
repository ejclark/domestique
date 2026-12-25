/**
 * The next lift as one figure that never cuts (Eric, Dec 25: "getting from point A to point B through the animation"): it gets
 * into place from standing, does one slow rep with a guideline at each point that matters, and goes on with clean reps for as
 * long as it is on screen. One drawing, one timeline: no picture is ever swapped for another, and what changes, eases.
 *
 *   filmOf(ex, o) -> { ex, sec, at(t), step(t), svg(t), without(t), joints(t), box(t) }   t: seconds since it began; never needs the frame before
 *
 * sec is where the clean reps begin. at(t): where the rep is, 0 (its start) to 1 (its far end). step(t): which of `steps` it is
 * showing, or -1. without(t): the same film with the rest of its teaching sent away at t. How it moves is card.js, getin.js and leadin.js; the words are teaching/'s. figure-clock.js gives it its time.
 */
import { taughtIn } from './teach.js';
import { guideFor, guidesOf } from './guides.js';
import { isTurned } from './angled.js';
import { repSec } from './count.js';
import { teachingFor } from './teaching/index.js';
import { moveFor } from './technique.js';
import { cardSvg, farCard, backCard, repBox, repPhase, jointsOf, viewOf, PIC } from './card.js';
import { worn } from './figure.js';
import { wayIn, wayFrame, waySvg, STEP_S } from './getin.js';
import { fromStart } from './leadin.js';
import { passage, wayBox, onCard } from './passage.js';

/** Our own numbers, seconds: standing still before it starts, the slow way from one end of the rep to the other, and a look at each point. */
export const STAND_SEC = 0.8;
export const SLOW_SEC = 2.6;
export const LOOK_SEC = 1.5;
const EASE_SEC = 0.35;
/** The camera's way round to a view that shows how far the elbows are out, and the same back; and a longer look, since there is an angle to read. */
export const SWING_SEC = 1.1;
export const ANGLE_SEC = 2;
/**
 * Is the camera's way round on? Not yet: shown from the feet alone, a fresh reader took the elbows as hanging far below the bench. It now
 * goes round only once he has been seen from the side at the bottom, and back before he moves: on once a fresh reader sees the right depth.
 */
export const SWINGS = false;
/** Left over at the end of a rest for clean reps. */
export const REPS_AFTER_SEC = 12;

const clamp = (x) => Math.min(Math.max(x, 0), 1);
const ease = (x) => 0.5 - Math.cos(Math.PI * clamp(x)) / 2;
const lerp = (a, b, u) => a + (b - a) * u;

/** Where in the rep a still is: 0 its start, 1 its far end. The way back ends where it began. */
const placeOf = (move, at) => (typeof at === 'number' ? at : at === farCard(move) ? 1 : at === backCard(move) || at === 'start' ? 0 : null);

/** The guidelines to stop at, in the rep's own order: at most the three the coach says too. */
function pointsOf(ex, move, core, swing) {
  const all = taughtIn(ex).map((s, step) => ({ step, say: s.say, on: s.on, to: placeOf(move, s.at), guide: guideFor(ex, s.at) }))
    .map((p) => (p.guide === null || guidesOf(ex)[p.guide].kind !== 'flare' ? p : swing && isTurned(move) && worn() ? { ...p, swing } : { ...p, guide: null })) // how far out shows only from the feet: without that view, a ring on the elbows.filter((p) => p.to !== null);
  const first = teachingFor(ex)?.first.say;
  return core ? all.filter((p) => p.say === first).slice(0, 1) : all;
}

/**
 * @param {string} ex @param {{lead?: boolean, teach?: 'all'|'core'|null, cut?: number}} [o] lead: from standing; teach: the slow rep's guidelines; from: the lift
 *   just finished, whose last picture this one goes on from (passage.js); cut: they sent it away at this second: the move under way is finished, and the clean reps follow
 * @returns {{ex: string, sec: number, rep: number (one clean rep, seconds; they begin at sec), without: (t: number) => object, at: (t: number) => number, step: (t: number) => number, svg: (t: number) => string}|null}
 */
export function filmOf(ex, { lead = false, teach = null, cut = Infinity, from = null, stand = STAND_SEC, down = 0, swing = SWINGS } = {}) {
  const pass = from && passage(from, ex, down);
  if (pass) return joined(pass, filmOf(ex, { lead: Boolean(pass.lead), teach, cut: cut - pass.sec, stand: 0.2, swing }));
  const move = moveFor(ex);
  if (!move) return null;
  const back = !from && !lead && down > 0 && wayIn(move) ? down : 0; // sitting up after the last set (put-down.js): back down with the weights, and on
  const way = back ? move : lead && viewOf(move, 'start') !== 'front' ? fromStart(move) : null; // a rep seen from the front starts there: turning the camera would be a cut
  const keys = way ? wayIn(way).length - 1 : 0;
  const n = back || keys;
  const inSec = way ? stand + n * STEP_S : 0;
  const legs = []; // the slow rep: { t0, t1, a, b } moving, then a look until t2
  let t = inSec;
  let was = 0;
  for (const p of teach ? pointsOf(ex, move, teach === 'core', swing) : []) {
    if (t > cut) break;
    const t1 = t + Math.abs(p.to - was) * SLOW_SEC;
    const [look, out] = p.swing ? [ANGLE_SEC + 2 * SWING_SEC, SWING_SEC] : [LOOK_SEC, EASE_SEC];
    legs.push({ ...p, a: was, b: p.to, t0: t, t1, t2: Math.max(t1, Math.min(t1 + look, cut + out)) });
    t = legs.at(-1).t2;
    was = p.to;
  }
  if (was) { legs.push({ step: -1, on: [], guide: null, a: was, b: 0, t0: t, t1: t + was * SLOW_SEC, t2: t + was * SLOW_SEC }); t = legs.at(-1).t2; }
  const sec = t;

  const at = (s) => {
    if (s >= sec) return repPhase(move.tempo, s - sec, move.starts);
    const leg = legs.find((l) => s < l.t2);
    return s < inSec || !leg ? 0 : lerp(leg.a, leg.b, ease((s - leg.t0) / (leg.t1 - leg.t0 || 1)));
  };
  const legAt = (s) => (s < inSec || s >= sec ? null : legs.find((l) => s < l.t2) ?? null);
  /** Along the way in: every key passed without coming to a stop. */
  const wayAt = (s) => {
    const x = clamp((s - stand) / (n * STEP_S)) * n;
    const i = Math.max(0, Math.min(Math.floor(x), n - 1));
    return keys - n + i + lerp(x - i, ease(x - i), 0.6);
  };
  const rep = repBox(move).split(' ').map(Number);
  /** How far round the camera has come: 0 from the side, 1 there. The lifter holds still while it moves. */
  const turnAt = (s) => { const leg = legAt(s); return leg?.swing ? ease(Math.min((s - leg.t1) / SWING_SEC, (leg.t2 - s) / SWING_SEC)) : 0; };
  /** The camera: near enough for the whole way in, then slowly up to the rep. It never jumps, and waits for a leg that swings out. */
  const flat = (s) => (way ? holding((back ? [0, 0, PIC, PIC] : wayBox(move)).map((v, k) => lerp(v, rep[k], ease(back ? 2 * (s / inSec) - 1 : s / inSec))), s < inSec ? onCard(move, wayFrame(way, wayAt(s)).j) : null, clamp((inSec - s) / STEP_S)) : rep);
  const box = (s) => flat(s).map((v, k) => lerp(v, [0, 0, PIC, PIC][k], turnAt(s)).toFixed(2)).join(' ');
  return {
    ex, sec, rep: repSec(ex), at, without: (s) => filmOf(ex, { lead, teach, cut: s, stand, down, swing }),
    step: (s) => legAt(s)?.step ?? -1,
    joints: (s) => onCard(move, s < inSec ? wayFrame(way, wayAt(s)).j : jointsOf(move, at(s))), // for the check that nothing jumps
    box: (s) => box(s).split(' ').map(Number),
    svg: (s) => {
      if (s < inSec) return waySvg(way, wayAt(s)).replace(`0 0 ${PIC} ${PIC}`, box(s));
      const leg = legAt(s);
      const ringO = leg && (leg.on.length || leg.guide !== null) ? Math.min(clamp((s - leg.t0) / EASE_SEC), clamp((leg.t2 - s) / EASE_SEC)) : 0;
      const turn = Math.round(turnAt(s) * 50) / 50;
      const o = Math.round((leg?.swing ? clamp((turn - 0.7) / 0.3) : ringO) * 10) / 10;
      const mark = o > 0 && (leg.guide === null ? { ring: leg.on, ringO: o } : { guide: leg.guide, guideO: o }); // the line to hold, where the lift has one there; else a ring on the part it is about
      return cardSvg(move, at(s), { mode: 'demo', clean: true, sec: s, phase: (q) => at(Math.max(q, inSec)), box: box(s), ...(turn > 0 && { turn }), ...mark }).replace('class="st-fig"', turn > 0 ? 'class="st-fig st-turned"' : 'class="st-fig"');
    },
  };
}

/** The camera comes in while they still move: never so far that a knee, a foot or a hand is out of the picture. */
const LIMB = 10;
function holding([x, y, w, h], j, much) {
  const xs = j ? ['near', 'far'].flatMap((s) => [j[s].wrist, j[s].elbow, j[s].knee, j[s].ankle, j[s].toe]).filter(Boolean).map((p) => p[0]) : [];
  const x0 = lerp(x, Math.min(x, ...xs.map((v) => v - LIMB)), much);
  const x1 = lerp(x + w, Math.max(x + w, ...xs.map((v) => v + LIMB)), much);
  return [x0, y, x1 - x0, h];
}

/** The way over from the last lift, then the next lift's own film: one film. over(t): the finished lift is still what it is about. */
function joined(pass, film) {
  const at = (t, a, b) => (t < pass.sec ? a(t) : b(t - pass.sec));
  return {
    ex: film.ex, sec: pass.sec + film.sec, rep: film.rep, over: (t) => t < pass.over,
    at: (t) => at(t, () => 0, film.at), step: (t) => at(t, () => -1, film.step),
    without: (t) => joined(pass, film.without(Math.max(0, t - pass.sec))),
    joints: (t) => at(t, pass.joints, film.joints), box: (t) => at(t, pass.box, film.box), svg: (t) => at(t, pass.svg, film.svg),
  };
}

/**
 * The clean reps counted, so that the last one ends as the rest does: whole reps only, and stood still for the part of one that
 * is left over. More time than the set takes: the first ones go by without a number.
 * @param {number} left seconds of rest when they begin @returns {{wait: number, skip: number}}
 */
export function countdown({ rep }, reps, left) {
  const whole = Math.floor(left / rep);
  return { wait: left - whole * rep, skip: Math.max(0, whole - reps) };
}
/** The number to show t seconds in, 0 for none. */
export function repShown({ sec, rep }, { skip }, reps, t) {
  const n = Math.floor((t - sec) / rep + 1e-6) - skip;
  return t < sec || n > reps ? 0 : Math.max(0, n);
}

/** The film there is time for before a set. A rest too short for the way in goes without it; one too short for every guideline shows the one that matters most. The rest is never made longer for it. @param {{level: number, hidden?: boolean, room: number}} o */
export function filmFor(ex, { level, hidden = false, room, from = null, down = 0 }) {
  const full = level === 3 || hidden ? null : level === 1 ? 'all' : 'core';
  const own = full ? [{ lead: level === 1, teach: full }, { teach: full }, { teach: 'core' }, {}] : [...(down && !from ? [{ down }] : []), {}];
  const over = from ? [{ from, teach: full, down }, { from, teach: full && 'core', down }, { from, down }] : [];
  return [...over, ...own].map((o) => filmOf(ex, o)).find((f, k) => !f || (f.sec === 0 || f.sec <= room - REPS_AFTER_SEC) && (k >= over.length || f.over)) ?? null;
}
