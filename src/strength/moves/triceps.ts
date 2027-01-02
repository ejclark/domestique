/**
 * Overhead dumbbell triceps extension, seated with the back against the
 * back pad one notch below all the way up (75°, seat at its 10° notch; at
 * 85° the dumbbell hit the pad and riders were told to sit forward, which
 * fought "back on the pad": fix list r7), ribs down: one small
 * fixed dumbbell held overhead with both palms cupped flat under its top
 * end (the handle hangs down between them), elbows pointing up, the
 * dumbbell lowered behind the head until the forearms are about level.
 * Move file format: docs/strength-moves.md. Cues are standard coaching
 * cues, not trial results (no source in sources.ts covers form).
 *
 * Fixed dumbbells only (coach r4: an adjustable one held on end overhead
 * needs its lock checked every set). The way in and out never swing the
 * dumbbell across the face (coach r4). The way in is three steps (r7):
 * stand it on end on your thigh, both hands; lift it to your chest; press
 * it straight up in front of the face. Finish runs it backwards: elbows
 * bend, down in front to the chest, then onto the thigh. Depth is the
 * forearm angle only (forearms about level), not the pad. scale 0.88 keeps
 * the hands overhead clear of the title.
 */
import { leg, arm, add, rad, joints, blend, dumbbell, type Mark } from '../figure.ts';
import { triceps as tri, lime, overShoulder, cupped, cupGrip, benchSeat, inFront } from '../figure-presses.ts';

const BENCH = { x0: 40, x1: 180, y: 150, incline: 75, hinge: 110, seat: 10 };
const SEAT = { x0: 40, x1: 110, y: 150 };
const FEET = { near: leg([52, 177], 0, 1), far: leg([58, 177], 0, 1) };
const seated = (near, bend = -1, more = {}) => ({ face: -1, hip: [100, 137], lean: 15, upper: 15, head: -6, legs: FEET, arms: { near: arm(near, bend), far: arm(add(near, [3, -2]), bend) }, ...more });
/** Front view, top left: elbows flared wide (amber) against elbows pointing forward (ghost). */
const flare = () => {
  const cap = (a, b, w, c) => ({ k: 'cap', a, b, w, c });
  const P: Mark[] = [{ k: 'rect', x: 6, y: 46, w: 72, h: 92, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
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
// (on the 75° pad the hanging dumbbell passes above the pad's top end)
const bottom = seated([135, 56]);
// held at the chest, both palms cupping the top end, elbows down: where it starts and ends
const atChest = seated([88, 104], -1, { arms: { near: arm([88, 104], -1), far: arm([91, 102], -1) } });
// Get in 1: the dumbbell stood on end on the right thigh, both hands round it
const onThigh = seated([74, 117], 1, { arms: { near: arm([74, 117], 1), far: arm([77, 115], 1) } });
// in front of the chest or face the forearm would hide the hanging dumbbell: drawn over the arm (same place as cupped)
const shown = (j) => inFront(j, { deg: 90, scale: 0.6, nudge: [0, 10.6] });
/** The palms tip back as the forearms go down behind the head, so the dumbbell's lower end swings clear of it. */
const tiltOf = (j) => { const f = [j.near.wrist[0] - j.near.elbow[0], j.near.wrist[1] - j.near.elbow[1]]; return Math.min(Math.max((Math.atan2(f[1], f[0]) * 180) / Math.PI + 84, 0) * 0.6, 24); };
const bare = () => ({ near: [], far: [] });
const standing = (j) => dumbbell(add(j.near.wrist, [0, 1]), { deg: 90, scale: 0.6 });

// halfway up: the elbow stays where it was at the bottom, only the forearm turns (about 50° up)
const E = joints(bottom).near.elbow;
const half = seated(add(E, [27 * Math.cos(rad(-50)), 27 * Math.sin(rad(-50))]));

export default {
  id: 'triceps',
  short: 'Overhead triceps',
  scale: 0.88,
  muscles: ['triceps'],
  tempo: { down: 2, up: 1 },
  // r8: no weight number here (the start line owns it); the setup words lead Get in 1, so they stay short
  bench: 'Bench: back to 75. Seat to 10.',
  // r8: riders feared lowering behind the head: how far is theirs to choose, up to forearms level
  depth: 'only as far as feels easy; forearms about level is the deepest, less is fine',
  up: 'only the forearms move; elbows stay pointing up. Stop while you could still do 2-3 more good reps.',
  mistake: { fault: 'Elbows flare out wide', fix: 'elbows point up, shoulder-width', parts: [] },
  supports: [SEAT],
  sources: [],
  kit: () => benchSeat(BENCH),
  // behind the head it shows dim, the way far-side things do, so it stays in sight
  // (the loop keeps one color all the way: a dumbbell that dims halfway reads as a flash)
  hold: (j, card, { loop = false }: { loop?: boolean } = {}) => ({ near: cupped(j.near.wrist, { tilt: tiltOf(j), faint: !loop && (card === 'bottom' || card === 'mistake') }), far: [] }),
  cards: {
    setup: {
      // three full-size steps (fix list r7): riders couldn't see how the dumbbell got to the chest. Each step is
      // one action, so no numbered labels have to read in order; the last presses straight up in front of the
      // face to arms overhead (ghost). The Finish card runs it backwards.
      title: 'Get in',
      pose: blend(atChest, start, 0.5),
      ghost: 'start',
      frames: [
        { pose: onThigh, say: 'Stand it on end on your thigh', hold: () => ({ near: [], far: [] }), extra: (j) => standing(j) },
        { pose: atChest, say: 'Lift it to your chest; both hands cup the top plate', hold: bare, extra: shown },
        { pose: blend(atChest, start, 0.5), say: 'Press it straight up in front of your face', hold: bare, extra: shown },
      ],
    },
    start: {
      pose: start,
      // the move's scale shrinks extra marks toward (100, floor): placed so the panel lands at (4, 34) on the card
      extra: lime(tri, () => cupGrip(100 - 96 / 0.88, 182 - 148 / 0.88)),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 104, x1: 150, y: 55 },
      extra: lime(tri),
    },
    up: {
      pose: half,
      ghost: 'bottom',
      extra: lime(tri),
    },
    finish: {
      // the way in backwards: elbows bend, down in front to the chest (1), then onto the thigh (2); labels top to bottom
      pose: atChest,
      title: 'Finish safely',
      ghost: 'start',
      hold: bare,
      extra: shown,
    },
    mistake: {
      // the fault shows from the front, so the side view stays right and an inset
      // shows the elbows flared wide (amber) over elbows pointing forward (ghost)
      pose: bottom,
      extra: () => flare(),
    },
  },
};
