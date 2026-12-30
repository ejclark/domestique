/**
 * A shoe that bends at the ball of the foot (lifts/gear.js `toes`). The shoes belong to the lifter and every lift on a stage shares them, so what they are bent to belongs to them too, not to the
 * lift that bent them: a lift that left them bent left the next one's toes in the air, all workout long. A lift that comes on puts them flat first (lift.js use).
 */
/** The ball of the foot, along the foot at rest, and over how much of it on each side the sole turns, metres. */
const BALL = 0.15, SOFT = 0.03;
/** What each part of a shoe is at rest, taken once, before anything has bent it; and how far each shoe is bent now, degrees. */
const rest = new WeakMap(), bent = new WeakMap();
const shoesOf = (stage) => stage.lifter?.group?.children.filter((c) => c.isGroup) ?? [];

/** Bend both shoes: { L, R } degrees, 0 flat. Nothing is touched while nothing changes. */
export function bendShoes(stage, to) {
  shoesOf(stage).slice(0, 2).forEach((shoe, i) => {
    const d = to[i ? 'R' : 'L'], was = bent.get(shoe) ?? 0; if (Math.abs(d - was) < 0.05 && (d || !was)) return; bent.set(shoe, d);
    shoe.traverse((m) => {
      if (!m.isMesh) return; const p = m.geometry.attributes.position; if (!rest.has(p)) rest.set(p, p.array.slice()); const flat = rest.get(p);
      for (let n = 0; n < p.count; n++) { const y = flat[n * 3 + 1], z = flat[n * 3 + 2], u = Math.min(Math.max((z - BALL + SOFT) / (2 * SOFT), 0), 1), a = (-d * Math.PI * u) / 180, r = z - BALL; p.array[n * 3 + 1] = u ? y * Math.cos(a) - r * Math.sin(a) : y; p.array[n * 3 + 2] = u ? BALL + y * Math.sin(a) + r * Math.cos(a) : z; }
      p.needsUpdate = true; m.geometry.computeVertexNormals();
    });
  });
}
/** Both soles flat again. */
export const flatShoes = (stage) => bendShoes(stage, { L: 0, R: 0 });
/** How far each is bent now, degrees: [left, right]. */
export const bends = (stage) => shoesOf(stage).slice(0, 2).map((s) => bent.get(s) ?? 0);
