/**
 * What is drawn over him while the camera waits at a stop of the lesson (tour.ts): the line or angle to keep, one word beside it with a check, and when he
 * drifts, a big cross on what is wrong and the word for it. Right and wrong never rest on color alone. Plain canvas over the 3D one, sharp at any size.
 */
import { drawMark } from './marks.ts';
import { clamp } from './maths.ts';

/** Eric's pick, Dec 25: a red that is not the muscle's. */
export const OK = '#1fd655', BAD = '#ff1414';

/** Share of the way into wrong at which the cross comes, and the word changes. */
export const TURNS = 0.5;
/** How much of the word is there: it goes out as he turns, so no word ever stands beside the other picture. */
export const wordAt = (drift) => clamp((Math.abs(drift - TURNS) - 0.2) / 0.2);

/** Points from a to b, one every few centimetres. */
export const along = (a, b) => { const n = Math.ceil(Math.hypot(...a.map((v, i) => v - b[i])) / 0.05) + 1; return Array.from({ length: n + 1 }, (_, i) => a.map((v, j) => v + ((b[j] - v) * i) / n)); };
/** The word's place: beside what it names or over or under it, off him, on the picture and off the column of words a wide screen has on its left; the nearest of those.
 * sides: how much of the picture on the left and right lies under the page's own words.
 * flesh: points along his limbs and the lines. With them it may also sit close by, in the open space between an arm and his side, as long as it covers none of them. */
export function placeWord([x, y]: number[], [w, h], [W, H], body, gap, sides = [0, 0], flesh = null) {
  const edge = gap * 0.6, from = Math.max(edge + (W > H * 1.2 ? W * 0.2 : 0), sides[0]), inside = ([a, b]: number[]) => [clamp(a, from, Math.max(from, W - Math.max(edge, sides[1]) - w)), clamp(b, edge, Math.max(edge, H - edge - h))];
  const [l, r, t, b] = [Math.min(...body.map((p) => p[0])), Math.max(...body.map((p) => p[0])), Math.min(...body.map((p) => p[1])), Math.max(...body.map((p) => p[1]))];
  const places = [[Math.max(x, r) + gap, y - h / 2], [Math.min(x, l) - gap - w, y - h / 2], [x - w / 2, Math.min(t, y - gap) - gap - h], [x - w / 2, b + gap]];
  if (flesh) { const g = gap * 1.9; places.push([x + g, y - h / 2], [x - g - w, y - h / 2], [x - w / 2, y - g - h], [x - w / 2, y + g]); }
  const covers = ([a, c]: number[]) => flesh.filter(([p, q]) => p > a - gap * 0.7 && p < a + w + gap * 0.7 && q > c - gap * 0.7 && q < c + h + gap * 0.7).length;
  const hits = flesh ? covers : ([a, c]: number[]) => Math.max(0, Math.min(a + w, r) - Math.max(a, l)) * Math.max(0, Math.min(c + h, b) - Math.max(c, t));
  const off = ([a, c]: number[]) => Math.hypot(a + w / 2 - x, c + h / 2 - y);
  return places.map(inside).sort((p, q) => hits(p) - hits(q) || off(p) - off(q))[0];
}

/** A cross where it goes wrong, in no color of its own: a light one with a dark edge. show: 0..1 */
export function drawCross(x, [a, b], r, show) {
  x.save(); x.globalAlpha = clamp(show); x.lineCap = 'round';
  for (const [c, w] of [['#04070e', 0.75], ['#f2f7ff', 0.32]] as [string, number][]) { x.strokeStyle = c; x.lineWidth = r * w; x.beginPath(); for (const s of [1, -1]) { x.moveTo(a - r, b - r * s); x.lineTo(a + r, b + r * s); } x.stroke(); }
  x.restore();
}

