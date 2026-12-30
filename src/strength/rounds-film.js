/**
 * The last part of a rest as a film (film.js), for the lifts the lifter can do step by step (../lifter3d/rounds.js): two slow rounds of the three steps, then one
 * plain rep. Unlike a film that plays from the rest's first second, this one is told how much of the rest is left, so it ends when the rest does: more rest, and it
 * waits longer; the clock stands still, and so does he. Until it begins he does the lift at its own speed, over and over, in the set's own view: what is next is seen
 * from the rest's first second (a real workout, Dec 30: "you could have shown me this the whole time").
 *
 *   filmRounds(ex, o) -> a film with rounds: true, or null: the lift, or the rest, has none
 *   film.at(t), step(t), solid(t), svg(t)   as every film; t is 0 when the first step lights up, less before it
 *   film.tOf(left)      where it is with this much rest left, seconds
 *   jumped(ex, film, n, o)  from wherever he is to part n (rounds.js partsOf), then on through the steps while the rest lasts: its own time, not the clock's
 *   film.part           seconds at the end of the rest that are the technique's
 * With no 3D the flat films stay: they have the lessons that are spoken. If he goes in the middle of a rest, the flat figure does the same steps.
 */
import { roundsNow } from './in3d.js';
import { moveFor } from './technique.js';
import { cardSvg, repBox, repPhase } from './card.js';
import { repSec } from './count.js';

/** With no rest to end with (before the first lift, or a rest that waits for their word) he does a plain rep, stands this long, and does another, seconds: longer than a rest that goes on by itself has left. */
export const STANDS = 8.5;
/** Between two reps while nothing is taught yet, seconds. */
const BREATH = 0.8;
/** The rounds are over when the rest has this left, seconds: from here on it may stand still and wait for their "ready" (buddy.js HOLD_SEC). A plain rep fits in it. */
export const ENDS = 12.5;
/** The least there is before them, seconds: he has just put something down. */
export const FIRST = 2;

/** @param {string} ex @param {{level?: number, hidden?: boolean, room?: number, same?: boolean, first?: boolean, cue?: string}} [o] level: how much is still taught (teach.js); room: seconds of rest; same: a rest between two sets of one lift; first: the lift's first set today is next: he is seen getting into it before the rounds, where he can be drawn doing it (../lifter3d/live.js); cue: what the coming set reminds them of (set-cues.js), and so what this rest shows, for as long as the set does */
export function filmRounds(ex, { level = 1, hidden = false, room = Infinity, same = false, first = false, cue = '' } = {}, ask = roundsNow) {
  if (hidden || level > (same && !cue ? 1 : 2)) return null;
  const free = Number.isFinite(room), clock = ask(ex, { room: room - (free ? ENDS + FIRST : 0), one: same, getsOn: first && !same, ...(same && cue && { say: cue }) });
  return clock && filmed(ex, clock, free ? clock.sec + ENDS : 0, Infinity, free ? clock.sec + ENDS - room : 0);
}

/** @param {string} ex @param {object} film any of the lift's @param {number} n @param {{now?: object|null, t?: number, room?: number}} o now, t: the film that is on and where it is; room: seconds until the next set comes on, Infinity where nothing counts */
export function jumped(ex, film, n, { now = null, t = 0, room = Infinity } = {}) {
  const from = now && { ...now.moment(t), k: now.solid(t).k ?? now.at(t), back: false }, clock = film.clock.jump(n, { room: room - ENDS - PACE_IN, from });
  return { ...filmed(ex, clock, now?.part ?? 0, room - PACE_IN), own: true, begins: -PACE_IN, parts: true };
}
/** The camera's way to the part, seconds (../lifter3d/rounds.js PACE.swing; a test holds them together: nothing here loads the lifter). */
export const PACE_IN = 1.45;

/** @param {number} from where the rest begins on this film's own clock: less than 0 where there is time before the steps */
function filmed(ex, clock, part, ends = Infinity, from = 0) {
  const move = moveFor(ex), rep = repSec(ex), { sec } = clock;
  /** Seconds into a plain rep, or null where he stands ready: the first one a moment after the camera has come, the next ones only while nobody says go. */
  const plain = (t) => { const s = (t - sec - 0.4) % (rep + STANDS); return t >= sec + 0.4 && s < rep && t - s + rep < ends ? s : null; };
  /** The same before the steps: a rep, a breath, and another, the first one as the rest begins; the last is over before they start. */
  const early = (t) => {
    if (!(from < 0) || t >= 0) return null;
    const all = rep + BREATH, s = (((t - from - BREATH / 2) % all) + all) % all;
    return s < rep && t - s + rep <= -BREATH / 2 && t - s >= from ? s : null;
  };
  const reps = (t) => plain(t) ?? early(t);
  const at = (t) => { const s = reps(t); return s === null ? clock.at(Math.min(t, sec)).k : repPhase(move.tempo, s, move.starts); };
  return {
    ex, sec, rep, rounds: true, clock, steps: clock.says ?? clock.steps, all: clock.says ?? clock.steps, at,
    /** The place of the one step this rest shows, big and alone, or null: the list of three. */
    one: clock.which ?? null,
    /** Seconds of the rest, counted from its end, that are for the technique. */
    part,
    tOf: (left) => sec + ENDS - left,
    step: (t) => (t < 0 || t >= sec ? -1 : clock.at(t).step),
    moment: (t) => clock.at(t),
    without: () => filmed(ex, { ...clock, sec: 0, at: () => clock.at(sec) }, 0),
    solid: (t) => { const m = clock.at(t), s = reps(t); return s === null ? { k: m.k, back: m.back, round: m } : { sec: s, round: m }; },
    svg: (t) => cardSvg(move, at(t), { mode: 'demo', clean: true, sec: Math.max(0, t), phase: at, box: repBox(move) }),
  };
}
