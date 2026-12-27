/**
 * "Show me again" in the middle of a set (Eric, Dec 27): the lift once more, slowly, in a small picture of its own, from the moment the weights are up. The big
 * lifter he keeps time with, the count and the clock never hear of it: this file knows a lift's way and a clock, and nothing of the set. No page here, so tests run it.
 *
 *   peekAt(sec)   { k, back, turn, over }   k: where in the rep, 0 its beginning, with the weights in his hands; back: on the way back; over: it has been shown, the picture goes
 */
import { mix } from '../lifter3d/maths.js';

/** Seconds: still before he moves, out, held where the lift is hardest to get right, and back. Slower than any count, so nobody takes it for theirs. */
export const PEEK = { ready: 0.7, out: 2.8, hold: 1.7, back: 2.2, turns: 2 };
const ONE = PEEK.ready + PEEK.out + PEEK.hold + PEEK.back;
/** How long it is there for, seconds. */
export const PEEK_SEC = ONE * PEEK.turns + PEEK.ready;

const ease = (u) => u * u * u * (u * (u * 6 - 15) + 10);

/** @param {number} sec since it was asked for @returns {{k: number, back: boolean, turn: number, over: boolean}} */
export function peekAt(sec) {
  const t = Math.min(Math.max(sec, 0), PEEK_SEC), turn = Math.min(PEEK.turns - 1, Math.floor(t / ONE)), over = sec >= PEEK_SEC;
  let left = t - turn * ONE - PEEK.ready;
  if (left <= 0) return { k: 0, back: false, turn, over };
  if (left < PEEK.out) return { k: ease(left / PEEK.out), back: false, turn, over };
  left -= PEEK.out; if (left < PEEK.hold) return { k: 1, back: false, turn, over };
  left -= PEEK.hold; return { k: mix(1, 0, ease(Math.min(left / PEEK.back, 1))), back: true, turn, over };
}
