/**
 * A lift from more than one side in one round (loops.mjs, around.html ?angles=front,side): a whole rep from each, and the camera goes from one to the next only while he
 * stands still where the rep begins, so form is never read off a moving picture (Eric, Dec 27: "the compound technique from different angles ... Front to side clip").
 */
import { PACE } from '../../src/lifter3d/around.js';

/** Seconds he stands there: the camera's own way round, and a breath on either side of it. */
export const STANDS = PACE.go + 0.2;
/** @param {{down: number, up: number, hold: number}} tempo @param {string[]} views @returns {{rep: number, sec: number, repAt: (t: number) => number, turns: (to: number) => {name: string, at: number}[]}} rep: one rep with its stand; repAt: the second of a plain rep at t */
export function anglesOf({ down, up, hold }, views) {
  const moves = down + up + hold, rep = moves + STANDS, plain = moves + hold;
  return {
    rep, sec: rep * views.length,
    repAt(t) { const n = Math.floor(t / rep + 1e-9), s = Math.max(0, t - n * rep); return n * plain + (s < moves ? s : moves + ((s - moves) / STANDS) * hold); },
    turns: (to) => [{ name: views[0], at: 0 }, ...Array.from({ length: Math.ceil(to / rep) }, (_, n) => ({ name: views[(n + 1) % views.length], at: n * rep + moves + 0.05 }))],
  };
}
/** Which view a round shows at t, and when each is still: for the word that names it. @returns {{view: string, from: number, to: number}[]} seconds into a round that begins at `from` in the first rep */
export const seenFrom = (tempo, views, from) => { const { rep, sec } = anglesOf(tempo, views), moves = tempo.down + tempo.up + tempo.hold, on = (t) => +(((t % sec) + sec) % sec).toFixed(3); return views.map((view, n) => ({ view, from: on(n * rep - 0.35 - from), to: on(n * rep + moves + 0.35 - from) })); };
