/**
 * Lean-away lateral raise, seen from the front: one hand holds a door
 * frame, the body leans away from it, the free arm raises out to the side.
 * The lean keeps the side delt working from the very bottom. The rep starts
 * at the bottom, arm hanging, with a light fixed dumbbell (the start line
 * owns the number). Move file
 * format: docs/strength-moves.md; arm parts: figure-arms.js. Cues are
 * standard coaching cues, not trial results (no source in sources.js
 * covers form).
 */
import { leg, arm, blend } from '../figure.js';
import { delt, frontBody, yoke, dbEnd, note, shrug, doorFrame } from '../figure-arms.js';

const DOOR = 56;
const lean = (wrist) => ({
  hip: [102, 99], lean: 12, head: -4,
  legs: { near: leg([97, 177], 0, -1), far: leg([84, 177], 180, 1) },
  arms: { near: arm(wrist, -1), far: arm([DOOR + 5, 62], 1) },
});
const bottom = lean([126, 102]);
const top = lean([166, 58]);
const FRONT = note([196, 196], 'front view', { anchor: 'end' });
const lime = (j) => [...yoke(j), ...delt(j, 'near')];

export default {
  id: 'lean-lateral-raise',
  short: 'Lean-away raise',
  starts: 'bottom',
  muscles: [], // side delt: drawn lime by figure-arms.js delt()
  tempo: { down: 2, up: 1 },
  setup: 'Light fixed dumbbell. Side-on to a door, hand on the frame at shoulder height, lean away.',
  depth: 'raise until your hand is level with your shoulder',
  up: 'lead with the elbow out to the side, thumbs level or slightly up; stop at shoulder height.',
  down: 'lower slowly until the arm hangs straight down. Stop the set while you could still do 2-3 more good reps.',
  perSide: 'All reps on one side, then turn around and switch.',
  mistake: { fault: 'Shrugging up high', fix: 'shoulder away from ear; shrugging? Go lighter', parts: [] }, // marked by the shrug arrow
  supports: [],
  sources: [],
  kit: () => doorFrame(DOOR, 40),
  hold: (j) => ({ near: [...frontBody(j), ...dbEnd(j.near.wrist)], far: [] }),
  cards: {
    setup: {
      pose: bottom,
      cues: [
        { word: 'Hold the\nframe', part: 'hands', side: 'far', at: [6, 92] },
        { word: 'Lean\naway', part: 'chest', at: [138, 60] },
        { word: 'Feet by\nthe frame', part: 'foot', side: 'far', at: [6, 140] },
      ],
      extra: (j) => [...yoke(j), ...FRONT],
    },
    start: {
      pose: bottom,
      say: 'Arm hangs long, elbow unlocked a touch: keep that bend. Body leans away, still. All reps on one side, then switch.',
      cues: [
        { word: 'Arm\nhangs', part: 'hands', at: [140, 126] },
        { word: 'Body\nstays still', part: 'hips', at: [6, 140] },
      ],
      extra: (j) => [...lime(j), ...FRONT],
    },
    top: {
      pose: top,
      ghost: 'start',
      depthAt: { x0: 128, x1: 190, y: 56 },
      cues: [
        { word: 'Lead with\nthe elbow', part: 'elbow', at: [112, 132] },
        { word: 'Shoulder\naway from\nyour ear', part: 'shoulder', at: [6, 94] },
      ],
      arrows: [{ a: [180, 174], b: [190, 108], bow: 8, label: 'up\n1 s', at: [146, 164] }],
      extra: (j) => [...lime(j), ...FRONT],
    },
    down: {
      pose: blend(top, bottom, 0.45),
      ghost: 'top',
      cues: [
        { word: 'Arm holding\nstays long', part: 'elbow', side: 'far', at: [6, 100] },
        { word: 'Body\nstill', part: 'hips', at: [6, 140] },
      ],
      arrows: [{ a: [190, 72], b: [178, 120], bow: -10, label: 'down\n2 s', at: [148, 100] }],
      extra: (j) => [...lime(j), ...FRONT],
    },
    mistake: {
      pose: lean([164, 38]),
      extra: (j) => [
        ...yoke(j), ...shrug(j, [1]),
        { k: 'line', pts: [[128, 58], [190, 58]], w: 2, c: 'cyan', dash: [5, 3] },
        ...note([190, 70], 'stop here', { anchor: 'end', c: 'cyan' }),
        ...FRONT,
      ],
    },
  },
};
