/**
 * Which plates a dialed dumbbell picks up, as numbers only (no three.js, so a test can read it). The dial kind keeps its
 * length at every weight: the plates you don't pick stay behind in the stand and leave their places on the handle empty.
 * From a maker's manual (README): the handle alone is 5 lb, each end can take plates of 1.25, 2.5, 5, 7.5 and 7.5 lb, and
 * these are the weights it can be set to. The sums leave one answer for every weight but the few with two ways to the same
 * sum; there `ours` is the fewest plates. From a reference description: the plates taper, thickest and widest next to the hand, lightest
 * and smallest at the end. How much each one shrinks is ours. Metres.
 */
export const HANDLE_LB = 5;
export const SETTINGS = [5, 7.5, 10, 12.5, 15, 17.5, 20, 22.5, 25, 30, 35, 40, 45, 50, 52.5];
/** Places on each end, from the hand outward: pounds, a plate's radius, and how thick solid steel of that weight and size is, plus its coat. */
const steel = (lb, r) => (lb * 0.4536) / 7850 / (Math.PI * r * r * 0.9), COAT = 0.001; // a tenth of the round is the slot
export const SLOTS = [[7.5, 0.103], [7.5, 0.098], [5, 0.092], [2.5, 0.085], [1.25, 0.077]].map(([lb, r]): {lb: number, r: number, thick: number, at?: number} => ({ lb, r, thick: steel(lb, r) + COAT }));
/** r: the widest plate's radius; clear: from the middle of the hand to the first plate; half: to the very end; slot: half the slot's width. */
export const DIAL = { r: SLOTS[0].r, clear: 0.073, half: 0.21, knob: 0.02, slot: 0.021 };
const free = (DIAL.half - DIAL.knob - DIAL.clear - SLOTS.reduce((a, s) => a + s.thick, 0)) / SLOTS.length;
/** Where each place starts, from the middle of the hand. The gap after a plate is where the next one's hook turns. */
SLOTS.reduce((at, s) => { s.at = at + free / 2; return s.at + s.thick + free / 2; }, DIAL.clear);

/** The weight it can really be set to that is nearest. */
export const setting = (lb) => SETTINGS.reduce((a, b) => (Math.abs(b - lb) < Math.abs(a - lb) ? b : a));
/** What he holds, in plain words for under the lift's name; '' for a lift without dumbbells. gear: the lift's own list. Ask weight.ts, which knows the weight. */
export function weightWords(gear, lb) {
  const bells = (gear ?? []).filter((g) => g.kind === 'bell'); if (!bells.length) return ''; const w = `${setting(lb)} lb`; return bells.length > 1 ? `${w} each hand` : bells[0].hand ? `${w}, one hand` : w;
}
/** The stack for a weight: { lb, on: which places are filled, sum }. Fewest plates that make the weight exactly, the inner one of two alike. */
export function stackFor(want) {
  const lb = setting(want), each = (lb - HANDLE_LB) / 2; let best = null;
  for (let m = 0; m < 2 ** SLOTS.length; m++) { const on = SLOTS.map((_, i) => !!(m & (1 << i))), sum = SLOTS.reduce((a, s, i) => a + (on[i] ? s.lb : 0), 0), n = on.filter(Boolean).length; if (Math.abs(sum - each) < 1e-9 && (!best || n < best.n)) best = { on, n }; }
  return { lb, on: best.on, sum: HANDLE_LB + 2 * SLOTS.reduce((a, s, i) => a + (best.on[i] ? s.lb : 0), 0) };
}
/** Every weight that more than one set of plates could make: where the choice is ours. */
export const twoWays = () => SETTINGS.filter((lb) => { const seen = new Set(); for (let m = 0; m < 2 ** SLOTS.length; m++) { const p = SLOTS.filter((_, i) => m & (1 << i)).map((s) => s.lb); if (p.reduce((a, b) => a + b, 0) === (lb - HANDLE_LB) / 2) seen.add(p.join()); } return seen.size > 1; });
