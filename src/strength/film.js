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
import { stillsOf } from './teach.js';
import { teachingFor } from './teaching/index.js';
import { moveFor } from './technique.js';
import { cardSvg, farCard, backCard, repBox, repPhase, jointsOf, viewOf, reach, PIC } from './card.js';
import { FLOOR } from './figure.js';
import { wayIn, wayFrame, wayScene, waySvg, STEP_S } from './getin.js';
import { fromStart } from './leadin.js';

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

/** Where in the rep a still is: 0 its start, 1 its far end. The way back ends where it began. */
const placeOf = (move, at) => (typeof at === 'number' ? at : at === farCard(move) ? 1 : at === backCard(move) || at === 'start' ? 0 : null);

/** The guidelines to stop at, in the rep's own order: at most the three the coach says too. */
function pointsOf(ex, move, core) {
  const all = (stillsOf(ex) ?? []).filter((s) => s.role !== null).slice(0, 3).map((s, step) => ({ step, say: s.say, on: s.on, to: placeOf(move, s.at) })).filter((p) => p.to !== null);
  const first = teachingFor(ex)?.first.say;
  return core ? all.filter((p) => p.say === first).slice(0, 1) : all;
}

const boxes = new Map();
/** Room for the way in and the rep, as [x, y, w, h]. */
function boxOf(move, lead) {
  if (!boxes.has(move.id)) {
    const n = wayIn(lead).length - 1;
    const all = Array.from({ length: n * 3 + 1 }, (_, k) => wayScene(lead, k / 3).slice(2)).flat().filter((p) => p.k !== 'text').map(reach);
    const [x0, x1, y0] = [Math.min(...all.map((b) => b[0])) - 6, Math.max(...all.map((b) => b[2])) + 6, Math.min(...all.map((b) => b[1])) - 4];
    boxes.set(move.id, [x0, y0, x1 - x0, FLOOR + 15 - y0]);
  }
  return boxes.get(move.id);
}

/**
 * @param {string} ex @param {{lead?: boolean, teach?: 'all'|'core'|null, cut?: number}} [o] lead: from standing; teach: the slow rep's guidelines; cut: they
 *   sent it away at this second: the move under way is finished, and the clean reps follow
 * @returns {{ex: string, sec: number, without: (t: number) => object, at: (t: number) => number, step: (t: number) => number, svg: (t: number) => string}|null}
 */
export function filmOf(ex, { lead = false, teach = null, cut = Infinity } = {}) {
  const move = moveFor(ex);
  if (!move) return null;
  const way = lead && viewOf(move, 'start') !== 'front' ? fromStart(move) : null; // a rep seen from the front starts there: turning the camera would be a cut
  const n = way ? wayIn(way).length - 1 : 0;
  const inSec = way ? STAND_SEC + n * STEP_S : 0;
  const legs = []; // the slow rep: { t0, t1, a, b } moving, then a look until t2
  let t = inSec;
  let was = 0;
  for (const p of teach ? pointsOf(ex, move, teach === 'core') : []) {
    if (t > cut) break;
    const t1 = t + Math.abs(p.to - was) * SLOW_SEC;
    legs.push({ ...p, a: was, b: p.to, t0: t, t1, t2: Math.max(t1, Math.min(t1 + LOOK_SEC, cut + EASE_SEC)) });
    t = legs.at(-1).t2;
    was = p.to;
  }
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
    const x = clamp((s - STAND_SEC) / (n * STEP_S)) * n;
    const i = Math.min(Math.floor(x), n - 1);
    return i + lerp(x - i, ease(x - i), 0.6);
  };
  const rep = repBox(move).split(' ').map(Number);
  /** The camera: near enough for the whole way in, then slowly up to the rep. It never jumps. */
  const box = (s) => (way ? boxOf(move, way).map((v, k) => lerp(v, rep[k], ease(s / inSec))) : rep).map((v) => v.toFixed(2)).join(' ');
  return {
    ex, sec, at, without: (s) => filmOf(ex, { lead, teach, cut: s }),
    step: (s) => legAt(s)?.step ?? -1,
    joints: (s) => (s < inSec ? wayFrame(way, wayAt(s)).j : jointsOf(move, at(s))), // for the check that nothing jumps
    box: (s) => box(s).split(' ').map(Number),
    svg: (s) => {
      if (s < inSec) return waySvg(way, wayAt(s)).replace(`0 0 ${PIC} ${PIC}`, box(s));
      const leg = legAt(s);
      const ringO = leg?.on.length ? Math.min(clamp((s - leg.t0) / EASE_SEC), clamp((leg.t2 - s) / EASE_SEC)) : 0;
      return cardSvg(move, at(s), { mode: 'demo', clean: true, sec: s, phase: (q) => at(Math.max(q, inSec)), box: box(s), ...(ringO > 0 && { ring: leg.on, ringO: Math.round(ringO * 10) / 10 }) });
    },
  };
}

/** The film there is time for before a set. A rest too short for the way in goes without it; one too short for every guideline shows the one that matters most. The rest is never made longer for it. @param {{level: number, hidden?: boolean, room: number}} o */
export function filmFor(ex, { level, hidden = false, room }) {
  if (level === 3 || hidden) return filmOf(ex);
  const full = level === 1 ? 'all' : 'core';
  const picks = [{ lead: level === 1, teach: full }, { teach: full }, { teach: 'core' }, {}];
  return picks.map((o) => filmOf(ex, o)).find((f) => !f || f.sec === 0 || f.sec <= room - REPS_AFTER_SEC) ?? null;
}
