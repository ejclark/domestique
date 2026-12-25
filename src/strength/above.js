/**
 * The second view: a lying press seen from straight above, on the same joints
 * and the same moment as the side view, so the two move as one. It shows what
 * the side hides: how far the elbows open from the sides, and that the
 * dumbbells lie across the lifter. Left to right is the same in both, so a
 * weight stands right over itself when this is drawn above the side view.
 *
 * A lift asks for one with `second` in its move file: { turn, pad }. Every
 * angle here is measured off the joints, never typed in. The body is the front figure lying down
 * (frontBody: the plain look or the ink one), turned a quarter.
 */
import { add, rad, dumbbell, worn, SEG } from './figure.js';
import { frontBody, frontMuscle } from './figure-views.js';
import { jointsOf, toSvg, esc, PIC } from './card.js';
import { gripOf } from './grips.js';

/** How tall the picture is (it is PIC wide). */
export const ABOVE_H = 128;
const MID = ABOVE_H / 2;
const HALF = 18; // the middle of the body to a shoulder

/** The side view's joints as a figure facing you: up the picture is toward the head, `out` is toward its own side. */
function facingUp(j) {
  const up = (p) => 100 + (j.shoulder[0] - p[0]);
  const side = (s, o) => {
    const at = (p, out) => [100 + o * out, up(p)];
    const L = j[s];
    const knee = at(L.knee, 10.5);
    return {
      hip: at(j.hip, 9), knee, ankle: add(knee, [0, 3.5]), toe: add(knee, [o * 1.5, 15]), heel: add(knee, [0, 1]),
      shoulder: at(j.shoulder, HALF), elbow: at(L.elbow, HALF + L.z.elbow), wrist: at(L.wrist, HALF + L.z.wrist), ahead: true,
    };
  };
  const mid = (p) => [100, up(p)];
  return { view: 'front', face: 1, hip: mid(j.hip), mid: mid(j.mid), shoulder: mid(j.shoulder), head: mid(j.head), near: side('near', 1), far: side('far', -1) };
}

/** Points of a figure facing you, laid down: its head to the right, its near side at the bottom of the picture. */
const laid = (x0) => ([x, y]) => [x0 - (y - 100), MID + (x - 100)];
const moved = (prims, T) => prims.map((p) => ({ ...p, ...(p.pts ? { pts: p.pts.map(T) } : {}), ...(p.at ? { at: T(p.at) } : {}), ...(p.a ? { a: T(p.a), b: T(p.b) } : {}) }));

/**
 * The picture as primitives in a PIC x ABOVE_H box, or null for a lift that needs none.
 * @param {object} move @param {object} j the side view's joints now (card.js jointsOf)
 */
export function aboveView(move, j) {
  const told = move.second;
  if (!told || !j.near.z) return null;
  // the far side is drawn a little off in the side view, for depth; from above both sides are the same
  const same = { ...j, far: { ...j.near } };
  const f = facingUp(same);
  const T = laid(j.shoulder[0]);
  const body = frontBody(f, { ...gripOf(move.id), load: { near: [], far: [] } });
  const mark = worn()?.mark ?? ((p) => p);
  const bell = (s, o) => dumbbell(T(f[s].wrist), { deg: 90 + o * told.turn, inset: true });
  // how far out the elbows are at the bottom, measured: an arc from the ribs to the upper arm, and the number
  const reach = [j.shoulder[0] - j.near.elbow[0], j.near.z.elbow];
  const out = (Math.acos(Math.min(Math.max(reach[0] / SEG.upper, 0), 1)) * 180) / Math.PI;
  const seen = (Math.atan2(reach[1], reach[0]) * 180) / Math.PI;
  const low = jointsOf(move, 'bottom').near.wrist[1] - j.near.wrist[1] < 1.5;
  const angle = (o) => {
    const from = T(f[o > 0 ? 'near' : 'far'].shoulder);
    const to = (deg, r) => add(from, [-r * Math.cos(rad(deg)), o * r * Math.sin(rad(deg))]);
    return [
      { k: 'line', pts: [to(4, 14), to(4, 46)], w: 2, c: 'cyan', dash: [4, 3] },
      { k: 'line', pts: Array.from({ length: 9 }, (_, i) => to(4 + ((seen - 14) * i) / 8, 38)), w: 3, c: 'cyan' },
    ];
  };
  const hands = body.hands?.() ?? ['near', 'far'].map((s) => ({ k: 'circle', at: f[s].wrist, r: 5.5, c: 'body', stroke: 'bg', sw: 1.6 }));
  const pad = told.pad ? [{ k: 'rect', x: told.pad.x0 - 4, y: MID - 13, w: told.pad.x1 - told.pad.x0 + 8, h: 26, rx: 5, c: 'panel', stroke: 'far', sw: 2.2 }] : [];
  return [
    { k: 'rect', x: 0.8, y: 0.8, w: 198.4, h: ABOVE_H - 1.6, rx: 8, c: 'bg', stroke: 'rule', sw: 1 },
    ...pad,
    ...moved([...body.farArm, ...body.farLeg, ...body.trunk], T).map(mark),
    ...(move.muscles.includes('chest') ? moved(frontMuscle(f, 'chest'), T).map(mark) : []),
    ...moved(body.nearArm, T).map(mark),
    ...bell('near', 1), ...bell('far', -1), // over the elbows, in the hands
    ...moved(hands, T).map(mark),
    ...(low ? [...angle(1), ...angle(-1), { k: 'text', at: [T(f.near.shoulder)[0] - 50, T(f.near.shoulder)[1] + 26], s: `${Math.round(out / 5) * 5}°`, size: 15, c: 'cyan', anchor: 'end', weight: 800 }] : []),
    { k: 'text', at: [8, 14], s: 'From above', size: 10, c: 'text', anchor: 'start', weight: 800 },
  ];
}

/** The second view as an SVG string at a moment of the rep (0..1), the same `at` the side view is given; '' for a lift with none. */
export function aboveSvg(move, at) {
  const prims = aboveView(move, jointsOf(move, at));
  return prims ? `<svg class="st-fig" viewBox="0 0 ${PIC} ${ABOVE_H}" role="img" aria-label="${esc(`${move.name}, seen from above`)}" font-family="Manrope, ui-sans-serif, system-ui, sans-serif">${prims.map(toSvg).join('')}</svg>` : '';
}
