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
 * - flareFromAbove(): an inset seen from above, for flared elbows.
 * - overShoulder(): where the hand goes at the top of a press: straight up
 *   over the shoulder joint, arm long with a soft lockout.
 * - ezEndLight(): the EZ bar end-on with small plates (light lifts).
 * - elbowsFromFeet(): an inset of a lifter lying on a bench seen from the
 *   feet, upper arms up: shoulder-width (right) or flared (the fault).
 * - elbowsUpFromAbove(): an inset of a lifter lying down seen from above,
 *   upper arms pointing up (skull crusher): elbows over the shoulders, or
 *   flared out wide (the fault, amber).
 * - kneeDrive(): frame 2 of a two-step set-up: lying back, the near knee
 *   up under the weight (one knee at a time lifts it), the far foot flat.
 *
 * Every mark is a figure.js primitive in a theme color.
 */
import { add, mul, sub, unit, lerp2, front, leg, arm, joints, FLOOR, THICK } from './figure.js';
import { fromAbove } from './figure-views.js';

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

/**
 * The flared-elbow fault seen from above, for a Don't card: figure-views.js
 * fromAbove() with the elbows out in a T (amber rings) over the right
 * angle, about 45° toward the hips (dim). Top-left corner at (x, y).
 * lying: the lifter is flat on their back (the panel says so).
 */
export function flareFromAbove(x, y, { lying = false, right = 45 } = {}) {
  return fromAbove(x, y, 90, { wrong: right, fault: true, lying });
}

/**
 * The hand at the top of a press: straight up (screen up) over the
 * shoulder joint, reach units away. A full arm is 55; 54.7 leaves a soft
 * lockout (the elbow about 3 units off the line), so the arm reads straight.
 */
export function overShoulder(pose, reach = 54.7) {
  const s = joints(pose).shoulder;
  return [s[0], s[1] - reach];
}

/** EZ bar end-on with small plates (a light curl or skull-crusher load). */
export function ezEndLight(at, { faint = false } = {}) {
  const c = faint ? 'far' : 'kit';
  return [
    { k: 'circle', at, r: 10.5, c: 'none', stroke: c, sw: 3 },
    { k: 'circle', at, r: 6.5, c: 'none', stroke: 'far', sw: 1.2 },
    { k: 'circle', at, r: 3.2, c },
  ];
}

/**
 * Lying on a bench, seen from the feet (top-left x, y; 72 x 84): the
 * shoulders across, the upper arms pointing up. Right: arms parallel,
 * shoulder-width (bright). wide: the flared fault drawn too, in tone
 * (amber on the Don't card), the right arms dim behind it.
 */
export function elbowsFromFeet(x, y, { wide = false, tone = 'amber', label = 'from your feet' } = {}) {
  const W = 72;
  const cx = x + W / 2;
  const sy = y + 56;
  const cap = (a, b, w, c) => ({ k: 'cap', a, b, w, c });
  const P = [{ k: 'rect', x, y, w: W, h: 84, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  P.push({ k: 'line', pts: [[x + 14, sy + 12], [x + W - 14, sy + 12]], w: 3, c: 'kit' });
  const right = wide ? 'ghost' : 'body';
  for (const s of [-1, 1]) P.push(cap([cx + s * 13, sy], [cx + s * 13, sy - 30], 7, right), { k: 'circle', at: [cx + s * 13, sy - 30], r: 3.5, c: right });
  P.push(cap([cx - 13, sy], [cx + 13, sy], 12, 'body'), { k: 'circle', at: [cx, sy - 2], r: 7.5, c: 'body' });
  if (wide) {
    for (const s of [-1, 1]) {
      P.push(cap([cx + s * 13, sy], [cx + s * 27, sy - 26], 7, 'body'));
      P.push({ k: 'circle', at: [cx + s * 27, sy - 26], r: 5, c: tone });
    }
  }
  P.push({ k: 'text', at: [cx, y + 80], s: label, size: 9, c: 'sub', anchor: 'middle', weight: 700 });
  return P;
}

/**
 * Two-step set-up, frame 2: the lying pose `base` with the near knee drawn
 * up under the weight (one knee at a time drives it up) and the hands just
 * above it; the far foot stays flat. ankle/foot place the raised shin.
 */
export function kneeDrive(base, wrist, { ankle = [52, 112], foot = 150, far = [5, -2] } = {}) {
  return {
    ...base,
    legs: { near: leg(ankle, foot, 1), far: base.legs.far },
    arms: { near: arm(wrist, -1), far: arm(add(wrist, far), -1) },
  };
}

/**
 * Lying on a bench, seen from above (top-left x, y; 72 x 84), head at the
 * top: the upper arms point up, so each elbow shows as a dot by the
 * shoulder and the forearms reach to the bar past the forehead. Right:
 * elbows about shoulder-width (bright). wide: the flared fault drawn too
 * (amber rings), the right elbows dim behind it.
 */
export function elbowsUpFromAbove(x, y, { wide = false } = {}) {
  const W = 72;
  const cx = x + W / 2;
  const sy = y + 34; // shoulder line
  const barY = y + 10;
  const cap = (a, b, w, c) => ({ k: 'cap', a, b, w, c });
  const P = [{ k: 'rect', x, y, w: W, h: 84, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  const arms = (ex, c) => [-1, 1].flatMap((s) => {
    const elbow = [cx + s * ex, sy - 9];
    return [cap([cx + s * 10, sy], elbow, 5, c), cap(elbow, [cx + s * 8, barY], 4, c), { k: 'circle', at: elbow, r: 3.4, c }];
  });
  // legs, torso, shoulders, head
  for (const s of [-1, 1]) P.push(cap([cx + s * 5, sy + 18], [cx + s * 6, sy + 27], 6, 'body'));
  P.push({ k: 'poly', pts: [[cx - 11, sy - 3], [cx + 11, sy - 3], [cx + 8, sy + 19], [cx - 8, sy + 19]], c: 'body' });
  P.push(cap([cx - 10, sy], [cx + 10, sy], 7, 'body'), { k: 'circle', at: [cx, sy - 14], r: 5.5, c: 'body' });
  P.push(...arms(11, wide ? 'ghost' : 'body'));
  if (wide) {
    P.push(...arms(24, 'body'));
    for (const s of [-1, 1]) P.push({ k: 'circle', at: [cx + s * 24, sy - 9], r: 5, c: 'none', stroke: 'amber', sw: 2 });
  }
  P.push({ k: 'line', pts: [[cx - 22, barY], [cx + 22, barY]], w: 3, c: 'kit' });
  ['seen from above,', 'lying down'].forEach((t, i) => P.push({ k: 'text', at: [cx, y + 73 + i * 8.5], s: t, size: 8, c: 'sub', anchor: 'middle', weight: 700 }));
  return P;
}
