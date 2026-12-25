/**
 * Gear as things, not lines. A drawing helper that draws a piece of gear
 * (a dumbbell, a bar's end, a pad, a cradle) wraps its primitives in
 * gear(), which marks each one with what it is and where: the moving loops
 * (getin.js) then carry the thing itself, so it keeps its size and shape,
 * instead of guessing from loose lines. The mark is a symbol key, so it
 * travels with { ...copies } and never reaches the page or a JSON file.
 *
 * A mark: { kind, at, deg, scale, faint, side, make }
 *   kind   'db', 'bar', 'towel', ... two marks of one kind are the same sort of thing
 *   at     its middle; deg: the way its handle points; scale: how much its
 *          length foreshortens (1: side on)
 *   yaw    how far a dumbbell's handle is turned to point at you (0: side on)
 *   cup    held by its top end on purpose, both palms under the plate
 *   make   (at, { deg, scale, faint }) -> its primitives, drawn anywhere
 *   side   'far' when it is in the far hand but drawn bright, in front
 *   onHips it lies on the hips (a towel under the weight) and goes with them
 *   still  scenery (a cradle): it never moves and stays in the picture
 */
export const GEAR = Symbol('gear');

/** Primitives marked as one piece of gear. */
export function gear(prims, mark) {
  const g = { deg: 0, scale: 1, yaw: 0, faint: false, ...mark };
  return prims.map((p) => ({ ...p, [GEAR]: g }));
}

/** Primitives with their marks off (gear drawn small in a panel is a picture of gear). */
export const unmarked = (prims) => prims.map((p) => { const q = { ...p }; delete q[GEAR]; return q; });

/** The gear in a primitive list, in drawing order: [{ ...mark, prims }]. A ghosted copy (where it was, where it goes) isn't gear. */
export function gearIn(prims) {
  const by = new Map();
  for (const p of prims) {
    const g = p[GEAR];
    if (!g) continue;
    if (!by.has(g)) by.set(g, []);
    by.get(g).push(p);
  }
  return [...by].filter(([, list]) => !list.some((p) => p.c === 'ghost' || p.stroke === 'ghost')).map(([g, list]) => ({ ...g, prims: list }));
}
