/**
 * EZ-bar skull crusher (lying triceps extension) on a flat bench: upper
 * arms set tilted back a little before rep 1 (drawn as an angle on the
 * Start card) and held there; the elbows bend so the bar comes down toward
 * the top of the head, never over the face. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 *
 * Light plates with spring clips on (figure-presses.js ezEndClipped): the
 * bar travels toward the face, so the picture shows a learning load and a
 * plate that can't slide off. The common fault, elbows
 * flaring out, only shows from above, so the Don't card adds that view;
 * a Finish card shows the bar back to the chest, then (panel 2) sitting up.
 */
import { bench, leg, arm, add, rad, ezFront } from '../figure.js';
import { triceps, lime, ezEndClipped, ezFrontClips, elbowsUpFromAbove, overShoulder, tiltMark, mini } from '../figure-presses.js';

const BENCH = { x0: 60, x1: 172, y: 140 };
const FEET = { near: leg([39, 177], 0, 1), far: leg([45, 177], 0, 1) };
const lying = (near, far = add(near, [3, -2])) => ({ face: -1, hip: [78, 128], lean: 90, upper: 90, head: 6, legs: FEET, arms: { near: arm(near, -1), far: arm(far, -1) } });
// the shoulder joint lying here (hip + two torso segments); upper arms tilt 10° back toward the head
const SH = [126, 128];
const TILT = rad(10);
const ELBOW = add(SH, [28 * Math.sin(TILT), -28 * Math.cos(TILT)]);
const fore = (deg) => add(ELBOW, [27 * Math.cos(rad(deg)), 27 * Math.sin(rad(deg))]);
const top = add(SH, [54.7 * Math.sin(TILT), -54.7 * Math.cos(TILT)]);
const start = lying(top, add(top, [-3, 1]));
const bottom = lying(fore(30));
const half = lying(fore(-28));
// front view of the grip, top-left panel: hands on the inner bends (closest to the middle), clips on
const grip = () => {
  const cx = 46;
  const p = [...ezFront(cx, 54, 76, { hands: false }), ...ezFrontClips(cx, 54, 76)];
  for (const s of [-1, 1]) p.push({ k: 'rect', x: cx + s * 38 * 0.12 - 5, y: 48, w: 10, h: 12, rx: 4, c: 'body' });
  return [{ k: 'rect', x: 4, y: 32, w: 84, h: 60, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }, ...p,
    { k: 'text', at: [cx, 80], s: 'inner bends,', size: 9, c: 'cyan', anchor: 'middle', weight: 800 },
    { k: 'text', at: [cx, 89], s: 'clips on', size: 9, c: 'cyan', anchor: 'middle', weight: 800 }];
};
// sitting on the bench end, the bar across the thighs
const seated = {
  face: -1, hip: [76, 130], lean: 10, head: 0,
  legs: { near: leg([38, 177], 180, 1), far: leg([44, 177], 180, 1) },
  arms: { near: arm([48, 116], 1), far: arm([52, 112], 1) },
};
// frame 2 of the set-up: lying back, the bar pressed straight up over the chest (not yet tilted)
const over = overShoulder(lying([0, 0]));
const pressed = lying(over, add(over, [-3, 1]));

export default {
  id: 'skull-crusher',
  bail: 'skull',
  short: 'Skull crusher',
  muscles: ['triceps'],
  tempo: { down: 2, up: 1 },
  setup: 'Back pad flat (0°), clips on. Lift the bar off the pad end, bar close; sit, bar on thighs. Lie back, press it up.',
  depth: 'bar toward the top of your head, never over your face; upper arms still',
  up: 'straighten your elbows only; the upper arms stay still.',
  finish: 'Bend your elbows, bar to your chest, then rock up to sit with it on your thighs. Set it back on the bench pad end.',
  tooHeavy: 'elbows flare or upper arms move: one pair of plates lighter.',
  mistake: { fault: 'Elbows flare out', fix: 'elbows shoulder-width, keep the tilt', parts: [] },
  supports: [BENCH],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j) => ({ near: ezEndClipped(j.near.wrist), far: [] }),
  cards: {
    setup: {
      // two steps: sit with the bar on the thighs, then lie back and press it up
      pose: seated,
      frames: [
        { pose: seated, say: 'Sit, bar on thighs' },
        { pose: pressed, say: 'Lie back, press it over chest' },
      ],
    },
    start: {
      pose: start,
      say: 'Hands on the inner bends (closest to the middle); outer if elbows ache. Tilt upper arms slightly back, hold it; lower over 2 s.',
      cues: [{ word: 'Pull elbows in', part: 'elbow', at: [90, 168] }, { word: 'Feet\nflat', part: 'foot', at: [44, 164] }],
      behind: () => grip(),
      arrows: [{ a: [152, 60], b: [178, 98], bow: -10, label: 'down\n2 s', at: [158, 46] }],
      extra: lime(triceps, (j) => tiltMark(j, { label: 'set this tilt,\nkeep it', at: [106, 104], anchor: 'end' })),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 138, x1: 182, y: bottom.arms.near.wrist[1] },
      cues: [{ word: 'Elbows in,\nhold the tilt', part: 'elbow', at: [6, 56] }, { word: 'Toward top\nof head', part: 'hands', at: [124, 60] }],
      extra: lime(triceps),
    },
    up: {
      // halfway up: the elbow stays where it was, only the forearm turns
      pose: half,
      ghost: 'bottom',
      cues: [{ word: 'Elbows in;\nonly they bend', part: 'elbow', at: [6, 56] }, { word: 'Feet\nflat', part: 'foot', at: [56, 164] }],
      arrows: [{ a: [180, 106], b: [158, 66], bow: 10, label: 'up\n1 s', at: [162, 50] }],
      extra: lime(triceps),
    },
    finish: {
      pose: lying([108, 112]),
      title: 'Finish safely',
      // 1 (the big figure): bar to the chest; 2 (the panel): sat up, bar on the thighs
      cues: [{ word: '1 Bar to\nchest', part: 'hands', at: [4, 76] }, { word: 'Feet\nflat', part: 'foot', at: [60, 158] }],
      arrows: [{ a: [100, 94], b: [116, 66], bow: -6, label: 'rock\nup', at: [84, 46] }],
      extra: () => mini(seated, { box: { x: 120, y: 34, w: 76, h: 74 }, k: 0.42, from: [76, 130], to: [154, 82], kit: () => bench({ x0: 62, x1: 120, y: BENCH.y }), hold: (j) => ({ near: ezEndClipped(j.near.wrist), far: [] }), say: 'sit up' }),
    },
    mistake: {
      // the side view looks right; the fault shows from above: elbows flared wide (amber)
      pose: bottom,
      extra: () => elbowsUpFromAbove(6, 40, { wide: true }),
    },
  },
};
