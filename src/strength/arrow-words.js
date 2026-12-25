/**
 * Where an arrow's words go on a small picture ("down / 2 s" beside its
 * arrow). The move files place them for the full card's small type; the same
 * place at the bigger type of a thumbnail or a still ran off the frame or
 * into the body. So on those the words look for room themselves: inside the
 * frame, off everything drawn, as near their arrow and their old place as that allows.
 */
const EDGE = 7; // clear of the frame
const LOW = 178; // and of the floor line
const GAP = 3; // between the words and anything drawn
const STEP = 4;

/** Everything drawn, as points with a thickness: [x, y, half the width]. */
function solid(prims) {
  const out = [];
  const run = (list, r) => list.forEach((a, i) => {
    const b = list[i + 1] ?? a;
    const n = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 4));
    for (let q = 0; q < n; q += 1) out.push([a[0] + ((b[0] - a[0]) * q) / n, a[1] + ((b[1] - a[1]) * q) / n, r]);
  });
  for (const p of prims) {
    if (p.k === 'line') run(p.pts, p.w / 2);
    else if (p.k === 'cap') run([p.a, p.b], p.w / 2);
    else if (p.k === 'poly') run([...p.pts, p.pts[0]], 0);
    else if (p.k === 'circle') out.push([...p.at, p.r]);
    else if (p.k === 'text') { // words already placed: a band through their middle
      const w = p.s.length * p.size * 0.6;
      const x = p.at[0] - (p.anchor === 'end' ? w : p.anchor === 'middle' ? w / 2 : 0);
      run([[x, p.at[1] - p.size * 0.36], [x + w, p.at[1] - p.size * 0.36]], p.size * 0.36);
    } else if (p.k === 'rect') run([[p.x, p.y], [p.x + p.w, p.y], [p.x + p.w, p.y + p.h], [p.x, p.y + p.h], [p.x, p.y]], 0);
  }
  return out;
}
/** How far a point is outside a box [x, y, w, h]; 0 inside it. */
const off = ([px, py], [x, y, w, h]) => Math.hypot(Math.max(x - px, 0, px - x - w), Math.max(y - py, 0, py - y - h));

/** The room some lines of bold text take, at a font size: [w, h]. */
export const roomFor = (lines, size, lead) => [Math.max(...lines.map((l) => l.length)) * size * 0.62, size * 0.75 + (lines.length - 1) * lead];

/**
 * The words' own box, moved to where there is room.
 * @param {[number, number, number, number]} box where the move file puts it: x, y (top left), w, h
 * @param {object[]} shaft the arrow it belongs to @param {object[]} drawn all the rest of the picture
 * @returns {[number, number]} the top left corner
 */
export function placeWords([x0, y0, w, h], shaft, drawn) {
  const own = solid(shaft);
  const others = solid(drawn);
  let best = null;
  const look = (x, y) => {
    const box = [x, y, w, h];
    let near = Infinity;
    for (const q of own) near = Math.min(near, off(q, box) - q[2]);
    if (near > 60) return; // farther off, they belong to nothing
    // most places are out on distance alone, so what they would cover is counted only while they can still win
    let cost = near * 2 + Math.hypot(x - x0, y - y0);
    const count = (list, each) => { for (const q of list) { if (best && cost >= best.cost) return; if (off(q, box) < q[2] + GAP) cost += each; } };
    count(own, 180);
    count(others, 60);
    if (!best || cost < best.cost) best = { cost, at: [x, y] };
  };
  const inside = (v, lo, hi) => Math.min(Math.max(v, lo), hi);
  look(inside(x0, EDGE, 200 - EDGE - w), inside(y0, EDGE, LOW - h));
  for (let x = EDGE; x <= 200 - EDGE - w; x += STEP) for (let y = EDGE; y <= LOW - h; y += STEP) look(x, y);
  return best?.at ?? [inside(x0, EDGE, 200 - EDGE - w), inside(y0, EDGE, LOW - h)];
}
