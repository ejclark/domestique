/**
 * Lifts done on the floor or against the bench edge (leadin.js): squat right
 * down with the fingertips on the floor, sit back, then take the weight that
 * waits within reach of someone sitting there.
 */
import { add, arm, ezEnd, FLOOR } from '../figure.js';
import { gear } from '../rig.js';
import { dbEnd, ezEndSmall } from '../figure-legs.js';
import { BENCH, thrust } from '../moves/ez-hip-thrust.js';
import { stand, pairAt, ON_END } from './stand.js';

const none = () => ({ near: [], far: [] });
const legsOn = (near, far, foot, bend) => ({ near: { ankle: near, foot, bend }, far: { ankle: far, foot, bend } });

// ---- on the back, head to the right (floor presses). The heels stay pulled in until the weight is up: it is the way to
// sit down with the body over the feet; they walk out as the weight comes onto the thighs, where the lift's own steps begin.
const TUCK = { near: [46, 177], far: [52, 177] };
const TUCKED = legsOn(TUCK.near, TUCK.far, 180, 1);
const standing = () => stand(49, { face: -1, ...TUCK });
/** Squatting right down: hips by the heels, chest over the knees, fingertips on the floor by the feet. */
const squatDown = { face: -1, hip: [74, 157], lean: -45, head: -18, legs: TUCKED, arms: { near: arm([44, 175], 1), far: arm([49, 174], 1) } };
/** Sitting on the floor, a hand on each side of what waits at `at`. */
const sitTo = (at, lean, far, nod = 14) => ({ face: -1, hip: [70, 169.5], lean, head: -8, nod, legs: TUCKED, arms: { near: arm(at, 1), far: arm(add(at, far), 1) } });
const DOWN = 'Squat right down, fingertips on the floor';

// the dumbbells stand on end beside the heels: one each side of the hips once you sit
const WAIT = [58, ON_END];
const dbs = () => pairAt(WAIT);
const floorPress = () => ({
  says: { 'setup-1': 'Bring them up onto your thighs, feet out a little', setup: 'Lie back, bringing them to your chest', start: 'Press them up to straight arms over your shoulders' },
  steps: [
    { pose: standing(), say: 'Stand between the dumbbells, both on end just outside your heels', hold: none, kit: dbs },
    { pose: squatDown, say: DOWN, hold: none, kit: dbs },
    { pose: sitTo(WAIT, -8, [5, -2]), say: 'Sit back between them and take one in each hand', hold: none, kit: dbs },
  ],
});

// the bar waits in front of the toes and comes over the knees onto the thighs
const BAR = [22, FLOOR - 17];
const bar = () => ezEnd(BAR);
const ezFloor = () => ({
  says: { 'setup-1': 'Rest it on your thighs and slide your feet out', setup: 'Lie back, bringing it to your chest', start: 'Press the bar up to straight arms over your shoulders' },
  round: true,
  steps: [
    { pose: standing(), say: 'Stand with the bar on the floor in front of your toes', hold: none, kit: bar },
    { pose: squatDown, say: DOWN, hold: none, kit: bar },
    { pose: sitTo(BAR, -22, [3, -2]), say: 'Sit back, feet flat, and take the bar in both hands', hold: none, kit: bar },
    { pose: sitTo([37, 113], 2, [3, -2], 0), say: 'Lift it up and over your knees', hold: none, kit: () => ezEnd([37, 113]) },
  ],
});

// ---- on the back, head to the left (glute bridge)
const BRIDGE = { near: [128, 177], far: [124, 177] };
const bridge = () => ({
  says: { start: 'Lie back, feet flat, arms beside you' },
  steps: [
    { pose: stand(126, BRIDGE), say: 'Stand with clear floor behind you', hold: none },
    { pose: { hip: [101, 158], lean: 45, head: -18, legs: legsOn(BRIDGE.near, BRIDGE.far, 0, -1), arms: { near: arm([128, 175], 1), far: arm([124, 174], 1) } }, say: DOWN, hold: none },
    { pose: { hip: [94.7, 169], lean: -18, head: 6, nod: 36, legs: legsOn(BRIDGE.near, BRIDGE.far, 0, -1), arms: { near: arm([72, 175.5], 1), far: arm([70, 174.5], 1) } }, say: 'Sit back, hands on the floor behind you', hold: none },
  ],
});

// ---- onto the hands (push-up): the hips stay up while each foot goes back, or the knee would have no room to pass under
const HANDS = { near: arm([132, 176], 1), far: arm([136, 174], 1) };
const pushUp = () => ({
  says: { start: 'Now the other foot, body in one straight line' },
  then: ['start'], // straight back onto the toes; knees down first is the lift's own easier way
  steps: [
    { pose: stand(104), say: 'Stand with clear floor in front of you', hold: none },
    { pose: { hip: [84, 126], lean: 86, head: -22, legs: legsOn([106, 177], [102, 177], 0, -1), arms: HANDS }, say: 'Bend your knees and put both hands flat on the floor', hold: none },
    { pose: { hip: [86, 132], lean: 78, head: -14, legs: { near: { ankle: [109.5, 167.4], foot: 40, bend: -1 }, far: { ankle: [12.2, 164], foot: 76, bend: -1 } }, arms: HANDS }, say: 'Step one foot straight back onto its toes', hold: none },
  ],
});

