/**
 * Rear-delt fly with the light fixed dumbbells: hinge forward with soft
 * knees and a flat back, arms hanging under the shoulders, then raise
 * them out to the sides in a wide arc. Set up is drawn from the side (the
 * hinge); the rep is drawn from the front (the arms go out to the sides,
 * which a side view can't show), bent toward you. The rep starts with the
 * arms hanging (starts: 'bottom'). Since r4 it is Day B's rear-delt lift (no
 * door anchor for the face pull): the Set up card shows the dumbbells coming
 * off the floor (knees bent, back flat) and the Finish card puts them back
 * the same way. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results.
 */
import { leg, arm, add, arrow, ghost } from '../figure.js';
import { frontJoints, frontBody } from '../figure-views.js';
import { dbEnd, miniSide, floorPick, stepBadge } from '../figure-pulls.js';

// side view (set up): the hinge
const SIDE_FEET = { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) };
const hinge = { hip: [81, 105], lean: 75, head: -10, legs: SIDE_FEET, arms: { near: arm([127, 146], -1), far: arm([124, 145], -1) } }; // shins near vertical: hips back, not down

// front view (the rep): bent toward you, knees soft
const FEET = { near: leg([114, 175.5], 20, -1), far: leg([86, 175.5], 160, 1) };
const bent = (near, more = {}) => ({ hip: [100, 99], lean: 65, head: 0, legs: FEET,
  arms: { near: arm(near, -1), far: arm([200 - near[0], near[1]], 1) }, ...more });

const hang = bent([118, 134]); // arms hang under the shoulders, elbows soft
const wide = bent([164, 92]); // arms out wide, hands about level with the back
const half = bent([150, 116]);
const bells = (j) => ({ near: dbEnd(j.near.wrist, { r: 8 }), far: dbEnd(j.far.wrist, { r: 8 }) });
/** Off the floor and back: knees bent, back flat, the small dumbbells beside the feet. */
const pick = floorPick({ hip: [76, 130], lean: 75, wrist: [124, 172] });

export default {
  id: 'rear-delt-fly',
  short: 'Rear-delt fly',
  starts: 'bottom',
  muscles: ['rear-delts'],
  tempo: { down: 2, up: 1 },
  setup: 'Fixed dumbbells (3, 5 or 8 lb): knees bend to lift them. Then palms in, knees soft, hips back until your chest is near level.',
  depth: 'arms out wide, hands about level with your back',
  up: 'raise your arms out to the sides in a wide arc, elbows a little bent. Shoulders away from your ears.',
  down: 'lower the dumbbells slowly until they hang under your shoulders again.',
  finish: 'After the last rep, stand tall. Then bend your knees and set the dumbbells on the floor, back flat.',
  mistake: { fault: 'Torso swings up to lift', fix: 'chest stays down, or a lighter pair', parts: ['back'] },
  tooHeavy: 'the chest swings up or the elbows bend more: the next lighter pair (8 to 5, 5 to 3 lb).',
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => bells(j),
  cards: {
    setup: {
      pose: hinge,
      cues: [
        { word: 'Flat back,\neyes down', part: 'back', at: [96, 44] },
        { word: 'Knees\nsoft', part: 'knee', at: [8, 140] },
        { word: 'Palms in', part: 'hands', at: [134, 150] },
      ],
      // 1, small: off the floor with the knees bent and the back flat; 2, the big figure: the hinge
      extra: () => [
        ...miniSide(pick, 4, 34, 70, 84, { label: 'knees bend', src: [40, 80, 150, 182], more: (j) => dbEnd(j.near.wrist, { r: 8 }) }),
        ...stepBadge(14, 44, 1),
        ...stepBadge(70, 128, 2),
      ],
    },
    start: {
      view: 'front',
      pose: hang,
      say: 'Arms hang under your shoulders, elbows a little bent. Stop each set while you could still do 1 more good rep.',
      cues: [
        { word: 'Arms\nhang', part: 'hands', side: 'far', at: [8, 120] },
        { word: 'Chest near\nlevel', part: 'chest', at: [128, 50] },
      ],
      extra: () => miniSide(hinge, 128, 92, 68, 82, { src: [50, 70, 150, 182], more: (j) => dbEnd(j.near.wrist, { r: 8 }) }),
    },
    top: {
      view: 'front',
      pose: wide,
      title: 'Arms out',
      verb: 'raise',
      ghost: 'start',
      depthAt: { x0: 24, x1: 176, y: 92 },
      cues: [
        { word: 'Wide arc', part: 'hands', at: [138, 120] },
        { word: 'Shoulder blades\ntogether', part: 'shoulder', side: 'far', at: [8, 44] },
        { word: 'Shoulders\ndown', part: 'shoulder', at: [128, 44] },
      ],
      arrows: [{ a: [146, 150], b: [176, 116], bow: 10, label: 'up 1 s', at: [194, 168], anchor: 'end' }],
    },
    down: {
      view: 'front',
      pose: half,
      ghost: 'top',
      cues: [
        { word: 'Slow', part: 'hands', at: [150, 70] },
        { word: 'Chest\nstays down', part: 'chest', side: 'far', at: [8, 44] },
      ],
      arrows: [{ a: [180, 108], b: [146, 150], bow: -10, label: 'down 2 s', at: [194, 172], anchor: 'end' }],
    },
    finish: {
      pose: pick,
      title: 'Set them down',
      cues: [
        { word: 'Knees bend', part: 'knee', at: [8, 150] },
        { word: 'Back flat', part: 'back', at: [40, 64] },
      ],
    },
    mistake: {
      view: 'front',
      // the chest comes up to swing the dumbbells; ghost: the bent-over torso to hold
      pose: bent([162, 66], { lean: 20, head: 0, hip: [100, 100] }),
      behind: () => {
        const g = frontBody(frontJoints(wide), { tone: 'ghost' });
        return ghost([...g.trunk]);
      },
      extra: () => [...arrow([34, 130], [34, 84], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};
