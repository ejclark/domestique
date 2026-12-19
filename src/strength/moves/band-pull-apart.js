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
import { topView } from '../figure-pulls.js';

const FEET = { near: leg([113, 175.5], 20, -1), far: leg([87, 175.5], 160, 1) };
const stand = (near, more = {}) => ({ hip: [100, 97], lean: 0, head: 0, legs: FEET,
  arms: { near: arm(near, 0), far: arm([200 - near[0], near[1]], 0) }, ...more });

const ahead = stand([134, 66]); // straight arms in front, opened a little: hands a bit wider than the shoulders
const tee = stand([166, 58]); // a T: the band across the chest
const half = stand([154, 62]); // on the way back in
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
  setup: 'Feet hip-width. Lighter band in both hands, palms down, a bit wider than your shoulders. Arms straight at chest height.',
  depth: 'arms out in a T, the band touching your chest',
  up: 'pull the band apart, arms straight, until it touches your chest. Squeeze your shoulder blades together.',
  down: 'let your arms come back in front, slowly, the band still a little tight.',
  mistake: { fault: 'Shoulders shrug up', fix: 'shoulders down, lighter band', parts: ['shoulder'] },
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: bandLine(j), far: [] }),
  cards: {
    setup: {
      view: 'front',
      pose: ahead,
      cues: [
        { word: 'Palms\ndown', part: 'hands', side: 'far', at: [8, 86] },
        { word: 'Hands a bit\nwider', part: 'hands', at: [128, 96] },
        { word: 'Feet\nhip-width', part: 'foot', at: [128, 152] },
      ],
    },
    start: {
      view: 'front',
      pose: ahead,
      say: 'Arms straight in front at chest height, band a little tight. Shoulders down, away from your ears.',
      cues: [
        { word: 'Arms\nstraight', part: 'hands', side: 'far', at: [8, 86] },
        { word: 'Shoulders\ndown', part: 'shoulder', side: 'far', at: [8, 130] },
      ],
      extra: () => topView(130, 96, 64, 76, 20, { band: true }),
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
        { word: 'Shoulder blades\ntogether', part: 'shoulder', side: 'far', at: [8, 132] },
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
        { word: 'Arms stay\nstraight', part: 'elbow', side: 'far', at: [8, 92] },
      ],
      arrows: [{ a: [176, 112], b: [136, 112], label: 'back in 2 s', at: [194, 134], anchor: 'end' }],
    },
    mistake: {
      view: 'front',
      // shoulders hike to the ears: the head sinks between them
      pose: stand([164, 52], { head: 62 }),
      // ghost: where the head sits with the shoulders down; amber: the shoulders hike up
      behind: () => ghost([{ k: 'circle', at: [100, 34], r: 10.5, c: 'ghost' }]),
      extra: (j) => [-1, 1].flatMap((s) => arrow(add(j.shoulder, [s * 15, -6]), add(j.shoulder, [s * 15, -26]), { c: 'amber', w: 3 })),
    },
  },
};
