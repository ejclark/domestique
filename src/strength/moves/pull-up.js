/**
 * Pull-up: palms away, hands about shoulder width, from long arms with the shoulders set to the chin over the bar, and slowly back.
 * The rep starts low (starts: 'bottom'). Move file format: docs/strength-moves.md; the bar and the hang: ../hang.js.
 */
import { blend, arrow, leg } from '../figure.js';
import { paint } from '../figure-pulls.js';
import { SMALL, bar, barEnd, frame, hang, LONG, OVER, CHAIR, chair, LEVEL } from '../hang.js';

/** Up on a chair: feet on it, knees bent, hands on the bar. */
const stood = { ...LONG, hip: [97, 116], lean: 0, legs: { near: leg([97, CHAIR.y - 5], 0, -1), far: leg([93, CHAIR.y - 5], 0, -1) } };

/** The two bar lifts are one drawing; what differs is the way the palms face. */
export const onBar = (id, short, grip) => ({
  id,
  short,
  starts: 'bottom',
  muscles: [], // painted through hold (figure-pulls.js): back
  paint: ['back'],
  tempo: { down: 2, up: 1 },
  scale: SMALL,
  grip,
  depth: 'chin over the bar, chest close to it',
  up: 'pull your elbows down to your ribs until your chin is over the bar.',
  mistake: { fault: 'Swinging up with the legs', fix: 'knees still; tired? lower slowly instead', parts: ['hips'] },
  supports: [CHAIR],
  hangs: true, // his hands hold him up: no foot has to stand on anything
  sources: ['bar-maker'],
  kit: (j, card) => [...frame(), ...(String(card).startsWith('setup') ? chair() : [])],
  hold: (j, card) => ({ near: [...paint(j, card, ['back']), ...bar()], far: bar(), over: barEnd() }),
  cards: {
    setup: { pose: stood, loop: false },
    start: { pose: LONG },
    top: { pose: OVER, verb: 'pull', ghost: 'start', depthAt: LEVEL },
    down: { pose: blend(OVER, LONG, 0.5), verb: 'lower', ghost: 'top' },
    mistake: {
      // the knees kick forward and the hips swing under the bar
      pose: hang([113, 93], -22, { knees: 24, head: -6 }),
      extra: () => [...arrow([82, 150], [122, 138], { c: 'amber', w: 3, dash: [4, 3], bow: 6 })],
    },
  },
});

export default onBar('pull-up', 'Pull-up', 'Both hands over the bar, palms away from you.');
