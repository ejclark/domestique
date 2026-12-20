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
import { leg, arm, add, joints, dumbbell } from '../figure.js';
import { dbEnd, ghostPose, towel, kitNote } from '../figure-legs.js';
import { thrust, onHips, top, low, repCards, benchKit, BENCH } from './ez-hip-thrust.js';

// sitting on the floor, back to the bench, the dumbbell on the thighs just behind the knees
const ON_THIGHS = [90, 135];
const sitting = (hands) => thrust(Object.assign([62, 168], { thighs: true }), -10, hands, { head: 5 });
// set-up step 1: lifted from the floor onto the thighs, about to roll up onto the towel on the hips
const sitThighs = sitting(add(ON_THIGHS, [-9, 3]));
/** A dumbbell end ghosted on the floor beside the hip: where it starts (and ends). */
const onFloor = (at) => dbEnd(at, { r: 11 }).map((p) => ({ ...p, c: p.c === 'panel' ? 'panel' : 'ghost', stroke: p.stroke ? 'ghost' : undefined }));
const FLOOR_SPOT = [100, 171];

/** Standing beside the bench (hip x hx), hands as given (null: hanging at the sides). */
const standing = (hx, hands = null) => {
  const p = { hip: [hx, 99], lean: 1, head: 0, legs: { near: leg([hx + 4, 177], 0, -1), far: leg([hx - 2, 177], 0, -1) } };
  const sh = joints({ ...p, arms: { near: arm([hx, 120], -1), far: arm([hx, 120], -1) } }).shoulder;
  const w = hands ?? add(sh, [1, 54.4]);
  return { ...p, arms: { near: arm(w, -1), far: arm(add(w, [-3, -1]), -1) } };
};
// set-up step 1: standing by the bench once it is against the wall
const byBench = standing(92);
// step 2: the dumbbell held level in front of the hips, shaken to test the dial
const SHAKE = [128, 88];
const shaking = standing(92, SHAKE);
// step 3: sitting on the floor, back to the bench, hands on the floor, the dumbbell beside you
const sitFloor = thrust([62, 168], -10, [76, 165], { head: 5 });
// step 4: a folded towel on the hip crease, the dumbbell rolled onto it, hands on its ends
const LAP = [75, 143];
const sitLap = thrust([62, 168], -10, LAP, { head: 5 });
/** The towel folded on the thigh's top by the hip crease, under the dumbbell in the lap. */
const lapTowel = () => [{ k: 'poly', pts: [[60, 157], [92, 146], [94, 152], [62, 163]], c: 'panel', stroke: 'kit', sw: 1.8 }];
/** The bench against the wall, seen from above (top-left x, y): its long side touches the wall. */
const benchAbove = (x, y) => {
  const P = [{ k: 'rect', x, y, w: 74, h: 66, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  P.push({ k: 'text', at: [x + 37, y + 11], s: 'from above', size: 8.5, c: 'text', anchor: 'middle', weight: 800 });
  P.push({ k: 'rect', x: x + 6, y: y + 16, w: 62, h: 4, rx: 1, c: 'panel', stroke: 'rule', sw: 1.2 });
  P.push({ k: 'text', at: [x + 37, y + 28], s: 'wall', size: 8, c: 'sub', anchor: 'middle', weight: 800 });
  P.push({ k: 'rect', x: x + 10, y: y + 32, w: 54, h: 13, rx: 2, c: 'panel', stroke: 'kit', sw: 1.8 });
  P.push({ k: 'text', at: [x + 37, y + 58], s: 'long side to wall', size: 8, c: 'cyan', anchor: 'middle', weight: 800 });
  return P;
};
/** Two short cyan shake marks either side of the dumbbell (step 2). */
const shakeMarks = (at) => [...[0, 5].map((o) => ({ k: 'line', pts: [[at[0] + 23 + o, at[1] - 7], [at[0] + 23 + o, at[1] + 7]], w: 1.8, c: 'cyan' })),
  { k: 'text', at: [at[0], at[1] - 16], s: 'shake', size: 10, c: 'cyan', anchor: 'middle', weight: 800 }];

export default {
  id: 'db-hip-thrust',
  short: 'Hip thrust',
  starts: 'bottom',
  muscles: ['glutes', 'hamstrings'],
  tempo: { down: 2, up: 1 },
  setup: 'Lean back: pad edge just under your shoulder blades. Hands on the plates at each end, not the dials.',
  depth: 'knees, hips and shoulders in one line, no higher',
  up: 'drive through your heels until knees, hips and shoulders line up, no higher. Ribs down, tailbone tucked.',
  down: 'lower your hips until they are just above the floor, upper back still on the bench.',
  finish: 'Stop while you could still do 2-3 more good reps. Hips to the floor, roll it down onto your thighs, sit up, set it beside you.',
  tooHeavy: 'your low back arches or you can\'t reach a straight line: 2.5 lb lighter. Put it back in its cradle and turn the dial.',
  mistake: { fault: 'Feet too far out', fix: 'feet closer, shins upright on top', parts: ['shin'] },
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
        { pose: byBench, say: 'Bench flat (0°), long side against a wall', hold: () => ({ near: [], far: [] }), extra: () => benchAbove(120, 36) },
        { pose: shaking, say: 'Shake-test the dial: plates must not move', hold: (j) => ({ near: dumbbell(add(j.near.wrist, [0, 3])), far: [] }), extra: () => shakeMarks(add(SHAKE, [0, 3])) },
        { pose: sitFloor, say: 'Sit, back to the bench, dumbbell beside you', hold: () => ({ near: dbEnd(FLOOR_SPOT, { r: 11, faint: true }), far: [] }) },
        { pose: sitLap, say: 'Folded towel on your hips, roll it on', hold: () => ({ near: [...lapTowel(), ...dbEnd(LAP, { r: 11 })], far: [] }), behind: () => onFloor(FLOOR_SPOT), extra: () => kitNote([110, 104], ['folded', 'towel'], [93, 148]), arrows: [{ a: [118, 170], b: [96, 152], bow: 8 }] },
        { pose: low, say: 'Pad edge just under your shoulder blades' },
      ],
    },
    ...repCards,
    start: {
      ...repCards.start,
      say: 'Hips down, towel under the dumbbell, hands on the end plates. Feet hip-width, shins upright at the top.',
      cues: [...repCards.start.cues, { word: 'Hands on\nend plates', part: 'hands', at: [96, 104] }],
    },
    finish: {
      pose: sitting(add(ON_THIGHS, [-9, 3])),
      title: 'Set it down',
      cues: [{ word: 'Hips on the floor', part: 'hips', at: [70, 195] }, { word: 'Roll it onto\nthighs', part: 'hands', at: [112, 84] }],
      arrows: [{ a: [118, 140], b: [118, 166], label: 'then\nfloor', at: [150, 156] }],
    },
    mistake: {
      behind: () => ghostPose(top), // the flat, shins-upright top behind the fault
      // feet a long way out: the knees open up and the hamstrings take over
      pose: thrust([88, 136], -90, [88, 125], { legs: { near: leg([154, 177], 0, -1), far: leg([150, 177], 0, -1) } }),
    },
  },
};
