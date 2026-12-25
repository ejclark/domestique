/**
 * The guideline of a rest's slow rep, written where it is meant: a ring on the part of the body, the words close by, and a line
 * between the two (before, the words stood at the foot of the screen and the eye had to find what they were about). The ring is
 * the film's own where the lift names a part; a guideline that names none gets one from its words. Drawn over the figure in the
 * figure's own units, at a size given in the page's. Pure: the same frame gives the same mark.
 */
import { esc, scaled, reach, poseOf } from './card.js';
import { joints, FLOOR } from './figure.js';
import { moveFor } from './technique.js';

/** The film's ring, as card.js draws it, and the size of ours. */
const RING = /<circle cx="([\d.-]+)" cy="([\d.-]+)" r="13" fill="none"[^>]*\/>/;
const RINGS = new RegExp(RING.source, 'g');
const R = 13;
const EASE_SEC = 0.35;
/** How wide a letter of the page's bold text is, in its own size, and a line's height. */
const LETTER = 0.52;
const LINE = 1.15;

const mid = (p, q, u = 0.5) => [p[0] + (q[0] - p[0]) * u, p[1] + (q[1] - p[1]) * u];
/** What a guideline is about, by its words: the first that fits. j: the figure's joints, as they lie in the picture. */
const PARTS = [
  [/thigh/i, (j) => mid(j.hip, j.near.knee, 0.6)],
  [/heel|shoe/i, (j) => j.near.heel],
  [/ankle/i, (j) => j.near.ankle],
  [/knee|shin/i, (j) => j.near.knee],
  [/forearm/i, (j) => mid(j.near.elbow, j.near.wrist)],
  [/elbow|\barms?\b/i, (j) => j.near.elbow],
  [/chest|rib/i, (j) => mid(j.shoulder, j.mid, 0.4)],
  [/shoulder/i, (j) => j.shoulder],
  [/\bhead|chin|\bears?\b/i, (j) => j.head],
  [/weight|bar\b|hand|palm|wrist|knuckle|dumbbell/i, (j) => j.near.wrist],
  [/hip|glute/i, (j) => j.hip],
  [/back|trunk|torso|belly|body|core|sitting|table|halfway/i, (j) => j.mid],
];
/** null: it is about the whole move, and belongs in the line at the foot. @param {string} say @param {object} j @returns {[number, number]|null} */
export const partFor = (say, j) => PARTS.find(([re]) => re.test(say))?.[1](j) ?? null;

/** The words on two lines at most, as even as they go. */
export function twoLines(say, most = 15) {
  const words = say.split(' ');
  if (say.length <= most) return [say];
  const cuts = words.slice(1).map((_, k) => [words.slice(0, k + 1).join(' '), words.slice(k + 1).join(' ')]);
  return cuts.toSorted((a, b) => Math.max(...a.map((l) => l.length)) - Math.max(...b.map((l) => l.length)))[0];
}

/** The body as points with a thickness, for words that must not lie on it. */
function bodyDots(j) {
  const run = (a, b, r) => Array.from({ length: 7 }, (_, k) => [...mid(a, b, k / 6), r]);
  return [
    [...j.head, 14], ...run(j.shoulder, j.mid, 12), ...run(j.mid, j.hip, 12),
    ...[j.near, j.far].flatMap((s) => [...run(j.hip, s.knee, 9), ...run(s.knee, s.ankle, 7), ...run(j.shoulder, s.elbow, 7), ...run(s.elbow, s.wrist, 6), [...s.wrist, 15], [...s.toe, 5]]),
  ];
}
/** What stands in the picture and isn't moved: the floor, the bench, a rack. As boxes, [x0, y0, x1, y1]. */
export function standing(ex) {
  const move = moveFor(ex);
  const floor = [-1000, FLOOR - 1, 1000, FLOOR + 1];
  if (!move || move.cards.start.view === 'front') return [floor];
  const j = joints(poseOf(move, 'start'));
  return [floor, ...scaled(move, move.kit(j, 'start')).filter((p) => p.k !== 'text').map(reach).filter((b) => b.every(Number.isFinite))];
}
const meets = ({ x, y, w, h }, [x0, y0, x1, y1]) => x < x1 + 2 && x + w > x0 - 2 && y < y1 + 2 && y + h > y0 - 2;
const covers = ({ x, y, w, h }, [px, py, r]) => { const dx = Math.max(x - px, 0, px - x - w); const dy = Math.max(y - py, 0, py - y - h); return Math.max(0, r - Math.hypot(dx, dy)); };

/** The part of the drawing's plane on the screen, [x, y, w, h]: the picture stands at the foot of its room, centered (main.js FLOOR). */
export function seenIn([x, y, w, h], [W, H]) {
  const per = Math.max(w / W, h / H);
  return { per, area: [x + w / 2 - (W * per) / 2, y + h - H * per, W * per, H * per] };
}

