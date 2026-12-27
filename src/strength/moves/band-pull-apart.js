/**
 * Band pull-apart, seen from the front (the arms open out to the sides,
 * which a side view can't show): arms straight in front at chest height,
 * the band between the hands; pull it apart until it touches the chest,
 * arms in a T. The rep starts with the arms in front (starts: 'bottom'),
 * so the cards read Start, Pulled apart, Back in. Arms stay straight the
 * whole rep (bend 0: from the front a straight arm swinging round
 * foreshortens). Peloton bands are long tubes with a handle at each end
 * (fix list r4): the hands grip the TUBE about shoulder-width and the
 * handles hang outside them; the Set up card shows that grip big, from the
 * front with the arms down, and the Finish card lowers the arms the same
 * way. Move file format: docs/strength-moves.md. Cues are standard
 * coaching cues, not trial results.
 */
import { leg, arm, add, arrow, ghost } from '../figure.js';
import { miniSide } from '../figure-pulls.js';

const FEET = { near: leg([113, 175.5], 20, -1), far: leg([87, 175.5], 160, 1) };
const stand = (near, more = {}) => ({ hip: [100, 97], lean: 0, head: 0, legs: FEET,
  arms: { near: arm(near, 0), far: arm([200 - near[0], near[1]], 0) }, ...more });

const ahead = stand([119, 64]); // straight arms in front at chest height, pointing at you: hands a bit wider than the shoulders
const tee = stand([166, 60]); // arms out wide, hands at chest height: the band across the chest, under the shoulders
const half = stand([150, 62]); // on the way back in
/** Arms down in front, hands on the tube about shoulder-width: how to hold it before raising it, and how to finish. */
const down = { hip: [100, 97], lean: 0, head: 0, legs: FEET, arms: { near: arm([117, 108], 0), far: arm([83, 108], 0) } };
/** Seen from the side (set up, and the start's inset): stacked (ankle, hip, shoulder, ear in one line), arms straight forward at chest height. */
const side = { hip: [92, 98], lean: 0, head: 0, legs: { near: leg([93, 177], 0, -1), far: leg([90, 177], 0, -1) }, arms: { near: arm([146, 62], 1), far: arm([144, 61], 1) } };
/**
 * The band, in front of the chest and under the fists (a hold, so the loop
 * draws it too), and beyond each fist the rest of the tube hanging to its
 * handle: the hands hold the tube, not the handles. Front view only.
 */
const bandLine = (j, front = true) => {
  const pts = [add(j.far.wrist, [2, 0]), add(j.near.wrist, [-2, 0])];
  const out = [{ k: 'line', pts, w: 7, c: 'bg' }, { k: 'line', pts, w: 3.5, c: 'kit' }]; // a navy edge parts it from the chest
  if (!front) return out;
  for (const [w, s] of [[j.near.wrist, 1], [j.far.wrist, -1]]) {
    const end = add(w, [s * 5, 16]);
    // the loose ends, dim and thin: they do nothing here, and drawn bright they read as weights hanging from the hands
    out.push({ k: 'line', pts: [w, add(w, [s * 5, 8]), end], w: 2, c: 'far' });
    out.push({ k: 'cap', a: add(end, [-5, 1]), b: add(end, [5, 1]), w: 3.5, c: 'far' }); // the handle
  }
  return out;
};

export default {
  id: 'band-pull-apart',
  short: 'Pull-apart',
  starts: 'bottom',
  muscles: ['rear-delts'],
  tempo: { down: 2, up: 1 },
  // r7: one claim on every card: "arms almost straight, elbows soft" (it said straight arms here, elbows soft there)
  setup: 'Check the tube for nicks by the handles. Grip the tube, not the handles, hands shoulder-width. Arms almost straight, elbows soft.',
  depth: 'arms out in a T, the band touching your chest',
  up: 'until the band comes to your chest, arms almost straight, elbows soft; squeeze your back.',
  down: 'let your arms come back in front, slowly, the band still a little tight. Stand tall, ribs down.',
  finish: 'After the last rep, bring your hands back in front and lower your arms slowly. Let the band hang, then put it down.',
  mistake: { fault: 'Shoulders shrug up', fix: 'shoulders down; still shrugging? hands wider', parts: ['shoulder'] },
  tooHeavy: 'the shoulders shrug or the elbows bend more than a little: hands wider on the tube.',
  supports: [],
  sources: [],
  kit: () => [],
  hold: (j) => ({ near: bandLine(j, j.view === 'front'), far: [] }),
  cards: {
    setup: {
      // from the front, arms down: the grip on the tube shows big (fix list r4)
      view: 'front',
      pose: down,
      cues: [
        { word: 'Grip the\ntube', part: 'hands', at: [134, 84] },
        { word: 'Handles\nhang', part: 'hands', side: 'far', at: [8, 134] },
        { word: 'Stand tall,\nribs down', part: 'chest', side: 'far', at: [8, 50] },
      ],
    },
    start: {
      view: 'front',
      pose: ahead,
      say: 'Arms almost straight at chest height. Can\'t reach your chest? Hands wider. Stop while you could still do 2-3 more good reps.',
      cues: [
        { word: 'Arms almost\nstraight,\nelbows soft', part: 'elbow', side: 'far', at: [8, 80] },
        { word: 'Shoulders\ndown', part: 'shoulder', side: 'far', at: [8, 130] },
      ],
      extra: () => miniSide(side, 132, 64, 66, 114, { label: 'from the side', src: [60, 30, 170, 182] }),
    },
    top: {
      view: 'front',
      pose: tee,
      title: 'Pulled apart',
      verb: 'pull apart',
      ghost: 'start',
      depthAt: { x0: 22, x1: 178, y: 58 },
      cues: [
        { word: 'Band to\nyour chest', part: 'chest', at: [118, 136] },
        { word: 'Arms almost\nstraight,\nelbows soft', part: 'elbow', side: 'far', at: [8, 124] }, // r7: shoulders down lives on Start and Don't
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
        { word: 'Arms almost\nstraight,\nelbows soft', part: 'elbow', side: 'far', at: [8, 88] },
      ],
      arrows: [{ a: [176, 112], b: [136, 112], label: 'back in 2 s', at: [194, 134], anchor: 'end' }],
    },
    finish: {
      view: 'front',
      pose: down,
      title: 'Arms down',
      cues: [
        { word: 'Lower\nslowly', part: 'hands', at: [134, 84] },
        { word: 'Band\nhangs', part: 'hands', side: 'far', at: [8, 134] },
      ],
      arrows: [{ a: [160, 112], b: [160, 150], label: '', at: [160, 112] }],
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
