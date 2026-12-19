/**
 * Extra marks for the press group's technique pictures (incline and floor
 * presses, shoulder presses, triceps lifts). figure.js is shared by every
 * builder, so what it lacks for this group lives here:
 *
 * - delts(): the shoulder muscle in lime (figure.js muscle() has no
 *   shoulders), drawn on top of the near arm.
 * - triceps(): the triceps in lime on top of the near arm. figure.js draws
 *   its triceps under the near arm, where the arm hides it.
 * - lime(): wraps a card's extra marks so the working muscle shows on the
 *   Start, Bottom and Up cards (never Set up or the Don't card).
 * - lyingFloor(): a pose lying on the floor, knees up, feet flat.
 *
 * Every mark is a figure.js primitive in a theme color.
 */
import { add, mul, sub, unit, lerp2, front, leg, arm, FLOOR, THICK } from './figure.js';

/** The shoulder in lime: the deltoid, a round cap where the upper arm meets the torso. */
export function delts(j, c = 'lime') {
  const toward = unit(sub(j.near.elbow, j.shoulder));
  return [{ k: 'circle', at: add(j.shoulder, mul(toward, 3)), r: 6.5, c }];
}

/** Back of the near upper arm in lime (the triceps), drawn over the arm. */
export function triceps(j, c = 'lime') {
  const n = j.near;
  const d = unit(sub(n.elbow, j.shoulder));
  // the triceps sits on the side of the upper arm away from the forearm's bend
  const toWrist = sub(n.wrist, n.elbow);
  let side = [-d[1], d[0]];
  if (side[0] * toWrist[0] + side[1] * toWrist[1] > 0) side = mul(side, -1);
  const off = mul(side, 1.6);
  return [{ k: 'cap', a: add(lerp2(j.shoulder, n.elbow, 0.28), off), b: add(lerp2(j.shoulder, n.elbow, 0.86), off), w: 5, c }];
}

/**
 * A card's extra marks with the working muscle on top. The page draws
 * extra on the cards (not the looping demo), after the near arm, so a lime
 * mark on the arm stays visible.
 */
export const lime = (mark, more = () => []) => (j) => [...mark(j), ...more(j)];

/**
 * Lying on the floor, head toward +x, knees bent and feet flat. Back on the
 * floor: the torso's underside touches the floor line.
 */
export function lyingFloor(near, far, more = {}) {
  const hipY = FLOOR - THICK.torso / 2;
  return {
    face: -1, hip: [70, hipY], lean: 90, upper: 90, head: 4,
    legs: { near: leg([30, 177], 0, 1), far: leg([36, 177], 0, 1) },
    arms: { near: arm(near, -1), far: arm(far, -1) },
    ...more,
  };
}
