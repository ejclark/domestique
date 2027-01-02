/**
 * The next lift as one figure that never cuts (Eric, Dec 25: "getting from point A to point B through the animation"): it gets
 * into place from standing, does one slow rep with a guideline at each point that matters, and goes on with clean reps for as
 * long as it is on screen. One drawing, one timeline: no picture is ever swapped for another, and what changes, eases.
 *
 *   filmOf(ex, o) -> { ex, sec, at(t), step(t), svg(t), without(t), joints(t), box(t) }   t: seconds since it began; never needs the frame before
 *
 * sec is where the clean reps begin. at(t): where the rep is, 0 (its start) to 1 (its far end). step(t): which of `steps` it is
 * showing, or -1. without(t): the same film with the rest of its teaching sent away at t. How it moves is card.ts, getin.ts and leadin.ts; the words are teaching/'s. figure-clock.ts gives it its time.
 */
import { taughtIn } from './teach.ts';
import { repSec } from './count.ts';
import { teachingFor } from './teaching/index.ts';
import { moveFor } from './technique.ts';
import { cardSvg, repBox, repPhase, jointsOf, viewOf, PIC } from './card.ts';
import { wayIn, wayFrame, waySvg, STEP_S } from './getin.ts';
import { fromStart } from './leadin.ts';
import { turned, SWINGS } from './turned.ts';
import { passage, wayBox, onCard } from './passage.ts';

/** Our own numbers, seconds: standing still before it starts, the slow way from one end of the rep to the other, and a look at each point. */
export const STAND_SEC = 0.8;
export const SLOW_SEC = 2.6;
export const LOOK_SEC = 1.5;
const EASE_SEC = 0.35;
/** Left over at the end of a rest for clean reps. */
export const REPS_AFTER_SEC = 12;

const clamp = (x) => Math.min(Math.max(x, 0), 1);
const ease = (x) => 0.5 - Math.cos(Math.PI * clamp(x)) / 2;
const lerp = (a, b, u) => a + (b - a) * u;

const OPEN = '<svg class="st-fig" viewBox="" role="img"></svg>';
/** Where in the rep a step is (teaching/index.ts `at`): 0 its start, 1 its far end. The way back ends where it began. */
const placeOf = (at) => (typeof at === 'number' ? (at > 1 ? 2 - at : at) : { start: 0, far: 1, back: 0 }[at] ?? null);

/** The guidelines to stop at, in the rep's own order: at most the three the coach says too. */
function pointsOf(ex, core) {
  const all = taughtIn(ex).map((s, step) => ({ step, say: s.say, on: s.on, to: placeOf(s.at), back: s.at === 'back' || s.at > 1 })).filter((p) => p.to !== null);
  const first = teachingFor(ex)?.first.say;
  return core ? all.filter((p) => p.say === first).slice(0, 1) : all;
}

/**
 * @param o lead: from standing; teach: the slow rep's guidelines; from: the lift
 *   just finished, whose last picture this one goes on from (passage.ts); begin: the first guideline to stop at (part-film.ts); cut: they sent it away at this second: the move under way is finished, and the clean reps follow
 * @returns they begin at sec), without: (t: number) => object, at: (t: number) => number, step: (t: number) => number, svg: (t: number) => string}|null}
 */
