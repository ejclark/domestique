/**
 * The position of a lift as a short lesson: a few parts, each a move he makes once and then holds, for as long as whoever copies him wants. No reps in it and
 * nothing to count. Every part begins where the one before it ends, so going on is one unbroken move. No page and no three.js: tests run it as it is.
 *
 *   const lesson = lessonOf(way, 'take'); lesson.sec, lesson.at(sec, { empty }) -> what way.moment() answers, held and breathing once sec is past its end
 */

import { smooth } from '../maths.ts';
import { HOLDS, sidesAt, stillsAt } from './two-sides.ts';

/** What each part plays: a step of the way in (its own file here), forward (1) or the way back (-1), and how long it takes, seconds. Slower than the film, to move along with. */
const PLAYS = { 'split-squat': {
  kneel: [['stand', 1, 0.5], ['kneel', 1, 3.1]],
  take: [['knelt', 1, 0.7], ['reach', 1, 1.5], ['take', 1, 0.5], ['tall', 1, 1.5]],
  stand: [['up', 1, 2]],
  freeze: [['down', 1, 2.4]],
  knee: [['settle', 1, 1]],
  put: [['settle', 1, 1], ['tall', -1, 1.5], ['take', -1, 0.5], ['reach', -1, 1.5], ['knelt', 1, 0.8]],
  out: [['kneel', -1, 3.1], ['stand', 1, 0.3]],
}, 'db-hip-thrust': {
  sit: [['stand', 1, 0.5], ['sit', 1, 2.4]],
  slide: [['slide', 1, 3.6]],
  lift: [['low', 1, 0.4], ['up', 1, 1.7]],
  lower: [['down', 1, 2]],
  out: [['slide', -1, 3.4], ['sit', -1, 2], ['stand', 1, 0.3]],
} };
/**
 * How real the weights are, 0..1: everything a lift uses is in the picture from its first moment, and nothing comes, goes or jumps (Eric, Dec 27). Until he bends down for them, and
 * once he has put them down again, they are an outline of light on the floor where they lie; in between they are iron. Both changes come while he kneels still beside them.
 */
export function solidAt(part, t, sec, empty = false) {
  if (empty || part === 'kneel' || part === 'out') return 0;
  return part === 'take' ? smooth(0, 0.6, t) : part === 'put' ? 1 - smooth(sec - 0.75, sec - 0.1, t) : 1;
}
export const partsOf = (lift) => Object.keys(PLAYS[lift]);
/** The part he is watched in from two sides, once he has held it for a breath: the move that takes him there. */
const SIDES = { 'split-squat': { freeze: 'down' } };
/** A breath while he holds still, seconds, and how far it goes out: he is alive, and stays where he is. */
const BREATH = { sec: 4.4, out: 0.6 };

/** @param way kneelIn(), slideIn() @param part one of partsOf() */
export function lessonOf(way: {lift: string, moment: Function}, part: string) {
  const plays = PLAYS[way.lift][part], sec = plays.reduce((t, [, , s]) => t + s, 0), goes = SIDES[way.lift]?.[part] ?? null, from = sec + HOLDS;
  return {
    sec,
    /** Is he where the part ends, so that the next can go on from there? */
    settled: (t) => t >= sec && (!goes || t < from || sidesAt(t - from).home),
    /** calm: seconds, for a device that asks for less motion: nothing moves, and the held position is shown from each side in turn. */
    at(t, { empty = false, calm = null }: { empty?: boolean; calm?: any } = {}) {
      if (goes && (calm !== null || t >= from)) { const sides = calm !== null ? stillsAt(calm) : sidesAt(t - from); return { ...way.moment(goes, sides.k, { empty, breath: 1 }), solid: solidAt(part, sec, sec, empty), sides }; }
      let left = Math.min(Math.max(t, 0), sec), i = 0; while (i < plays.length - 1 && left > plays[i][2]) left -= plays[i++][2];
      const [id, way1, long] = plays[i], u = Math.min(left / long, 1), breath = 1 - (BREATH.out * (1 - Math.cos((Math.max(0, t - sec) / BREATH.sec) * 2 * Math.PI))) / 2;
      return { ...way.moment(id, way1 > 0 ? u : 1 - u, { empty, breath }), solid: solidAt(part, t, sec, empty) };
    },
  };
}
