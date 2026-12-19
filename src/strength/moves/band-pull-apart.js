/**
 * Band pull-apart, seen from the front (the arms open out to the sides,
 * which a side view can't show): arms straight in front at chest height,
 * the band between the hands; pull it apart until it touches the chest,
 * arms in a T. The rep starts with the arms in front (starts: 'bottom'),
 * so the cards read Start, Pulled apart, Back in. Arms stay straight the
 * whole rep (bend 0: from the front a straight arm swinging round
 * foreshortens). Move file format: docs/strength-moves.md. Cues are
 * standard coaching cues, not trial results.
 */
import { leg, arm, add, arrow, ghost } from '../figure.js';
import { miniSide } from '../figure-pulls.js';

const FEET = { near: leg([113, 175.5], 20, -1), far: leg([87, 175.5], 160, 1) };
const stand = (near, more = {}) => ({ hip: [100, 97], lean: 0, head: 0, legs: FEET,
  arms: { near: arm(near, 0), far: arm([200 - near[0], near[1]], 0) }, ...more });

const ahead = stand([119, 64]); // straight arms in front at chest height, pointing at you: hands a bit wider than the shoulders
const tee = stand([166, 60]); // arms out wide, hands at chest height: the band across the chest, under the shoulders
const half = stand([150, 62]); // on the way back in
/** Seen from the side (set up, and the start's inset): stacked (ankle, hip, shoulder, ear in one line), arms straight forward at chest height. */
const side = { hip: [92, 98], lean: 0, head: 0, legs: { near: leg([93, 177], 0, -1), far: leg([90, 177], 0, -1) }, arms: { near: arm([146, 62], 1), far: arm([144, 61], 1) } };
/** The band, in front of the chest and under the fists (a hold, so the loop draws it too). */
const bandLine = (j) => {
  const pts = [add(j.far.wrist, [2, 0]), add(j.near.wrist, [-2, 0])];
  return [{ k: 'line', pts, w: 7, c: 'bg' }, { k: 'line', pts, w: 3.5, c: 'kit' }]; // a navy edge parts it from the chest
};

export default {
  id: 'band-pull-apart',
  short: 'Pull-apart',
  starts: 'bottom',
  muscles: ['rear-delts'],
  tempo: { down: 2, up: 1 },
  setup: 'Lighter band, hands a bit wider than your shoulders, palms down. Stand tall, ribs down. Too hard? Widen your grip.',
  depth: 'arms out in a T, the band touching your chest',
  up: 'pull the band apart, arms long, elbows soft, until it touches your chest. Squeeze your shoulder blades.',
  down: 'let your arms come back in front, slowly, the band still a little tight.',
  mistake: { fault: 'Shoulders shrug up', fix: 'shoulders down; still shrugging? widen grip', parts: ['shoulder'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: bandLine(j), far: [] }),
  cards: {
    setup: {
      // from the side: straight arms at chest height show plainly (a front view hides them)
      pose: side,
      cues: [
        { word: 'Arms straight,\nchest height', part: 'hands', at: [112, 84] },
        { word: 'Ribs down', part: 'chest', at: [8, 100] },
        { word: 'Stand\nstacked', part: 'hips', at: [8, 140] },
      ],
    },
    start: {
      view: 'front',
      pose: ahead,
      say: 'Arms straight in front at chest height, band a little tight. Shoulders down. Pick a band that leaves 2-3 reps in the tank.',
      cues: [
        { word: 'Arms\nstraight', part: 'hands', side: 'far', at: [8, 86] },
        { word: 'Shoulders\ndown', part: 'shoulder', side: 'far', at: [8, 130] },
      ],
      extra: () => miniSide(side, 128, 96, 68, 82, { label: 'from the side', src: [60, 30, 170, 182] }),
    },
    top: {
      view: 'front',
      pose: tee,
      title: 'Pulled apart',
      verb: 'pull apart',
      ghost: 'start',
      depthAt: { x0: 22, x1: 178, y: 58 },
      cues: [
        { word: 'Band to\nyour chest', part: 'chest', at: [118, 132] },
        { word: 'Elbows\nsoft', part: 'elbow', side: 'far', at: [8, 132] },
        { word: 'Shoulders\ndown', part: 'shoulder', side: 'far', at: [8, 166] },
      ],
      arrows: [
        { a: [128, 90], b: [172, 90], label: 'apart 1 s', at: [150, 112], anchor: 'middle' },
        { a: [72, 90], b: [28, 90], label: '', at: [50, 112] },
      ],
    },
    down: {
      view: 'front',
      pose: half,
      title: 'Back in',
      verb: 'bring back',
      ghost: 'top',
      cues: [
        { word: 'Slow, band\nstays tight', part: 'hands', at: [116, 150] },
        { word: 'Arms long,\nelbows soft', part: 'elbow', side: 'far', at: [8, 92] },
      ],
      arrows: [{ a: [176, 112], b: [136, 112], label: 'back in 2 s', at: [194, 134], anchor: 'end' }],
    },
    mistake: {
      view: 'front',
      // shoulders hike to the ears: the head sinks between them
      pose: stand([164, 56], { head: 62 }),
      // ghost: where the head sits with the shoulders down; amber: the shoulders hike up
      behind: () => ghost([{ k: 'circle', at: [100, 34], r: 10.5, c: 'ghost' }]),
      extra: (j) => [-1, 1].flatMap((s) => arrow(add(j.shoulder, [s * 15, -6]), add(j.shoulder, [s * 15, -26]), { c: 'amber', w: 3 })),
    },
  },
};
