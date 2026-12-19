/**
 * EZ-bar Romanian deadlift: knees soft and fixed, hips go back, the bar
 * slides down the thighs over mid-foot. Getting in and out is its own
 * moment (fix list r3): the Set up card shows the knees bending to lift the
 * bar off the bench end (1), then standing tall (2, the big figure: the
 * true start); the Finish card bends the knees to set it back. The bar
 * carries small plates, the start load. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { leg, arm, add, arrow } from '../figure.js';
import { miniSide, benchEnd, ezEndSmall, stepBadge, gripPanel } from '../figure-pulls.js';

const FEET = { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) };
const stand = (hip, lean, wrist, more = {}) => ({ hip, lean, head: more.head ?? 0, ...more, legs: FEET, arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, 0]), 1) } });

// knees soft and fixed: the shin stays about 6° off vertical in every card, so the hips go back, not down
const start = stand([99, 97.7], 2, [107, 103]);
const bottom = stand([77.5, 108], 64, [108, 139], { head: -2 }); // bar just under the knees, on the legs; neck long, eyes on the floor ahead
// getting the bar: it waits across the bench end at about knee height; the KNEES bend (chest up, back flat) to reach it
const BENCH_X = 132;
const pickup = { hip: [74, 120], lean: 45, head: -6, legs: { near: leg([96, 177], 0, -1), far: leg([92, 177], 0, -1) },
  arms: { near: arm([122, 137], 1), far: arm([119, 137], 1) } };
const bar = (j) => ezEndSmall(add(j.near.wrist, [1, 1]));

export default {
  id: 'ez-rdl',
  bail: 'hinge',
  short: 'Romanian deadlift',
  muscles: ['hamstrings', 'glutes'],
  tempo: { down: 2, up: 1 }, // the same lowering time as every other lift
  setup: 'Bend your knees to lift the bar off the bench. Outer angles: shoulder-width on the angled grips, palms facing you.',
  depth: 'stop at a strong stretch behind your thighs or before your back rounds, even above the knees',
  up: 'drive the hips forward, squeeze your glutes and stand tall. Don\'t lean back at the top.',
  finish: 'Stand tall, walk to the bench end, then bend your knees to set the bar back on it, back flat.',
  mistake: { fault: 'Back rounds', fix: 'long spine, proud chest, stop higher', parts: ['back'] },
  supports: [],
  sources: [],
  kit: (j, card) => (card === 'finish' ? benchEnd(BENCH_X, 140) : []),
  hold: (j) => ({ near: bar(j), far: [] }),
  cards: {
    setup: {
      pose: start, // 2: the big figure, standing tall with the bar on the thighs
      cues: [{ word: 'Stand tall', part: 'shoulder', at: [128, 110] }, { word: 'Feet\nhip-width', part: 'foot', at: [128, 152] }],
      extra: () => [
        // 1: the knees bend to reach the bar on the bench end; never a stiff-legged reach for it
        ...miniSide(pickup, 4, 34, 70, 104, { label: 'knees bend', src: [40, 60, 150, 182], more: (j) => [...benchEnd(BENCH_X, 140), ...bar(j)] }),
        ...stepBadge(14, 44, 1),
        ...arrow([70, 70], [84, 70], { w: 3 }),
        ...stepBadge(78, 88, 2),
        ...gripPanel(118, 34),
      ],
    },
    start: {
      pose: start,
      say: 'Big breath, brace your belly. Push the hips back over 2 s; the bar slides down your thighs, knees soft and still.',
      cues: [{ word: 'Knees soft,\nthey stay', part: 'knee', at: [128, 128] }, { word: 'Bar on\nyour legs', part: 'hands', at: [128, 60] }],
      arrows: [{ a: [82, 92], b: [36, 92], label: 'hips back\n2 s', at: [30, 66] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 90, x1: 136, y: 147 },
      cues: [
        { word: 'Flat back,\nneck long', part: 'back', at: [30, 48] },
        { word: 'Bar touches\nyour legs', part: 'hands', at: [130, 104] },
        { word: 'Shins near\nupright', part: 'shin', at: [126, 166] },
      ],
    },
    up: {
      // halfway up on the hinge: the knee stays where it was
      pose: stand([87.3, 101.4], 33, [107, 115], { head: -6 }),
      ghost: 'bottom',
      cues: [{ word: 'Squeeze\nglutes', part: 'glutes', at: [8, 150] }, { word: 'No lean\nback', part: 'shoulder', at: [8, 52] }],
      arrows: [
        { a: [44, 116], b: [80, 116], label: 'hips\nforward', at: [12, 96] },
        { a: [182, 124], b: [182, 70], label: 'stand tall\n1 s', at: [196, 50], anchor: 'end' },
      ],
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
      pose: stand([82, 112], 60, [124, 160], { upper: 108, head: 25 }),
    },
  },
};
