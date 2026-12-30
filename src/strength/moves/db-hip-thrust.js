/**
 * Dumbbell hip thrust: the beginner's first hip thrust (the EZ-bar one is
 * the harder step after it). The same thrust as the EZ-bar one (poses,
 * bench against the wall and rep cards shared from ez-hip-thrust.js), one
 * dumbbell lying across the hip crease on a folded towel, a hand on each
 * end. Getting in and out is drawn: from the floor beside you onto the
 * thighs while sitting, rolled up to the hips, then the shoulder blades go
 * onto the bench edge; at the end it rolls back down onto the thighs.
 * The hands hold it by its ends (the plates), so the dial is shake-tested
 * first. Move file format: docs/strength-moves.md. Cues are standard
 * coaching cues, not trial results (no source in sources.js covers form).
 */
import { add, dumbbell } from '../figure.js';
import { ghostPose, towel, cloth, kitNote } from '../figure-legs.js';
import { dbEnd } from '../figure-pulls.js'; // six-sided, as on every other lift: a round one reads as a plate
import { thrust, onHips, ends, repCards, benchKit, ARCHED, standing, benchAbove } from './ez-hip-thrust.js';

const { top, low } = ends(16); // hands on the dumbbell's end plates
const cardsOf = repCards({ top, low });
// sitting on the floor, back to the bench, the dumbbell on the thighs just behind the knees
const ON_THIGHS = [90, 135];
const sitting = (hands) => thrust(Object.assign([62, 168], { thighs: true }), -10, hands, { head: 5 });
/** A dumbbell end ghosted on the floor beside the hip: where it starts (and ends). */
const onFloor = (at) => dbEnd(at, { r: 11 }).map((p) => ({ ...p, c: p.c === 'panel' ? 'panel' : 'ghost', stroke: p.stroke ? 'ghost' : undefined }));
const FLOOR_SPOT = [100, 171];

// set-up step 1: standing by the bench once it is against the wall
const byBench = standing(92);
// step 2: the dumbbell held level in front of the hips, shaken to test the dial
const SHAKE = [128, 88];
const shaking = standing(92, SHAKE);
// step 3: sitting on the floor, back to the bench, a hand on the dumbbell beside you
const BESIDE = [96, 171];
const sitFloor = thrust([62, 168], -10, [90, 161], { head: 5 });
// step 4: a folded towel on the hip crease, the dumbbell rolled onto it, hands on its ends
const LAP = [75, 143];
const sitLap = thrust([62, 168], -10, LAP, { head: 5 });
/** The towel folded on the thigh's top by the hip crease, under the dumbbell in the lap. */
const lapTowel = () => cloth([77, 154.5], [-0.946, 0.326], [-0.326, -0.946]);
/** Two short cyan shake marks either side of the dumbbell (step 2). */
const shakeMarks = (at) => [...[0, 5].map((o) => ({ k: 'line', pts: [[at[0] + 23 + o, at[1] - 7], [at[0] + 23 + o, at[1] + 7]], w: 1.8, c: 'cyan' })),
  { k: 'text', at: [at[0], at[1] - 16], s: 'shake', size: 10, c: 'cyan', anchor: 'middle', weight: 800 }];

export default {
  id: 'db-hip-thrust',
  short: 'Hip thrust',
  starts: 'bottom',
  muscles: ['glutes', 'hamstrings'],
  tempo: { down: 2, up: 1 },
  depth: 'knees, hips and shoulders in one line, no higher. Chin tucked, eyes forward',
  up: 'drive through your heels until knees, hips and shoulders line up, no higher. Ribs down, tailbone tucked.',
  mistake: { fault: 'Low back arches', fix: 'ribs down; stop flat like a table', parts: ['back'] },
  supports: [],
  sources: [],
  kit: () => benchKit(), // every Set up step is its own full-size card: each names the wall
  hold: (j, card) => ({
    near: j.hip.thighs
      ? [...(card === 'setup' ? [] : onFloor(FLOOR_SPOT)), ...dbEnd(ON_THIGHS, { r: 11 })]
      : [...towel(j), ...dbEnd(onHips(j, 17), { r: 11 })],
    far: [],
  }),
  cards: {
    // the dumbbell goes on (onto a towel on the hips) while sitting, then the back goes onto the edge
    // fix list r7: in order, one step a card (1 bench to the wall, 2 shake-test, 3 sit, 4 towel and
    // dumbbell onto the hips, 5 the pad edge under the shoulder blades)
    setup: {
      pose: low,
      frames: [
        { pose: byBench, still: true, say: 'Bench flat (0°), long side against a wall', hold: () => ({ near: [], far: [] }), extra: () => benchAbove(120, 36) },
        { pose: shaking, still: true, say: 'Shake-test the dial: plates must not move', hold: (j) => ({ near: dumbbell(add(j.near.wrist, [0, 3])), far: [] }), extra: () => shakeMarks(add(SHAKE, [0, 3])) },
        { pose: sitFloor, say: 'Sit, back to the bench, dumbbell beside you', hold: () => ({ near: dbEnd(BESIDE, { r: 11, faint: true }), far: [] }) },
        { pose: sitLap, say: 'Folded towel on your hips, roll it on', hold: () => ({ near: [...lapTowel(), ...dbEnd(LAP, { r: 11 })], far: [] }), behind: () => onFloor(FLOOR_SPOT), extra: () => kitNote([110, 104], ['folded', 'towel'], [93, 148]) },
        { pose: low, say: 'Pad edge just under your shoulder blades' },
      ],
    },
    ...cardsOf,
    start: {
      ...cardsOf.start,
    },
    finish: {
      pose: sitting(add(ON_THIGHS, [-9, 3])),
      title: 'Set it down',
    },
    mistake: {
      behind: () => ghostPose(top), // the flat top behind the fault
      pose: ARCHED,
    },
  },
};