export function filmOf(ex: string, { lead = false, teach = null, cut = Infinity, from = null, stand = STAND_SEC, down = 0, swing = SWINGS, begin = 0 }: {lead?: boolean, teach?: 'all'|'core'|null, cut?: number; from?: any; stand?: any; down?: number; swing?: any; begin?: number } = {}): any {
  const pass = from && passage(from, ex, down);
  if (pass) return joined(pass, filmOf(ex, { lead: Boolean(pass.lead), teach, cut: cut - pass.sec, stand: 0.2, swing, begin }));
  const move = moveFor(ex);
  if (!move) return null;
  const back = !from && !lead && down > 0 && wayIn(move) ? down : 0; // sitting up after the last set (put-down.ts): back down with the weights, and on
  const way = back ? move : lead && viewOf(move, 'start') !== 'front' ? fromStart(move) : null; // a rep seen from the front starts there: turning the camera would be a cut
  const keys = way ? wayIn(way).length - 1 : 0;
  const n = back || keys;
  const inSec = way ? stand + n * STEP_S : 0;
  const legs = []; // the slow rep: { t0, t1, a, b } moving, then a look until t2
  let t = inSec;
  let was = 0;
  let far = false; // has it been to the far end yet
  const onToFar = () => { // the step before stays up on the way there
    const { step = -1, on = [] } = legs.at(-1) ?? {};
    legs.push({ step, on, a: was, b: 1, t0: t, t1: t + (1 - was) * SLOW_SEC, t2: t + (1 - was) * SLOW_SEC });
    t = legs.at(-1).t2;
    was = 1;
    far = true;
  };
  for (const p of teach ? pointsOf(ex, teach === 'core').filter((x) => x.step >= begin) : []) {
    if (t > cut) break;
    if (p.back && !far) onToFar(); // a step on the way back comes after the far end
    far ||= p.to === 1;
    const t1 = t + Math.abs(p.to - was) * SLOW_SEC;
    legs.push({ ...p, a: was, b: p.to, t0: t, t1, t2: Math.max(t1, Math.min(t1 + LOOK_SEC, cut + EASE_SEC)) });
    t = legs.at(-1).t2;
    was = p.to;
  }
  if (teach === 'all' && legs.length && !far && t <= cut) onToFar(); // no lesson ends half way up
  if (was) { legs.push({ step: -1, on: [], a: was, b: 0, t0: t, t1: t + was * SLOW_SEC, t2: t + was * SLOW_SEC }); t = legs.at(-1).t2; }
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
  /** How far the camera has gone round to the feet, 0 to 1: round on the way down to what only shows from there, back on the next move. */
  const round = swing ? turned(move) : null;
  const turnAt = (s) => {
    const k = legs.findIndex((l) => s < l.t2);
    if (!round || k < 0 || s < inSec) return 0;
    const [leg, last] = [legs[k], legs[k - 1]];
    if (leg.b === 1 && leg.a !== 1) return ease((s - leg.t0) / (leg.t1 - leg.t0));
    return last?.b === 1 && leg.a === 1 ? 1 - ease((s - leg.t0) / (leg.t1 - leg.t0)) : 0;
  };
  const rep = repBox(move).split(' ').map(Number);
  /** The camera: near enough for the whole way in, then slowly up to the rep. It never jumps, and waits for a leg that swings out. */
  const flat = (s) => (way ? holding((back ? [0, 0, PIC, PIC] : wayBox(move)).map((v, k) => lerp(v, rep[k], ease(back ? 2 * (s / inSec) - 1 : s / inSec))), s < inSec ? onCard(move, wayFrame(way, wayAt(s)).j) : null, clamp((inSec - s) / STEP_S)) : rep);
  const spin = (s) => round.over(at(s), turnAt(s), { sec: s, phase: (q) => at(Math.max(q, inSec)) });
  const box = (s) => (turnAt(s) ? spin(s).box(flat(s)) : flat(s)).map((v) => v.toFixed(2)).join(' ');
  return {
    ex, sec, rep: repSec(ex), at, without: (s) => filmOf(ex, { lead, teach, cut: s, stand, down, swing, begin }),
    shows: (step) => legs.some((l) => l.step === step), // does it stop at that guideline
    step: (s) => legAt(s)?.step ?? -1,
    joints: (s) => onCard(move, s < inSec ? wayFrame(way, wayAt(s)).j : jointsOf(move, at(s))), // for the check that nothing jumps
    box: (s) => box(s).split(' ').map(Number),
    svg: (s) => {
      if (s < inSec) return waySvg(way, wayAt(s)).replace(`0 0 ${PIC} ${PIC}`, box(s));
      const u = turnAt(s);
      const over = u > 0 ? spin(s) : null;
      const leg = legAt(s);
      const ringO = leg?.on.length ? Math.min(clamp((s - leg.t0) / EASE_SEC), clamp((leg.t2 - s) / EASE_SEC)) : 0;
      const side = over?.o === 1 ? OPEN : cardSvg(move, at(s), { mode: 'demo', clean: true, sec: s, phase: (q) => at(Math.max(q, inSec)), box: box(s), ...(ringO > 0 && { ring: leg.on, ringO: Math.round(ringO * 10) / 10 }) });
      return over ? side.replace(/viewBox="[^"]*"/, `viewBox="${box(s)}"`).replace('class="st-fig"', 'class="st-fig st-turned"').replace(/<\/svg>$/, `${over.inner}</svg>`) : side;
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
 * @param left seconds of rest when they begin */
export function countdown({ rep }: {rep: number}, reps, left: number): {wait: number, skip: number} {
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
  const full: 'all'|'core'|null = level === 3 || hidden ? null : level === 1 ? 'all' : 'core';
  const own: Parameters<typeof filmOf>[1][] = full ? [{ lead: level === 1, teach: full }, { teach: full }, { teach: 'core' }, {}] : [...(down && !from ? [{ down }] : []), {}];
  const over: typeof own = from ? [{ from, teach: full, down }, { from, teach: full ? 'core' : null, down }, { from, down }] : [];
  return [...over, ...own].map((o) => filmOf(ex, o)).find((f, k) => !f || (f.sec === 0 || f.sec <= room - REPS_AFTER_SEC) && (k >= over.length || f.over)) ?? null;
}
