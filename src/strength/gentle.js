/**
 * The warm-up and the gentle moves on the screen: the same lifter in the same place, one name, one line, how long. What and when is warm-up.js and between.js; how he looks is ../lifter3d/moves.
 */
import { isMove, moveAt } from '../lifter3d/moves/index.js';
import { WARM } from './warm-up.js';
import { MOVE_WORDS } from './between.js';

/** What stands in for a lift's how-to (technique.js moveFor) where the figure's place asks for one: these are no lifts, and nothing counts them. */
export const gentle = (id) => (isMove(id) ? { id, name: (WARM[id] ?? MOVE_WORDS[id]).name, tempo: { down: 2, up: 2 }, starts: 'top', gentle: true } : null);

export { isMove };
export const clockOf = (sec) => { const s = Math.ceil(sec); return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`; };

/** The words of the warm-up's screen. @param {ReturnType<import('./warm-up.js').WarmUp['shows']>} w @param {{title: string, sub: string}} v */
export function warmWords(w, v) {
  if (w.t === null) return { name: v.title, time: v.sub, line: '', done: 0 };
  return { name: w.name, time: `${clockOf(w.left)} left${w.next ? `, then ${w.next.charAt(0).toLowerCase()}${w.next.slice(1)}` : ''}`, line: w.line, done: (w.n + w.t / 40) / w.of };
}

/** What he does then, for technique-ui.js showDemo: a move of our own by its clock, a lift slowly by its own. Before they said go he is at it already. @param {string} id @param {() => object|null} shows */
export const warmFigure = (id, shows) => (at) => {
  const t = shows()?.t ?? (at / 1000) % 3600;
  return { t, solid: isMove(id) ? { move: { t, taught: true }, k: moveAt(id, t).k } : { sec: t, tempo: WARM[id].tempo } };
};
