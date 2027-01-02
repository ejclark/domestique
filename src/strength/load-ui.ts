/**
 * A weight as the thing it is, with its number big beside it (ADR 0077): two dumbbells, one, a bar with its plates, two pegs, a
 * band. A change is the old number, small and grey, an arrow, and the new one. The picture says "each hand" and "fixed pair"
 * without a word; the words stay in the page for a screen reader, and the coach says them (gearStep).
 */
import { BANDS, DEFAULT_KIT, isFixed, PLATES, perSide } from './library.ts';

const INK = 'var(--strong)';
const box = (x, y, w, h, r, fill = INK) => `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="${r}" fill="${fill}"/>`;
const word = (x, y, size, t, fill = INK, anchor = 'middle') => `<text x="${x}" y="${y}" text-anchor="${anchor}" font-size="${size}" font-weight="700" fill="${fill}">${t}</text>`;

/** One dumbbell, 78 wide and 36 high: round plates getting smaller outwards, or six-sided ends on a fixed one, where nothing turns. */
function dumbbell(x, y, fixed) {
  const ends = fixed
    ? [x, x + 54].map((a) => `<path d="M${a + 5} ${y + 3}H${a + 19}L${a + 24} ${y + 18}L${a + 19} ${y + 33}H${a + 5}L${a} ${y + 18}Z" fill="${INK}"/>`).join('')
    : [[0, 11, 5, 14], [6, 6, 7, 24], [14, 0, 9, 36], [55, 0, 9, 36], [65, 6, 7, 24], [73, 11, 5, 14]].map(([a, b, w, h]) => box(x + a, y + b, w, h, 3.5)).join('');
  return `${box(x + 16, y + 14, 46, 8, 3)}${ends}`;
}

const TALL = { 45: 50, 25: 44, 10: 36, 5: 29, 2.5: 24 };
const WIDE = { 45: 26, 25: 24, 10: 22, 5: 18, 2.5: 24 };
/** Plates standing on a bar from x outwards, each with its number. dir: 1 to the right, -1 to the left. */
function plates(x, list, dir) {
  let at = x;
  return list.map((p) => {
    const w = WIDE[p] ?? 20;
    const left = dir > 0 ? at : at - w;
    at += dir * (w + 2);
    const h = TALL[p] ?? 30;
    return box(left, 26 - h / 2, w, h, 5) + word(left + w / 2, 31, p === 2.5 ? 13 : 15, p, 'var(--bg)');
  }).join('');
}

/** A tube band with a handle at each end, hanging; a heavy one is thicker, both together are two. */
function tube(which = 1): string {
  const grip = (x: number, y: number, dir: number): string => `${box(x - 4, y - 14, 8, 28, 4)}<path d="M${x} ${y - 11}L${x + dir * 17} ${y}L${x} ${y + 11}" fill="none" stroke="${INK}" stroke-width="3.5" stroke-linejoin="round"/>`;
  const hang = (low: number, w: number): string => `<path d="M21 17C30 ${low} 64 ${low} 73 17" fill="none" stroke="${INK}" stroke-width="${w}" stroke-linecap="round"/>`;
  return `${grip(5, 17, 1)}${grip(89, 17, -1)}${which === 3 ? hang(46, 4) : ''}${hang(56, which > 1 ? 9 : 5.5)}`;
}

/** @returns drawn 52 high */
function gear({ load, weight }: {load?: string, weight?: number}, kit): {svg: string, w: number} {
  const fixed = isFixed(kit, weight);
  if (load === 'each') return { svg: `<g opacity="0.55">${dumbbell(26, 0, fixed)}</g><g stroke="var(--bg)" stroke-width="7" stroke-linejoin="round">${dumbbell(0, 16, fixed)}</g>${dumbbell(0, 16, fixed)}`, w: 104 };
  if (load === 'one') return { svg: dumbbell(0, 8, fixed), w: 78 };
  if (load === 'ez' || load === 'plates') {
    const side = perSide((weight - (load === 'ez' ? kit.ezBar ?? 20 : 0)) / 2, kit.plates ?? PLATES) ?? [];
    const reach = side.reduce((n, p) => n + (WIDE[p] ?? 20) + 2, 12);
    const mid = load === 'ez' ? 52 : 26;
    return { svg: box(0, 23, 2 * reach + mid, 6, 3) + plates(reach, side, -1) + plates(reach + mid, side, 1), w: 2 * reach + mid };
  }
  if (load === 'band') return { svg: tube(weight), w: 94 };
  // no weight: a dumbbell crossed out
  return { svg: `<g opacity="0.5">${dumbbell(4, 8, false)}</g><path d="M18 50L70 2" stroke="var(--bg)" stroke-width="12"/><path d="M18 50L70 2" stroke="${INK}" stroke-width="5" stroke-linecap="round"/>`, w: 86 };
}

/** The thing alone, where its number stands somewhere else. */
export function gearSvg(step: Loose, kit: Loose = DEFAULT_KIT) {
  const { svg, w } = gear(step, kit);
  return `<svg class="st-load-pic" viewBox="0 0 ${Math.ceil(w)} 52" aria-hidden="true" focusable="false">${svg}</svg>`;
}

/** Is something else in the hands (or on the bar) for the next set? A lift with no weight before or after it is no change to draw. */
const changed = (from, next) => Boolean(from) && !['body', 'band'].includes(from.load) && !['body', 'band'].includes(next.load) && from.weight !== next.weight;

/** How wide a number stands at a size. */
const wide = (n, size) => [...String(n)].reduce((w, c) => w + (c === '.' ? 0.3 : c === '1' ? 0.46 : 0.62) * size, 0);

/**
 * The weight of a set as one picture; with the set before it, what changes. @param from the set just done @param o each: a pair says its number is for each hand, where nothing beside it does
 * @returns an svg, for the eye alone
 */
export function loadSvg(step: Loose, kit: Loose = DEFAULT_KIT, from: Loose|null = null, { each = false }: {each?: boolean} = {}): string {
  const { svg, w } = gear(step, kit);
  let [x, out] = [w + 12, svg];
  if (changed(from, step)) {
    out += word(x, 41, 30, from.weight, 'var(--muted)', 'start');
    x += wide(from.weight, 30) + 8;
    out += `<path d="M${x} 30h20m-8 -8l8 8l-8 8" fill="none" stroke="var(--mark-cyan)" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`;
    x += 32;
  }
  if (step.load === 'band') {
    const name = (BANDS[step.weight] ?? 'band').replace(/ bands?$/, '');
    out += word(x, 36, 26, name, INK, 'start');
    x += name.length * 17.5; // its own letters' width: at 16 the last one stood out of the picture
  } else if (step.load !== 'body') {
    out += word(x, 47, 56, step.weight, INK, 'start');
    x += wide(step.weight, 56) + 6;
    const pair = each && step.load === 'each'; // on a list one unit is as large as the next
    out += each ? `<text x="${x}" y="47" font-size="30" font-weight="700" fill="var(--text)">${pair ? 'lb each' : 'lb'}</text>` : `<text x="${x}" y="47" font-size="22" font-weight="600" fill="var(--muted)">lb</text>`;
    x += pair ? 106 : each ? 32 : 24;
  } else x -= 12;
  return `<svg class="st-load-pic" viewBox="0 0 ${Math.ceil(x)} 52" aria-hidden="true" focusable="false">${out}</svg>`;
}