/**
 * Where the words go: as near the ring as they can stand clear of the body, for every pose of this guideline, off the bench and
 * inside the room, with a line to the ring that crosses as little of the body as it can.
 * @param {string[]} lines @param {[number, number]} at the ring @param {object[]} poses joints @param {number[]} area @param {number} size letters, in the drawing's units @param {number[][]} [things] standing()
 */
export function placeOf(lines, at, poses, area, size, things = []) {
  const [w, h] = [Math.max(...lines.map((l) => l.length)) * size * LETTER, lines.length * size * LINE];
  const dots = poses.flatMap(bodyDots);
  const inside = (b) => b.x >= area[0] + 2 && b.y >= area[1] + 2 && b.x + w <= area[0] + area[2] - 2 && b.y + h <= area[1] + area[3] - 8;
  let best = null;
  for (let gap = R + 6; gap <= 90; gap += 6) {
    for (let turn = 0; turn < 24; turn += 1) {
      const [c, s] = [Math.cos((turn * Math.PI) / 12), Math.sin((turn * Math.PI) / 12)];
      const far = Math.min(w / 2 / Math.max(Math.abs(c), 1e-6), h / 2 / Math.max(Math.abs(s), 1e-6)); // from the middle of the words to their edge, that way
      const box = { x: at[0] + c * (gap + far) - w / 2, y: at[1] + s * (gap + far) - h / 2, w, h };
      if (!inside(box)) continue;
      const way = Array.from({ length: 6 }, (_, k) => [at[0] + c * (R + 3 + ((gap - R - 3) * k) / 5), at[1] + s * (R + 3 + ((gap - R - 3) * k) / 5)]);
      const over = way.filter((p) => dots.some((d) => Math.hypot(p[0] - d[0], p[1] - d[1]) < d[2])).length;
      const cost = gap + 5 * over + 60 * things.filter((b) => meets(box, b)).length + (6 * dots.reduce((sum, d) => sum + covers(box, d), 0)) / poses.length;
      if (!best || cost < best.cost) best = { ...box, cost };
    }
  }
  return best;
}

/**
 * One guideline, to be put on every frame while it is up.
 * @param {string} say @param {{ex: string, poses: object[], box: number[], room: [number, number], px: number, since: number}} o poses: the figure's joints from now to where this
 *   guideline ends; box: the picture's edges; room: its place on the page, px; px: the letters' size; since: the film's second it came up
 * @returns {(svg: string, t: number, j: object) => string}
 */
export function cueTag(say, { ex, poses, box, room, px, since }) {
  const lines = twoLines(say);
  const { per, area } = seenIn(box, room);
  const size = px * per;
  let place;
  return (svg, t, j) => {
    const own = RING.exec(svg);
    const at = own ? [Number(own[1]), Number(own[2])] : partFor(say, j);
    if (!at) return svg;
    place ??= placeOf(lines, own ? at : partFor(say, poses.at(-1)), poses, area, size, standing(ex));
    if (!place) return svg;
    const o = Math.min(1, Math.max(0, (t - since) / EASE_SEC)).toFixed(2);
    const to = [Math.min(Math.max(at[0], place.x), place.x + place.w), Math.min(Math.max(at[1], place.y), place.y + place.h)];
    const len = Math.hypot(to[0] - at[0], to[1] - at[1]) || 1;
    const edge = mid(at, to, Math.min(1, R / len));
    const x = place.x + place.w / 2;
    const text = lines.map((l, k) => `<tspan x="${x.toFixed(1)}" y="${(place.y + size * (0.9 + k * LINE)).toFixed(1)}">${esc(l)}</tspan>`).join('');
    const c = 'var(--mark-cyan,#22d3ee)';
    return svg.replace('</svg>', `<g class="st-cue" opacity="${o}">${own ? '' : `<circle cx="${at[0].toFixed(1)}" cy="${at[1].toFixed(1)}" r="${R}" fill="none" stroke="${c}" stroke-width="3"/>`}${len > R + 3 ? `<line x1="${edge[0].toFixed(1)}" y1="${edge[1].toFixed(1)}" x2="${to[0].toFixed(1)}" y2="${to[1].toFixed(1)}" stroke="${c}" stroke-width="2"/>` : ''}<text text-anchor="middle" font-size="${size.toFixed(2)}" font-weight="700" fill="${c}" stroke="var(--bg,#020617)" stroke-width="${(size * 0.32).toFixed(2)}" stroke-linejoin="round" paint-order="stroke" style="font-family:var(--font-text)">${text}</text></g></svg>`);
  };
}

/** The frame with no ring: something else is being said, and a ring without its words is a riddle. */
export const noRing = (svg) => svg.replace(RINGS, '');
