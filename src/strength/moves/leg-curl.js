/**
 * Lying leg curl on the bench's leg attachment: face down on the slope, head at
 * the low end, kneecaps just past the high end and the knees level with the
 * lever's pivot, the upper roller on the backs of the ankles. The rep starts
 * with the legs long (a tiny bend, not locked), curls the heels up to a right
 * angle at the knees (on this slope the shins end a little past upright), and
 * lowers under control. The lower legs hang past the bench on purpose (hangs()
 * lists the feet for the foot check). The bench and the lever: leg-bench.js.
 * Move file format: docs/strength-moves.md. Cues are standard coaching cues;
 * prone curls on the plate-loaded pegs are from the maker's page (leg-attachment).
 */
import { leg, arm, add } from '../figure.js';
import { tween } from '../tween.js';
import { hangs, pivotMark, swingOffInset, plateInHand, kitNote, ghostPose } from '../figure-legs.js';
import { SLOPE, legBench, legLever, leverAt, leverTo, onSlope, rollerOn, slopeSteps } from '../leg-bench.js';

const END = 140; // where the bench's high end is; the kneecaps sit just past it
const LYING = -90 - SLOPE; // face down along the slope, head low
const at = (o, deg) => add(o, [40 * Math.cos((deg * Math.PI) / 180), 40 * Math.sin((deg * Math.PI) / 180)]);
const KNEE = onSlope(END, 7, 8.5);
const FLAT = -SLOPE + 4; // the thigh on screen: along the slope, the knee a touch lower than the hip
const HIP = at(KNEE, FLAT + 180);
const GRIP = onSlope(END, -115, -9); // round the low end of the seat
const prone = (near, far, more = {}) => ({ face: -1, hip: HIP, lean: LYING, upper: LYING, head: -4, ...more, legs: { near, far }, arms: { near: arm(GRIP, -1), far: arm(add(GRIP, [4, 0]), -1) } });

// the thigh lies still on the pad; only the shin turns about the knee, bend degrees off the line of the thigh
const shin = (bend, foot) => leg(at(KNEE, FLAT - bend), foot, 1);
const curled = prone(shin(90, -52), shin(87, -52));
// legs long with a tiny bend (not locked), toes pulled toward the shins
const straight = prone(shin(10, 60), shin(7.5, 60));
const PIVOT = KNEE;
const REST = leverAt(PIVOT); // nobody on it: the plates resting
const working = (j) => leverAt(PIVOT, leverTo(PIVOT, rollerOn(j.near, 0.76, -1, -1), 'up'));
// getting on (and off): face down first with straight legs, lying a little toward the head end so the
// heels sit short of the roller; then slide back until the roller rests just above the heels. (Lower legs
// hanging off the pad's end below the roller can't be done face down: the knee would bend backward.)
const heelsOut = { ...prone(leg(onSlope(END, 23, 7), 66, 1), leg(onSlope(END, 21, 7), 66, 1)), hip: Object.assign(onSlope(END, -56.5, 11), { out: true }) };
// step 1 draws the bench SHIFT units left so the lifter beside the attachment fits the frame
const SHIFT = -56;
const WAITING = leverAt(add(PIVOT, [SHIFT, 0]));
// standing past the attachment's end, bent at the hips, knees soft, facing the bench
const PLATE_AT = (j) => add(j.near.wrist, [-9, 2]); // the plate held by its rim, sliding onto the near peg
const atPeg = { face: -1, hip: Object.assign([158, 116], { stand: true }), lean: -52, head: 22,
  legs: { near: leg([148, 177], 180, 1), far: leg([154, 177], 180, 1) }, arms: { near: arm(add(WAITING.peg, [9, -2]), 1), far: arm(add(WAITING.peg, [12, -3]), 1) } };
// step 2: kneeling on the slope, head toward the low end, about to walk the hands down it
const kneel = { face: -1, hip: [94, 87], lean: -93, head: 14, legs: { near: leg(onSlope(END, -8, 6), -SLOPE, 1), far: leg(onSlope(END, -12, 6), -SLOPE, 1) }, arms: { near: arm(onSlope(END, -98, 5), 1), far: arm(onSlope(END, -94, 5), 1) } };

