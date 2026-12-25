/**
 * Leg extension on the bench's leg attachment: the bench is one 15° slope
 * (back pad a notch up, seat a notch down), high at the lever; sit on the
 * high end, no backrest, the backs of the knees at its edge and the knees
 * line up with the lever's pivot, the pad on the lower shins, hands on the
 * side handles. The rep starts low (knees about 90°), straightens without
 * snapping into lockout, and lowers under control. The feet hang under the
 * pad on purpose (hangs() lists them for the foot check). Move file
 * format: docs/strength-moves.md. Cues are standard coaching cues; the
 * pegs, handles and "knees in line with the pivot" are from the maker's
 * pages (leg-attachment).
 */
import { leg, arm, add, sub, mul, unit, lerp2 } from '../figure.js';
import { lever, hangs, pivotMark, uprightBench, handle, kitNote, plateInHand, pegAt } from '../figure-legs.js';

const SEAT = { x0: 65, x1: 118, y: 140 };
const HIP = [80, 131]; // thigh flat on the seat, the back of the knee at its edge
const HAND = [97, 135]; // on the side handle beside the thigh
const seat = (near, far, more = {}) => ({ hip: HIP, lean: 0, head: 0, ...more, legs: { near, far }, arms: { near: arm(HAND, 1), far: arm(add(HAND, [-3, -1]), 1) } });

// the thigh lies still on the seat; only the shin turns about the knee (deg on screen: 90 hanging, 0 level)
const KNEE = add(HIP, [40 * Math.cos(0.05), 40 * Math.sin(0.05)]);
const shin = (deg, foot) => leg(add(KNEE, [39.8 * Math.cos((deg * Math.PI) / 180), 39.8 * Math.sin((deg * Math.PI) / 180)]), foot, -1);
const top = seat(shin(4, -92), shin(7, -92));
// toes pulled up toward the shins, so the pad stays on the shin, not the foot
const low = seat(shin(86, -16), shin(90, -16));
// the pad rides on the front of the shin just above the ankle; the lever pivots at the knee
const pad = (n) => { const d = unit(sub(n.ankle, n.knee)); return add(lerp2(n.knee, n.ankle, 0.74), mul([d[1], -d[0]], 9)); };
const pivot = (j) => add(j.near.knee, [1, 1]);
const arm_ = (j) => ({ pivot: pivot(j), pad: pad(j.near), side: -1 });
// nobody seated yet: the lever hangs with the plates resting on their stop
// step 1 draws the bench SHIFT units left so the lifter standing beside it fits the small frame
const SHIFT = -40;
const REST = { pivot: [121 + SHIFT, 132], pad: [127 + SHIFT, 163], side: -1 };
/** The lever at rest with its near peg bare (the plate is going on) and the far peg already loaded, dim. */
const bare = (r) => { const pg = pegAt(r); const mid = lerp2(r.pivot, r.pad, 0.5); return [{ k: 'circle', at: add(pg, [-4, -4]), r: 9, c: 'panel', stroke: 'far', sw: 3.2 }, { k: 'line', pts: [mid, add(pg, [4, -1])], w: 3, c: 'kit' }]; };
// set-up step 1: standing beside the attachment, sliding a plate onto the near peg
// knees bent, back flat, the plate held close in front of the knees at the peg's height (no reaching out with a straight back)
const loading = (() => { const hip = Object.assign([150, 124], { stand: true }); return { face: -1, hip, lean: -45, head: 22, legs: { near: leg([140, 177], 180, 1), far: leg([146, 177], 180, 1) }, arms: { near: arm([106, 141], 1), far: arm([109, 140], 1) } }; })();
const PLATE_IN_HAND = (j) => add(j.near.wrist, [-9, 2]); // held by its rim, close in front of the hands

