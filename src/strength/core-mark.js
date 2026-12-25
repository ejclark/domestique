/**
 * The core lifts' working-muscle mark. figure.js's muscle() has no belly, so, like the calves and the pulling lifts, a core
 * move leaves `muscles` empty and puts its own lime on as a card's extra: a band down the front of the trunk that bends
 * with the spine. Also the floor pose both core lifts start from.
 */
import { worn, FLOOR, THICK, add, mul, lerp2, front, leg, arm } from './figure.js';

/** Lime down the belly of a posed figure, from the hips to the lower ribs. */
export function core(j) {
  const own = worn()?.muscle(j, 'core', 'lime');
  if (own) return own;
  const off = mul(front(j), 7);
  const at = (a, b, t) => add(lerp2(a, b, t), off);
  const cap = (a, b) => ({ k: 'cap', a, b, w: 7, c: 'lime' });
  return [cap(at(j.hip, j.mid, 0.3), at(j.hip, j.mid, 1)), cap(at(j.hip, j.mid, 1), at(j.mid, j.shoulder, 0.3))];
}

/** The hips of someone lying flat on the floor. */
export const HIP = [86, FLOOR - THICK.torso / 2];
/** On the back on the floor, head to the right, knees over the hips and bent to 90°. */
export const onBack = ({ arms, ...more }) => ({
  face: -1, hip: HIP, lean: 90, upper: 90, head: 0,
  legs: { near: leg([47, 131], -100, 1), far: leg([50, 128], -100, 1) },
  arms: { near: arm(arms[0], -1), far: arm(arms[1], -1) },
  ...more,
});
