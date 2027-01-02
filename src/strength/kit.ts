/**
 * What gear they have, in one place: every piece the app knows, what each is called on a screen and out loud, and a change to it as
 * data, so that a tap, a typed line and a spoken one end in the same thing. The record itself is `kit` (library.ts DEFAULT_KIT,
 * kept by store.ts); the plan is worked out from it each time, so what goes out comes back as it was.
 */
import { BANDS, DEFAULT_KIT, LIGHT_DB, PLATES, SELECTTECH_552 } from './library.ts';

/** 1, 2 and 3 as "1, 2 and 3". */
export const list = (xs: (string|number)[]) => (xs.length > 1 ? `${xs.slice(0, -1).join(', ')} and ${xs.at(-1)}` : `${xs[0] ?? ''}`);
const up = (xs) => [...xs].sort((a, b) => a - b);

/**
 * The pieces, in the order the screen lists them.
 *   id     its tick in the record        name   what the screen calls it       say  in a sentence
 *   is     how people say it (heard, typed): matched as whole words, plurals too
 *   field  its weights, where it has any; one: what one of them is called; most: how many of a size it can hold
 *   cards  the picture cards that name its parts (gear.ts)       note   what to check before it is used
 */
export const PIECES = [
  { id: 'dumbbells', name: 'Adjustable dumbbells', say: 'adjustable dumbbells', is: '(?:adjustable|selecttech|dial|bowflex|powerblock) ?(?:dumb ?bells?|bells?|weights?)?|selecttechs?|powerblocks?|bowflex', field: 'dbWeights', one: 'a setting', cards: ['dumbbells'] },
  { id: 'lightdb', name: 'Fixed dumbbells', say: 'fixed dumbbells', is: '(?:fixed|light|small|loose) (?:dumb ?bells?|pairs?)', field: 'fixed', one: 'a pair', cards: ['light-dumbbells'] },
  { id: 'ezbar', name: 'EZ curl bar', say: 'EZ bar', is: '(?:ez|easy|curl|ez curl|easy curl) ?bar', cards: ['ez-bar'] },
  { id: 'bench', name: 'Adjustable bench', say: 'bench', is: '(?:(?:adjustable|weight|incline|lifting) )?bench', cards: ['bench'] },
  { id: 'legext', name: 'Leg extension', say: 'leg extension', is: 'leg extensions?(?: (?:attachment|machine))?|leg attachment', cards: ['leg-attachment', 'leg-positions'], with: ['legcurl'] },
  { id: 'legcurl', name: 'Leg curl', say: 'leg curl', is: 'leg curls?(?: (?:attachment|machine))?', cards: ['leg-attachment', 'leg-positions'] },
  { id: 'preacher', name: 'Preacher pad', say: 'preacher pad', is: 'preacher(?: (?:pad|bench|curl pad))?', cards: [] },
  { id: 'bands', name: 'Resistance bands', say: 'bands', is: '(?:(?:resistance|rubber|exercise|stretch) )?bands?', cards: ['bands'] },
  { id: 'anchor', name: 'Door anchor for the bands', say: 'door anchor', is: '(?:door|band) (?:anchor|strap)', cards: [] },
  { id: 'pullbar', name: 'Pull-up bar', say: 'pull-up bar', is: '(?:pull ?up|chin ?up|doorway) bar', cards: [], note: 'Before you hang: pull on it hard, feet on the floor. It must not move.' },
];
export const pieceOf = (id) => PIECES.find((p) => p.id === id) ?? null;
/** Plates go with whatever is loaded: the bar and the leg attachment. Not a tick of its own, since neither works without them. */
export const LOADED = ['ezbar', 'legext', 'legcurl'];
export const usesPlates = (kit) => LOADED.some((k) => kit[k]);

/** Steps between settings in words: "5 to 52.5 lb", or the few there are. */
const span = (ws) => (ws.length > 5 ? `${ws[0]} to ${ws.at(-1)} lb` : `${list(ws)} lb`);
/** Plates as people count them: "45, 25, 10, 5 and 2.5 lb, a pair of each". */
export function plateWords(plates) {
  const own = [...new Set(plates)].sort((a, b) => b - a);
  const more = own.filter((p) => plates.filter((x) => x === p).length > 1);
  return `${list(own)} lb plates, ${more.length ? own.map((p) => `${plates.filter((x) => x === p).length} pairs of ${p}s`).filter((w) => !w.startsWith('1 ')).join(', ') + (more.length < own.length ? ', a pair of the others' : '') : 'a pair of each'}`;
}

/** What they have of a piece, in a line under its name; '' for a piece that is only there or not. */
export function haveWords(id, kit) {
  if (id === 'dumbbells') return span(up(kit.dbWeights ?? SELECTTECH_552));
  if (id === 'lightdb') return kit.fixed?.length === 0 ? 'no pairs yet' : `${list(up(kit.fixed ?? LIGHT_DB))} lb pairs`;
  if (id === 'ezbar') return `the bar is ${kit.ezBar ?? 20} lb`;
  if (id === 'bands') return list((kit.bandSet ?? [1, 2]).map((b) => BANDS[b].replace(' band', '')));
  return '';
}

