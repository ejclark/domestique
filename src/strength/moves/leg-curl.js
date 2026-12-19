/**
 * Lying leg curl on the bench's leg attachment: the pad moved to its curl
 * spot and a plate on each peg first, then face down with the kneecaps
 * just off the end of the pad and the knees in line with the lever's
 * pivot, the pad on the backs of the ankles. The rep starts with the legs
 * long (a tiny bend, not locked), curls the heels up as far as the pad
 * allows, and lowers under control. The lower legs hang past the bench on
 * purpose (hangs() lists the feet for the foot check). Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues; prone curls on
 * the plate-loaded pegs are from the maker's page (leg-attachment). How
 * the pad moves to its curl spot isn't on the maker's page, so it is drawn
 * generically.
 */
import { bench, leg, arm, blend, add, sub, mul, unit, lerp2, joints } from '../figure.js';
import { lever, hangs, pivotMark, swingOffInset } from '../figure-legs.js';

const BENCH = { x0: 10, x1: 128, y: 140 }; // the knees sit just past its end
const prone = (near, far, more = {}) => ({ face: -1, hip: [96, 129], lean: -90, upper: -90, head: -4, ...more, legs: { near, far }, arms: { near: arm([26, 152], -1), far: arm([30, 152], -1) } });

// the top: shins about upright over the knees, hips still down
const curled = prone(leg([138, 92], -40, 1), leg([142, 92], -40, 1));
// legs long with a tiny bend (not locked), toes pulled toward the shins
const straight = prone(leg([175, 132], 80, 1), leg([171, 132], 80, 1));
// getting on (and off): face down first, knees just off the pad's end, the lower legs hanging below
// the roller (which stays where the straight legs will meet it); then the heels slide up under it
const heelsOut = { ...prone(leg([150, 170], 75, -1), leg([146, 170], 75, -1)), hip: Object.assign([96, 129], { out: true }) };
// the pad sits on the back of the lower calf, just above the heel (not on the
// Achilles tendon); the lever pivots at the knee
const pad = (n) => { const d = unit(sub(n.ankle, n.knee)); return add(lerp2(n.knee, n.ankle, 0.76), mul([d[1], -d[0]], 9)); };
const pivot = (j) => add(j.near.knee, [0, 3]);
const PIVOT = pivot(joints(straight));
const REST_PAD = pad(joints(straight).near); // the roller where it waits: just above the heels of the straight legs

const cards = {
  setup: {
    pose: straight,
    frames: [
      { pose: heelsOut, say: 'Lie face down, knees off the pad' },
      { pose: straight, say: 'Slide heels under the roller', arrows: [{ a: [160, 172], b: [180, 142], bow: -8 }] },
    ],
  },
  start: {
    pose: straight,
    say: 'Knees in line with the pivot. Hold the front of the pad (or the bench legs), hips and belly pressed into the pad.',
    cues: [{ word: 'Hips stay\ndown', part: 'hips', at: [70, 88] }, { word: 'Legs long,\ntiny bend', part: 'knee', at: [118, 48] }, { word: 'Toes to\nshins', part: 'foot', at: [146, 88] }],
    extra: (j) => pivotMark(pivot(j), 'pivot', [140, 162]),
  },
  top: {
    pose: curled,
    depthAt: { x0: 92, x1: 150, y: 88 },
    cues: [{ word: 'Shins about\nupright', part: 'heel', at: [8, 44] }, { word: 'Hips\npressed down', part: 'hips', at: [20, 100] }],
    arrows: [{ a: [186, 112], b: [150, 62], bow: 16, label: 'up\n1 s', at: [166, 46] }],
  },
  down: {
    pose: blend(curled, straight, 0.45),
    ghost: 'top',
    cues: [{ word: 'Slow,\nunder control', part: 'heel', at: [70, 44] }, { word: 'Hips\ndown', part: 'hips', at: [20, 100] }],
    arrows: [{ a: [160, 56], b: [188, 106], bow: -14, label: 'down\n2 s', at: [194, 132], anchor: 'end' }],
  },
  finish: {
    // the way off is the way on, backwards: heels slide out from under the roller, then the legs
    // swing off the bench's side (seen from above); never climb down past the roller
    pose: heelsOut,
    title: 'Get off',
    cues: [{ word: 'Heels out\nfrom under', part: 'foot', at: [8, 44] }, { word: 'Still\nface down', part: 'hips', at: [8, 82] }],
    arrows: [{ a: [180, 142], b: [162, 168], bow: 8, label: '', at: [0, 0] }],
    extra: () => swingOffInset(100, 34, { w: 96 }),
  },
  mistake: {
    // hips pike up off the pad to swing the heels in
    pose: { ...prone(leg([136, 96], -10, 1), leg([140, 96], -10, 1)), hip: [98, 116], lean: -70, upper: -86 },
  },
};

export default {
  id: 'leg-curl',
  short: 'Leg curl',
  starts: 'bottom',
  muscles: ['hamstrings'],
  tempo: { down: 2, up: 1 },
  setup: 'Pads flat (0°). Roller to its curl spot, just above your heels. Plate on each peg, clips on. Lie face down first.',
  depth: 'heels up until your shins are about upright, hips still down',
  up: 'curl your heels up until your shins are about upright, hips pressed into the pad.',
  down: 'lower your heels until your legs are long again (a tiny bend), plates not resting.',
  finish: 'Stop while you could still do 2-3 more good reps. Plates resting, slide your heels out, swing your legs off the side.',
  tooHeavy: 'your hips lift off the pad: swap to 2.5 lb on each peg, then the attachment alone.',
  mistake: { fault: 'Hips lift off the pad', fix: 'hips and belly pressed into the pad', parts: ['hips'] },
  supports: [BENCH, ...hangs(cards, 'near'), ...hangs(cards, 'far')],
  sources: ['leg-attachment'],
  // heels out from under it, the roller waits where the straight legs meet it; heels under, it rides on the legs
  kit: (j) => [...bench(BENCH), ...lever({ pivot: j.hip.out ? PIVOT : pivot(j), pad: j.hip.out ? REST_PAD : pad(j.near), post: [BENCH.x1 - 2, 172], both: true })],
  hold: () => ({ near: [], far: [] }),
  cards,
};
