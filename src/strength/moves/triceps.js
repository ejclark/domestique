/**
 * Overhead dumbbell triceps extension, seated tall on the end of the flat
 * bench: one light dumbbell held overhead in both hands around the handle
 * (thumbs wrapped), elbows pointing up and slightly forward, the dumbbell
 * lowered behind the head.
 * Move file format: docs/strength-moves.md. Cues are standard coaching
 * cues, not trial results (no source in sources.js covers form).
 *
 * Seated on a flat bench, not against the upright back pad: the dumbbell
 * goes behind the head, where a tall pad would be in its way. Learned with
 * the fixed 8 lb dumbbell (short, drawn small); a long adjustable dumbbell
 * is awkward behind the head. A Finish card brings it forward and down.
 * scale 0.88 keeps the hands overhead clear of the title.
 */
import { bench, dumbbell, leg, arm, add } from '../figure.js';
import { triceps as tri, lime, overShoulder } from '../figure-presses.js';

const BENCH = { x0: 66, x1: 186, y: 150 };
const FEET = { near: leg([52, 177], 0, 1), far: leg([58, 177], 0, 1) };
const seated = (near, bend = -1, more = {}) => ({ face: -1, hip: [95, 137], lean: 4, upper: 4, head: -16, legs: FEET, arms: { near: arm(near, bend), far: arm(add(near, [3, -2]), bend) }, ...more });
// one short dumbbell upright, both hands around its handle (thumbs wrapped), never cupping the
// plates: kit-facts.md has no maker guidance for the adjustable one's ends. Set just behind the
// forearms, toward the back of the head, so the arm doesn't hide it.
const bell = (j, faint = false) => dumbbell(add(j.near.wrist, [5, 1]), { deg: 90, scale: 0.6, faint });
/** Front view, top left: elbows flared wide (amber) against elbows pointing forward (ghost). */
const flare = () => {
  const cap = (a, b, w, c) => ({ k: 'cap', a, b, w, c });
  const P = [{ k: 'rect', x: 6, y: 46, w: 72, h: 92, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  for (const s of [-1, 1]) P.push(cap([42 + s * 8, 92], [42 + s * 6, 66], 6, 'ghost'), cap([42 + s * 6, 66], [42 + s * 2, 82], 5, 'ghost'));
  P.push(cap([42, 92], [42, 114], 18, 'body'), { k: 'circle', at: [42, 80], r: 7, c: 'body' });
  for (const s of [-1, 1]) {
    P.push(cap([42 + s * 8, 92], [42 + s * 25, 72], 6, 'body'), cap([42 + s * 25, 72], [42 + s * 5, 74], 5, 'body'));
    P.push({ k: 'circle', at: [42 + s * 25, 72], r: 5, c: 'amber' });
  }
  P.push({ k: 'text', at: [42, 134], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 });
  return P;
};
// arms straight up, a touch in front of the head so the head still shows beside them
const up = add(overShoulder(seated([0, 0]), 54.2), [-6, 0]);
const start = seated(up, -1, { arms: { near: arm(up, -1), far: arm(add(up, [-3, 0]), -1) } });
const bottom = seated([113, 86]);
const onThigh = (more) => seated([68, 112], 1, { arms: { near: arm([68, 112], 1), far: arm([72, 110], 1) }, ...more });

export default {
  id: 'triceps',
  short: 'Overhead triceps',
  scale: 0.88,
  muscles: ['triceps'],
  tempo: { down: 2, up: 1 },
  setup: 'Learn it with the fixed 8 lb dumbbell. Sit tall on the bench end. Hands around the handle, thumbs wrapped, with any dumbbell.',
  depth: 'dumbbell behind your head, only as deep as your shoulders allow with no back arch or elbow flare',
  up: 'straighten the elbows until the dumbbell is overhead; elbows point up and slightly forward.',
  finish: 'Bend the elbows to bring the dumbbell forward over your head, then lower it to your thigh.',
  mistake: { fault: 'Elbows flare out wide', fix: 'elbows up, slightly forward, shoulder-width', parts: [] },
  supports: [BENCH],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j, card) => (card === 'setup' || card === 'finish'
    ? { near: dumbbell(add(j.near.wrist, [0, 4]), { deg: 90, scale: 0.6 }), far: [] }
    // behind the head it shows dim, the way far-side things do, so it stays in sight
    : (card === 'bottom' || card === 'mistake' ? { near: bell(j, true), far: [] } : { near: bell(j), far: [] })),
  cards: {
    setup: {
      // two steps: sit tall with the dumbbell on the thigh, then hands round the handle and press it up
      pose: onThigh(),
      frames: [
        { pose: onThigh(), say: 'Sit, dumbbell on thigh' },
        { pose: start, say: 'Thumbs round the handle; press up' },
      ],
    },
    start: {
      pose: start,
      say: 'Arms straight up, dumbbell over your head. Bend only the elbows; lower it behind your head over 2 s.',
      cues: [{ word: 'Arms\nstraight up', part: 'elbow', at: [6, 60] }, { word: 'Sit tall', part: 'back', at: [132, 120] }],
      arrows: [{ a: [150, 46], b: [150, 94], label: 'down\n2 s', at: [160, 60] }],
      extra: lime(tri),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 104, x1: 150, y: 108 },
      cues: [{ word: 'Elbows up,\nslightly forward', part: 'elbow', at: [6, 52] }, { word: 'Don\'t arch\nyour back', part: 'chest', at: [6, 118] }],
      extra: lime(tri),
    },
    up: {
      // halfway up: the elbow stays put, only the forearm turns
      pose: seated([127, 58]),
      ghost: 'bottom',
      cues: [{ word: 'Only the\nelbows move', part: 'elbow', at: [6, 52] }, { word: 'Sit tall', part: 'back', at: [132, 128] }],
      arrows: [{ a: [160, 96], b: [160, 48], label: 'up\n1 s', at: [168, 64] }],
      extra: lime(tri),
    },
    finish: {
      pose: onThigh(),
      title: 'Finish safely',
      ghost: 'start',
      cues: [{ word: 'Dumbbell\nto thigh', part: 'hands', at: [6, 110] }, { word: 'Sit tall', part: 'back', at: [132, 112] }],
      arrows: [{ a: [92, 26], b: [64, 90], bow: 14, label: 'forward,\nthen down', at: [0, 40] }],
    },
    mistake: {
      // the fault shows from the front, so the side view stays right and an inset
      // shows the elbows flared wide (amber) over elbows pointing forward (ghost)
      pose: bottom,
      extra: () => flare(),
    },
  },
};