const cards = {
  // one numbered step a card, in order (1 plates, 2 lie down, 3 heels under)
  setup: {
    pose: straight,
    // no way-in loop (getin.js), like the leg extension: step 1 stands beside a bench drawn further
    // left, so the bench would jump between steps; the three stills say it better
    loop: false,
    frames: [
      { pose: atPeg, say: 'Plate on each peg, clips on', hold: (j) => ({ near: plateInHand(PLATE_AT(j)), far: [] }),
        extra: () => kitNote([8, 84], ['then a clip', 'on each peg'], add(WAITING.peg, [-8, -6]), { from: [58, 98] }) },
      { pose: kneel, say: 'Kneel, head toward the low end, lie face down', behind: () => ghostPose(heelsOut),
        cues: [{ word: 'Knees on\nthe bench', part: 'knee', at: [116, 60] }, { word: 'Hands walk\nforward', part: 'hands', at: [34, 46] }], arrows: [{ a: [36, 110], b: [10, 117], bow: 0 }] },
      { pose: straight, say: 'Slide back until the upper roller is just above your heels', behind: () => ghostPose(heelsOut), arrows: [{ a: [58, 104], b: [88, 95], bow: 0 }] },
    ],
  },
  start: {
    pose: straight,
    // r8: "knees in line with the pivot" in words a rider can see: just past the end of the bench pad
    say: 'Knees just past the high end of the bench pad, at the pivot. Hold the low end of the pad (or the bench legs), hips down.',
    // r8: "toes to shins" was a puzzle: said in full
    cues: [{ word: 'Hips stay\ndown', part: 'hips', at: [12, 82] }, { word: 'Legs long,\ntiny bend', part: 'knee', at: [70, 44] }, { word: 'Toes pulled\ntoward shins', part: 'foot', at: [114, 160] }],
    extra: () => pivotMark(PIVOT, 'pivot', [70, 158]),
  },
  top: {
    pose: curled,
    depthAt: { x0: 104, x1: 130, y: at(KNEE, FLAT - 90)[1] },
    cues: [{ word: 'Knees at a\nright angle', part: 'knee', at: [8, 44] }, { word: 'Hips\npressed down', part: 'hips', at: [8, 78] }],
    arrows: [{ a: [188, 108], b: [150, 52], bow: 16, label: 'up\n1 s', at: [172, 46] }],
  },
  down: {
    pose: tween(straight, curled, 0.55),
    ghost: 'top',
    cues: [{ word: 'Slow,\nunder control', part: 'heel', at: [60, 44] }, { word: 'Hips\ndown', part: 'hips', at: [20, 78] }],
    arrows: [{ a: [162, 50], b: [190, 100], bow: -14, label: 'down\n2 s', at: [194, 150], anchor: 'end' }],
  },
  finish: {
    // the way off is the way on, backwards: heels slide out from under the roller, then the legs
    // swing off the bench's side (seen from above); never climb down past the roller
    pose: heelsOut,
    title: 'Get off',
    cues: [{ word: 'Heels out\nfrom under', part: 'foot', at: [130, 44] }, { word: 'Still\nface down', part: 'hips', at: [94, 160] }],
    arrows: [{ a: [128, 76], b: [100, 84], bow: 0, label: '', at: [0, 0] }],
    extra: () => swingOffInset(6, 32, { w: 84 }),
  },
  mistake: {
    // hips pike up off the pad to swing the heels in
    pose: { ...prone(leg(at(KNEE, FLAT - 100), -60, 1), leg(at(KNEE, FLAT - 96), -60, 1)), hip: at(KNEE, 194), lean: -110, upper: -104 },
  },
};

export default {
  id: 'leg-curl',
  short: 'Leg curl',
  starts: 'bottom',
  muscles: ['hamstrings'],
  tempo: { down: 2, up: 1 },
  setup: 'Back pad up a notch, seat down a notch: one 15° slope, head low. Knees at the pivot, roller just above your heels.',
  depth: 'heels up until your knees make a right angle, hips still down',
  up: 'curl your heels up until your knees make a right angle, hips pressed into the pad.',
  down: 'lower your heels until your legs are long again (a tiny bend), plates not resting.',
  finish: 'Stop while you could still do 2-3 more good reps. Plates resting: slide forward, then swing your legs off the side.',
  tooHeavy: 'your hips lift off the pad: take the plates off and use the attachment alone.',
  mistake: { fault: 'Hips lift off the pad', fix: 'hips and belly pressed into the pad', parts: ['hips'] },
  supports: [...slopeSteps(END), ...hangs(cards, 'near'), ...hangs(cards, 'far')],
  sources: ['leg-attachment'],
  // heels out from under it, the roller waits where the straight legs meet it; heels under, it rides on the legs
  kit: (j) => (j.hip.stand ? [...legBench(END + SHIFT), ...legLever(END + SHIFT, WAITING, { use: 'up', plates: 'far' })] : legBench(END)),
  // in front of the leg it rolls on, so the roller and the arm that holds it are seen joined
  hold: (j) => ({ far: [], near: j.hip.stand ? [] : legLever(END, j.hip.out || j.hip[1] < 100 ? REST : working(j), { use: 'up' }) }),
  cards,
};
