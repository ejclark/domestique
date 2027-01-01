/**
 * The summary's tiles show only numbers the story above doesn't already
 * give, and never a placeholder: moving time, average power and the
 * weighted average are in the story's head and number row, and a "--"
 * (no power, no target, no left/right split) reads as a failure, not as
 * "doesn't apply" (round 11 test: three riders read the red-barred "--" as
 * broken).
 */
import { NONE } from './kit/read/reading.js';

/** Tiles the story already shows. */
export const SHOWN_ABOVE = ['sum-time', 'sum-avg', 'sum-np'];

/** Which tiles to hide. @param {{id: string, value: string}[]} tiles */
export function hiddenTiles(tiles) {
  return tiles.filter((t) => SHOWN_ABOVE.includes(t.id) || !t.value.trim() || t.value.trim() === NONE).map((t) => t.id);
}

/** Hide them in the page; a tile is the value's parent. @param {Document} doc */
export function tidySummaryTiles(doc = document) {
  const values = [...doc.querySelectorAll('#summary .stat .v')];
  const hide = new Set(hiddenTiles(values.map((v) => ({ id: v.id, value: v.textContent ?? '' }))));
  for (const v of values) v.parentElement.hidden = hide.has(v.id);
}
