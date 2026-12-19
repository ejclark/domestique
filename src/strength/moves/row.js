/**
 * One-arm dumbbell row: one knee and the same-side hand on the flat bench,
 * the other foot on the floor, back flat; the dumbbell rows to the hip.
 * The rep starts with the arm long (starts: 'bottom'): row (1 s),
 * then lower (2 s). Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { bench, leg, arm, blend, add, arrow, ghost } from '../figure.js';
import { paint, dbEnd } from '../figure-pulls.js';

const BENCH = { x0: 6, x1: 150, y: 140 };
// near foot on the floor under the hip, knee soft (a slight bend, not locked); far knee on the bench
const LEGS = { near: leg([93, 177], 0, -1), far: leg([24, 134], 180, -1) };
const FAR_HAND = arm([134, 134], -1); // far hand flat on the bench, under the shoulder
// torso about 9 degrees above level, head on the same line (neck long, eyes on the floor): hip to head straight
const HIP = [80, 101.5];
const LEAN = 81;
const pose = (wrist, more = {}) => ({ hip: HIP, lean: LEAN, head: 0, legs: LEGS, arms: { near: arm(wrist, 1), far: FAR_HAND }, ...more });
/** A straight edge laid on the back, hip to head: what "flat back" looks like (cyan: the plan). */
const flatEdge = (j) => {
  const d = [j.head[0] - j.hip[0], j.head[1] - j.hip[1]];
  const L = Math.hypot(...d);
  const u = [d[0] / L, d[1] / L];
  const n = [u[1], -u[0]]; // the back side (up, for a torso leaning toward +x)
  const off = 14.5;
  return [{ k: 'line', pts: [[j.hip[0] + n[0] * off - u[0] * 8, j.hip[1] + n[1] * off - u[1] * 8], [j.head[0] + n[0] * off + u[0] * 4, j.head[1] + n[1] * off + u[1] * 4]], w: 2.2, c: 'cyan', dash: [5, 3] }];
};

const long = pose([127, 148]); // arm hangs long under the shoulder
const top = pose([94, 112]); // dumbbell beside the hip pocket (not the armpit), forearm about upright, elbow past the back
const bell = (at) => dbEnd(at);

export default {
  id: 'row',
  short: 'One-arm row',
  starts: 'bottom',
  muscles: [], // painted through hold (figure-pulls.js): back
  paint: ['back'],
  tempo: { down: 2, up: 1 },
  setup: 'Knee and same-side hand on the bench, hand under your shoulder. Other foot flat, out wide. All reps on one side, then switch.',
  depth: 'elbow past your back, dumbbell beside your hip pocket',
  up: 'drive your elbow back; the dumbbell arcs to your hip pocket, not your armpit.',
  down: 'let the dumbbell down until your arm is long, a stretch across your back.',
  perSide: 'Do all the reps on one arm, then switch knee, hand and arm.',
  mistake: { fault: 'Torso twists to heave it', fix: 'shoulders square; if chest turns, go lighter', parts: ['shoulder'] },
  supports: [BENCH],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j, card) => ({ near: [...paint(j, card, ['back']), ...bell(j.near.wrist)], far: [] }),
  cards: {
    setup: {
      pose: long,
      cues: [
        { word: 'Knee + hand\non bench', part: 'knee', side: 'far', at: [8, 54] },
        { word: 'Foot out\nwide, flat', part: 'foot', at: [112, 160] },
        { word: 'Flat back,\neyes down', part: 'back', at: [96, 44] },
      ],
      extra: flatEdge,
    },
    start: {
      pose: long,
      say: 'Arm long under your shoulder, palm facing in. Brace your belly. Pick a weight that leaves 2-3 reps in the tank.',
      cues: [
        { word: 'Arm long', part: 'hands', at: [140, 172] },
        { word: 'Back flat,\nhip to head', part: 'back', at: [96, 44] },
      ],
      extra: flatEdge,
    },
    top: {
      pose: top,
      verb: 'row',
      ghost: 'start',
      depthAt: { x0: 86, x1: 116, y: 80 },
      cues: [
        { word: 'Shoulder away\nfrom your ear', part: 'shoulder', at: [96, 44] },
        { word: 'Elbow past\nyour back', part: 'elbow', at: [8, 50] },
        { word: 'Dumbbell to\nhip pocket', part: 'hands', at: [128, 172] },
      ],
      // the path: an arc back to the hip, not straight up to the armpit
      extra: () => arrow([132, 146], [104, 121], { w: 4, bow: -6 }),
      arrows: [{ a: [186, 146], b: [186, 98], label: 'row\n1 s', at: [178, 112], anchor: 'end' }],
    },
    down: {
      pose: blend(top, long, 0.5),
      verb: 'lower',
      ghost: 'top',
      cues: [{ word: 'Slow, arm\ngets long', part: 'hands', at: [140, 160] }, { word: 'Chest\nstays down', part: 'chest', at: [8, 50] }],
      arrows: [{ a: [186, 96], b: [186, 144], label: 'lower\n2 s', at: [178, 126], anchor: 'end' }],
    },
    mistake: {
      // the chest swings up and open to heave the weight; ghost: where the back should stay
      pose: pose([108, 92], { lean: 74, upper: 52, head: 0, arms: { near: arm([108, 92], 1), far: arm([134.5, 133], -1) } }),
      behind: () => ghost([{ k: 'cap', a: [80, 102], b: add([80, 102], [47.3, -8.3]), w: 25, c: 'ghost' }]),
      extra: () => [...arrow([150, 116], [150, 78], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};
