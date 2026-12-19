/**
 * EZ-bar bent-over row: hinge forward with soft knees and a flat back, the
 * bar hanging under the shoulders over mid-foot; row it to the belly.
 * Set up picks the bar up off the end of the bench (a small hinge, not
 * a pull off the floor); the rep starts with the arms
 * long (starts: 'bottom'): row (1 s), then lower (2 s). Move file format: docs/strength-moves.md. Cues are
 * standard coaching cues, not trial results.
 */
import { leg, arm, blend, add, ezEnd, ezFront, arrow, ghost } from '../figure.js';
import { paint, benchEnd } from '../figure-pulls.js';

const FEET = { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) };
const bent = (wrist, more = {}) => ({ hip: [70, 108], lean: 46, head: -8, legs: FEET, arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, 0]), 1) }, ...more });

const top = bent([86, 98]); // bar at the belly button, elbows past the sides
const hang = bent([106, 128]); // arms long, bar at the knees over mid-foot, chest about 45°
// set up: the bar waits across the end of the bench; a small hinge with a flat back picks it up
const BENCH_X = 124;
const pickup = { hip: [70, 108], lean: 66, head: -14, legs: FEET, arms: { near: arm([121, 137], 1), far: arm([118, 137], 1) } };

export default {
  id: 'ez-row',
  short: 'Bent-over row',
  starts: 'bottom',
  muscles: [], // painted through hold (figure-pulls.js): back
  paint: ['back'],
  tempo: { down: 2, up: 1 },
  setup: 'Bar across the bench end. Hinge to it like the lift: hips back, flat back. Hands on the outer angles, palms down. Stand, step back.',
  depth: 'bar to your belly button, elbows past your sides, chest still at 45°',
  up: 'pull the bar to your belly button, elbows back past your sides. Shoulders down, no shrug.',
  down: 'arms get long again, bar at the knees, back still flat.',
  finish: 'Stand up with the bar on your thighs, then bend the knees and set it down with a flat back. If your lower back tires, switch to the chest-supported row.',
  mistake: { fault: 'Torso swings up to lift it', fix: 'hold the lean; swinging means go lighter', parts: ['hips'] },
  supports: [],
  sources: [],
  kit: (j, card) => (card === 'setup' ? benchEnd(BENCH_X, 140) : []),
  hold: (j, card) => ({ near: [...paint(j, card, ['back']), ...ezEnd(add(j.near.wrist, [1, 1]))], far: [] }),
  cards: {
    setup: {
      pose: pickup,
      cues: [
        { word: 'Hips back,\nflat back', part: 'back', at: [8, 92] },
        { word: 'Bar on\nthe bench', part: 'hands', at: [140, 118] },
        { word: 'Knees\nsoft', part: 'knee', at: [8, 140] },
      ],
      extra: () => [
        { k: 'rect', x: 6, y: 34, w: 72, h: 50, rx: 6, c: 'panel', stroke: 'rule', sw: 1 },
        ...ezFront(42, 60, 62),
        { k: 'text', at: [42, 44], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 },
        { k: 'text', at: [42, 80], s: 'palms down', size: 9, c: 'cyan', anchor: 'middle', weight: 800 },
      ],
    },
    start: {
      pose: hang,
      say: 'Chest about 45°; hold it the whole set. Arms long, bar over mid-foot, knees soft. Brace your belly.',
      cues: [
        { word: 'Chest at 45°,\nback flat', part: 'back', at: [8, 50] },
        { word: 'Bar over\nmid-foot', part: 'hands', at: [140, 112] },
        { word: 'Knees\nsoft', part: 'knee', at: [148, 160] },
      ],
    },
    top: {
      pose: top,
      verb: 'row',
      ghost: 'start',
      depthAt: { x0: 74, x1: 110, y: 119 },
      cues: [
        { word: 'Bar to belly\nbutton', part: 'hands', at: [128, 136] },
        { word: 'Elbows\nback', part: 'elbow', at: [8, 56] },
        { word: 'Shoulders\ndown', part: 'shoulder', at: [130, 46] },
      ],
      arrows: [{ a: [176, 120], b: [176, 72], label: 'row\n1 s', at: [162, 90], anchor: 'end' }],
    },
    down: {
      pose: blend(top, hang, 0.5),
      verb: 'lower',
      ghost: 'top',
      cues: [{ word: 'Chest\nstays low', part: 'chest', at: [124, 160] }, { word: 'Hips stay\nback', part: 'hips', at: [8, 140] }],
      arrows: [{ a: [176, 72], b: [176, 120], label: 'lower\n2 s', at: [162, 104], anchor: 'end' }],
    },
    mistake: {
      // the hips snap forward and the chest rises to swing the bar; ghost: the lean to hold
      pose: { hip: [82, 106], lean: 24, head: -2, legs: FEET, arms: { near: arm([104, 112], 1), far: arm([101, 112], 1) } },
      behind: () => ghost([{ k: 'cap', a: [68, 110], b: add([70, 108], [34.5, -33.3]), w: 25, c: 'ghost' }]),
      extra: () => [...arrow([140, 92], [140, 52], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};
