/**
 * Goblet squat: one SelectTech held upright, hugged to the chest, thumbs
 * around the handle and both palms under the top plate's inner edge (the
 * dial shake-tested first: fix list r8, the triceps card says a SelectTech's
 * ends can slide, so this card says how to know they won't),
 * squatting down between the heels. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { dumbbell, leg, arm, blend, add } from '../figure.js';
import { kneeInset, cupInset, cradleTo, ghostPose, kitNote } from '../figure-legs.js';

const FEET = { near: leg([104, 177], 0, -1), far: leg([100, 177], 0, -1) };
const pose = (hip, lean, wrist, more = {}) => ({ hip, lean, head: 0, ...more, legs: FEET, arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, -1]), 1) } });

const start = pose([102, 98], 1, [117, 58]);
// the goblet squat's point: an upright chest, elbows between the knees
const bottom = pose([84, 141], 18, [118, 92], { head: -10 });
// held upright, both palms cupped under the top plate (dial fully clicked in so the
// plates are locked): the hands sit just under the bell's top head
const bell = (w, faint) => dumbbell(add(w, [2, 11]), { deg: 90, faint, cup: true });
// picking it up and setting it down: knees bent, back flat, the bell standing on its end on the floor
const floorPick = pose([76, 138], 42, [120, 153], { head: -6 });

export default {
  id: 'goblet-squat',
  short: 'Goblet squat',
  muscles: ['quads', 'glutes'],
  tempo: { down: 2, up: 1 },
  // r8: these words lead Get in 1 (before "out of the cradle"), so only the shake-test; the grip is on Start, beside its inset
  setup: 'Shake-test the dial first: plates must not move.',
  depth: 'as deep as you can with heels down; stop before your back rounds. Knees follow your toes',
  up: 'push through your whole foot and stand tall, the bell still on your chest.',
  finish: 'Stop while you could still do 2-3 more good reps. Knees bent, back flat, set the bell down. Never drop it: it breaks the dials.',
  tooHeavy: 'your chest drops or your back rounds: 2.5 lb lighter. Put it back in its cradle and turn the dial.',
  mistake: { fault: 'Chest drops, back rounds', fix: 'chest up; stop before your back rounds', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: bell(j.near.wrist), far: [] }),
  cards: {
    setup: {
      pose: start,
      // fix list r7: where it comes from first (the cradle, dial clicked in), then the pick-up as its own step
      frames: [
        { pose: floorPick, say: 'Out of the cradle, stand it by your feet', extra: () => [...cradleTo(150, [136, 144], { label: 'cradle', bow: -22 }), ...kitNote([196, 112], ['dial fully', 'clicked in'], null, { anchor: 'end' })] },
        { pose: start, say: 'Squat down to pick it up by the handle, stand tall', behind: () => ghostPose(floorPick) },
      ],
    },
    start: {
      pose: start,
      say: 'Hug it to your chest: palms under the top plate. Feet a bit wider than shoulders, toes out a little. Sit down over 2 s.',
      cues: [{ word: 'Big breath,\nbrace', part: 'chest', at: [124, 92] }, { word: 'Heels\ndown', part: 'heel', at: [150, 150] }],
      arrows: [{ a: [84, 122], b: [84, 164], label: 'down\n2 s', at: [50, 138] }],
      // front view of the grip: the bell upright, both palms cupped under its top plate
      extra: () => cupInset(4, 34),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 62, x1: 132, y: 140 },
      cues: [
        { word: 'Elbows\ninside knees', part: 'elbow', at: [112, 50] },
        { word: 'Heels\ndown', part: 'heel', at: [150, 156] },
        { word: 'Chest\nup', part: 'chest', at: [142, 96] },
      ],
      // from the front: knees out over the toes, not caving in
      extra: () => kneeInset(4, 34, { kind: 'squat', wrong: true, label: 'knees follow toes' }),
    },
    up: {
      pose: blend(start, bottom, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Push the\nwhole foot', part: 'foot', at: [134, 150] }, { word: 'Chest\nup', part: 'chest', at: [146, 64] }],
      arrows: [{ a: [40, 110], b: [40, 60], label: 'up\n1 s', at: [50, 80] }],
    },
    finish: {
      pose: floorPick,
      title: 'Set it down',
      cues: [{ word: 'Back\nflat', part: 'back', at: [8, 70] }, { word: 'Knees\nbent', part: 'knee', at: [140, 92] }],
      arrows: [{ a: [146, 120], b: [146, 160], label: '', at: [0, 0] }],
    },
    mistake: {
      pose: pose([84, 132], 46, [134, 128], { upper: 68, head: -30 }),
    },
  },
};
