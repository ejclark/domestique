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
import { bench, leg, arm, add, rad } from '../figure.js';
import { triceps, lime, ezEndEmpty, ezFrontBare, elbowsUpFromAbove, tiltMark, mini } from '../figure-presses.js';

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
const bottom = lying(fore(22)); // a hand's width (about 11 units) past the top of the head
const half = lying(fore(-28));
// front view of the grip, top-left panel: the empty bar (no plates, no clips at the start load), hands on the inner bends
const grip = () => [{ k: 'rect', x: 4, y: 32, w: 84, h: 56, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }, ...ezFrontBare(46, 54, 76),
  { k: 'text', at: [46, 80], s: 'inner bends', size: 9, c: 'cyan', anchor: 'middle', weight: 800 }];
// sitting on the bench end, the bar held to the chest (fix list r5: hold it on your chest, lie back, then press it up)
const seated = {
  face: -1, hip: [76, 130], lean: 10, head: 0,
  legs: { near: leg([38, 177], 180, 1), far: leg([44, 177], 180, 1) },
  arms: { near: arm([66, 92], -1), far: arm([69, 90], -1) },
};
// lying back, the bar still on the chest: the next step presses it straight up (ghost) over the chest
const onChest = lying([108, 112]);
const bar = (j) => ({ near: ezEndEmpty(j.near.wrist), far: [] });
// the Finish card's small step 2 (sit up); the way in draws sitting full size (setup.frames)
const panel = (n, say) => mini(seated, { box: { x: 122, y: 34, w: 74, h: 74 }, k: 0.42, from: [76, 130], to: [162, 82], kit: () => bench({ x0: 62, x1: 120, y: BENCH.y }), hold: bar, n, say });

export default {
  id: 'skull-crusher',
  bail: 'skull',
  short: 'Skull crusher',
  muscles: ['triceps'],
  tempo: { down: 2, up: 1 },
  depth: 'the bar stops a hand\'s width above your head, never over your face; upper arms still',
  up: 'straighten your elbows only; the upper arms stay still. Stop while you could still do 2-3 more good reps.',
  mistake: { fault: 'Elbows flare out', fix: 'elbows point up, no wider than hands', parts: [] },
  supports: [BENCH],
  sources: [],
  kit: () => bench(BENCH),
  hold: (j) => bar(j),
  cards: {
    setup: {
      // two full-size steps (fix list r5; round 8: the sitting step as a small panel was too small to call safe):
      // 1, sitting with the bar held to the chest; 2, lying back with it still on the chest, then pressed up (ghost)
      title: 'Get in',
      pose: onChest,
      frames: [
        // the bar end on top (extra): at full size the near arm would hide it
        { pose: seated, say: 'Squat to lift it off the floor; sit, bar on chest', hold: () => ({ near: [], far: [] }), extra: (j) => bar(j).near },
        { pose: onChest, say: 'Lie back holding it, then press it up', ghost: 'start', // arms straight up: where the press ends
          },
      ],
    },
    start: {
      pose: start,
      behind: () => grip(),
      extra: lime(triceps, (j) => tiltMark(j, { label: 'set this tilt,\nkeep it', at: [106, 104], anchor: 'end' })),
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 138, x1: 182, y: bottom.arms.near.wrist[1] },
      extra: lime(triceps),
    },
    up: {
      // halfway up: the elbow stays where it was, only the forearm turns
      pose: half,
      ghost: 'bottom',
      extra: lime(triceps),
    },
    finish: {
      pose: onChest,
      title: 'Finish safely',
      extra: () => panel('2', 'sit up'),
    },
    mistake: {
      // the side view looks right; the fault shows from above: elbows flared wide (amber)
      pose: bottom,
      extra: () => elbowsUpFromAbove(6, 40, { wide: true }),
    },
  },
};
