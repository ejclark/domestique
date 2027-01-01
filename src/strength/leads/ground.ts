/**
 * Lifts done on the floor or against the bench edge (leadin.ts): squat right
 * down with the fingertips on the floor, sit back, then take the weight that
 * waits within reach of someone sitting there.
 */
import { add, sub, rad, arm, ezEnd, FLOOR } from '../figure.ts';
import { gear } from '../rig.ts';
import { dbEnd, ezEndSmall } from '../figure-legs.ts';
import { BENCH, thrust } from '../moves/ez-hip-thrust.ts';
import { stand, pairAt, feetOf, ON_END } from './stand.ts';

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
  says: { 'setup-1': 'Bring them up onto your thighs, feet out a little', setup: 'Lie back, bringing them to your chest', start: 'Turn your palms toward your feet, press up to straight arms' },
  steps: [
    { pose: standing(), say: 'Stand between the dumbbells, both on end just outside your heels', hold: none, kit: dbs },
    { pose: squatDown, say: DOWN, hold: none, kit: dbs },
    { pose: sitTo(WAIT, -8, [5, -2]), say: 'Sit down on the floor between them and take one in each hand', hold: none, kit: dbs },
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
    { pose: sitTo(BAR, -22, [3, -2]), say: 'Sit down on the floor, feet flat, both hands on top of the bar', hold: none, kit: bar },
    { pose: sitTo([37, 113], 2, [3, -2], 0), say: 'Lift it up and over your knees', hold: none, kit: () => ezEnd([37, 113]) },
  ],
});

// ---- on the back, head to the left (glute bridge)
const bridge = (move) => { const { legs } = move.cards.start.pose; const feet = feetOf(move); return {
  says: { start: 'Lie back, feet flat, arms beside you' },
  steps: [
    { pose: stand((feet.near[0] + feet.far[0]) / 2, feet), say: 'Stand with clear floor behind you', hold: none },
    { pose: { hip: [101, 158], lean: 45, head: -18, legs: legs, arms: { near: arm([128, 175], 1), far: arm([124, 174], 1) } }, say: DOWN, hold: none },
    { pose: { hip: [94.7, 169], lean: -18, head: 6, nod: 36, legs: legs, arms: { near: arm([72, 175.5], 1), far: arm([70, 174.5], 1) } }, say: 'Sit down on the floor, hands behind you', hold: none },
  ],
}; };

// ---- onto the hands (push-up): the hips stay up while each foot goes back, or the knee would have no room to pass under
const pushUp = (move) => { const { arms } = move.cards.start.pose; return {
  says: { start: 'Now the other foot, body in one straight line' },
  then: ['start'], // straight back onto the toes; knees down first is the lift's own easier way
  steps: [
    { pose: stand(104), say: 'Stand with clear floor in front of you', hold: none },
    { pose: { hip: [84, 126], lean: 86, head: -22, legs: legsOn([106, 177], [102, 177], 0, -1), arms }, say: 'Bend your knees and put both hands flat on the floor', hold: none },
    { pose: { hip: [86, 132], lean: 78, head: -14, legs: { near: { ankle: [109.5, 167.4], foot: 40, bend: -1 }, far: { ankle: [12.2, 164], foot: 76, bend: -1 } }, arms }, say: 'Step one foot straight back onto its toes', hold: none },
  ],
}; };

// ---- from the bench edge down (hip thrusts). Small plates won't roll over your legs and one dumbbell can't be passed
// through them, so nothing starts on the floor under you: sit on the edge first, lay the towel (or bar pad) over your
// hips while your hands are free, take the weight from in front of your toes, then slide down until that same edge is
// under your shoulder blades.
const FEET_IN = legsOn([83, 177], [79, 177], 0, -1);
const EDGE = { hip: [46, BENCH.y - 12.5], lean: 14, head: -4, legs: FEET_IN };
const hands = (at, off = [-3, 0]) => ({ near: arm(at, 1), far: arm(add(at, off), 1) });
const cloth = (at, deg, thick, more = {}) => {
  const t = (deg * Math.PI) / 180;
  const p = (a, b) => add(at, [a * Math.cos(t) - b * Math.sin(t), a * Math.sin(t) + b * Math.cos(t)]);
  return gear([{ k: 'poly', pts: [p(-17, -thick / 2), p(17, -thick / 2), p(17, thick / 2), p(-17, thick / 2)], c: 'panel', stroke: 'kit', sw: 1.8 }], { kind: 'towel', at, deg, ...more });
};
/** A vector turned with the body, deg degrees of lean. */
const turned = ([x, y]: number[], deg) => { const [s, c] = [Math.sin(rad(deg)), Math.cos(rad(deg))]; return [x * c - y * s, x * s + y * c]; };
const WEIGHT = [97, 171.5];
const ON_LAP = [70, 112];
/** draw: the weight's end, as the lift draws it; thick: the towel or pad; pad, weight: what to call them. */
const fromEdge = ({ draw, thick, pad, weight, take }) => (move) => {
  const start = move.cards.start.pose;
  const slide = { hip: [64, 146], lean: -40 };
  const held = add(slide.hip, turned(sub(start.arms.near.wrist, start.hip), slide.lean - start.lean)); // on the hips where the rep has it, so it rides down with them
  const waits = () => [...cloth([25, BENCH.y - thick / 2], 0, thick), ...draw(WEIGHT)];
  const lap = () => cloth([62, 121], 8, thick, { onHips: true });
  return {
    then: ['start'],
    round: ['lead-4', 'lead-5', 'lead-6', 'start'],
    supports: [BENCH],
    says: { start: 'Hips almost to the floor, shoulder blades on the edge' },
    steps: [
      { pose: stand(81, { near: [83, 177], far: [79, 177] }), say: `Bench against a wall, your back to it, the ${weight} by your toes`, hold: none, kit: waits },
      { pose: { ...EDGE, lean: 37, nod: 24, arms: hands([47, BENCH.y - thick - 2]) }, say: `Sit on the edge, hands on the ${pad} beside you`, hold: none, kit: waits },
      { pose: { ...EDGE, arms: hands([60, 115]) }, say: `Lay the ${pad} across your hips`, hold: none, kit: () => [...lap(), ...draw(WEIGHT)] },
      { pose: { ...EDGE, lean: 76, head: -26, arms: hands(WEIGHT) }, say: take, hold: none, kit: () => [...cloth([64, 122], 10, thick, { onHips: true }), ...draw(WEIGHT)] },
      { pose: { ...EDGE, arms: hands(ON_LAP) }, say: `Sit up and set it on the ${pad}`, hold: none, kit: () => [...lap(), ...draw(ON_LAP)] },
      { pose: { ...slide, head: 28, legs: start.legs, arms: hands(held) }, say: `Hold the ${weight}, walk your feet out, slide down against the edge`, hold: none, kit: () => [...cloth([72, 135], -4, thick, { onHips: true }), ...draw(held)] },
    ],
  };
};
const dbThrust = fromEdge({ draw: (at) => dbEnd(at, { r: 11 }), thick: 7, pad: 'towel', weight: 'dumbbell', take: 'Lean forward, back flat, a hand on each end of the dumbbell' });
const ezThrust = fromEdge({ draw: (at) => ezEndSmall(at, { clip: true }), thick: 9, pad: 'pad', weight: 'bar', take: 'Lean forward, back flat, both hands on top of the bar' });

export const GROUND_LEADS = {
  'floor-press': floorPress,
  'ez-floor-press': ezFloor,
  'glute-bridge': bridge,
  'push-up': pushUp,
  'db-hip-thrust': dbThrust,
  'ez-hip-thrust': ezThrust,
};
