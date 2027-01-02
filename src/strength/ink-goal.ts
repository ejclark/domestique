/**
 * How far to go, as a gate: two short dashes beside the very spot where the
 * hand, the hip or the knee should end up, level with it. Cyan while it is
 * still to come (the plan), lime the moment the body gets there (on target).
 * The plain look's dashed line sat wherever there was room, so nobody could
 * tell what had to reach it.
 */
import { sub, len, lerp2, partPoint, THICK } from './figure.ts';

/** The parts that may be asked to reach a height, and how far each one's edge is from its joint. */
const PARTS: [string, number][] = [['wrist', 13], ['elbow', 7], ['knee', 8], ['heel', 5], ['toe', 5]];
const TRUNK: [string, number][] = [['hip', 14], ['shoulder', 13], ['head', 13], ['chest', 3]];
/** When two parts both fit, the one a lifter would be told about: the trunk first, the far side and the elbow last. */
const prefer = (p) => (p.side ? (p.side === 'far' ? 4 : 0) + (p.part === 'elbow' ? 3 : 0) : p.part === 'chest' ? 2 : -4);
/** How near a part must end to the drawn height to be what the height is about. */
const NEAR = 9;
/** A part that hardly travels isn't what is being asked to reach it. */
const MOVES = 6;

/** From the front only the hands are asked to reach a height; a far foot is only standing there. */
const fits = (p, front) => (front ? p.part === 'wrist' : !(p.side === 'far' && (p.part === 'toe' || p.part === 'heel')));
const spot = (j, part) => (part === 'chest' && j.view !== 'front' ? partPoint(j, 'chest') : j[part]);

/** The part the move's depth line is about: it travels, and ends nearest that height (and that place, when two tie). */
export function reaching({ x0, x1, y }, from, to) {
  const mid = (x0 + x1) / 2;
  const list: {part: string, side?: string, r: number, a: number[], b: number[]}[] = [
    ...TRUNK.map(([part, r]) => ({ part, r, a: spot(from, part), b: spot(to, part) })),
    ...['near', 'far'].flatMap((s) => PARTS.map(([part, r]) => ({ part, side: s, r, a: from[s][part], b: to[s][part] }))),
  ].filter((p) => fits(p, to.view === 'front') && len(sub(p.b, p.a)) > MOVES && Math.abs(p.b[1] - y) < NEAR * (to.view === 'front' || p.part === 'hip' ? 1.6 : 1));
  const cost = (p) => prefer(p) + Math.abs(p.b[1] - y) + Math.max(Math.abs(p.b[0] - mid) - (x1 - x0) / 2, 0) * 0.25;
  return list.sort((p, q) => cost(p) - cost(q))[0] ?? null;
}

/** The figure's solid parts at the far end: a dash never crosses one. */
const bones = (j, sides = ['near', 'far']) => [[j.hip, j.shoulder, THICK.torso / 2], [j.head, j.head, THICK.head], ...sides.flatMap((s) => { const n = j[s]; return [[n.hip ?? j.hip, n.knee, 8], [n.knee, n.ankle, 6], [n.shoulder ?? j.shoulder, n.elbow, 6], [n.elbow, n.wrist, 5]]; })];
const clear = (p, list) => list.every(([a, b, r]) => { for (let i = 0; i <= 8; i++) if (len(sub(p, lerp2(a, b, i / 8))) < r + 1.5) return false; return true; });

/** The gate for a depth line, t of the way through the rep (0 start, 1 the far end), and a dot on the part that has to reach it, where it is now. None when nothing is meant to arrive there. */
export function goal(depth, from, to, t, now = to) {
  const hit = reaching(depth, from, to);
  if (!hit) return [];
  const twin = to.view === 'front' && hit.side ? [hit.b, to[hit.side === 'near' ? 'far' : 'near'][hit.part]] : [hit.b];
  const c = t > 0.94 ? 'lime' : 'cyan';
  const part = (s) => spot(s ? now[s] : now, hit.part);
  const dots = (to.view === 'front' ? ['near', 'far'] : [hit.side]).map((s) => ({ k: 'circle', at: part(s), r: 2.6, c, stroke: 'bg', sw: 1.4 }));
  const beside = (solid) => twin.flatMap((at) => (to.view === 'front' ? [Math.sign(at[0] - to.hip[0])] : [-1, 1]).flatMap((s) => {
    const y = hit.part === 'hip' || hit.part === 'knee' ? depth.y : at[1];
    const [a, b] = [[at[0] + s * (hit.r + 1), y], [at[0] + s * (hit.r + 13), y]];
    return clear(lerp2(a, b, 0.35), solid) && clear(b, solid) ? [{ k: 'line', pts: [a, b], w: t > 0.94 ? 3.4 : 2.6, c }] : [];
  }));
  const own = beside(bones(to));
  const gate = own.length ? own : beside(bones(to, ['near'])); // no room: over the faint far side is better than no mark
  return gate.length ? [...gate, ...dots] : [];
}
