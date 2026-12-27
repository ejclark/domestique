/**
 * Goblet squat: one SelectTech held upright, hugged to the chest, half
 * of each palm under the top plate, no hand on the handle: a dialed dumbbell's
 * handle has room for one hand, and its wide plates let no palm further in (the
 * dial shake-tested first: fix list r8, the triceps card says a SelectTech's
 * ends can slide, so this card says how to know they won't),
 * squatting down over the middle of the foot. The dumbbell stays at one
 * spot on the chest the whole way (chest() below). Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { dumbbell, leg, arm, add, rad } from '../figure.js';
import { tween } from '../tween.js';
import { kneeInset, cupInset, cradleTo, ghostPose, kitNote } from '../figure-legs.js';

const FEET = { near: leg([104, 177], 0, -1), far: leg([100, 177], 0, -1) };
const pose = (hip, lean, wrist, more = {}) => ({ hip, lean, head: 0, ...more, legs: FEET, arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, -1]), 1) } });

/** The hands' one spot on the chest: 15 in front of the shoulder joint and 7 below it, measured along the trunk, so the weight never climbs or slides. */
const chest = (hip, lean) => { const [s, c] = [Math.sin(rad(lean)), Math.cos(rad(lean))]; return add(hip, [48 * s + 15 * c - 7 * s, -48 * c + 15 * s + 7 * c]); };
const held = (hip, lean, more) => pose(hip, lean, chest(hip, lean), more);
const start = held([102, 97.3], 2);
// elbows by the insides of the knees, weight over the middle of the foot
const bottom = held([87, 142], 28, { head: -14 });
// held upright, palms half under the top plate (dial fully clicked in so the
// plates are locked): the hands sit just under the bell's top head
const bell = (w, faint) => dumbbell(add(w, [2, 11]), { deg: 90, faint, cup: true });
// picking it up and setting it down: knees bent, back flat, the bell standing on its end on the floor
const floorPick = pose([78, 140], 42, [130, 153], { head: -6 });

export default {
  id: 'goblet-squat',
  short: 'Goblet squat',
  muscles: ['quads', 'glutes'],
  tempo: { down: 2, up: 1 },
  // r8: these words lead Get in 1 (before "out of the cradle"), so only the shake-test; the grip is on Get in 2 and Start, beside its inset
  setup: 'Shake-test the dial first: plates must not move.',
  depth: 'thighs about level, lower if your heels stay down; stop before your back rounds. Knees follow your toes',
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
        { pose: start, say: 'Squat down, both hands under its top plate, stand tall. Big breath, brace', behind: () => ghostPose(floorPick), extra: () => cupInset(4, 34) }, // the grip from in front: the how-to sheet shows a step's inset, never the start's
      ],
    },
    start: {
      pose: start,
      say: 'Hug it to your chest: palms half under the top plate. Feet about shoulder width, toes out a little. Sit down over 2 s.',
      cues: [{ word: 'Big breath,\nbrace', part: 'chest', at: [124, 92] }, { word: 'Heels\ndown', part: 'heel', at: [150, 150] }],
      arrows: [{ a: [84, 122], b: [84, 164], label: 'down\n2 s', at: [50, 138] }],
      // front view of the grip: the bell upright, half of each palm under its top plate, the handle free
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
      pose: (() => { const m = tween(start, bottom, 0.45); return held(m.hip, m.lean, { head: m.head }); })(),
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