/** The white of the words beside a mark: --cue in the garage (theme.css). */
const SAID = '#ffffff';
/** A few words beside a mark (drawn.ts), white with a dark edge. under: below the point, in its middle; else to the right of it. The other arm's picture is turned round, words and all, so there they are drawn the other way first. */
export function drawSaid(x, W, H, project, { at, text, show, under = false, font, mirrored = false }) {
  const [a, b] = project(at), size = Math.max(13, Math.min(H / 26, W / 34)); x.save(); x.globalAlpha = clamp(show); x.translate(a * W, b * H); if (mirrored) x.scale(-1, 1);
  x.font = `700 ${size}px ${font}`; x.textAlign = under ? 'center' : mirrored ? 'right' : 'left'; x.textBaseline = under ? 'top' : 'middle'; x.lineJoin = 'round'; x.lineWidth = size * 0.28; x.strokeStyle = '#04070e'; x.strokeText(text, 0, under ? size * 0.35 : 0); x.fillStyle = SAID; x.fillText(text, 0, under ? size * 0.35 : 0); x.restore();
}

/**
 * @param project a point in the room, to shares of the picture
 * @param o body: points round him; limbs: points along his arms, legs and trunk; by: where the crosses end up, for the word beside them; sides: placeWord's
 */
export function drawStop(x: CanvasRenderingContext2D, W: number, H: number, project: (p: number[]) => number[], { mark, show, drift, ok = '', wrong = '', cross, body, by = cross, limbs = null, font, sides }: {mark: Loose, show: number, drift: number, ok?: string, wrong?: string, cross: number[][], body: number[][], by?: number[][], limbs?: number[][], font: string, sides?: number[]}) {
  if (show < 0.01) return;
  const on = (p) => { const [a, b] = project(p); return [a * W, b * H]; }, k = Math.min(H / 720, W / 760), bad = drift > TURNS;
  // the line is there from the first moment to the last, and a red one where too far begins; never the small signs (one layer first), and nothing filled in: no color lands on his body
  drawMark(x, W, H, project, { ...mark, label: null, words: null, faint: [], fills: [], edges: bad ? mark?.edges ?? [] : [], signs: [] }, null, show);
  x.save(); x.globalAlpha = show * clamp((drift - TURNS) * 4); x.lineCap = 'round';
  if (x.globalAlpha > 0.01) for (const p of cross) { const [a, b] = on(p), r = 26 * k; for (const [c, w] of [['#04070e', 21], ['#f2f7ff', 15], [BAD, 10]] as [string, number][]) { x.strokeStyle = c; x.lineWidth = w * k; x.beginPath(); x.moveTo(a - r, b - r); x.lineTo(a + r, b + r); x.moveTo(a + r, b - r); x.lineTo(a - r, b + r); x.stroke(); } }
  const word = bad ? wrong : `✓ ${ok}`.trim(), size = 34 * k, o = show * (wrong ? wordAt(drift) : 1);
  if (o > 0.01) {
    x.globalAlpha = o; x.font = `700 ${size}px ${font}`; x.textAlign = 'center'; x.textBaseline = 'middle';
    const w = x.measureText(word).width + 34 * k, h = size + 20 * k, marks = bad ? by.map(on) : [mark.label].flat(Array.isArray(mark.label[0]) ? 1 : 0).map(on);
    const [l, t] = placeWord(marks.reduce((a, b) => (b[0] > a[0] ? b : a)), [w, h], [W, H], [...body.map(on), ...marks], 26 * k, sides, limbs && [...limbs, ...(mark.holds ?? []).flatMap(([a, b]) => along(a, b))].map(on).concat(bad ? marks.flatMap(([a, b]) => [-26, 0, 26].flatMap((u) => [-26, 0, 26].map((v) => [a + u * k, b + v * k]))) : marks));
    x.fillStyle = '#04070ee0'; x.strokeStyle = bad ? BAD : OK; x.lineWidth = 3 * k; x.beginPath(); x.roundRect(l, t, w, h, h / 2); x.fill(); x.stroke(); x.fillStyle = '#f2f7ff'; x.fillText(word, l + w / 2, t + h / 2 + k);
  }
  x.restore();
}
