/**
 * Overhead dumbbell triceps extension, seated with the back against the
 * upright back pad (85°, seat at its 10° notch), ribs down: one small
 * fixed dumbbell held overhead with both palms cupped flat under its top
 * end (the handle hangs down between them), elbows pointing up, the
 * dumbbell lowered behind the head until the forearms are about level.
 * Move file format: docs/strength-moves.md. Cues are standard coaching
 * cues, not trial results (no source in sources.js covers form).
 *
 * Fixed dumbbells only (coach r4: an adjustable one held on end overhead
 * needs its lock checked every set). The way in and out never swing the
 * dumbbell across the face (coach r4): set up by holding it at the chest
 * and pressing it straight up; finish by straightening the arms overhead,
 * then lowering it straight down in front to the chest. Depth is the
 * forearm angle only (forearms about level), not the pad. scale 0.88 keeps
 * the hands overhead clear of the title.
 */
import { leg, arm, add, rad, joints } from '../figure.js';
import { triceps as tri, lime, overShoulder, cupped, cupGrip, benchSeat } from '../figure-presses.js';

const BENCH = { x0: 40, x1: 180, y: 150, incline: 85, hinge: 110, seat: 10 };
const SEAT = { x0: 40, x1: 110, y: 150 };
const FEET = { near: leg([52, 177], 0, 1), far: leg([58, 177], 0, 1) };
const seated = (near, bend = -1, more = {}) => ({ face: -1, hip: [95, 137], lean: 5, upper: 5, head: -16, legs: FEET, arms: { near: arm(near, bend), far: arm(add(near, [3, -2]), bend) }, ...more });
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
// elbows up, forearms about level behind the head; the hanging dumbbell stops short of the pad
const bottom = seated([118, 55]);
// held at the chest, both palms cupping the top end, elbows down: where it starts and ends
const atChest = seated([82, 106], 1, { arms: { near: arm([82, 106], 1), far: arm([85, 104], 1) } });

// halfway up: the elbow stays where it was at the bottom, only the forearm turns (about 50° up)
const E = joints(bottom).near.elbow;
const half = seated(add(E, [27 * Math.cos(rad(-50)), 27 * Math.sin(rad(-50))]));

export default {
  id: 'triceps',
  short: 'Overhead triceps',
  scale: 0.88,
  muscles: ['triceps'],
  tempo: { down: 2, up: 1 },
  setup: 'Fixed dumbbell only. Back pad at 85°, seat at 10°. Hold it at your chest, both palms cupping the top end; press it straight up.',
  depth: 'forearms about level behind your head; no back arch',
  up: 'straighten the elbows until the dumbbell is overhead; elbows point up, don\'t flare out.',
  finish: 'Straighten your arms overhead, then lower it straight down in front to your chest; never swing it across your face.',
  tooHeavy: 'elbows flare or your back arches: the next lighter fixed dumbbell.',
  mistake: { fault: 'Elbows flare out wide', fix: 'elbows point up, shoulder-width', parts: [] },
  supports: [SEAT],
  sources: [],
  kit: () => benchSeat(BENCH),
  // behind the head it shows dim, the way far-side things do, so it stays in sight
  hold: (j, card) => ({ near: cupped(j.near.wrist, { faint: card === 'bottom' || card === 'mistake' }), far: [] }),
  cards: {
    setup: {
      // two steps: hold it at the chest, then press it straight up (never a swing past the face)
      pose: start,
      frames: [
        { pose: atChest, say: 'Sit, hold it at your chest' },
        { pose: start, say: 'Press it straight up', arrows: [{ a: [66, 100], b: [66, 46] }] },
      ],
    },
    start: {
      pose: start,
      say: 'Arms straight up, palms cupped under the top end, ribs down. Bend only the elbows; lower it behind your head over 2 s.',
      cues: [{ word: 'Arms\nstraight up', part: 'elbow', at: [6, 116] }, { word: 'Ribs down', part: 'chest', at: [6, 146] }],
      arrows: [{ a: [150, 46], b: [150, 94], label: 'down\n2 s', at: [160, 60] }],
      // the move's scale shrinks extra marks toward (100, floor): placed so the panel lands at (4, 34) on the card
      extra: lime(tri, () => cupGrip(100 - 96 / 0.88, 182 - 148 / 0.88)),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 104, x1: 150, y: 55 },
      cues: [{ word: 'Elbows up,\ndon\'t flare', part: 'elbow', at: [6, 52] }, { word: 'Back on\nthe pad', part: 'back', at: [132, 120] }],
      extra: lime(tri),
    },
    up: {
      pose: half,
      ghost: 'bottom',
      cues: [{ word: 'Only the\nelbows move', part: 'elbow', at: [6, 52] }, { word: 'Back on\nthe pad', part: 'back', at: [132, 128] }],
      arrows: [{ a: [168, 96], b: [168, 48], label: 'up\n1 s', at: [176, 64] }],
      extra: lime(tri),
    },
    finish: {
      // arms straight overhead (ghost), then straight down in front to the chest
      pose: atChest,
      title: 'Finish safely',
      ghost: 'start',
      cues: [{ word: 'Dumbbell\nto chest', part: 'hands', at: [4, 150] }, { word: 'Back on\nthe pad', part: 'back', at: [132, 112] }],
      arrows: [{ a: [64, 44], b: [64, 96], label: 'straight\ndown', at: [6, 60] }],
    },
    mistake: {
      // the fault shows from the front, so the side view stays right and an inset
      // shows the elbows flared wide (amber) over elbows pointing forward (ghost)
      pose: bottom,
      extra: () => flare(),
    },
  },
};
