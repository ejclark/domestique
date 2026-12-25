/**
 * Getting up: from where a set ends to standing, in one move with no cut, two to four seconds. The rest after a set can open
 * with it, so the figure is on its feet when the next lift begins.
 *
 *   getUp(ex)                       from that lift's own start pose, hands empty, beside its own bench; null when it ends standing
 *   getUp('up' | 'down' | 'seated') the same from a typical one: lying face up, lying face down, seated
 *     -> { sec, kind, joints(t), pose(t), svg(t, { box }), box, stand }     t: seconds; stand: the pose it ends in
 *
 * The poses are data, read off the lift where they touch it (its feet, its hips), so a corrected drawing corrects these too.
 */
import { add, arm, joints, body, FLOOR } from './figure.js';
import { tween } from './tween.js';
import { cardFrame, scaled, toSvg, reach, PIC } from './card.js';
import { moveFor } from './technique.js';
import { fromStart } from './leadin.js';
import { stand } from './leads/stand.js';

/** One lift that ends each way. */
const TYPICAL = { up: 'db-bench', down: 'leg-curl', seated: 'seated-ohp' };
const hands = (near, by, bend) => ({ near: arm(near, bend), far: arm(add(near, by), bend) });
const plain = (pose) => { const j = joints(pose); const one = (s) => ({ wrist: j[s].wrist, bend: pose.arms[s].bend }); return { ...pose, arms: { near: one('near'), far: one('far') } }; };
const over = (p) => (p.legs.near.ankle[0] + p.legs.far.ankle[0]) / 2;

/** Which way a lift leaves you (besides the three: 'floor' on the mat, 'plank' on hands and toes, 'leaning' on a pad): null for one done on your feet or hands. */
export function kindOf(move) {
  const { pose } = move.cards.start;
  if (move.cards.start.view === 'front' || pose.view === 'front') return null;
  const [hip, lean] = [pose.hip, pose.lean * (pose.face ?? 1)];
  if (hip[1] < 118) return null; // on your feet
  if (hip[1] > 155) return 'floor';
  if (lean < -55) return 'up';
  if (lean > 60) return joints(pose).near.wrist[1] > FLOOR - 8 ? 'plank' : 'down';
  return lean > 30 ? 'leaning' : 'seated';
}

/** The poses between, each [seconds to get there, pose]. f: which way he faces. */
const WAYS = {
  // curl up off the bench, hands to the knees, then the chest goes over the feet and the legs do the rest
  up(p, f) {
    const [hx, hy] = p.hip;
    const knee = joints(p).near.knee;
    return [
      [0.5, { ...p, lean: p.lean, upper: p.lean + f * 26, head: f * 16, arms: hands([hx + f * 4, hy - 26], [5, -2], p.arms.near.bend) }],
      [0.7, { ...p, hip: [hx + f * 2, hy + 1], lean: -f * 30, upper: -f * 8, head: f * 6, arms: hands([knee[0] - f * 14, knee[1] - 12], [5, -2], -f) }],
      ...WAYS.seated({ ...p, hip: [hx + f * 2, hy + 2], lean: 0 }, f),
    ];
  },
  seated(p, f) {
    const knee = joints(p).near.knee;
    const x = over(p);
    const flat = (l) => ({ ...l, ankle: [l.ankle[0], 177], foot: f === 1 ? 0 : 180 });
    const feet = { near: flat(p.legs.near), far: flat(p.legs.far) };
    return [
      [0.85, { ...p, legs: feet, hip: [p.hip[0] + f * Math.min(Math.abs(p.hip[0] - x) * 0.3, 14), p.hip[1] - 1], lean: f * 38, upper: f * 42, head: -f * 12, arms: hands([knee[0] - f * 8, knee[1] - 8], [5, -2], -f) }],
      [1.25, stand(x, { face: f, near: feet.near.ankle, far: feet.far.ankle })],
    ];
  },
  // sit up, feet in, a hand behind; squat over the feet; up
  floor(p, f) {
    const [hx, hy] = p.hip;
    const A = hx + f * 26;
    const foot = f === 1 ? 0 : 180;
    const feet = { near: { ankle: [A, 177], foot, bend: -f }, far: { ankle: [A - f * 4, 177], foot, bend: -f } };
    const flat = p.lean * f < -60;
    return [
      ...(flat ? [[0.5, { ...p, upper: p.lean + f * 26, head: f * 16, arms: hands([hx + f * 6, hy - 24], [4, -2], p.arms.near.bend) }]] : []),
      [0.8, { ...p, hip: [hx, 168.5], lean: -f * 16, upper: -f * 10, head: f * 6, legs: feet, arms: hands([hx + f * 14, 146], [4, -1], -f) }],
      [0.9, { ...p, hip: [hx + f * 6, 157], lean: f * 45, upper: f * 45, head: -f * 18, legs: feet, arms: hands([A + f * 7, 170], [4, -1], -f) }],
      [1.2, stand(A - f * 2, { face: f, near: feet.near.ankle, far: feet.far.ankle })],
    ];
  },
  // the way down onto the hands, backward: one foot in, the other, and up
  plank(p, f, move) {
    const lead = fromStart(move).cards;
    return [[0.9, lead['lead-3'].pose], [0.8, lead['lead-2'].pose], [1.2, lead['lead-1'].pose]];
  },
  // off the pad onto the feet
  leaning(p, f) {
    const x = p.hip[0] - f * 34;
    return [
      [0.8, { ...p, hip: [p.hip[0] - f * 10, p.hip[1] - 8], lean: f * 34, upper: f * 30, head: -f * 4, arms: hands([p.hip[0] + f * 20, p.hip[1] - 12], [4, -2], -f) }],
      [1.3, stand(x, { face: f, near: [x + 2 * f, 177], far: [x - 2 * f, 177] })],
    ];
  },
  // press the chest up, draw the knees in, put one foot on the floor, then the other
  down(p, f) {
    const [hx, hy] = p.hip;
    const j = joints(p);
    const palm = [j.shoulder[0] - f * 4, hy + 5];
    const on = hands(palm, [4, 0], 1);
    const foot = (x) => ({ ankle: [x, 177], foot: f === 1 ? 0 : 180, bend: -f });
    const x = hx + f * 14;
    return [
      [0.6, { ...p, hip: [hx, hy - 2], lean: f * 68, upper: f * 60, head: -f * 20, arms: on }],
      [0.8, { ...p, hip: [hx - f * 4, hy - 35], lean: f * 74, upper: f * 74, head: -f * 8, arms: on, legs: { near: { ankle: [hx - f * 32, hy + 5], foot: f === 1 ? 90 : 90, bend: -f }, far: { ankle: [hx - f * 28, hy + 5], foot: 90, bend: -f } } }],
      [0.8, { ...p, hip: [hx + f * 2, hy - 38], lean: f * 58, upper: f * 58, head: -f * 8, arms: on, legs: { near: foot(x + f * 2), far: { ankle: [hx - f * 28, hy + 5], foot: 90, bend: -f } } }],
      [1.1, stand(x, { face: f })],
    ];
  },
};

