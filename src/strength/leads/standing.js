/**
 * Standing lifts that had no way in: stand over (or beside) the weight with
 * empty hands, take it with a flat back, stand up with it, then get to where
 * the rep begins. The weight waits where the lift's own words leave it: a bar
 * across the end of the bench pad, dumbbells on the floor by your feet, the
 * one-arm lifts' dumbbell on the floor beside the bench. Data for leadin.js.
 */
import { arm, add, dumbbell, ezEnd, joints, FLOOR } from '../figure.js';
import { dbEnd, ezEndSmall, ezPick, padEnd, PAD, floorPick } from '../figure-pulls.js';
import { ezLight } from '../figure-arms.js';
import { stand } from './stand.js';

const none = () => ({ near: [], far: [] });
const both = (wrist, off = [-3, 0]) => ({ near: arm(wrist, 1), far: arm(add(wrist, off), 1) });

// ---- a bar off the end of the bench pad ------------------------------------------

/** Three steps with a bar: stand close to it, bend the knees to it, stand tall. draw: the lift's own bar end; r: its plate, resting on the pad. */
const offPad = ({ draw, r, tall = 'Stand tall, the bar against the front of your thighs', start, words = 'Bend your knees, back flat, both hands on top of the bar' }) => (move) => {
  const at = [136, PAD.y - r];
  const wrist = add(at, [-1, -1]);
  const legs = move.cards.start.pose.legs;
  const pick = { ...ezPick(wrist), hip: [80, 114 - (r - 10)], legs };
  const waits = () => draw(at);
  const held = (j) => ({ near: draw(add(j.near.wrist, [1, 1])), far: [] });
  const [a, b] = [legs.near.ankle, legs.far.ankle];
  return {
    round: true,
    says: { start },
    kit: padEnd, // the pad the bar came off stays in the picture
    supports: [PAD],
    steps: [
      { pose: stand((a[0] + b[0]) / 2, { near: a, far: b }), say: 'Stand close to the bench end, where the bar lies', hold: none, kit: waits },
      { pose: pick, say: words, hold: held },
      ...(tall ? [{ pose: { ...stand((a[0] + b[0]) / 2, { near: a, far: b }), arms: both([113.6, 103], [-2, 0]) }, say: tall, hold: held }] : []),
    ],
  };
};

// ---- dumbbells off the floor ------------------------------------------------------

/** Squatting to a pair lying by the feet of a lift that stands at x 101 / 97. */
const FEET = { near: [101, 177], far: [97, 177] };
const flatPair = (at, scale) => [...dumbbell(add(at, [-3, 0]), { scale, faint: true }), ...dumbbell(at, { scale })];
const pairHeld = (scale) => (j) => ({ near: dumbbell(j.near.wrist, { scale }), far: dumbbell(j.far.wrist, { scale, faint: true }) });
const SIDES = [100.5, 104.4];

/** Stand between two dumbbells, squat to them, stand tall with them at the sides. */
const pairUp = (scale, tall) => {
  const at = [118, FLOOR - 9.5];
  return [
    { pose: stand(99, FEET), say: 'Stand with the dumbbells on the floor by your feet', hold: none, kit: () => flatPair(at, scale) },
    { pose: floorPick({ wrist: at, hip: [71, 144], lean: 58 }), say: 'Squat down, back flat, and take one in each hand', hold: pairHeld(scale) },
    { pose: { ...stand(99, FEET), arms: both(SIDES) }, say: tall, hold: pairHeld(scale) },
  ];
};

// ---- one arm, the other hand and knee on the bench -----------------------------------

