/**
 * A weight as the thing it is, with its number on it (ADR 0077): two dumbbells, one, a bar with its plates, two pegs, a band.
 * A change of weight is the old one, small and grey, an arrow, and the new one. A picture says "each hand", "fixed pair" and
 * "20 on the bar, 5 a side" without a word; the words stay in the page for a screen reader, and the coach says them (gearStep).
 */
import { BANDS, DEFAULT_KIT, LIGHT_DB, PLATES, perSide } from './library.js';

const NEW = { fill: 'var(--strong)', ink: 'var(--bg)' };
const OLD = { fill: 'var(--dim, #5f6c8f)', ink: 'var(--bg)' };
const box = (x, y, w, h, r, fill) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const word = (x, y, size, fill, t) => `<text x="${x}" y="${y}" text-anchor="middle" font-size="${size}" font-weight="700" fill="${fill}">${t}</text>`;

/** One dumbbell, its number on the handle. A fixed one has six-sided ends: nothing on it turns. */
function dumbbell(x, n, { fill, ink }, fixed) {
  const ends = fixed
    ? [x, x + 74].map((a) => `<path d="M${a + 6} 6H${a + 20}L${a + 26} 25L${a + 20} 44H${a + 6}L${a} 25Z" fill="${fill}"/>`).join('')
    : `${box(x, 11, 9, 28, 3, fill)}${box(x + 11, 2, 15, 46, 4, fill)}${box(x + 74, 2, 15, 46, 4, fill)}${box(x + 91, 11, 9, 28, 3, fill)}`;
  return `${box(x + 22, 10, 56, 30, 4, fill)}${ends}${word(x + 50, 33, String(n).length > 2 ? 21 : 25, ink, n)}`;
}

const TALL = { 45: 48, 25: 42, 10: 34, 5: 27, 2.5: 22 };
const WIDE = { 45: 26, 25: 24, 10: 22, 5: 18, 2.5: 22 };
/** Plates standing on a bar from x outwards, each with its number. dir: 1 to the right, -1 to the left. */
function plates(x, list, dir, { fill, ink }) {
  let at = x;
  return list.map((p) => {
    const w = WIDE[p] ?? 20;
    const left = dir > 0 ? at : at - w;
    at += dir * (w + 2);
    const h = TALL[p] ?? 30;
    return box(left, 25 - h / 2, w, h, 4, fill) + word(left + w / 2, 30, p === 2.5 ? 12 : 14, ink, p);
  }).join('');
}

/** @returns {{svg: string, w: number}} drawn 50 high */
function mark(step, kit, tone) {
  const { load, weight } = step;
  const fixed = Boolean(kit.lightdb) && LIGHT_DB.includes(weight);
  if (load === 'each') return { svg: dumbbell(0, weight, tone, fixed) + dumbbell(108, weight, tone, fixed), w: 208 };
  if (load === 'one') return { svg: dumbbell(0, weight, tone, fixed), w: 100 };
  if (load === 'ez' || load === 'plates') {
    const bar = load === 'ez' ? kit.ezBar ?? 20 : 0;
    const side = perSide((weight - bar) / 2, kit.plates ?? PLATES) ?? [];
    const reach = side.reduce((n, p) => n + (WIDE[p] ?? 20) + 2, 14);
    const mid = 84;
    const w = 2 * reach + mid;
    return { svg: box(0, 22, w, 6, 3, tone.fill) + box(reach, 8, mid, 34, 6, tone.fill) + word(w / 2, 34, 26, tone.ink, weight) + plates(reach - 3, side, -1, tone) + plates(reach + mid + 3, side, 1, tone), w };
  }
  if (load === 'band') return { svg: `<rect x="4" y="9" width="112" height="32" rx="16" fill="none" stroke="${tone.fill}" stroke-width="${weight > 1 ? 9 : 6}"/>${weight > 2 ? `<rect x="14" y="19" width="92" height="12" rx="6" fill="none" stroke="${tone.fill}" stroke-width="5"/>` : ''}`, w: 120 };
  // no weight: a dumbbell crossed out
  return { svg: `<g opacity="0.55">${box(8, 20, 84, 10, 3, tone.fill)}${box(12, 6, 14, 38, 4, tone.fill)}${box(74, 6, 14, 38, 4, tone.fill)}</g><path d="M22 47L78 3" stroke="var(--bg)" stroke-width="12"/><path d="M22 47L78 3" stroke="${tone.fill}" stroke-width="5" stroke-linecap="round"/>`, w: 100 };
}

/** Is something else in the hands (or on the bar) for the next set? A lift with no weight before or after it is no change to draw. */
const changed = (from, next) => Boolean(from) && from.load !== 'body' && next.load !== 'body' && (from.load !== next.load || from.weight !== next.weight);

/**
 * The weight of a set as one picture; with the set before it, what changes. @param {object} step @param {object} kit
 * @param {object|null} [from] the set just done @returns {string} an svg, for the eye alone
 */
export function loadSvg(step, kit = DEFAULT_KIT, from = null) {
  const now = mark(step, kit, NEW);
  const unit = step.load === 'band' ? (BANDS[step.weight] ?? 'band').replace(/ bands?$/, '') : step.load === 'body' ? '' : 'lb';
  let [x, out] = [0, ''];
  if (changed(from, step)) {
    const was = mark(from, kit, OLD);
    out = `<g transform="translate(0 11) scale(0.56)">${was.svg}</g>`;
    x = was.w * 0.56 + 12;
    out += `<path d="M${x} 25h22m-9 -9l9 9l-9 9" fill="none" stroke="var(--mark-cyan)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
    x += 38;
  }
  out += `<g transform="translate(${x} 0)">${now.svg}</g>`;
  x += now.w;
  if (unit) { out += `<text x="${x + 8}" y="36" font-size="22" font-weight="600" fill="var(--muted)">${unit}</text>`; x += 12 + unit.length * 12; }
  return `<svg class="st-load-pic" viewBox="0 0 ${Math.ceil(x)} 50" aria-hidden="true" focusable="false" style="--wide: ${(x / 50).toFixed(2)}">${out}</svg>`;
}