const made = new Map();
export function getUp(what) {
  if (!made.has(what)) made.set(what, make(what));
  return made.get(what);
}

function make(what) {
  const move = moveFor(TYPICAL[what] ?? what);
  const kind = TYPICAL[what] ? what : move && kindOf(move);
  if (!kind) return null;
  const from = plain(move.cards.start.pose);
  const f = from.face ?? 1;
  const j0 = joints(from);
  // arms held high come down in front first, not through the head
  const high = kind === 'seated' && j0.near.wrist[1] < j0.head[1];
  const low = high ? { ...from, arms: hands([j0.shoulder[0] + f * 34, j0.shoulder[1] + 14], [4, -2], -f) } : from;
  const keys = [[0, from], ...(high ? [[0.6, low]] : []), ...WAYS[kind]({ ...low, face: f }, f, move)];
  const ends = keys.map((_, i) => keys.slice(0, i + 1).reduce((s, [d]) => s + d, 0));
  const sec = ends.at(-1);
  const ease = (x) => 0.5 - Math.cos(Math.PI * Math.min(Math.max(x, 0), 1)) / 2;
  const pose = (t) => {
    // one push off and one settling: the keys on the way are passed, not stopped at
    const s = t <= 0 ? 0 : t >= sec ? sec : (t / sec + (ease(t / sec) - t / sec) * 0.7) * sec;
    const i = Math.min(ends.findIndex((e) => s <= e) || 1, keys.length - 1);
    return tween(keys[i - 1][1], keys[i][1], (s - ends[i - 1]) / (ends[i] - ends[i - 1]));
  };
  const scene = (t) => {
    const j = joints(pose(t));
    const F = body(j, { grip: 'open', load: { near: [], far: [] } });
    return scaled(move, [...move.kit(j, 'finish'), ...F.farArm, ...F.farLeg, ...F.trunk, ...F.nearLeg, ...F.nearArm]);
  };
  const all = Array.from({ length: 13 }, (_, i) => scene((sec * i) / 12)).flat().filter((p) => p.k !== 'text').map(reach);
  const [x0, x1, y0] = [Math.min(...all.map((b) => b[0])) - 6, Math.max(...all.map((b) => b[2])) + 6, Math.min(...all.map((b) => b[1])) - 4];
  const room = [x0, y0, x1 - x0, FLOOR + 15 - y0].map((v) => Number(v.toFixed(1)));
  return {
    kind, sec, pose, joints: (t) => joints(pose(t)), box: room, stand: keys.at(-1)[1],
    svg: (t, { box = room } = {}) => `<svg class="st-fig" viewBox="${[].concat(box).join(' ')}" role="img" aria-label="Getting up" font-family="Manrope, ui-sans-serif, system-ui, sans-serif">${[...cardFrame(PIC), ...scene(t)].map(toSvg).join('')}</svg>`,
  };
}
