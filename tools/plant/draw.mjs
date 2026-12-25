/**
 * The lifting figure with something wrong on purpose. It draws with the app's own code, read into a private copy where one
 * line lets a plant bend the joints first (the same trick as tools/chaos/plants.mjs: the app itself is never touched).
 */
import { cpSync, existsSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const dir = mkdtempSync(join(tmpdir(), 'plant-src-'));
cpSync(join(ROOT, 'src'), join(dir, 'src'), { recursive: true });
if (existsSync(join(ROOT, 'package.json'))) cpSync(join(ROOT, 'package.json'), join(dir, 'package.json'));
const file = join(dir, 'src/strength/card.js');
const was = readFileSync(file, 'utf8');
const line = "return viewOf(move, id) === 'front' ? frontJoints(pose) : joints(pose);";
if (!was.includes(line)) throw new Error('card.js jointsOf changed: point tools/plant/draw.mjs at its new line');
writeFileSync(file, was.replace(line, "const j = viewOf(move, id) === 'front' ? frontJoints(pose) : joints(pose); return globalThis.plantBend ? globalThis.plantBend(j, id, move) : j;"));
const get = (f) => import(pathToFileURL(join(dir, 'src/strength', f)).href);
const [card, tech, fig] = [await get('card.js'), await get('technique.js'), await get('figure.js')];
await get('look.js');

export const { MOVES } = tech;
export const { repPhase, repBox } = card;
export const { PALETTE, SEG, FLOOR } = fig;

/** How big a thing in a hand is drawn: the longest way across its points. */
const size = (list) => { const p = (list ?? []).flatMap((q) => q.pts ?? [q.at, q.a, q.b].filter(Boolean)); if (!p.length) return 0; const thick = Math.max(0, ...list.map((q) => 2 * (q.r ?? 0) || (q.w ?? 0))); const span = (k) => Math.max(...p.map((x) => x[k])) - Math.min(...p.map((x) => x[k])); return Math.hypot(span(0), span(1)) + thick; };
/** A copy of the joints, deep enough to bend. */
const copy = (j) => ({ ...j, hip: [...j.hip], mid: j.mid && [...j.mid], shoulder: [...j.shoulder], head: [...j.head], near: { ...j.near }, far: { ...j.far } });

/**
 * One frame. @param {{lift: string, t: number, sec?: number, bend?: (j: object, c: {t: number, sec: number}) => object|void, prims?: (list: object[], j: object) => object[], hold?: (h: object, j: object) => object, box?: string, muscles?: string[], clock?: number}} o
 * clock: the second of the clip, for a plant that comes and goes with time (sec is the app's own: it turns on its motion marks).
 * bend: moves joints; hold: changes the weight in the hands; prims: changes the finished drawing.
 */
export function frame({ lift, t, sec = null, clock = sec, bend = null, prims = null, hold = null, box = null, muscles = null }) {
  const base = MOVES[lift];
  if (!base) throw new Error(`no such lift: ${lift}`);
  const move = hold || muscles ? { ...base, ...(muscles && { muscles }), ...(hold && { hold: (j, ...a) => hold(base.hold(j, ...a), j, t) }) } : base;
  globalThis.plantBend = bend ? (j, id) => { const c = copy(j); return bend(c, { t: typeof id === 'number' ? id : null, sec: clock }) ?? c; } : null;
  try {
    const j = card.jointsOf(move, t);
    let list = card.scene(move, t, { mode: 'demo', sec, phase: null });
    if (prims) list = prims(list, j, t);
    const h = move.hold?.(j, t) ?? {}, n = Math.min(h.near?.length ?? 0, h.far?.length ?? 0); // a side may hold more than the weight (a guide, a strap): compare what both have
    return { joints: j, kit: { near: size(h.near?.slice(0, n)), far: size(h.far?.slice(0, n)) }, inner: list.map(card.toSvg).join(''), svg: `<svg class="st-fig" viewBox="${box ?? card.repBox(base)}" xmlns="http://www.w3.org/2000/svg">${list.map(card.toSvg).join('')}</svg>` };
  } finally { globalThis.plantBend = null; }
}
