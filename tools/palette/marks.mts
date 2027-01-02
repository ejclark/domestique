#!/usr/bin/env node
/**
 * The family (docs/palette.md): every icon of the garage, drawn with the one brush of hand.ts, and the two passes of paint. Shapes only: a page gives each its color
 * by its job. Change a stroke here, run it, and every place follows.
 *   node tools/palette/marks.mts           writes marks.css and icons/marks/*.png
 *   node tools/palette/marks.mts --check   exit 1 when they no longer are what this file draws (a test asks the same)
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { join } from 'node:path';
import { hull, nibOf, path, sweep } from './hand.ts';
import { passOf, png } from './paint.mts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
/** How broad the brush is on the 24 by 24 grid: small icons need all of it. */
const WIDE = 3.8, NIB = nibOf(WIDE);
const arc = (cx, cy, r, a, b, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const t = ((a + ((b - a) * i) / n) * Math.PI) / 180; return [cx + r * Math.cos(t), cy + r * Math.sin(t)]; });
const drawn = (...strokes) => strokes.flatMap((s) => sweep(s, NIB)), solid = (...points) => [hull(points)];
const capsule = [[8.7, 4.6], [10.9, 2.4], [14, 2.4], [15.3, 3.9], [15.3, 11.6], [13.1, 13.9], [10, 13.9], [8.7, 12.4]];
/** The mic without its holder's arms where the bar crosses it: a gap round the bar, so that "off" is a shape and not a color. */
const mic = [...solid(...capsule), ...sweep(arc(12, 11.4, 7.4, 8, 172), nibOf(2.9)), ...sweep([[12, 19.4], [12, 21.2]], nibOf(3))];
/** hole: what is cut out is a hole in it, not a gap round it; over: drawn on top once more. */
type Icon = { job: string, polys: number[][][], cut?: number[][][], over?: number[][][], hole?: boolean };
/** Each icon: what it is for, its polygons, and what is cut out of it. */
export const ICONS: Record<string, Icon> = {
  avoid: { job: 'the mistake: a cross, always beside its words', polys: drawn([[5.4, 5.4], [18.6, 18.6]], [[18.6, 5.4], [5.4, 18.6]]) },
  next: { job: 'goes on to what comes next', polys: drawn([[9, 4.8], [16.2, 12], [9, 19.2]]) },
  back: { job: 'goes back to where they were', polys: drawn([[15, 4.8], [7.8, 12], [15, 19.2]]) },
  up: { job: 'heavier next time', polys: drawn([[12, 20], [12, 6]], [[5.4, 11.4], [12, 4.8], [18.6, 11.4]]) },
  down: { job: 'lighter next time', polys: drawn([[12, 4], [12, 18]], [[5.4, 12.6], [12, 19.2], [18.6, 12.6]]) },
  more: { job: 'more reps next time', polys: drawn([[12, 4.4], [12, 19.6]], [[4.4, 12], [19.6, 12]]) },
  same: { job: 'the same next time', polys: drawn([[4.4, 8], [19.6, 8]], [[4.4, 16], [19.6, 16]]) },
  warn: { job: 'it needs you: a triangle, always beside its words', hole: true, polys: solid([12, 2.2], [13.6, 3], [22.6, 19.4], [21.4, 21.4], [2.8, 21.4], [1.4, 19.6], [10.4, 3]), cut: [...sweep([[12, 8.6], [12, 13.4]], nibOf(2.9)), ...sweep([[12, 17.6], [12, 17.7]], nibOf(3.1))] },
  mic: { job: 'the microphone is on', polys: mic },
  'mic-off': { job: 'the microphone is off: the same, struck out', polys: mic, cut: sweep([[3.4, 4.6], [20.4, 21.2]], nibOf(7.4)), over: sweep([[3.4, 3.4], [20.6, 20.6]], nibOf(3.2)) },
};
const url = (svg) => `url("data:image/svg+xml,${svg.replace(/"/g, "'").replace(/%/g, '%25').replace(/#/g, '%23').replace(/</g, '%3C').replace(/>/g, '%3E')}")`;
export const svgOf = ({ polys, cut, over, hole }: Omit<Icon, 'job'>, id = 'c') => (hole ? `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24"><path fill-rule="evenodd" d="${path([...polys, ...cut])}"/></svg>` : `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24">${cut ? `<mask id="${id}"><path fill="white" d="M0 0H24V24H0Z"/><path d="${path(cut)}"/></mask>` : ''}<path${cut ? ` mask="url(#${id})"` : ''} d="${path(polys)}"/>${over ? `<path d="${path(over)}"/>` : ''}</svg>`);
/** The two passes of paint: the short one on a finished lift, the long one under what is finished whole. */
export const PAINT = { pass: { long: 300, wide: 92, rise: 0.2, bow: 0.04, dry: 0.55, seed: 12 }, stroke: { long: 860, wide: 38, rise: 0.012, bow: 0.006, dry: 0.4, seed: 3 } };

export function files() {
  const css = `/* Written by tools/palette/marks.mts: don't edit it here. Shapes only, each used as a mask in the color of its job (docs/palette.md).\n${Object.entries(ICONS).map(([k, v]) => `   --mark-${k}: ${v.job}`).join('\n')}\n   --paint-pass, --paint-stroke: finished; the short pass on one lift, the long one under what is finished whole */\n:root {\n${Object.entries(ICONS).map(([k, v]) => `  --mark-${k}: ${url(svgOf(v))};`).join('\n')}\n${Object.keys(PAINT).map((k) => `  --paint-${k}: url("icons/marks/${k}.png");`).join('\n')}\n}\n`;
  return { 'marks.css': Buffer.from(css), ...Object.fromEntries(Object.entries(PAINT).map(([k, o]) => [`icons/marks/${k}.png`, png(passOf(o))])) };
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = Object.entries(files()); let off = 0; mkdirSync(join(ROOT, 'icons/marks'), { recursive: true });
  for (const [f, now] of all) { if (process.argv.includes('--check')) { let was = null; try { was = readFileSync(join(ROOT, f)); } catch { /* missing */ } if (!was?.equals(now)) { off += 1; console.log(`${f} is not what tools/palette/marks.mts draws`); } } else { writeFileSync(join(ROOT, f), now); console.log(f, now.length); } }
  process.exitCode = off ? 1 : 0;
}
