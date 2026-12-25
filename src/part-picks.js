/**
 * The rider's picks: which variant of each part they prefer. Kept on the
 * phone (localStorage) and carried out by copy and paste, never sent
 * anywhere. A pick that matches a piece's crystallized default isn't
 * stored, so when a winner becomes the default (in code) the pick quietly
 * folds into it. Views (the rider's own pages from template.view) are kept
 * beside the picks and travel in the same copied line.
 */
import { cleanView } from './parts.js';
import { K } from './saved.js';

/** Where picks are kept on the phone. */
export const PICKS_KEY = K.partPicks;
/** Where the rider's own views are kept on the phone. */
export const VIEWS_KEY = K.partViews;
/** The prefix on copied picks, so a pasted line is recognisable (v1 held picks only). */
export const PREFIX = 'parts-picks v2 ';
const V1 = 'parts-picks v1 ';

/**
 * Picks with unknown parts, unknown variants and defaults removed.
 * @param {Record<string, string>} picks @param {Record<string, object>} catalog
 */
export function clean(picks, catalog) {
  const out = {};
  for (const [id, v] of Object.entries(picks ?? {})) {
    const p = catalog[id];
    if (p && typeof v === 'string' && p.variants[v] && v !== p.default) out[id] = v;
  }
  return out;
}

/**
 * Set one pick (or clear it, with the default) and return the new picks.
 * @param {Record<string, string>} picks @param {string} id @param {string} variant @param {Record<string, object>} catalog
 */
export const withPick = (picks, id, variant, catalog) => clean({ ...picks, [id]: variant }, catalog);

/** Picks and views as one line to copy. */
export const encode = (picks, views = []) => PREFIX + JSON.stringify(views.length ? { picks, views } : { picks });

/**
 * Picks and views from a copied line (v2 or v1) or bare JSON; empty on anything else.
 * @param {string} text @param {Record<string, object>} catalog
 * @returns {{picks: Record<string, string>, views: object[]}}
 */
export function decodeAll(text, catalog) {
  const s = String(text ?? '').trim();
  try {
    if (s.startsWith(V1)) return { picks: clean(JSON.parse(s.slice(V1.length)), catalog), views: [] };
    const o = JSON.parse(s.startsWith(PREFIX) ? s.slice(PREFIX.length) : s);
    if (o && typeof o.picks === 'object') return { picks: clean(o.picks, catalog), views: cleanViews(o.views, catalog) };
    return { picks: clean(o, catalog), views: [] };
  } catch {
    return { picks: {}, views: [] };
  }
}

/** Picks alone from a copied line (see decodeAll). */
export const decode = (text, catalog) => decodeAll(text, catalog).picks;

/** Views made safe: at most 8, each through cleanView. */
export const cleanViews = (views, catalog) => (Array.isArray(views) ? views.slice(0, 8).map((v) => cleanView(v, catalog)) : []);

/** Read views from storage. */
export function loadViews(storage, catalog) {
  try {
    return cleanViews(JSON.parse(storage?.getItem(VIEWS_KEY) ?? '[]'), catalog);
  } catch {
    return [];
  }
}

/** Write views to storage. */
export function saveViews(storage, views) {
  try {
    storage?.setItem(VIEWS_KEY, JSON.stringify(views));
  } catch {
    /* private mode or full: views last for this visit only */
  }
}

/** Read picks from storage. */
export function load(storage, catalog) {
  try {
    return clean(JSON.parse(storage?.getItem(PICKS_KEY) ?? '{}'), catalog);
  } catch {
    return {};
  }
}

/** Write picks to storage. */
export function save(storage, picks) {
  try {
    storage?.setItem(PICKS_KEY, JSON.stringify(picks));
  } catch {
    /* private mode or full: picks last for this visit only */
  }
}