/** One dumbbell on the floor beside the bench, on your right. Left knee and hand go up first; then the standing knee bends to it. */
const besideBench = (draw, { left } = {}) => (move) => {
  const start = move.cards.start.pose;
  const reach = move.cards.setup.pose;
  const at = reach.arms.near.wrist;
  const foot = start.legs.near.ankle;
  const other = left ?? add(foot, [-4, 0]); // where the left foot stands first
  const x = left ? 72 : foot[0] - 2;
  const { shoulder } = joints(start);
  const first = stand(x, { near: foot, far: other });
  return {
    then: ['start'],
    says: { start: left ? 'Lift it, and bring your elbow up beside your ribs' : 'Straighten that knee a little, the dumbbell hanging from a long arm' },
    steps: [
      { pose: first, say: 'Stand with the bench along your left side, dumbbell ahead of your right foot', hold: none, kit: () => draw(at) },
      // the right foot well back: the hand goes down first, so nothing tips over
      ...(left ? [{ pose: { ...start, hip: [74, 104], lean: 85, legs: first.legs, arms: { near: arm([132, 146], 1), far: start.arms.far } }, say: 'Bend at the hips and put your left hand on the bench', hold: none, kit: () => draw(at) }] : []),
      { pose: { ...start, arms: { near: arm(add(shoulder, [2, 54]), 1), far: start.arms.far } }, say: left ? 'Put your left knee on the bench too, back flat' : 'Put your left hand and left knee on the bench, back flat', hold: none, kit: () => draw(at) },
      { pose: { ...reach, legs: { near: start.legs.near, far: reach.legs.far }, arms: { near: reach.arms.near, far: start.arms.far } }, say: 'Bend your right knee, take the dumbbell in your right hand, palm facing in', hold: (j) => ({ near: draw(j.near.wrist), far: [] }) },
    ],
  };
};

export const STANDING_LEADS = {
  'ez-rdl': offPad({ draw: ezEndSmall, r: 10.5, tall: null, start: 'Stand tall, the bar against your thighs' }),
  'ez-row': offPad({ draw: ezEndSmall, r: 10.5, start: 'Tip forward from the hips, back flat, arms long' }),
  'ez-reverse-curl': offPad({ draw: ezLight, r: 10.5, tall: null, start: 'Stand tall, arms straight, knuckles forward' }),
  'ez-ohp': offPad({ draw: ezEnd, r: 17, start: 'Bring the bar up to your shoulders, elbows under it, palms forward' }),
  ohp: () => ({ then: ['start'], says: { start: 'Curl them up to your shoulders, palms forward' }, steps: pairUp(0.7, 'Stand tall, a dumbbell at each side') }),
  'lateral-raise': () => ({ then: [], steps: pairUp(0.7, 'Stand tall, knees soft, dumbbells beside your thighs') }),
  row: besideBench((at) => dumbbell(at)),
  kickback: besideBench((at) => dbEnd(at), { left: [80, 177] }),
  // the pair is drawn as one weight, as its rep draws it
  rdl: (move) => {
    const at = [112, 172];
    const { frames } = move.cards.setup;
    return {
      then: ['start'],
      says: { start: 'Stand tall, dumbbells on the front of your thighs, palms facing you' },
      steps: [
        { pose: stand(99, FEET), say: 'Stand with the dumbbells on the floor, just in front of your feet', hold: none, kit: () => dbEnd(at) },
        { pose: { ...frames[1].pose, legs: move.cards.start.pose.legs, arms: both([111, 171]) }, say: 'Bend your knees, back flat, and take one in each hand', hold: move.hold },
      ],
    };
  },
  // facing the wall, the free hand on it all the way down and up
  'calf-raise': (move) => {
    const start = move.cards.start.pose;
    const at = [112, FLOOR - 9.5];
    const feet = { near: start.legs.near.ankle, far: add(start.legs.near.ankle, [-12, 0]) };
    const tall = stand(95, feet); // the weight between both feet; it shifts onto the right one as the left lifts
    const held = (j) => ({ near: dumbbell(add(j.near.wrist, [0, 4])), far: [] });
    return {
      then: ['start'],
      says: { start: 'Tuck your left foot up behind you' },
      steps: [
        { pose: tall, say: 'Stand facing the wall, the dumbbell by your right foot', hold: none, kit: () => dumbbell(at) },
        { pose: { ...floorPick({ wrist: add(at, [0, -4]), hip: [73, 145], lean: 54, feet: [feet.near[0], feet.far[0]] }), arms: { near: arm(add(at, [0, -4]), 1), far: arm([140, 118], 1) } }, say: 'Left hand on the wall, squat down, take it in your right hand', hold: held },
        { pose: { ...tall, arms: { near: arm([101, 103.5], 1), far: arm([138, 84], 1) } }, say: 'Stand tall, hand still on the wall', hold: held },
      ],
    };
  },
};
