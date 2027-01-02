/**
 * Read a value: a live number, whether there is one, and where it should be (ADR 0148).
 * How a view draws a number is its own. What it says is not: whoever shows or judges a live number asks here, so two views never disagree on one moment.
 * - `whole` is the number as it stands on the screen. Judge that one and no other: 224.6 W is read as 225, so it is in 225 to 254, and nobody is asked for 0 W more.
 * - No reading is `null` and is written `NONE`, never 0. Nought watts is a reading: the legs are still. A heart at nought is a strap that isn't on the skin (`beats`).
 * - `sits` says where it is against its target, and by how much. The words for it, and what to do, belong to the view (state-words.ts, clusters.ts askOf).
 * - Silent for a screen reader at every beat: a view puts it in its picture's name, not in a live region.
 * test/lessons/kit/read.ts refuses one written by hand; test/kit/moments.test.ts asks every ride view for the same moment.
 */

/** In the place of a number that isn't there. */
export const NONE = '--';

/** What a view says of a sensor that read this ride and fell silent. Cadence comes from the pedals. */
export const LOST = { hr: 'strap lost', power: 'pedals lost', rpm: 'pedals lost' };
/** And of one that has sent nothing. */
export const SILENT = { hr: 'no heart signal', power: 'no power signal' };

/** The number as it is shown, or null with no reading. */
export const whole = (v: number|null|undefined): number|null => (Number.isFinite(v) ? Math.round(v) : null);

/** As text. */
export const shown = (v: number|null|undefined, digits: number = 0) => (Number.isFinite(v) ? v.toFixed(digits) : NONE);

/** What a strap sent: 0 comes from one that isn't on the skin, and is no heartbeat. */
export const beats = (bpm: number|null|undefined): number|null => (bpm > 0 ? bpm : null);

/** What the sensors say this second: null or left out is not reading. */
export type Live = {hr?: number|null, watts?: number|null, rpm?: number|null, mph?: number|null, speedSource?: string|null};

/**
 * Where a number sits against its target, and how far outside it.
 * @returns free: nothing is asked of it
 */
export function sits(v: number|null|undefined, band: [number, number]|{lo: number, hi: number}|null|undefined): {at: 'missing'|'free'|'under'|'on'|'over', by: number} {
  const n = whole(v);
  if (n === null) return { at: 'missing', by: 0 };
  if (!band) return { at: 'free', by: 0 };
  const [lo, hi] = (Array.isArray(band) ? band : [band.lo, band.hi]).map(Math.round); // not whole(): a free ride's band has no top, and keeps none
  return n < lo ? { at: 'under', by: lo - n } : n > hi ? { at: 'over', by: n - hi } : { at: 'on', by: 0 };
}
