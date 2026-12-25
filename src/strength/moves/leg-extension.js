/**
 * Leg extension on the bench's leg attachment: sit on the high end of the
 * slope, nothing behind the back, the backs of the knees over the pad's edge
 * and level with the lever's pivot, the lower roller on the front of the lower
 * shins, hands on the side handles beside the hips. The rep starts with the
 * knees well bent, straightens without snapping into lockout, and lowers under
 * control. The feet hang under the roller on purpose (hangs() lists them for
 * the foot check). The bench and the lever: leg-bench.js. Move file format:
 * docs/strength-moves.md. Cues are standard coaching cues; the pegs, handles
 * and "knees in line with the pivot" are from the maker's pages (leg-attachment).
 */
import { leg, arm, add } from '../figure.js';
import { hangs, pivotMark, handle, kitNote, plateInHand } from '../figure-legs.js';
import { legBench, legLever, leverAt, leverTo, onSlope, rollerOn, slopeSteps } from '../leg-bench.js';

const END = 126; // where the bench's high end is
const LIFT = 8; // the thigh on the slope: a little up toward the knee
const HIP = onSlope(END, -36, 10.5);
const LEAN = -9; // no pad behind the back: he sits up, a touch back
const HAND = add(HIP, [-7, 5]); // on the side handle beside the hip, the arm nearly straight
const seat = (near, far, more = {}) => ({ hip: HIP, lean: LEAN, head: 0, ...more, legs: { near, far }, arms: { near: arm(HAND, 1), far: arm(add(HAND, [-3, -1]), 1) } });

// the thigh lies still on the pad; only the shin turns about the knee (deg on screen: 90 hanging, 0 level)
const at = (o, deg) => add(o, [40 * Math.cos((deg * Math.PI) / 180), 40 * Math.sin((deg * Math.PI) / 180)]);
const KNEE = at(HIP, -LIFT);
const shin = (deg, foot) => leg(at(KNEE, deg), foot, -1);
const top = seat(shin(0, -92), shin(2, -92));
// toes pulled up toward the shins, so the roller stays on the shin, not the foot
const low = seat(shin(87, -16), shin(89, -16));
const PIVOT = KNEE;
const working = (j) => leverAt(PIVOT, leverTo(PIVOT, rollerOn(j.near, 0.74, 1, 1), 'low'));
// step 1 draws the bench SHIFT units left so the lifter standing beside it fits the small frame; nobody seated yet, the plates resting
const SHIFT = -42;
const REST = leverAt(add(PIVOT, [SHIFT, 0]));
// set-up step 1: standing beside the attachment, sliding a plate onto the near peg
// knees bent, back flat, the plate held close in front of the knees at the peg's height (no reaching out with a straight back)
const loading = (() => { const hip = Object.assign([150, 124], { stand: true }); return { face: -1, hip, lean: -45, head: 22, legs: { near: leg([140, 177], 180, 1), far: leg([146, 177], 180, 1) }, arms: { near: arm(add(REST.peg, [9, 0]), 1), far: arm(add(REST.peg, [12, -1]), 1) } }; })();
const PLATE_IN_HAND = (j) => add(j.near.wrist, [-9, 2]); // held by its rim, close in front of the hands

const cards = {
  setup: {
    pose: low,
    // no way-in loop (getin.js): step 1 loads the pegs standing beside the bench, so the bench would jump
    // and the plate leave the hands half way; the two stills say it better
    loop: false,
    frames: [
      { pose: loading, say: 'Knees bent, plate on each peg, clips on', arrows: [{ a: [76, 110], b: [90, 130], bow: 0 }] },
      { pose: low, say: 'Sit on the high end, shins behind the lower roller', arrows: [{ a: [160, 178], b: [128, 176], bow: 0 }] },
    ],
  },
  start: {
    pose: low,
    say: 'Sit on the high end, nothing behind you. Grip the side handles (or the pad edges), knees at the pivot, bent about 90°.',
    cues: [{ word: 'Knee in line\nwith pivot', part: 'knee', at: [100, 44] }, { word: 'Grip the\nhandles', part: 'hands', at: [6, 150] }],
    // the roller rides on the lower shin, just above the ankle (a kit note on the roller itself)
    extra: (j) => [...pivotMark(PIVOT, 'pivot', [82, 164]), ...kitNote([196, 170], ['roller just', 'above ankle'], add(working(j).low, [6, 1]), { anchor: 'end', from: [166, 159] })],
  },
  top: {
    pose: top,
    depthAt: { x0: 172, x1: 197, y: KNEE[1] },
    cues: [{ word: 'Squeeze\nthighs', part: 'thigh', at: [76, 150] }, { word: 'No snap\nat the top', part: 'knee', at: [126, 44] }, { word: 'Sit tall,\nhips down', part: 'hips', at: [6, 150] }],
    arrows: [{ a: [146, 172], b: [180, 132], bow: 14, label: 'up\n1 s', at: [194, 160], anchor: 'end' }],
  },
  down: {
    pose: seat(shin(41, -54), shin(43, -54)),
    ghost: 'top',
    cues: [{ word: 'Hips stay\ndown', part: 'hips', at: [6, 150] }, { word: 'Slow,\nunder control', part: 'shin', at: [106, 44] }, { word: 'Toes\npulled up', part: 'foot', at: [138, 160] }],
    arrows: [{ a: [188, 104], b: [172, 148], bow: -10, label: 'down\n2 s', at: [196, 86], anchor: 'end' }],
  },
  finish: {
    pose: low,
    title: 'Get out',
    cues: [{ word: 'Plates\nresting', part: 'shin', at: [140, 72] }, { word: 'Slide feet\nout', part: 'foot', at: [138, 146] }],
    arrows: [{ a: [132, 176], b: [104, 176], label: '', at: [0, 0] }],
  },
  mistake: {
    // the back swings away and the hips come up off the pad to throw the weight
    pose: { ...seat(leg(at(KNEE, 5), -90, -1), leg(at(KNEE, 7), -90, -1)), hip: at(KNEE, 181), lean: -36, head: 14, arms: { near: arm(HAND, 1), far: arm(add(HAND, [-3, -1]), 1) } },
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
  supports: [...slopeSteps(END), ...hangs(cards, 'near'), ...hangs(cards, 'far')],
  sources: ['leg-attachment'],
  kit: (j) => (j.hip.stand ? [...legBench(END + SHIFT), ...legLever(END + SHIFT, REST, { plates: 'far' })] : [...legBench(END), ...handle(HAND)]),
  // set-up step 1: the plate in both hands, about to slide onto the peg (bare until then)
  hold: (j) => ({ near: j.hip.stand ? plateInHand(PLATE_IN_HAND(j)) : legLever(END, working(j)), far: [] }),
  cards,
};
