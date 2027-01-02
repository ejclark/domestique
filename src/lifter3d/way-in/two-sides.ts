/**
 * The same rep from two sides, for as long as he is watched: he is down and holds, stands up, the camera goes round while he stands still, one rep from the front, the
 * camera goes back while he stands still, and down again from the side, to the very spot he began in. So whoever looked away waits a few seconds and sees it again.
 * The how-to plays this as a film (../../lift-loop.ts); in the lesson he is already there, with this foot in front and these weights in hand, so there it is he who goes on. Seconds only: no page and no three.js.
 */
import { smooth, mix } from '../maths.ts';

/** Seconds: he holds the position still first, a whole breath of it, and only then goes round. */
export const HOLDS = 4.4;
const DOWN = 2.1, UP = 1.3, REST = 0.8, LOW = 0.3, STANDS = 1.3, CAMERA: [number, number] = [0.2, 1.1], OUT = 0.3;
/** [what he does, seconds, seen from]: k is how far down he is. */
const PLAN: [string, number, string][] = [['low', REST, 'side'], ['up', UP, 'side'], ['round', STANDS, 'front'], ['down', DOWN, 'front'], ['low', LOW, 'front'], ['up', UP, 'front'], ['round', STANDS, 'side'], ['down', DOWN, 'side']];
export const ROUND = PLAN.reduce((t, [, s]) => t + s, 0);

/**
 * @param t seconds since the first round began
 * @returns k: 0 standing, 1 down; turn: where the camera is, 0 his side, 1 in front of him;
 *   view: the side he is seen from, null on the way round; lit: are the marks there, never while the camera moves; home: just where a round begins
 */
export function sidesAt(t: number): {k: number, back: boolean, turn: number, view: string|null, lit: boolean, home: boolean} {
  let left = ((t % ROUND) + ROUND) % ROUND, i = 0; while (i < PLAN.length - 1 && left >= PLAN[i][1]) left -= PLAN[i++][1];
  const [does, long, view] = PLAN[i], u = left / long, front = view === 'front';
  if (does === 'round') { const far = smooth(...CAMERA, left); return { k: 0, back: true, turn: front ? far : 1 - far, view: left < CAMERA[1] ? null : view, lit: false, home: false }; }
  const back = does === 'up';
  return { k: does === 'low' ? 1 : back ? 1 - u : u, back, turn: front ? 1 : 0, view, lit: !back || left < long - OUT, home: i === 0 };
}
/** A device that asks for less motion: he stays down, and is shown from one side and then the other, each this long. */
export const stillsAt = (t: number) => { const front = Math.floor(t / 5) % 2 === 1; return { k: 1, back: false, turn: front ? 1 : 0, view: front ? 'front' : 'side', lit: true, home: !front }; };
/** Where the camera stands, as a way from him: turn 0 square from his side, 1 straight in front (he faces -x). */
export const wayTo = (turn, up) => { const a = mix(0, Math.PI / 2, turn); return [-Math.sin(a), up, Math.cos(a) || 1e-4]; };