const cards = {
  setup: {
    pose: low,
    // no way-in loop (getin.js): step 1 loads the pegs standing beside the bench, so the bench would jump
    // and the plate leave the hands half way; the two stills say it better
    loop: false,
    frames: [
      { pose: loading, say: 'Knees bent, plate on each peg, clips on', arrows: [{ a: [76, 110], b: [90, 130], bow: 0 }] },
      { pose: low, say: 'Sit, shins under the roller', arrows: [{ a: [160, 178], b: [128, 176], bow: 0 }] },
    ],
  },
  start: {
    pose: low,
    say: 'Sit on the high end, nothing behind you. Grip the side handles (or the pad edges), knees at the pivot, bent about 90°.',
    cues: [{ word: 'Knee in line\nwith pivot', part: 'knee', at: [100, 44] }, { word: 'Grip the\nhandles', part: 'hands', at: [6, 150] }],
    // the roller rides on the lower shin, just above the ankle (a kit note on the roller itself)
    extra: (j) => [...pivotMark(pivot(j), 'pivot', [138, 120]), ...kitNote([196, 156], ['roller just', 'above ankle'], add(pad(j.near), [6, 0]), { anchor: 'end' })],
  },
  top: {
    pose: top,
    depthAt: { x0: 150, x1: 196, y: 136 },
    cues: [{ word: 'Squeeze\nthighs', part: 'thigh', at: [96, 84] }, { word: 'No snap\nat the top', part: 'knee', at: [122, 44] }, { word: 'Sit tall,\nhips down', part: 'hips', at: [6, 150] }],
    arrows: [{ a: [150, 174], b: [182, 140], bow: 14, label: 'up\n1 s', at: [194, 168], anchor: 'end' }],
  },
  down: {
    pose: seat(shin(41, -58), shin(45, -58)),
    ghost: 'top',
    cues: [{ word: 'Hips stay\ndown', part: 'hips', at: [6, 150] }, { word: 'Slow,\nunder control', part: 'shin', at: [96, 44] }, { word: 'Toes\npulled up', part: 'foot', at: [136, 182] }],
    arrows: [{ a: [186, 118], b: [162, 168], bow: -14, label: 'down\n2 s', at: [196, 98], anchor: 'end' }],
  },
  finish: {
    pose: low,
    title: 'Get out',
    cues: [{ word: 'Plates\nresting', part: 'shin', at: [140, 96] }, { word: 'Slide feet\nout', part: 'foot', at: [134, 150] }],
    arrows: [{ a: [132, 176], b: [104, 176], label: '', at: [0, 0] }],
  },
  mistake: {
    // the hips come up off the seat and the back leaves the pad as the weight swings
    pose: { ...seat(leg([158, 112], -70, -1), leg([154, 112], -70, -1)), hip: [86, 121], lean: -26, head: 10, arms: { near: arm([88, 124], 1), far: arm([85, 123], 1) } },
  },
};

export default {
  id: 'leg-extension',
  short: 'Leg extension',
  starts: 'bottom',
  muscles: ['quads'],
  tempo: { down: 2, up: 1 },
  // the same slope as the leg curl: technique-sheets/benches.js
  setup: 'Back pad up a notch, seat down a notch: one 15° slope, high end at the pivot. That end is where you sit.',
  depth: 'legs straight, knees not snapped into lockout',
  up: 'straighten your legs and squeeze your thighs. Stop just short of snapping the knees locked.',
  down: 'lower the pad until your knees are back at about 90°, plates not resting.',
  finish: 'Stop while you could still do 2-3 more good reps. Lower until the plates rest, slide your feet out, stand up.',
  tooHeavy: 'your hips lift or the weight swings: swap to 2.5 lb on each peg, then the attachment alone.',
  mistake: { fault: 'Hips lift, weight swings', fix: 'grip the handles, hips on the pad', parts: ['hips'] },
  supports: [SEAT, ...hangs(cards, 'near'), ...hangs(cards, 'far')],
  sources: ['leg-attachment'],
  kit: (j) => (j.hip.stand
    ? [...uprightBench({ ...SEAT, x0: SEAT.x0 + SHIFT, x1: SEAT.x1 + SHIFT }), ...lever({ ...REST, post: [SEAT.x1 + SHIFT - 6, 172], plate: false }), ...bare(REST)]
    : [...uprightBench(SEAT), ...handle(HAND)]),
  // set-up step 1: the plate in both hands, about to slide onto the peg (bare until then)
  hold: (j) => ({ near: j.hip.stand ? plateInHand(PLATE_IN_HAND(j)) : lever({ ...arm_(j), post: [SEAT.x1 - 6, 172], both: true }), far: [] }),
  cards,
};
