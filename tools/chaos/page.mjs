/**
 * The real lifting page (src/strength/main.ts and all it imports), run whole in a sealed room of its own (node:vm), as one
 * browser tab: a fresh load is a fresh room, two tabs are two rooms over one storage. No browser, so a workout takes about
 * a second. Needs `node --experimental-vm-modules`; run.mts starts itself with it.
 *
 * plant: put a known bug back into the source as it is read, on nobody's disk, to prove the checks fire (plants.mts).
 */
import vm from 'node:vm';
import { onDisk, plain } from '../ts/js.mjs';
import { readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

/** The copy of the app under test: this one, or the folder in CHAOS_APP (run.mts --app). */
export const APP = process.env.CHAOS_APP ? pathToFileURL(`${process.env.CHAOS_APP}/`).href : new URL('../../', import.meta.url).href;
const MAIN = new URL('src/strength/main.js', APP).href;
const texts = new Map(); // address -> { code, cached }
let planted = null;

export function setPlant(plant                                                                        ) {
  if (plant === planted) return;
  planted = plant;
  texts.clear();
}

/**
 * What took most of a run and no rule looks at, or gives the same answer every time, made cheap as it is read: where the
 * words go on a small picture (only when it is to be photographed, `exact`), the steps into a lift, a clock time.
 * The page can't tell. A name that is gone from the source is simply left as it is.
 */
const HASTE = [
  ['arrow-words.js', 'export function placeWords(', 'export const placeWords = (...a) => (exact() ? remembered(`w${JSON.stringify(a)}`, () => placeWords0(...a)) : [a[0][0], a[0][1]]);\nfunction placeWords0('],
  ['getin.js', 'export function wayIn(', 'const ways = new WeakMap();\nexport const wayIn = (move) => { if (!ways.has(move)) ways.set(move, wayIn0(move)); return ways.get(move); };\nfunction wayIn0('],
  ['format.js', 'export function clockLabel(', 'export const clockLabel = (at, zone, o) => remembered(`c${o?.seconds ? Math.floor(at / 1000) : Math.floor(at / 60000)}s${Boolean(o?.seconds)}${zone}`, () => clockLabel0(at, zone, o));\nfunction clockLabel0('],
];
let photo = false;
/** Pictures will be taken of this: draw every last thing where it belongs. */
export const setExact = (on) => { photo = on; };
const exact = () => photo;
const known = new Map();
const remembered = (key, make) => { if (!known.has(key)) known.set(key, make()); return known.get(key); };

function read(url) {
  let t = texts.get(url);
  if (t) return t;
  let code = readFileSync(onDisk(fileURLToPath(url)), 'utf8');
  for (const e of planted?.edits ?? []) {
    if (!url.endsWith(`/${e.file}`)) continue;
    if (!code.includes(e.from)) throw new Error(`plant "${planted.name}": ${e.file} no longer has: ${e.from}`);
    code = code.replace(e.from, e.to);
  }
  for (const [file, from, to] of HASTE) if (url.endsWith(`/strength/${file}`) || url.endsWith(`/src/${file}`)) code = code.replace(from, to);
  t = { code: plain(code), cached: undefined };
  texts.set(url, t);
  return t;
}

/** Load the page into a room with these globals. */
export async function loadPage(globals       )                      {
  const context = vm.createContext(Object.assign(globals, { remembered, exact }));
  const mods = new Map();
  const get = (url) => {
    let m = mods.get(url);
    if (m) return m;
    const t = read(url);
    m = new vm.SourceTextModule(t.code, { context, identifier: url, cachedData: t.cached, initializeImportMeta: (meta) => { meta.url = url; } });
    t.cached ??= m.createCachedData();
    mods.set(url, m);
    return m;
  };
  const main = get(MAIN);
  await main.link((spec, from) => get(new URL(spec, from.identifier).href));
  await main.evaluate();
  return context;
}
