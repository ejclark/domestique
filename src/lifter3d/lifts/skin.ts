/** Where the skin of a posed body is, so a back can lie on a pad and nothing passes through anything. Pure numbers. */
import { turn } from '../maths.ts';

/** Sampled points of the body's skin on the bones whose names match, that `keep(x, y, z)` allows at rest. */
export function skinOf(body, bones = /./, { every = 3, keep = () => true }: { every?: number; keep?: (...a: any[]) => any } = {}) {
  const { pos, who, how, info } = body, heads = info.bones.map((b) => b.head), on = new Set(info.bones.flatMap((b, i) => (bones.test(b.name) ? [i] : []))), pick = [];
  for (let i = 0; i < info.points; i += every) if (on.has(who[i * 4]) && keep(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])) pick.push(i);
  /** Every sampled point, where the pose puts it. */
  const at = (solved) => pick.map((i) => {
    const p = [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], out = [0, 0, 0];
    for (let k = 0; k < 4; k++) { const w = how[i * 4 + k] / 255; if (!w) continue; const b = who[i * 4 + k], s = solved.bones[b], v = turn(s.q, [p[0] - heads[b][0], p[1] - heads[b][1], p[2] - heads[b][2]]); for (let a = 0; a < 3; a++) out[a] += (s.p[a] + v[a]) * w; }
    return out;
  });
  return { at, pick, bone: (n) => info.bones[who[pick[n] * 4]].name };
}
/** How far the nearest of these points is over a plane through `from`, along its `up`; under 0 it is through it. inside(p): only points over the pad itself. */
export function gap(points, from, up, inside: (...a: any[]) => any = () => true) {
  let low = Infinity;
  for (const p of points) if (inside(p)) low = Math.min(low, (p[0] - from[0]) * up[0] + (p[1] - from[1]) * up[1] + (p[2] - from[2]) * up[2]);
  return low;
}
