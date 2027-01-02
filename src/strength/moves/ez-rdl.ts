/**
 * EZ-bar Romanian deadlift: knees soft and fixed, hips go back, the bar
 * slides down the thighs over mid-foot. Getting in and out (fix list r4):
 * the bar waits across the end of the REP bench's pad; the Set up card's
 * small panel (1) bends the knees to take it with the bar close and the
 * back flat, the big figure (2) stands tall with it, the true start, and
 * a front view draws the clips and the grip as two labels; the Finish card
 * sets it back the same way. The bar carries small plates, the start load.
 * Round 6: the harder step after the dumbbell RDL (rdl.ts), said on Set up.
 * The body is the dumbbell RDL's (HINGE in rdl.ts), so the two hinges say
 * the same: a small knee bend that stays, hips straight back; the hard stop leads the Bottom caption; the
 * back check is plain words and a phone on a stand (the old phone-with-a-
 * lens icon read as "film"), with a straight edge along the back. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.ts covers form).
 */
import { arm, add, arrow } from '../figure.ts';
import { ezEndSmall, onLegs, HINGE_FEET, ezClipsPanel, ezPick, padEnd, miniSide, stepBadge, phoneStand, planWords, PHONE_WORDS, flatEdge } from '../figure-pulls.ts';
import { tween } from '../tween.ts';
import { HINGE } from './rdl.ts';

const FEET = HINGE_FEET;
const stand = (hip, lean, wrist?, more: {head?: number, upper?: number} = {}) => { const w = wrist ?? onLegs({ hip, lean, legs: FEET }); return { hip, lean, head: more.head ?? 0, ...more, legs: FEET, arms: { near: arm(w, 1), far: arm(add(w, [-3, 0]), 1) } }; }; // no wrist: arms long, the bar against the legs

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
  depth: 'stop at a strong stretch behind your thighs, or hands just below your knees, whichever comes first',
  up: 'drive the hips forward, squeeze your glutes and stand tall. Don\'t lean back at the top.',
  mistake: { fault: 'Back rounds', fix: 'long spine, proud chest, stop higher', parts: ['back'] },
  supports: [],
  sources: [],
  kit: (j, card) => (card === 'finish' ? padEnd() : []), // set up: the pad is in the step-1 panel
  hold: (j) => ({ near: bar(j), far: [] }),
  cards: {
    setup: {
      pose: start, // 2: the big figure, standing tall with the bar on the thighs (the true start)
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
    },
    bottom: {
      pose: bottom,
      depthAt: { x0: 90, x1: 136, y: 145 },
      // see your own back (fix list r7): plain words across the top, a phone on a stand at hip height
      extra: (j) => [...flatEdge(j), ...planWords([6, 41], PHONE_WORDS), ...phoneStand(20, j.hip[1])],
    },
    up: {
      pose: stand(mid.hip, mid.lean, null, { head: mid.head }),
      ghost: 'bottom',
    },
    finish: {
      pose: pickup,
      title: 'Put it back',
    },
    mistake: {
      pose: stand([82, 112], 60, [124, 160], { upper: 108, head: 25 }),
    },
  },
};
