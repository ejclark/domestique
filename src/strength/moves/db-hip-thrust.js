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
import { leg, add, bench } from '../figure.js';
import { dbEnd, ghostPose, towel, wall } from '../figure-legs.js';
import { thrust, onHips, top, low, repCards, benchKit, BENCH } from './ez-hip-thrust.js';

// sitting on the floor, back to the bench, the dumbbell on the thighs just behind the knees
const ON_THIGHS = [90, 135];
const sitting = (hands) => thrust(Object.assign([62, 168], { thighs: true }), -10, hands, { head: 5 });
// set-up step 1: lifted from the floor onto the thighs, about to roll up onto the towel on the hips
const sitThighs = sitting(add(ON_THIGHS, [-9, 3]));
/** A dumbbell end ghosted on the floor beside the hip: where it starts (and ends). */
const onFloor = (at) => dbEnd(at, { r: 11 }).map((p) => ({ ...p, c: p.c === 'panel' ? 'panel' : 'ghost', stroke: p.stroke ? 'ghost' : undefined }));
const FLOOR_SPOT = [100, 171];

export default {
  id: 'db-hip-thrust',
  short: 'Hip thrust',
  starts: 'bottom',
  muscles: ['glutes', 'hamstrings'],
  tempo: { down: 2, up: 1 },
  setup: 'Back pad flat (0°), long side against a wall. Shake-test the dial: plates must not move. Dumbbell on the floor beside you.',
  depth: 'knees, hips and shoulders in one line, no higher',
  up: 'drive through your heels until knees, hips and shoulders line up, no higher. Ribs down, tailbone tucked.',
  down: 'lower your hips until they are just above the floor, upper back still on the bench.',
  finish: 'Stop while you could still do 2-3 more good reps. Hips to the floor, roll it down onto your thighs, sit up, set it beside you.',
  tooHeavy: 'your low back arches or you can\'t reach a straight line: 2.5 lb lighter. Put it back in its cradle and turn the dial.',
  mistake: { fault: 'Feet too far out', fix: 'feet closer, shins upright on top', parts: ['shin'] },
  supports: [],
  sources: [],
  // the small set-up frames name the wall once (frame 1), so the label doesn't sit on the arrow between them
  kit: (j, card) => (card === 'setup' && !j.hip.thighs ? [...wall({ label: '' }), ...bench(BENCH)] : benchKit()),
  hold: (j, card) => ({
    near: j.hip.thighs
      ? [...(card === 'setup' ? [] : onFloor(FLOOR_SPOT)), ...dbEnd(ON_THIGHS, { r: 11 })]
      : [...towel(j), ...dbEnd(onHips(j, 17), { r: 11 })],
    far: [],
  }),
  cards: {
    // the dumbbell goes on (onto a towel on the hips) while sitting, then the back goes onto the edge
    setup: {
      pose: low,
      frames: [
        { pose: sitThighs, say: 'Sit, lift it to thighs, roll to towel', arrows: [{ a: [108, 128], b: [104, 158], bow: 0 }] },
        { pose: low, say: 'Shoulder blades on the bench edge' },
      ],
    },
    ...repCards,
    start: {
      ...repCards.start,
      say: 'Pad edge just under your shoulder blades, a hand on each end, a folded towel under it. Feet hip-width.',
      cues: [...repCards.start.cues, { word: 'A hand on\neach end', part: 'hands', at: [96, 104] }],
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
