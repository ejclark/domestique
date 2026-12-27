/**
 * The position of a lift as a short lesson: a few parts, each a move he makes once and then holds, for as long as whoever copies him wants. No reps in it and
 * nothing to count. Every part begins where the one before it ends, so going on is one unbroken move. No page and no three.js: tests run it as it is.
 *
 *   const lesson = lessonOf(way, 'take'); lesson.sec, lesson.at(sec, { empty }) -> what way.moment() answers, held and breathing once sec is past its end
 */

/** What each part plays: a step of the way in (its own file here), forward (1) or the way back (-1), and how long it takes, seconds. Slower than the film, to move along with. */
const PLAYS = { 'split-squat': {
  kneel: [['stand', 1, 0.5], ['kneel', 1, 3.1]],
  take: [['reach', 1, 1.5], ['take', 1, 0.5], ['tall', 1, 1.5]],
  stand: [['up', 1, 2]],
  freeze: [['down', 1, 2.4]],
  knee: [['settle', 1, 1]],
  put: [['settle', 1, 1], ['tall', -1, 1.5], ['take', -1, 0.5], ['reach', -1, 1.5]],
  out: [['kneel', -1, 3.1], ['stand', 1, 0.3]],
}, 'db-hip-thrust': {
  sit: [['stand', 1, 0.5], ['sit', 1, 2.4]],
  slide: [['slide', 1, 3.6]],
  lift: [['low', 1, 0.4], ['up', 1, 1.7]],
  lower: [['down', 1, 2]],
  out: [['slide', -1, 3.4], ['sit', -1, 2], ['stand', 1, 0.3]],
} };
export const partsOf = (lift) => Object.keys(PLAYS[lift]);
/** A breath while he holds still, seconds, and how far it goes out: he is alive, and stays where he is. */
const BREATH = { sec: 4.4, out: 0.6 };

/** @param {{lift: string, moment: Function}} way kneelIn(), slideIn() @param {string} part one of partsOf() */
export function lessonOf(way, part) {
  const plays = PLAYS[way.lift][part], sec = plays.reduce((t, [, , s]) => t + s, 0);
  return {
    sec,
    at(t, { empty = false } = {}) {
      let left = Math.min(Math.max(t, 0), sec), i = 0; while (i < plays.length - 1 && left > plays[i][2]) left -= plays[i++][2];
      const [id, way1, long] = plays[i], u = Math.min(left / long, 1), breath = 1 - (BREATH.out * (1 - Math.cos((Math.max(0, t - sec) / BREATH.sec) * 2 * Math.PI))) / 2;
      return way.moment(id, way1 > 0 ? u : 1 - u, { empty, breath });
    },
  };
}
