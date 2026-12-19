/**
 * Overhead dumbbell triceps extension, seated tall on the bench with the
 * back pad upright: one dumbbell held overhead in both hands by its top
 * plate, elbows pointing up, the dumbbell lowered behind the head. Move
 * file format: docs/strength-moves.md. Cues are standard coaching cues,
 * not trial results (no source in sources.js covers form).
 *
 * Seated, not standing: standing, the arms overhead would leave the
 * picture, and the back pad keeps a beginner's back from arching.
 */
import { bench, dumbbell, leg, arm, add } from '../figure.js';
import { triceps as tri, lime } from '../figure-presses.js';

const BENCH = { x0: 40, x1: 180, y: 150, incline: 80, hinge: 110 };
const SEAT = { x0: 40, x1: 110, y: 150 };
const FEET = { near: leg([52, 177], 0, 1), far: leg([58, 177], 0, 1) };
const seated = (near, bend = -1, more = {}) => ({ face: -1, hip: [95, 137], lean: 10, upper: 10, head: -14, legs: FEET, arms: { near: arm(near, bend), far: arm(add(near, [3, -2]), bend) }, ...more });
// one dumbbell, both hands under its top plate: it hangs below the hands
const bell = (j, faint = false) => dumbbell(add(j.near.wrist, [1, 15]), { deg: 90, faint });
/** Front view, top left: elbows flared wide (amber) against elbows in by the ears (ghost). */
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
const start = seated([101, 37]);
const bottom = seated([113, 86]);

export default {
  id: 'triceps',
  short: 'Overhead triceps',
  muscles: ['triceps'],
  tempo: { down: 2, up: 1 },
  setup: 'Sit tall, back pad upright. Stand the dumbbell on your thigh, cup the top plate in both hands and lift it overhead.',
  depth: 'dumbbell behind your head, a deep stretch in the back of the arms',
  up: 'straighten the elbows until the dumbbell is overhead; elbows stay pointing up.',
  finish: 'Bring the dumbbell forward over your head and down to your thigh.',
  mistake: { fault: 'Elbows flare out wide', fix: 'elbows in, by your ears', parts: [] },
  supports: [SEAT],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j, card) => (card === 'setup'
    ? { near: dumbbell(add(j.near.wrist, [0, 6]), { deg: 90 }), far: [] }
    // behind the head it shows dim, the way far-side things do, so it stays in sight
    : (card === 'bottom' || card === 'mistake' ? { near: bell(j, true), far: [] } : { near: bell(j), far: [] })),
  cards: {
    setup: {
      pose: seated([68, 112], 1, { arms: { near: arm([68, 112], 1), far: arm([72, 110], 1) } }),
      cues: [{ word: 'Cup the\ntop plate', part: 'hands', at: [6, 96] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 110] }],
      arrows: [{ a: [58, 86], b: [82, 40], bow: -12, label: 'lift\noverhead', at: [6, 48] }],
    },
    start: {
      pose: start,
      say: 'Bend only the elbows; lower the dumbbell behind your head over 2 s.',
      cues: [{ word: 'Arms\nstraight up', part: 'elbow', at: [6, 60] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 120] }],
      arrows: [{ a: [150, 46], b: [150, 94], label: 'down\n2 s', at: [160, 60] }],
      extra: lime(tri),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 104, x1: 150, y: 116 },
      cues: [{ word: 'Elbows\npoint up', part: 'elbow', at: [6, 52] }, { word: 'Ribs\ndown', part: 'chest', at: [6, 118] }],
      extra: lime(tri),
    },
    up: {
      // halfway up: the elbow stays put, only the forearm turns
      pose: seated([127, 58]),
      ghost: 'bottom',
      cues: [{ word: 'Only the\nelbows move', part: 'elbow', at: [6, 52] }, { word: 'Back on\nthe pad', part: 'back', at: [128, 128] }],
      arrows: [{ a: [160, 96], b: [160, 48], label: 'up\n1 s', at: [168, 64] }],
      extra: lime(tri),
    },
    mistake: {
      // the fault shows from the front, so the side view stays right and an inset
      // shows the elbows flared wide (amber) over elbows in by the ears (ghost)
      pose: bottom,
      extra: () => flare(),
    },
  },
};