/** The whole of it in one line, for Plan settings: "Adjustable dumbbells 5 to 52.5 lb, fixed pairs 8 and 15 lb, ...". */
export const kitLine = (kit) => {
  const have = PIECES.filter((p) => kit[p.id]).map((p) => (['dumbbells', 'lightdb'].includes(p.id) ? `${p.say} ${haveWords(p.id, kit).replace(' pairs', '')}` : p.say));
  const line = list(have) || 'no gear, only your own weight';
  return `${line[0].toUpperCase()}${line.slice(1)}.`;
};

/**
 * @typedef {{id: string, on?: boolean, add?: number[], drop?: number[], set?: number[]}} Change
 *   on: there or gone; add, drop, set: its weights (a pair, a setting, a plate pair, a band level, or for the EZ bar its own weight)
 */
export type Change = {id: string, on?: boolean, add?: number[], drop?: number[], set?: number[]};
const FIELD = { dumbbells: 'dbWeights', lightdb: 'fixed', plates: 'plates', bands: 'bandSet' };
const START = { dbWeights: SELECTTECH_552, fixed: LIGHT_DB, plates: PLATES, bandSet: [1, 2] };
/** One of each of these taken off the list. */
const less = (own, gone) => gone.reduce((xs, w) => { const k = xs.indexOf(w); return k < 0 ? xs : xs.toSpliced(k, 1); }, own);

/** The record after some changes. A weight of a piece that wasn't there starts its own list; the last weight gone, the piece is. */
export function changed(kit: Loose, changes: Change[]) {
  const next = { ...kit };
  for (const { id, on, add, drop, set } of changes) {
    if (id === 'ezbar' && set) { next.ezBar = set[0]; next.ezbar = true; continue; }
    const f = FIELD[id];
    if (on !== undefined && id !== 'plates') next[id] = on;
    if (!f || !(add || drop || set)) continue;
    const had = id === 'plates' || kit[id] ? next[f] ?? START[f] : [];
    const own = set ?? less(id === 'plates' || !add ? [...had, ...(add ?? [])] : [...new Set([...had, ...add])], drop ?? []);
    next[f] = id === 'plates' ? [...own].sort((a, b) => b - a) : up(own);
    if (id !== 'plates') next[id] = own.length > 0;
    if (!own.length && id !== 'plates') next[f] = START[f]; // ticked again, it opens on the usual ones
  }
  return next;
}

const same = (a, b) => JSON.stringify(a ?? null) === JSON.stringify(b ?? null);
/** Only what a change made different: how a "just today" is kept. */
export const partOf = (from, to) => Object.fromEntries(Object.keys({ ...DEFAULT_KIT, ...to }).filter((k) => !same(from[k] ?? DEFAULT_KIT[k], to[k])).map((k) => [k, to[k]]));
export const sameKit = (a, b) => !Object.keys(partOf(a, b)).length;

/** What is different, a line each: "No bench", "Pull-up bar added", "Fixed dumbbells: 60 lb added". */
export function changeWords(from, to) {
  const out = [];
  for (const { id, name, field } of PIECES) {
    if (Boolean(from[id]) !== Boolean(to[id])) { out.push(to[id] ? `${name} added${field && !same(from[field], to[field]) ? `: ${haveWords(id, to)}` : ''}` : `No ${pieceOf(id).say}`); continue; }
    const f = FIELD[id];
    if (!to[id]) continue;
    if (id === 'ezbar' && from.ezBar !== to.ezBar) out.push(`EZ bar: ${to.ezBar} lb`);
    if (f && !same(from[f], to[f])) out.push(`${name}: ${moved(from[f] ?? START[f], to[f] ?? START[f], id)}`);
  }
  if (!same(from.plates, to.plates)) out.push(`Plates: ${moved(from.plates ?? PLATES, to.plates ?? PLATES, 'plates')}`);
  return out;
}
function moved(was, is, id) {
  const said = (xs) => (id === 'bands' ? list(xs.map((b) => BANDS[b].replace(' band', ''))) : `${xs.length > 5 ? span(up(xs)) : `${list(up(xs))} lb`}`);
  const [came, went] = [less(is, was), less(was, is)];
  if (came.length + went.length > 6) return `now ${said(is)}`;
  return [came.length && `${said(came)} added`, went.length && `${said(went)} gone`].filter(Boolean).join(', ');
}
/** What is different today alone, in a line; '' when nothing is. */
export const justToday = (own: Loose, today: Loose) => { const w = changeWords(own, today).join('. '); return w && `Just today: ${w[0].toLowerCase()}${w.slice(1)}`; };
