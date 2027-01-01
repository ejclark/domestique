/**
 * The rider's picks: which look of a part they chose, kept on the phone as
 * { part id: look }. They were made on a page that is gone (ADR 0142), and a
 * phone that saved some still gets its look; a part that is gone or a look
 * nobody knows is passed over (src/parts.ts draw). Read only. The views saved
 * beside them (K.partViews) are left where they are; no screen ever drew one.
 */
import { K } from './saved-keys.ts';

/** The picks this phone saved, or none. */
export function savedPicks(storage: ReadsShelf|undefined|null): Record<string, string> {
  try {
    return JSON.parse(storage?.getItem(K.partPicks) ?? '{}') ?? {};
  } catch {
    return {};
  }
}
