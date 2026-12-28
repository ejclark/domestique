/**
 * EZ-bar Romanian deadlift: knees soft and fixed, hips go back, the bar
 * slides down the thighs over mid-foot. Getting in and out (fix list r4):
 * the bar waits across the end of the REP bench's pad; the Set up card's
 * small panel (1) bends the knees to take it with the bar close and the
 * back flat, the big figure (2) stands tall with it, the true start, and
 * a front view draws the clips and the grip as two labels; the Finish card
 * sets it back the same way. The bar carries small plates, the start load.
 * Round 6: the harder step after the dumbbell RDL (rdl.js), said on Set up.
 * The body is the dumbbell RDL's (HINGE in rdl.js), so the two hinges say
 * the same: a small knee bend that stays, hips straight back; the hard stop leads the Bottom caption; the
 * back check is plain words and a phone on a stand (the old phone-with-a-
 * lens icon read as "film"), with a straight edge along the back. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { leg, arm, add, arrow } from '../figure.js';
import { ezEndSmall, onLegs, HINGE_FEET, ezClipsPanel, ezPick, padEnd, miniSide, stepBadge, phoneStand, planWords, PHONE_WORDS, flatEdge } from '../figure-pulls.js';
import { tween } from '../tween.js';
import { HINGE } from './rdl.js';

const FEET = HINGE_FEET;
const stand = (hip, lean, wrist, more = {}) => { const w = wrist ?? onLegs({ hip, lean, legs: FEET }); return { hip, lean, head: more.head ?? 0, ...more, legs: FEET, arms: { near: arm(w, 1), far: arm(add(w, [-3, 0]), 1) } }; }; // no wrist: arms long, the bar against the legs

const start = stand(HINGE.tall.hip, HINGE.tall.lean);
const bottom = stand(HINGE.back.hip, HINGE.back.lean, null, { head: HINGE.back.head }); // bar just under the knees, on the legs
const mid = tween(start, bottom, 0.45);
// getting the bar: it waits across the end of the bench pad at about knee height; the KNEES bend (chest up, back flat) to reach it
const pickup = ezPick();
const bar = (j) => ezEndSmall(add(j.near.wrist, [1, 1]));

export default {
  id: 'ez-rdl',
  bail: 'hinge',
  short: 'Romanian deadlift',
  muscles: ['hamstrings', 'glutes'],
  tempo: { down: 2, up: 1 }, // the same lowering time as every other lift
  setup: 'After the dumbbell RDL feels easy. Load on the floor. Clips on. Hands shoulder-width on the angled grips, palms to you.',
  depth: 'stop at a strong stretch behind your thighs, or hands just below your knees, whichever comes first',
  up: 'drive the hips forward, squeeze your glutes and stand tall. Don\'t lean back at the top.',
  finish: 'Stand tall, walk to the bench end, then bend your knees to set the bar back on the pad, back flat. Plates off on the floor.',
  mistake: { fault: 'Back rounds', fix: 'long spine, proud chest, stop higher', parts: ['back'] },
  tooHeavy: 'the back rounds or the bar drifts off your legs: take off the 5s, 40 lb total.',
  supports: [],
  sources: [],
  kit: (j, card) => (card === 'finish' ? padEnd() : []), // set up: the pad is in the step-1 panel
  hold: (j) => ({ near: bar(j), far: [] }),
  cards: {
    setup: {
      pose: start, // 2: the big figure, standing tall with the bar on the thighs (the true start)
      cues: [{ word: 'Stand tall', part: 'shoulder', at: [128, 140] }, { word: 'Feet\nhip-width', part: 'foot', at: [128, 160] }],
      extra: () => [
        // 1: the knees bend to take the bar off the end of the bench pad, bar close; never a stiff-legged reach for it
        ...miniSide(pickup, 4, 34, 74, 86, { label: 'bar close', src: [62, 64, 200, 182], more: (j) => [...padEnd(), ...bar(j)] }),
        ...stepBadge(68, 44, 1),
        ...arrow([72, 70], [86, 70], { w: 3 }),
        ...stepBadge(80, 88, 2),
        ...ezClipsPanel(116, 34),
      ],
    },
    start: {
      pose: start,
      say: 'Tighten your stomach as if bracing for a poke. Stop while you could still do 2-3 more good reps.',
      cues: [{ word: 'Small knee\nbend,\nkeep it', part: 'knee', at: [124, 124] }, { word: 'Bar on\nyour legs', part: 'hands', at: [128, 60] }],
      arrows: [{ a: [82, 92], b: [36, 92], label: 'hips back\n2 s', at: [30, 66] }],
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 90, x1: 136, y: 145 },
      cues: [
        { word: 'Bar touches\nyour legs', part: 'hands', at: [130, 108] },
        { word: 'Same small\nknee bend', part: 'knee', at: [124, 162] },
      ],
      // see your own back (fix list r7): plain words across the top, a phone on a stand at hip height
      extra: (j) => [...flatEdge(j), ...planWords([6, 41], PHONE_WORDS), ...phoneStand(20, j.hip[1])],
    },
    up: {
      pose: stand(mid.hip, mid.lean, null, { head: mid.head }),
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
