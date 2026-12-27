/**
 * The lesson of the 3D lifter as a film like any other (film.js): the same clock, the same questions, so the rest screen asks it as it asks the flat one.
 * While he is there the camera goes round to each step (../lifter3d/tour.js, handed over by in3d.js, so a page without 3D loads none of it). If he goes in
 * the middle of it, svg(t) is the flat figure at the same moment of the rep.
 *
 *   film3d(ex, o) -> a film with steps: the words of each step it shows, all: of each it could, solid(t): what in3d.js paint draws; or null: use film.js
 */
import { lessonOf } from './in3d.js';
import { repSec } from './count.js';
import { moveFor } from './technique.js';
import { cardSvg, repBox, repPhase } from './card.js';
import { REPS_AFTER_SEC } from './film.js';

/** The lift just done stays this long before the next one comes, seconds. */
export const OVER_SEC = 1.8;

/**
 * @param {string} ex @param {{level?: number, hidden?: boolean, room?: number, from?: string|null, same?: boolean}} o level: how much is still taught (teach.js);
 *   room: seconds of rest; from: the lift this rest walks away from; same: a rest between two sets of the same lift: only the step that matters most.
 *   A pair's second lift gets some 15 seconds: one step then and no reps after it, since the set shows him moving while they get in
 */
export function film3d(ex, { level = 1, hidden = false, room = Infinity, from = null, same = false } = {}, ask = lessonOf) {
  if (hidden || level > (same ? 1 : 2)) return null;
  const left = room - (from ? OVER_SEC : 0);
  const tour = ask(ex, { room: left - REPS_AFTER_SEC, brief: same ? 0 : left, one: same || level === 2 });
  const all = tour && ask(ex, {})?.steps; // a short rest shows the one that matters most; the list beside him has them all
  return tour && filmed(ex, tour, from ? OVER_SEC : 0, all ?? tour.steps);
}

function filmed(ex, tour, over, all) {
  const move = moveFor(ex), sec = over + tour.sec;
  const at = (t) => (t >= sec ? repPhase(move.tempo, t - sec, move.starts) : tour.at(Math.max(0, t - over)).k);
  return {
    ex, sec, rep: repSec(ex), steps: tour.steps, all, at,
    ...(over && { over: (t) => t < over }),
    step: (t) => (t < over || t >= sec ? -1 : tour.at(t - over).step),
    without: (t) => filmed(ex, tour.without(Math.max(0, t - over)), over, all),
    solid: (t) => { if (t >= sec) return { sec: t - sec }; const m = tour.at(Math.max(0, t - over)); return { k: m.k, back: m.back, look: m }; },
    svg: (t) => cardSvg(move, at(t), { mode: 'demo', clean: true, sec: t, phase: at, box: repBox(move) }),
  };
}
