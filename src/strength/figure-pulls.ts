/**
 * Drawing helpers for the pulling lifts (rows, rear-delt work, bands) that
 * figure.ts doesn't have. figure.ts's muscle() knows the leg and push
 * muscles only, and card.ts paints move.muscles with it, so a pulling move
 * leaves muscles empty and paints its own lime here, through its hold():
 * hold's near list is drawn after the torso and before the near arm, on
 * the rep cards only (never Set up or Don't), the same rule card.ts keeps.
 * Also: a band anchor (door anchor or a post), and a small top-down view of
 * the shoulders and arms for moves whose arms travel out to the sides,
 * which a side view can't show. Same primitives and colors as figure.ts.
 */
import { gear, unmarked } from './rig.ts';
import { worn, add, sub, mul, unit, lerp2, front, rad, joints, legGap, body, bench, leg, arm } from './figure.ts';
import type { Mark } from './figure.ts';

/** Muscles a pulling move may paint (all named in library.ts muscles/also). */
export const PULL_MUSCLES = ['back', 'rear-delts', 'biceps'];

/** Lime on a pulling muscle of a posed figure. */
export function pullMuscle(j, name, c = 'lime') {
  const own = PULL_MUSCLES.includes(name) && worn()?.muscle(j, name, c);
  if (own) return own;
  const f = front(j);
  const n = j.near;
  switch (name) {
    // the lats: a band low down the back side of the torso, below where a rowing upper arm crosses it
    case 'back': return [{ k: 'cap', a: add(lerp2(j.hip, j.shoulder, 0.16), mul(f, -6.5)), b: add(lerp2(j.hip, j.shoulder, 0.6), mul(f, -6.5)), w: 9, c }];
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
export function dbEnd(at, { r = 10, faint = false }: { r?: number; faint?: boolean } = {}) {
  const hex = (o, c, sw) => ({ k: 'poly', pts: Array.from({ length: 6 }, (_, i) => add(add(at, o), [r * Math.cos(rad(30 + 60 * i)), r * Math.sin(rad(30 + 60 * i))])), c: 'panel', stroke: c, sw });
  return gear([hex([4, -3], 'far', 2), hex([0, 0], faint ? 'far' : 'kit', 2.6)], { kind: 'db', at, faint });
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
export function topView(x, y, w, h, spread, { label = 'from above', band = false, ghostSpread = null, c = 'body' }: { label?: string; band?: boolean; ghostSpread?: any; c?: string } = {}) {
  const cx = x + w / 2;
  const sy = y + h * 0.72;
  const half = 12;
  const armLen = Math.min(w / 2 - 8, h * 0.55);
  const P: Mark[] = [{ k: 'rect', x, y, w, h, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }];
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


/**
 * A small side view of a whole pose in a panel (top-left x, y; w x h), for
 * a card drawn from the front that needs the hinge seen from the side, or
 * a set-up card that needs one more moment (picking the bar up off the
 * floor). src: the part of the 200-wide view box to show, [x0, y0, x1, y1]
 * with y1 the floor. more(j): kit drawn with the figure (a bar, dumbbells),
 * in view-box units. Never lime: the loop doesn't draw insets.
 */
export function miniSide(pose, x, y, w, h, { label = 'from the side', src = [30, 40, 170, 182], more = () => [] }: { label?: string; src?: any; more?: (...a: any[]) => any } = {}) {
  const j = joints(pose);
  const g = body(j);
  const [x0, y0, x1, y1] = src;
  const k = Math.min((w - 8) / (x1 - x0), (h - 18) / (y1 - y0));
  const ox = x + (w - (x1 - x0) * k) / 2;
  const oy = y + 4;
  const T = (p) => [ox + (p[0] - x0) * k, oy + (p[1] - y0) * k];
  const fit = (p) => {
    const q = { ...p };
    if (p.a) { q.a = T(p.a); q.b = T(p.b); }
    if (p.pts) q.pts = p.pts.map(T);
    if (p.at) q.at = T(p.at);
    for (const f of ['w', 'r', 'sw']) if (p[f] != null) q[f] = p[f] * k;
    if (p.k === 'rect') { [q.x, q.y] = T([p.x, p.y]); q.w = p.w * k; q.h = p.h * k; }
    return q;
  };
  const figure = [...g.farArm, ...g.farLeg, ...g.trunk, ...g.nearLeg, ...unmarked(more(j)), ...g.nearArm].map(fit);
  const floor = T([x0, y1])[1];
  return [
    { k: 'rect', x, y, w, h, rx: 6, c: 'panel', stroke: 'rule', sw: 1 },
    { k: 'line', pts: [[x + 4, floor], [x + w - 4, floor]], w: 1.2, c: 'rule' },
    ...figure,
    { k: 'text', at: [x + w / 2, y + h - 4], s: label, size: 9, c: 'sub', anchor: 'middle', weight: 700 },
  ];
}

/**
 * The flat bench seen from its end (the long side points at you): the pad
 * as a short block on its post. A bar laid across it waits at about knee
 * height, so a beginner picks it up with a small hinge instead of off the
 * floor. pad top at y, centred on x.
 */
export function benchEnd(x, y) {
  return [
    { k: 'line', pts: [[x, y + 8], [x, 179]], w: 5, c: 'kit' },
    { k: 'line', pts: [[x - 13, 179], [x + 13, 179]], w: 5, c: 'kit' },
    { k: 'rect', x: x - 13, y, w: 26, h: 9, rx: 3, c: 'panel', stroke: 'kit', sw: 2.6 },
  ];
}

/**
 * The EZ bar seen end-on with a small plate (a 10 lb Olympic plate is about
 * 0.6 of a 45's width): the starting load, so the picture matches the start
 * line ("bar + 10 a side") instead of drawing a big 45 (fix list r3).
 */
export function ezEndSmall(at, { faint = false, r = 10.5 }: { faint?: boolean; r?: number } = {}) {
  const c = faint ? 'far' : 'kit';
  return gear([
    { k: 'circle', at, r, c: 'none', stroke: c, sw: 3.2 },
    { k: 'circle', at, r: r * 0.55, c: 'none', stroke: 'far', sw: 1.2 },
    { k: 'circle', at, r: 3.4, c },
  ], { kind: 'bar', at, faint });
}

/**
 * A hinge's hips: the knee stays put, a small bend forward of the ankle
 * (HINGE_FEET), and the hips swing back round it by deg (from straight up).
 */
export const HINGE_FEET = { near: leg([101, 177], 0, -1), far: leg([97, 177], 0, -1) };
const HINGE_KNEE = [101 + 40 * Math.sin(rad(8.8)), 177 - 40 * Math.cos(rad(8.8))];
export const hingeHip = (deg) => [HINGE_KNEE[0] - 39.95 * Math.sin(rad(deg)), HINGE_KNEE[1] - 39.95 * Math.cos(rad(deg))];

/**
 * Where the hands are when a weight hangs in front of the legs (a hinge):
 * arms long, the weight as close to straight under the shoulders as the
 * legs let it, resting against them. pose: the hip, lean and legs; gap: from
 * the leg's surface to the hand's middle.
 */
export function onLegs(pose, gap = 3) {
  const j = joints({ ...pose, arms: { near: arm([0, 0], 1), far: arm([0, 0], 1) } });
  const clear = (w) => legGap(j, w) - gap;
  const at = (a) => add(j.shoulder, [54.5 * Math.sin(rad(a)), 54.5 * Math.cos(rad(a))]);
  let a = 60; // from out in front, back toward the legs, until it touches them
  while (a > -25 && clear(at(a - 0.25)) >= 0) a -= 0.25;
  return at(a);
}

/** A numbered step badge (1, 2) for a set-up card drawn as two moments in one picture. */
export function stepBadge(x, y, n) {
  return [
    { k: 'circle', at: [x, y], r: 8, c: 'cyan' },
    { k: 'text', at: [x, y + 4], s: String(n), size: 11, c: 'ink', anchor: 'middle', weight: 800 },
  ];
}

/** The EZ bar's grip from the front in a small panel: hands on the outer angles (top-left x, y). */
export function gripPanel(x, y, { w = 78, h = 62, label = 'outer angles' }: { w?: number; h?: number; label?: string } = {}) {
  return [
    { k: 'rect', x, y, w, h, rx: 6, c: 'panel', stroke: 'rule', sw: 1 },
    { k: 'text', at: [x + w / 2, y + 14], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 },
    ...outerGrip(x + w / 2, y + h / 2 + 3, w - 10),
    { k: 'text', at: [x + w / 2, y + h - 5], s: label, size: 9, c: 'cyan', anchor: 'middle', weight: 800 },
  ];
}

/**
 * The EZ bar from the front with the hands on the OUTER angles (about
 * shoulder-width): figure.ts ezFront puts them on the inner ones. Small plates.
 */
export function outerGrip(cx, cy, w) {
  const h = w / 2;
  const z = w * 0.07;
  const bar = [[cx - h, cy], [cx - h * 0.42, cy], [cx - h * 0.3, cy - z], [cx - h * 0.18, cy + z], [cx - h * 0.06, cy],
    [cx + h * 0.06, cy], [cx + h * 0.18, cy + z], [cx + h * 0.3, cy - z], [cx + h * 0.42, cy], [cx + h, cy]];
  const p: Mark[] = [{ k: 'line', pts: bar, w: 3, c: 'kit' }];
  for (const s of [-1, 1]) {
    p.push({ k: 'rect', x: cx + s * h * 0.8 - 2.5, y: cy - 9, w: 5, h: 18, rx: 1.5, c: 'panel', stroke: 'kit', sw: 1.8 });
    // the fist sits on the outer slope (between the outer bend and the middle of the angle)
    p.push({ k: 'rect', x: cx + s * h * 0.36 - 5, y: cy - 6, w: 10, h: 12, rx: 4, c: 'body' });
  }
  return p;
}

/**
 * A band anchor with no door strap: a sturdy upright post (a banister, a
 * rack upright) with the band's middle looped round it at y. The owner has
 * no door anchor strap (kit-facts.md, confirmed Dec 19).
 */
export function postAnchor(x: number, y: number) {
  return [
    { k: 'rect', x: x - 5, y: 34, w: 10, h: 148, rx: 2, c: 'panel', stroke: 'kit', sw: 2.4 },
    { k: 'rect', x: x - 7, y: y - 4, w: 14, h: 8, rx: 4, c: 'none', stroke: 'kit', sw: 3 },
  ];
}

/**
 * Picking dumbbells up off the floor (and setting them down) with the knees
 * bent and the back flat (fix list r4): hips sit back and down, chest about
 * 30° above level, hands beside the feet at handle height. A pose for the
 * standing dumbbell lifts' set-up panel and their Finish card.
 */
export function floorPick({ wrist = [117, 172], hip = [70, 142], lean = 62, head = -14, feet = [101, 97] }: { wrist?: any; hip?: any; lean?: number; head?: any; feet?: any } = {}) {
  return {
    hip, lean, head,
    legs: { near: { ankle: [feet[0], 177], foot: 0, bend: -1 }, far: { ankle: [feet[1], 177], foot: 0, bend: -1 } },
    arms: { near: { wrist, bend: 1 }, far: { wrist: add(wrist, [-3, 0]), bend: 1 } },
  };
}

/**
 * The EZ bar's own shelf at home: the REP bench's pad seen from the side,
 * its near end at x 128, the bar laid across that end (end-on) at about
 * knee height (fix list r4: the end of the bench pad, never a post stand).
 */
export const PAD = { x0: 128, x1: 198, y: 140 };
export const ON_PAD = [136, 136];
export const padEnd = () => bench(PAD);

/**
 * Taking the bar off the pad end (and putting it back): knees bend, hips
 * back, chest up, back flat, the bar close to the shins, arms straight
 * down to it. wrist sits just inside the bar's end so the plate shows.
 */
export function ezPick(wrist = [135, 135]) {
  return {
    hip: [80, 118], lean: 46, head: -10,
    legs: { near: leg([100, 177], 0, -1), far: leg([96, 177], 0, -1) },
    arms: { near: arm(wrist, 1), far: arm(add(wrist, [-3, 0]), 1) },
  };
}

/**
 * The EZ bar from the front in a panel (top-left x, y; 80 wide): hands on
 * the outer bends, small plates, a cyan clip outside each plate, and the
 * words under it, two short labels kept apart (fix list r5: "clips on" and
 * the grip read as one phrase, "clips on outer angles"). lines: the
 * label lines, '' for a gap between labels; a bare string is the grip's
 * second label.
 */
export function ezClipsPanel(x, y, lines: string|string[] = ['clips on', 'the ends', '', 'hands on the', 'outer bends']) {
  if (typeof lines === 'string') lines = ['clips on', 'the ends', '', 'outer bends,', lines];
  const w = 80;
  const cx = x + w / 2;
  const cy = y + 30;
  const bw = w - 10;
  const P: Mark[] = [{ k: 'text', at: [cx, y + 12], s: 'front view', size: 9, c: 'sub', anchor: 'middle', weight: 700 },
    ...outerGrip(cx, cy, bw)];
  for (const s of [-1, 1]) P.push({ k: 'rect', x: cx + s * (bw / 2) * 0.91 - 2, y: cy - 6, w: 4, h: 12, rx: 1, c: 'cyan' });
  let ty = y + 52;
  for (const s of lines) {
    if (!s) { ty += 5; continue; }
    P.push({ k: 'text', at: [cx, ty], s, size: 9, c: 'cyan', anchor: 'middle', weight: 800 });
    ty += 10;
  }
  return [{ k: 'rect', x, y, w, h: ty - y - 2, rx: 6, c: 'panel', stroke: 'rule', sw: 1 }, ...P];
}

/**
 * Check your back with your phone (fix list r7: the old phone-with-a-lens
 * and sight line read as a film icon): a phone standing on a small tripod,
 * its middle at hip height (x, y: the phone's centre), plain words beside
 * or above it saying what to do. No lens, no sight line.
 */
export function phoneStand(x, y, { floor = 182 }: { floor?: number } = {}) {
  const foot = y + 13;
  return [
    // the tripod: a post under the phone and three legs to the floor
    { k: 'line', pts: [[x, y + 10], [x, foot]], w: 2.2, c: 'rule' },
    { k: 'line', pts: [[x, foot], [x - 9, floor - 1]], w: 2, c: 'rule' },
    { k: 'line', pts: [[x, foot], [x, floor - 1]], w: 2, c: 'rule' },
    { k: 'line', pts: [[x, foot], [x + 9, floor - 1]], w: 2, c: 'rule' },
    // the phone upright on its clamp, screen toward you
    { k: 'rect', x: x - 6.5, y: y - 11, w: 13, h: 22, rx: 2.5, c: 'panel', stroke: 'cyan', sw: 2 },
    { k: 'rect', x: x - 4, y: y - 8, w: 8, h: 15, rx: 1, c: 'cyan' },
  ];
}

/** Plain words in the picture, one text primitive a line (cyan: the plan). at: the first line's start. */
export function planWords(at, lines, { size = 9, gap = 10, anchor = 'start' }: { size?: number; gap?: number; anchor?: string } = {}) {
  return lines.map((s, i) => ({ k: 'text', at: [at[0], at[1] + i * gap], s, size, c: 'cyan', anchor, weight: 800 }));
}

/** The words for the back check, in lines that fit across the top of a card (r7 wording, cut short in r8). */
export const PHONE_WORDS = ['Back flat? Film one set from the', 'side, phone at hip height.'];

/**
 * Where the dumbbells come from (fix list r7): a SelectTech cradle on the
 * floor (dim: the stand, not the load), a dashed cyan arrow to the
 * dumbbells set down beside the feet. at: where the dumbbells sit.
 */
export function fromCradle(at, { x0 = 150, w = 44, n = 2, label = 'cradles' }: { x0?: number; w?: number; n?: number; label?: string } = {}) {
  const P = [
    ...gear([{ k: 'rect', x: x0, y: 166, w, h: 15, rx: 3, c: 'panel', stroke: 'rule', sw: 2 }], { kind: 'cradle', still: true }),
    { k: 'text', at: [x0 + w / 2, 162], s: label, size: 9, c: 'sub', anchor: 'middle', weight: 700 },
    ...arrowLine([x0 + 4, 172], add(at, [14, -2])),
  ];
  for (let i = n - 1; i >= 0; i--) P.push(...dbEnd(add(at, [i * 4, 0]), { faint: i > 0 }));
  return P;
}

const arrowLine = (a, b) => {
  const d = unit(sub(b, a));
  const n = [-d[1], d[0]];
  return [
    { k: 'line', pts: [a, b], w: 2.2, c: 'cyan', dash: [4, 3] },
    { k: 'poly', pts: [b, add(add(b, mul(d, -7)), mul(n, 4)), add(add(b, mul(d, -7)), mul(n, -4))], c: 'cyan' },
  ];
};

/** A straight edge laid on the back, hip to head: what "back one straight line" looks like (cyan: the plan). */
export function flatEdge(j, { off = 14.5 }: { off?: number } = {}) {
  const d = sub(j.head, j.hip);
  const u = unit(d);
  const n = [u[1], -u[0]]; // the back side (up, for a torso leaning toward +x)
  return [{ k: 'line', pts: [add(add(j.hip, mul(n, off)), mul(u, -8)), add(add(j.head, mul(n, off)), mul(u, 4))], w: 2.2, c: 'cyan', dash: [5, 3] }];
}

/**
 * Hips square, seen from above (top-left x, y; 56 x 50): the pelvis level
 * across, both hip points facing the floor (bright, on a cyan level line),
 * and the open hip it must not turn into (dim, rotated). For the
 * single-leg RDL, where a side view can't show the hip opening (fix list r4).
 */
export function hipsFromAbove(x, y, { w = 56, h = 50, label = 'hips level' }: { w?: number; h?: number; label?: string } = {}) {
  const cx = x + w / 2;
  const cy = y + 20;
  const half = 15;
  const bar = (deg, c) => {
    const d = [Math.cos(rad(deg)) * half, Math.sin(rad(deg)) * half];
    return [{ k: 'cap', a: sub([cx, cy], d), b: add([cx, cy], d), w: 9, c }, { k: 'circle', at: sub([cx, cy], d), r: 3.4, c: 'panel' }, { k: 'circle', at: add([cx, cy], d), r: 3.4, c: 'panel' }];
  };
  return [
    { k: 'rect', x, y, w, h, rx: 6, c: 'panel', stroke: 'rule', sw: 1 },
    ...bar(-28, 'ghost'),
    { k: 'line', pts: [[x + 5, cy], [x + w - 5, cy]], w: 1.6, c: 'cyan', dash: [3, 2.5] },
    ...bar(0, 'body'),
    { k: 'text', at: [cx, y + h - 15], s: 'from above', size: 8, c: 'sub', anchor: 'middle', weight: 700 },
    { k: 'text', at: [cx, y + h - 5], s: label, size: 9, c: 'cyan', anchor: 'middle', weight: 800 },
  ];
}

/**
 * The incline bench seen from its top end, the lifter lying chest-down on
 * it and facing you (rear-delt fly, fix list r5): the back pad's end under
 * the chin, its frame running down to the seat behind, the wide front foot
 * on the floor. Meant to sit OVER the trunk and legs and UNDER the arms
 * (a front-view move draws it first in hold().near, so the looping demo
 * keeps it too): it hides the lower torso and hips the way the real pad
 * does, so the figure reads as lying on the bench, not standing. cx: the
 * bench's centre line; top: the pad end's top edge.
 */
export function padFront(cx, top, { half = 17, low = 156 }: { half?: number; low?: number } = {}) {
  return [
    // the frame under the pad and the wide front foot
    { k: 'line', pts: [[cx, low - 4], [cx, 178]], w: 7, c: 'kit' },
    { k: 'line', pts: [[cx - 26, 178], [cx + 26, 178]], w: 5, c: 'kit' },
    // the pad running away from you down to the seat (it narrows with distance), then its end under the chin
    { k: 'poly', pts: [[cx - half + 1, top + 10], [cx + half - 1, top + 10], [cx + half - 3, low], [cx - half + 3, low]], c: 'panel', stroke: 'kit', sw: 2.6 },
    { k: 'rect', x: cx - half, y: top, w: 2 * half, h: 12, rx: 4, c: 'panel', stroke: 'kit', sw: 3 },
  ];
}
