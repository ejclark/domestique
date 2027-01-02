/**
 * The short lessons, as clocks: at(sec) says where the body is and what is marked, and nothing here draws.
 * Each shows the usual mistake, stops on it, puts it right in place, and ends on right (lift-technique sheet).
 */
import { mix, smooth, clamp } from '../../src/lifter3d/maths.ts';
import { onBench, lying, PRESS, SEAT } from '../../src/lifter3d/poses.ts';

export const TONE = { wrong: '#ffab2e', right: '#3dff84' };
const span = (s, a, b) => smooth(a, b, s);
/** Up over `edge` seconds after a, down again before b. */
const hump = (s, a, b, edge = 0.25) => span(s, a, a + edge) * (1 - span(s, b - edge, b));

/** When each part of a lesson begins and ends, seconds. */
type Beats<Part extends string> = Record<Part, [from: number, to: number]>;
/** The press: elbows straight out (a T), stopped with the front of the shoulder glowing, then turned in place to right, then a rep. */
export const elbows = {
  length: 11.4,
  beats: { down: [0.7, 2.4], wrong: [2.3, 4.8], fix: [4.9, 6.0], right: [5.9, 8.2], up: [8.3, 9.7] },
  /** The mistake, in the press's own numbers. */
  mistake: { open: 86, dip: 4 },
  at(sec) {
    const s = clamp(sec, 0, this.length), b: Beats<'down' | 'wrong' | 'fix' | 'right' | 'up'> = this.beats, bad = 1 - span(s, ...b.fix), how = { ...PRESS, open: mix(PRESS.open, this.mistake.open, bad), dip: mix(PRESS.dip, this.mistake.dip, bad) };
    const k = span(s, ...b.down) * (1 - span(s, ...b.up)), wrong = hump(s, ...b.wrong), right = hump(s, ...b.right);
    return {
      pose: lying(k, how), k, held: true, how,
      fan: { tone: bad > 0.5 ? TONE.wrong : TONE.right, show: Math.max(wrong, span(s, 4.6, 5) * (1 - span(s, 8.1, 8.4))) },
      sore: { at: SORE.shoulder, show: wrong * (1 - span(s, b.fix[0], b.fix[1])) },
      load: (0.25 + 0.6 * k) * (1 - wrong),
      say: wrong > right ? { ok: false, text: 'Elbows straight out', show: wrong } : { ok: true, text: 'Elbows halfway to your ribs', show: right },
      dark: Math.max(1 - span(s, 0, 0.35), span(s, this.length - 0.4, this.length)),
    };
  },
};
/** Spots that can glow red, on the skin at rest (the lifter's left; both sides light). */
export const SORE = { shoulder: [0.17, 1.352, 0.07] };

/** Where to sit: too near the head end, so the head hangs off; then scoot, sit, lie back with all of it on. */
export const seat = {
  length: 15.2,
  /** Beats, seconds: lies back, stops on the mistake, sits up, scoots, lies back, stops on right, sits up again. */
  beats: { back: [0.7, 2.6], wrong: [2.5, 4.9], up: [4.9, 6.4], scoot: [6.5, 8.5], again: [8.8, 10.7], right: [10.6, 13.6], end: [13.7, 15.2] },
  at(sec) {
    const s = clamp(sec, 0, this.length), b: Beats<'back' | 'wrong' | 'up' | 'scoot' | 'again' | 'right' | 'end'> = this.beats;
    const near = span(s, ...b.scoot), x = SEAT.x + SEAT.tooFar * (1 - near);
    const u = s < b.up[0] ? span(s, ...b.back) : s < b.again[0] ? 1 - span(s, ...b.up) : span(s, ...b.again);
    // scooting: one foot steps, then the other, and the hips slide between
    const step = s > b.scoot[0] && s < b.scoot[1] ? { from: SEAT.x + SEAT.tooFar, to: SEAT.x, L: clamp((s - b.scoot[0]) / 0.95), R: clamp((s - b.scoot[0] - 0.95) / 0.95) } : null;
    const wrong = hump(s, ...b.wrong), right = hump(s, ...b.right);
    return {
      pose: onBench(u, x, { step, off: (1 - near) * span(u, 0.75, 1) }), u,
      seat: { x, tone: near < 0.5 ? TONE.wrong : TONE.right, show: 1 - span(s, b.end[0], b.end[0] + 0.6) },
      shade: { pose: onBench(0, s < b.up[0] ? SEAT.x + SEAT.tooFar : SEAT.x), show: span(u, 0.35, 0.8) * (s < b.up[1] && s >= b.up[0] ? 0 : 1) * (1 - span(s, b.end[0], b.end[0] + 0.5)) },
      touch: right, over: wrong,
      say: wrong > right ? { ok: false, text: 'Too far up: head off', show: wrong } : { ok: true, text: 'Sit nearer the foot end: head on', show: right },
      dark: Math.max(1 - span(s, 0, 0.35), span(s, this.length - 0.4, this.length)),
    };
  },
};
