/**
 * Dumbbell hip thrust: the same thrust as the EZ-bar one (poses, bench
 * against the wall and rep cards shared from ez-hip-thrust.js), one
 * dumbbell held across the hip crease with both hands; easier to set up
 * than the bar with small plates. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues, not trial
 * results (no source in sources.js covers form).
 */
import { leg } from '../figure.js';
import { dbEnd, ghostPose, towel } from '../figure-legs.js';
import { thrust, onHips, top, low, sit, repCards, benchKit } from './ez-hip-thrust.js';

export default {
  id: 'db-hip-thrust',
  short: 'Hip thrust',
  starts: 'bottom',
  muscles: ['glutes', 'hamstrings'],
  tempo: { down: 2, up: 1 },
  setup: 'Bench long side against a wall. Sit, back to it. Lay one dumbbell across your hips on a folded towel, a hand on each end.',
  depth: 'knees, hips and shoulders in one line, no higher',
  up: 'drive through your heels until knees, hips and shoulders line up, no higher. Ribs down, tailbone tucked.',
  down: 'lower your hips until they are just above the floor, upper back still on the bench.',
  mistake: { fault: 'Feet too far out', fix: 'feet closer, shins upright on top', parts: ['shin'] },
  supports: [],
  sources: [],
  kit: benchKit,
  hold: (j) => ({ near: [...towel(j), ...dbEnd(onHips(j, 17), { r: 11 })], far: [] }),
  cards: {
    // the dumbbell goes on (on a towel) while sitting, then the back goes onto the edge
    setup: {
      pose: low,
      frames: [
        { pose: sit, say: 'Sit, dumbbell on a towel on hips' },
        { pose: low, say: 'Shoulder blades on the bench edge' },
      ],
    },
    ...repCards,
    mistake: {
      behind: () => ghostPose(top), // the flat, shins-upright top behind the fault
      // feet a long way out: the knees open up and the hamstrings take over
      pose: thrust([88, 136], -90, [88, 125], { legs: { near: leg([154, 177], 0, -1), far: leg([150, 177], 0, -1) } }),
    },
  },
};
