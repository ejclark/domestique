/**
 * EZ-bar bent-over row: hinge forward with soft knees and a flat back, the
 * bar hanging under the shoulders over mid-foot; row it to the belly.
 * Cards start at the top of the row, so the rep reads down (lower, 2 s)
 * then up (row, 1 s). Move file format: docs/strength-moves.md. Cues are
 * standard coaching cues, not trial results.
 */
import { leg, arm, blend, add, ezEnd, ezFront, arrow, ghost } from '../figure.js';
import { paint } from '../figure-pulls.js';

const FEET = { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) };
const bent = (wrist, more = {}) => ({ hip: [68, 110], lean: 60, head: -14, legs: FEET, arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, 0]), 1) }, ...more });

const top = bent([100, 112]);
const hang = bent([110, 139.5]);

export default {
  id: 'ez-row',
  short: 'Bent-over row',
  muscles: [], // painted through hold (figure-pulls.js): back
  paint: ['back'],
  tempo: { down: 2, up: 1 },
  setup: 'Lift the bar to your thighs, palms down on the outer angles. Soft knees; push the hips back until your chest is over the bar.',
  depth: 'arms long, bar below the knees and over mid-foot, back still flat',
  up: 'pull the bar to your belly, elbows back past your sides. Keep the chest low.',
  finish: 'Stand up with the bar on your thighs, then bend the knees and set it down with a flat back.',
  mistake: { fault: 'Torso swings up to lift it', fix: 'hold the lean, lighter bar', parts: ['hips'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j, card) => ({ near: [...paint(j, card, ['back']), ...ezEnd(add(j.near.wrist, [1, 1]))], far: [] }),
  cards: {
    setup: {
      pose: hang,
      cues: [{ word: 'Flat back', part: 'back', at: [8, 128] }, { word: 'Knees\nsoft', part: 'knee', at: [140, 128] }],
      extra: () => [
        { k: 'rect', x: 6, y: 34, w: 72, h: 50, rx: 6, c: 'panel', stroke: 'rule', sw: 1 },
        ...ezFront(42, 60, 62),
        { k: 'text', at: [42, 44], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 },
        { k: 'text', at: [42, 80], s: 'palms down', size: 9, c: 'cyan', anchor: 'middle', weight: 800 },
      ],
    },
    start: {
      pose: top,
      say: 'Row the bar to your belly first. Then lower over 2 s until your arms are long.',
      cues: [{ word: 'Elbows\nback', part: 'elbow', at: [8, 56] }, { word: 'Chest\nstays low', part: 'chest', at: [140, 112] }],
      arrows: [{ a: [176, 46], b: [176, 94], label: 'down\n2 s', at: [162, 60], anchor: 'end' }],
    },
    bottom: {
      pose: hang,
      depthAt: { x0: 88, x1: 134, y: 158 },
      cues: [
        { word: 'Back still\nflat', part: 'back', at: [8, 56] },
        { word: 'Bar over\nmid-foot', part: 'hands', at: [140, 112] },
        { word: 'Knees\nsoft', part: 'knee', at: [148, 160] },
      ],
    },
    up: {
      pose: blend(top, hang, 0.45),
      ghost: 'bottom',
      cues: [{ word: 'Pull to\nyour belly', part: 'hands', at: [140, 106] }, { word: 'Hips stay\nback', part: 'hips', at: [8, 140] }],
      arrows: [{ a: [176, 96], b: [176, 48], label: 'up\n1 s', at: [162, 68], anchor: 'end' }],
    },
    mistake: {
      // the hips snap forward and the chest rises to swing the bar; ghost: the lean to hold
      pose: { hip: [82, 106], lean: 24, head: -2, legs: FEET, arms: { near: arm([104, 112], 1), far: arm([101, 112], 1) } },
      behind: () => ghost([{ k: 'cap', a: [68, 110], b: add([68, 110], [41.6, -24]), w: 25, c: 'ghost' }]),
      extra: () => [...arrow([140, 92], [140, 52], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};
