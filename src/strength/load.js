/**
 * How hard a muscle works at one moment of a rep, 0..1, read from the pose alone, so any pace, pause or hold is right.
 *
 * A weight hangs straight down. What it asks of a joint is its lever: how far it is from that joint, level with the floor
 * (Elliott 1989 watched a pressed bar's lever about the shoulder shrink all the way up). So the load is the lever now
 * against the longest one in the rep. Where that says nothing (a band, a plank, a weight that stays over the joint), it is steady.
 * Lowering is a quarter dimmer than lifting: a small study of dumbbell presses measured a bigger gap than that in the chest
 * (74 against 127, PMC4590897). It says which part of the rep is heavy, not how many newtons.
 */
import { jointsOf } from './card.js';
import { FLOOR, lerp2 } from './figure.js';

const across = (a, b, z = 0) => Math.hypot(a[0] - b[0], z);
const middle = (s) => lerp2(s.heel, s.toe, 0.5);
/** A foot off the floor carries the weight itself (a leg machine's roller); one on it carries the lifter. */
const offFloor = (s) => middle(s)[1] < FLOOR - 14;
const arm = (j) => across(j.near.wrist, j.near.shoulder ?? j.shoulder, j.near.z?.wrist ?? 0);
const elbow = (j) => across(j.near.wrist, j.near.elbow, (j.near.z?.wrist ?? 0) - (j.near.z?.elbow ?? 0));
/** Where the lifter's weight comes down: over the middle of the foot, or under the trunk when the feet are split. */
const weight = (j) => (Math.abs(middle(j.near)[0] - middle(j.far)[0]) > 22 ? j.shoulder : middle(j.near));
const knee = (j) => (offFloor(j.near) ? across(j.near.ankle, j.near.knee) : across(j.near.knee, weight(j)));

/** The lever each muscle holds up, in picture units. A muscle with none here is steady. */
const LEVER = {
  chest: arm, delts: arm, 'side-delts': arm, shoulders: arm, back: arm, 'rear-delts': arm,
  biceps: elbow, triceps: elbow,
  quads: knee,
  hamstrings: (j) => (offFloor(j.near) ? knee(j) : across(j.hip, middle(j.near))),
  glutes: (j) => across(j.hip, middle(j.near)),
};
/** A lever shorter than this at its longest is only the drawing's own slack (a press keeps the forearm upright): no claim, so steady. */
const LEAST = 10;

const longest = new Map();
function most(move, name) {
  const k = `${move.id}|${name}`;
  if (!longest.has(k)) longest.set(k, Math.max(...Array.from({ length: 11 }, (_, i) => LEVER[name](jointsOf(move, i / 10)))));
  return longest.get(k);
}
/** Where a lever would claim too much: bands pull harder the longer they get, a hip lift rests at both ends, and a press keeps the forearm upright, so the elbow's lever says nothing about the triceps. */
const steady = (id, name) => /^band-|^face-pull|thrust|bridge/.test(id) || (name === 'triceps' && /press|push-up/.test(id));

/**
 * The load on a muscle at a pose. before: the pose a moment (LATELY) ago, to tell lifting from lowering.
 * @param {object} move @param {string} name @param {object} j @param {object} [before]
 */
export function loadOf(move, name, j, before = null) {
  const lever = LEVER[name];
  if (!lever || steady(move.id, name)) return 1;
  const peak = most(move, name);
  if (peak < LEAST) return 1;
  const high = (q) => (['quads', 'glutes', 'hamstrings'].includes(name) && !offFloor(q.near) ? q.shoulder[1] : offFloor(q.near) && name !== 'chest' && LEVER[name] === knee ? q.near.ankle[1] : q.near.wrist[1]);
  const lifting = before ? Math.min(Math.max((high(before) - high(j)) / 3, -1), 1) : 0;
  return Math.min(lever(j) / peak, 1) * (0.875 + 0.125 * lifting);
}
/** How long ago "a moment ago" is, in seconds. */
export const LATELY = 0.12;
/** How strong its green is under a load, 0..1 laid over the body: there from the first frame, so you see which muscle it is, and full at its hardest. */
export const glow = (load) => 0.45 + 0.55 * load;
