/**
 * The rider's picks: which variant of each part they prefer. Kept on the
 * phone (localStorage) and carried out by copy and paste, never sent
 * anywhere. A pick that matches a piece's crystallized default isn't
 * stored, so when a winner becomes the default (in code) the pick quietly
 * folds into it.
 */

/** Where picks are kept on the phone. */
export const PICKS_KEY = 'domestique:parts-picks';
/** The prefix on copied picks, so a pasted line is recognisable. */
export const PREFIX = 'parts-picks v1 ';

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

/** Picks as one line to copy. */
export const encode = (picks) => PREFIX + JSON.stringify(picks);

/**
 * Picks from a copied line (or bare JSON); empty on anything else.
 * @param {string} text @param {Record<string, object>} catalog
 */
export function decode(text, catalog) {
  const s = String(text ?? '').trim();
  try {
    return clean(JSON.parse(s.startsWith(PREFIX) ? s.slice(PREFIX.length) : s), catalog);
  } catch {
    return {};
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