// ---- back to the bench edge (hip thrusts): both hands on the pad behind take the weight on the way down. The towel
// (or bar pad) waits on the bench under the hands, so they bring it along onto the hips.
const NEAR_BENCH = legsOn([91, 177], [87, 177], 0, -1);
const cloth = (at, deg, thick, more = {}) => {
  const t = (deg * Math.PI) / 180;
  const p = (a, b) => add(at, [a * Math.cos(t) - b * Math.sin(t), a * Math.sin(t) + b * Math.cos(t)]);
  return gear([{ k: 'poly', pts: [p(-17, -thick / 2), p(17, -thick / 2), p(17, thick / 2), p(-17, thick / 2)], c: 'panel', stroke: 'kit', sw: 1.8 }], { kind: 'towel', at, deg, ...more });
};
/** Folded in the lap: against the belly with the knees up, then along the thighs with the legs out. */
const inLap = (thick, legsOut = false) => cloth(legsOut ? [77, 154.5] : [74, 153], legsOut ? -19 : -50, thick, { onHips: true });
const lap = (hand) => ({ hip: [62, 168], lean: 14, head: 0, nod: 24, legs: NEAR_BENCH, arms: { near: arm(hand, 1), far: arm(add(hand, [-3, 0]), 1) } });
const toBench = (words, kit, thick) => {
  const all = () => [...cloth([27, BENCH.y - thick / 2], 0, thick), ...kit()];
  return [
    { pose: stand(89, { near: [91, 177], far: [87, 177] }), say: words, hold: none, kit: all },
    { pose: { hip: [68, 156], lean: 10, head: 0, legs: NEAR_BENCH, arms: { near: arm([40, BENCH.y - thick], 1), far: arm([38, BENCH.y - thick], 1) } }, say: 'Hands back onto the bench edge, bend your knees', hold: none, kit: all },
  ];
};

const DB = [70, 171]; // beside the hips once you sit, on your near side: it comes straight up into the lap
const TOWEL = 7;
const db = () => dbEnd(DB, { r: 11 });
const dbThrust = () => ({
  says: { 'setup-4': 'Roll it onto the towel on your hips', start: 'Lean your shoulder blades on the bench edge, hands on the dumbbell' },
  then: ['setup-4', 'start'],
  supports: [BENCH],
  steps: [
    ...toBench('Back to the bench, towel on it, the dumbbell by its edge', db, TOWEL),
    { pose: lap([70, 150]), say: 'Sit on the floor and bring the towel onto your hips', hold: none, kit: () => [...inLap(TOWEL), ...db()] },
    { pose: thrust([62, 168], 10, DB, { head: 0 }), say: 'Slide your feet out; take the dumbbell beside you by both ends', hold: none, kit: () => [...inLap(TOWEL, true), ...db()] },
  ],
});

// the bar: its small plates won't roll over your legs, so it goes on standing up. Deadlift it, sit on the bench edge
// with it on the thighs, then slide down in front of the bench: the shoulder blades end on that same edge.
const EZ = [104, 171.5];
const PAD = 9;
const loaded = (at) => ezEndSmall(at, { clip: true });
const FEET_IN = legsOn([83, 177], [79, 177], 0, -1);
const seat = { hip: [46, BENCH.y - 12.5], lean: 15, head: -4, legs: FEET_IN };
const KNEES = [72, 121]; // on the thighs, a little behind the knees
const padWaits = () => cloth([27, BENCH.y - PAD / 2], 0, PAD);
const hands = (at, near = at) => ({ near: arm(near, 1), far: arm(add(at, [-3, 0]), 1) });
const ezThrust = () => ({
  then: ['start'],
  round: true,
  supports: [BENCH],
  says: { start: 'Hips almost to the floor, shoulder blades on the edge' },
  steps: [
    { pose: stand(81, { near: [83, 177], far: [79, 177] }), say: 'Stand between the bench and the bar, the hip pad on the bench', hold: none, kit: () => [...padWaits(), ...loaded(EZ)] },
    { pose: { hip: [56, 133], lean: 70, head: -14, legs: FEET_IN, arms: hands(EZ) }, say: 'Squat down, back flat, and take the bar in both hands', hold: none, kit: () => [...padWaits(), ...loaded(EZ)] },
    { pose: { ...stand(81, { near: [83, 177], far: [79, 177] }), arms: hands([96, 102.5]) }, say: 'Stand tall, the bar against your thighs', hold: none, kit: () => [...padWaits(), ...loaded([96, 102.5])] },
    { pose: { ...seat, lean: 30, nod: 28, arms: hands(KNEES) }, say: 'Sit on the bench edge, the bar on your thighs', hold: none, kit: () => [...padWaits(), ...loaded(KNEES)] },
    { pose: { ...seat, arms: hands(KNEES, [57, 118]) }, say: 'Lay the pad across your hips, then roll the bar onto it', hold: none, kit: () => [...cloth([59, 119], 8, PAD, { onHips: true }), ...loaded(KNEES)] },
    { pose: { hip: [64, 146], lean: -40, head: 28, legs: legsOn([112, 177], [107, 177], 0, -1), arms: hands([82, 127]) }, say: 'Walk your feet out and slide down, your back on the edge', hold: none, kit: () => [...cloth([72, 135], -4, PAD, { onHips: true }), ...loaded([82, 127])] },
  ],
});

export const GROUND_LEADS = {
  'floor-press': floorPress,
  'ez-floor-press': ezFloor,
  'glute-bridge': bridge,
  'push-up': pushUp,
  'db-hip-thrust': dbThrust,
  'ez-hip-thrust': ezThrust,
};
