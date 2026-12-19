/**
 * EZ-bar bent-over row, the later row (after the one-arm and
 * chest-supported rows feel solid): hinge forward with soft knees and a
 * flat back, the bar hanging around the knees over mid-foot; row it to the
 * belly. Set up is two moments (fix list r3): the knees bend to lift the
 * bar off the bench end, then stand tall and step back; Put it back
 * reverses it. The rep starts with the arms long (starts: 'bottom'): row
 * (1 s), then lower (2 s). Small plates: the start load. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results.
 */
import { leg, arm, blend, add, arrow, ghost } from '../figure.js';
import { paint, benchEnd, ezEndSmall } from '../figure-pulls.js';

const FEET = { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) };
const bent = (wrist, more = {}) => ({ hip: [70, 108], lean: 46, head: -8, legs: FEET, arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, 0]), 1) }, ...more });

const top = bent([86, 98]); // bar at the belly button, elbows past the sides
const hang = bent([106, 128]); // arms long, bar hanging around the knees over mid-foot, chest about 45°
// set up: the bar waits across the end of the bench at knee height; the KNEES bend (chest up, back flat) to reach it
const BENCH_X = 132;
const pickup = { hip: [74, 120], lean: 45, head: -6, legs: { near: leg([96, 177], 0, -1), far: leg([92, 177], 0, -1) },
  arms: { near: arm([122, 137], 1), far: arm([119, 137], 1) } };
/** Set up 2: standing tall with the bar on the thighs, stepped back from the bench end. */
const tall = { hip: [79, 97.7], lean: 2, head: 0, legs: { near: leg([81, 177], 0, -1), far: leg([77, 177], 0, -1) },
  arms: { near: arm([87, 103], 1), far: arm([84, 103], 1) } };
const bar = (j) => ezEndSmall(add(j.near.wrist, [1, 1]));

export default {
  id: 'ez-row',
  short: 'Bent-over row',
  starts: 'bottom',
  muscles: [], // painted through hold (figure-pulls.js): back
  paint: ['back'],
  tempo: { down: 2, up: 1 },
  setup: 'Later: once the one-arm and chest-supported rows feel solid. Outer angles, palms down. Knees bend to lift the bar off the bench.',
  depth: 'bar to your belly button, elbows past your sides, chest still at 45°',
  up: 'pull the bar to your belly button, elbows back past your sides. Shoulders down, no shrug.',
  down: 'arms get long again, bar at the knees, back still flat.',
  finish: 'Stand tall, step to the bench end and bend your knees to set the bar back on it. Lower back tired? Do the chest-supported row.',
  mistake: { fault: 'Torso swings up to lift it', fix: 'hold the lean; swinging means go lighter', parts: ['hips'] },
  supports: [],
  sources: [],
  kit: (j, card) => (card === 'setup' || card === 'finish' ? benchEnd(BENCH_X, 140) : []),
  hold: (j, card) => ({ near: [...paint(j, card, ['back']), ...bar(j)], far: [] }),
  cards: {
    setup: {
      frames: [
        { pose: pickup, say: 'Knees bend, lift it off' },
        { pose: tall, say: 'Stand tall, step back' },
      ],
    },
    start: {
      pose: hang,
      say: 'Hinge to about 45°, back flat, knees soft. Bar hangs around your knees. Pick a weight that leaves 2-3 reps in the tank.',
      cues: [
        { word: 'Chest at 45°,\nback flat', part: 'back', at: [8, 50] },
        { word: 'Bar by\nyour knees', part: 'hands', at: [140, 106] },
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
    finish: {
      pose: pickup,
      title: 'Put it back',
      cues: [
        { word: 'Knees bend', part: 'knee', at: [8, 150] },
        { word: 'Back flat,\nchest up', part: 'back', at: [8, 60] },
      ],
    },
    mistake: {
      // the hips snap forward and the chest rises to swing the bar; ghost: the lean to hold
      pose: { hip: [82, 106], lean: 24, head: -2, legs: FEET, arms: { near: arm([104, 112], 1), far: arm([101, 112], 1) } },
      behind: () => ghost([{ k: 'cap', a: [68, 110], b: add([70, 108], [34.5, -33.3]), w: 25, c: 'ghost' }]),
      extra: () => [...arrow([140, 92], [140, 52], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};
