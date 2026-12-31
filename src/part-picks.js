/**
 * The rider's picks: which look of a part they chose, kept on the phone as
 * { part id: look }. They were made on a page that is gone (ADR 0142), and a
 * phone that saved some still gets its look; a part that is gone or a look
 * nobody knows is passed over (src/parts.js draw). Read only. The views saved
 * beside them (K.partViews) are left where they are; no screen ever drew one.
 */
import { K } from './saved-keys.js';

/** The picks this phone saved, or none. @param {Storage|undefined|null} storage @returns {Record<string, string>} */
export function savedPicks(storage) {
  try {
    return JSON.parse(storage?.getItem(K.partPicks) ?? '{}') ?? {};
  } catch {
    return {};
  }
}
