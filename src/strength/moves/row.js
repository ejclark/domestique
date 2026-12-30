/**
 * One-arm dumbbell row: one knee and the same-side hand on the flat bench
 * (back pad 0°), the other foot on the floor, back flat; the elbow goes
 * to the back pocket, the dumbbell to the lowest ribs. The rep starts with the arm long (starts: 'bottom'): row
 * (1 s), then lower (2 s). Getting in and out is drawn (fix list r4): the
 * dumbbell waits on the floor beside the bench under the working shoulder;
 * the Set up card bends the standing knee to reach it with a flat back, and
 * the Finish card sets it back down the same way. Move file format:
 * docs/strength-moves.md. Sides (fix list r5): the figure faces right, so
 * the near side is the lifter's right: dumbbell in the right hand, left
 * knee and hand on the bench. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { bench, dumbbell, leg, arm, add, arrow, ghost } from '../figure.js';
import { paint } from '../figure-pulls.js';
import { tween } from '../tween.js';

const BENCH = { x0: 6, x1: 172, y: 140 }; // flat: back pad 0°
// near foot on the floor under the hip, knee soft (a slight bend, not locked); far knee on the bench
const LEGS = { near: leg([93, 177], 0, -1), far: leg([24, 134], 180, -1) };
const FAR_HAND = arm([136.5, 134], 1); // far (left) hand flat on the bench right under the shoulder, arm straight: it holds you up
// shoulders a little higher than the hips (the only way a straight arm fits), head on the same line: hip to head straight
const HIP = [80, 99.5];
const LEAN = 68;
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

const long = pose([125.5, 136]); // arm hangs long under the shoulder
const top = pose([97, 112]); // dumbbell beside the lowest ribs (not the armpit), forearm about upright, the elbow back past the ribs
/** Where the dumbbell waits: on the floor beside the bench, under the working shoulder (its head is about 9 in tall). */
const ON_FLOOR = [146, 170];
// getting it and putting it back: knee and hand stay on the bench; the STANDING knee bends and the back stays
// flat, so the shoulder drops low enough for a long arm to reach the floor (never a rounded reach down)
const reach = { hip: [98, 113], lean: 93, head: 0, legs: { near: leg([111, 177], 0, -1), far: leg([24, 134], 180, -1) },
  arms: { near: arm(ON_FLOOR, 1), far: arm([170, 134], 1) } };
/** Palm in: the handle runs along the body, so from the side the whole dumbbell shows (end-on would be palm back). */
const bell = (at) => dumbbell(at);

export default {
  id: 'row',
  short: 'One-arm row',
  starts: 'bottom',
  muscles: [], // painted through hold (figure-pulls.js): back
  paint: ['back'],
  tempo: { down: 2, up: 1 },
  grip: 'One dumbbell, palm facing in. Other hand and knee on the bench.',
  bench: 'Bench flat.',
  sides: ['right arm', 'left arm'],
  depth: 'elbow by your back pocket, close to your side; dumbbell beside your lowest ribs, shoulder away from your ear',
  up: 'pull your elbow to your back pocket, close to your side; the dumbbell ends beside your lowest ribs.',
  mistake: { fault: 'Chest swings up to heave it', fix: 'chest still, or 2.5 lb lighter', parts: ['shoulder'] },
  supports: [BENCH],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j, card) => ({ near: [...paint(j, card, ['back']), ...bell(j.near.wrist)], far: [] }),
  cards: {
    setup: {
      pose: reach,
      extra: flatEdge,
    },
    start: {
      pose: long,
      extra: flatEdge,
    },
    top: {
      pose: top,
      verb: 'row',
      ghost: 'start',
      depthAt: { x0: 82, x1: 112, y: 112 },
      // the path: an arc back to the hip, not straight up to the armpit
      extra: () => arrow([132, 146], [104, 121], { w: 4, bow: -6 }),
    },
    down: {
      pose: tween(top, long, 0.5),
      verb: 'lower',
      ghost: 'top',
    },
    finish: {
      pose: reach,
      title: 'Set it down',
      extra: (j) => [...flatEdge(j), ...arrow([176, 128], [176, 164], { w: 4 })],
    },
    mistake: {
      // the chest swings up to heave the weight, so far that the support hand leaves the bench; ghost: where the back should stay
      pose: pose([108, 96], { lean: 56, upper: 48, arms: { near: arm([108, 96], 1), far: arm([125, 123.5], 1) } }),
      behind: () => ghost([{ k: 'cap', a: [80, 102], b: add([80, 102], [47.3, -8.3]), w: 25, c: 'ghost' }]),
      extra: () => [...arrow([150, 116], [150, 78], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};
