/**
 * EZ-bar bent-over row, the later row (after the one-arm and
 * chest-supported rows feel solid): hinge forward with soft knees and a
 * flat back, the bar hanging around the knees over mid-foot; row it to the
 * belly. Getting in and out (fix list r4): the bar waits across the end of
 * the REP bench's pad; the Set up card bends the knees to take it, bar
 * close, with the clips drawn in a front view; Put it back reverses it. The rep starts with the arms long (starts: 'bottom'): row
 * (1 s), then lower (2 s). Small plates: the start load. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results.
 */
import { leg, arm, blend, add, arrow, ghost } from '../figure.js';
import { paint, ezEndSmall, ezClipsPanel, ezPick, padEnd } from '../figure-pulls.js';

const FEET = { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) };
const bent = (wrist, more = {}) => ({ hip: [70, 108], lean: 46, head: -8, legs: FEET, arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, 0]), 1) }, ...more });

const top = bent([96.3, 101.5]); // bar at the belly button, elbows past the sides
const hang = bent([111, 127]); // arms long, bar hanging around the knees over mid-foot, chest about 45°
// set up: the bar waits across the end of the bench pad at knee height; the KNEES bend (chest up, back flat) to reach it
const pickup = ezPick();
const bar = (j) => ezEndSmall(add(j.near.wrist, [1, 1]));

export default {
  id: 'ez-row',
  short: 'Bent-over row',
  starts: 'bottom',
  muscles: [], // painted through hold (figure-pulls.js): back
  paint: ['back'],
  tempo: { down: 2, up: 1 },
  depth: 'bar to your belly button, elbows past your sides, chest still at 45°',
  up: 'pull the bar to your belly button, elbows back past your sides. Shoulders down, no shrug.',
  mistake: { fault: 'Torso swings up to lift it', fix: 'hold the lean, or one pair lighter', parts: ['hips'] },
  supports: [],
  sources: [],
  kit: (j, card) => (card === 'setup' || card === 'finish' ? padEnd() : []),
  hold: (j, card) => ({ near: [...paint(j, card, ['back']), ...bar(j)], far: [] }),
  cards: {
    setup: {
      pose: pickup, // taking the bar off the pad end: the knees bend, the bar stays close
      extra: () => ezClipsPanel(4, 34, 'palms down'),
    },
    start: {
      pose: hang,
    },
    top: {
      pose: top,
      verb: 'row',
      ghost: 'start',
      depthAt: { x0: 74, x1: 110, y: 100 },
    },
    down: {
      pose: blend(top, hang, 0.5),
      verb: 'lower',
      ghost: 'top',
    },
    finish: {
      pose: pickup,
      title: 'Put it back',
    },
    mistake: {
      // the hips snap forward and the chest rises to swing the bar; ghost: the lean to hold
      pose: { hip: [82, 106], lean: 24, head: -2, legs: FEET, arms: { near: arm([104, 112], 1), far: arm([101, 112], 1) } },
      behind: () => ghost([{ k: 'cap', a: [68, 110], b: add([70, 108], [34.5, -33.3]), w: 25, c: 'ghost' }]),
      extra: () => [...arrow([140, 92], [140, 52], { c: 'amber', w: 3, dash: [4, 3] })],
    },
  },
};
