/**
 * Drawing helpers for the pulling lifts (rows, rear-delt work, bands) that
 * figure.js doesn't have. figure.js's muscle() knows the leg and push
 * muscles only, and card.js paints move.muscles with it, so a pulling move
 * leaves muscles empty and paints its own lime here, through its hold():
 * hold's near list is drawn after the torso and before the near arm, on
 * the rep cards only (never Set up or Don't), the same rule card.js keeps.
 * Also: a band anchor (door anchor or a post), and a small top-down view of
 * the shoulders and arms for moves whose arms travel out to the sides,
 * which a side view can't show. Same primitives and colors as figure.js.
 */
import { THICK, add, sub, mul, unit, lerp2, front, rad } from './figure.js';

/** Muscles a pulling move may paint (all named in library.js muscles/also). */
export const PULL_MUSCLES = ['back', 'rear-delts', 'biceps'];

/** Lime on a pulling muscle of a posed figure. */
export function pullMuscle(j, name, c = 'lime') {
  const f = front(j);
  const n = j.near;
  switch (name) {
    // the lats and mid-back: a band down the back side of the torso
    case 'back': return [{ k: 'cap', a: add(lerp2(j.hip, j.shoulder, 0.3), mul(f, -6.5)), b: add(lerp2(j.hip, j.shoulder, 0.82), mul(f, -6.5)), w: 9, c }];
    // the back of the shoulder
    case 'rear-delts': return [{ k: 'circle', at: add(j.shoulder, mul(f, -7)), r: 6.5, c }];
    case 'biceps': {
      const d = unit(sub(n.elbow, j.shoulder));
      const off = mul([-d[1], d[0]], 2.2);
      return [{ k: 'cap', a: add(lerp2(j.shoulder, n.elbow, 0.3), off), b: add(lerp2(j.shoulder, n.elbow, 0.85), off), w: 5, c }];
    }
    default: throw new Error(`unknown pulling muscle ${name}`);
  }
}

/** The lime marks for a card: rep cards only (not Set up, Finish or Don't). */
export function paint(j, card, names) {
  if (card === 'setup' || card === 'finish' || card === 'mistake') return [];
  return names.flatMap((m) => pullMuscle(j, m));
}

/**
 * A dumbbell held with a neutral grip, seen from the side: its handle
 * points at you, so you see the near head end-on (a hexagon) with the far
 * head peeking out behind it. The fist is drawn over its middle.
 */
export function dbEnd(at, { r = 10, faint = false } = {}) {
  const hex = (o, c, sw) => ({ k: 'poly', pts: Array.from({ length: 6 }, (_, i) => add(add(at, o), [r * Math.cos(rad(30 + 60 * i)), r * Math.sin(rad(30 + 60 * i))])), c: 'panel', stroke: c, sw });
  return [hex([4, -3], 'far', 2), hex([0, 0], faint ? 'far' : 'kit', 2.6)];
}

/** A band anchor: a door edge with a strap, the anchor point at y. */
export function doorAnchor(x, y) {
  return [
    { k: 'rect', x: x - 3, y: 34, w: 8, h: 148, rx: 1, c: 'panel', stroke: 'kit', sw: 2.2 },
    { k: 'circle', at: [x, y], r: 4, c: 'panel', stroke: 'kit', sw: 2.6 },
  ];
}

/** A band from a to b with a hand loop, straight when taut. */
export function taut(a, b, faint = false) {
  return [{ k: 'line', pts: [a, b], w: 3.5, c: faint ? 'far' : 'kit' }];
}

/**
 * A top-down view of the shoulders and both arms in a panel (moves whose
 * arms travel out to the sides). spread: degrees each arm opens from
 * straight ahead (0 = both forward, 90 = a T). band: draw a band between
 * the hands. The lifter faces up the panel.
 */
export function topView(x, y, w, h, spread, { label = 'from above', band = false, ghostSpread = null, c = 'body' } = {}) {
  const cx = x + w / 2;
  const sy = y + h * 0.72;
  const half = 12;
  const armLen = Math.min(w / 2 - 8, h * 0.55);
  const P = [{ k: 'rect', x, y, w, h, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
  const hands = (s) => [-1, 1].map((side) => {
    const a = rad(s);
    const sh = [cx + side * half, sy];
    return [sh, add(sh, [side * Math.sin(a) * armLen, -Math.cos(a) * armLen])];
  });
  if (ghostSpread !== null) for (const [sh, hd] of hands(ghostSpread)) P.push({ k: 'cap', a: sh, b: hd, w: 7, c: 'ghost' });
  const hs = hands(spread);
  if (band) P.push({ k: 'line', pts: [hs[0][1], hs[1][1]], w: 3, c: 'kit' });
  for (const [sh, hd] of hs) P.push({ k: 'cap', a: sh, b: hd, w: 7, c }, { k: 'circle', at: hd, r: 4.5, c });
  P.push({ k: 'cap', a: [cx - half, sy], b: [cx + half, sy], w: 12, c });
  P.push({ k: 'circle', at: [cx, sy - 1], r: 7.5, c }, { k: 'circle', at: [cx, sy - 9], r: 2.4, c: 'panel' });
  P.push({ k: 'text', at: [cx, y + h - 5], s: label, size: 9, c: 'sub', anchor: 'middle', weight: 700 });
  return P;
}

export { THICK };
