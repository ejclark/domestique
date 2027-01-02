/**
 * Where a camera stands for a lift, as directions from the middle of him: { side, three, front, back }, with the lift's own over them.
 * wrong: from where its mistake shows best. A lifter who lies down is never shown upside down: from any of these his head stands no
 * lower in the picture than his hips (Eric, on the bench press: from the foot of the bench, high up). headUp() is that rule as a number.
 */
import { cross, dot, len, mul, sub, unit } from '../maths.ts';

/** From the foot of a flat bench, 60 degrees up: the settled view for showing the elbows. */
export const FOOT_END = [-0.5, 0.866, 0.0001];
export function waysOf(lift, { wrong = false }: { wrong?: boolean } = {}) {
  const f = lift.faces === 'head' ? 1 : -1, lies = (lift.rest || !lift.bench) && !lift.stands && !(lift.bench?.incline > 45); // lying down, "back" is his other side: from behind his head he would hang upside down
  return { side: [0, 0.1, 1], three: [f * 0.72, 0.3, 0.8], front: [f, 0.16, 0.0001], back: lies ? [f * 0.72, 0.3, -0.8] : [-f * 0.72, 0.3, 0.8], ...lift.camera, ...(wrong ? lift.cameraWrong : null) };
}
/** How far his head stands above his hips in the picture taken from `way`, as a share of the distance between them: under 0 he is upside down. */
export function headUp(way, solved) {
  const look = unit(mul(way, -1)), right = unit(cross(look, [0, 1, 0])), up = cross(right, look), d = sub(solved.joints.head, solved.joints.hips);
  return dot(d, up) / len(d);
}
