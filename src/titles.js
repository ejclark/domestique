/**
 * A short title for each ride, built only from its own facts (brand idea C3:
 * "Risk: generic. Fix: built only from the ride's facts"). In order: a
 * workout keeps its name; a free ride with a set of hard efforts is named for
 * them; a steady ride says how long and in which heart-rate zone; anything
 * else says where it spent the most time. Test presses get none.
 */

/** Rides shorter than this get no title. */
export const MIN_TITLE_MS = 5 * 60000;

/** The zone most efforts sat in, the harder one on a tie. @param {{zone: number}[]} efforts */
export function mainZone(efforts) {
  const count = new Map();
  for (const e of efforts) count.set(e.zone, (count.get(e.zone) ?? 0) + 1);
  return [...count].sort((a, b) => b[1] - a[1] || b[0] - a[0])[0][0];
}

/** The index of the zone with the most seconds, the harder one on a tie, or -1. @param {number[]} secs */
const mostIn = (secs) => secs.reduce((best, s, i) => (s > 0 && s >= (secs[best] ?? 0) ? i : best), -1);

/**
 * @param {{movingMs: number, planName?: string|null, free?: boolean, efforts: {zone: number}[], steady: {zone: number, minutes: number}|null, power: number[], heart: number[]}} r
 * @returns {string|null}
 */
export function rideTitle({ movingMs, planName = null, free = true, efforts, steady, power, heart }) {
  if (movingMs < MIN_TITLE_MS) return null;
  if (planName) return planName;
  if (free && efforts.length >= 2) return `${efforts.length} hard efforts, mostly Z${mainZone(efforts)}`;
  if (steady) return `${steady.minutes} steady minutes, heart rate Z${steady.zone}`;
  const mins = Math.round(movingMs / 60000);
  const p = mostIn(power);
  if (p >= 0) return `${mins} minutes, mostly Z${p + 1}`;
  const h = mostIn(heart);
  return h >= 0 ? `${mins} minutes, mostly heart rate Z${h + 1}` : null;
}

/**
 * The title as the past-rides row shows it. A steady ride's heart-rate zone is
 * where its heart rate sat most, while the row's effort word comes from power,
 * so "Easy ride" beside "heart rate Z4" read as a contradiction (blind round,
 * hist-02: "Z4 sounds hard"). The row answers which rides were easy or hard;
 * the effort word and load do that, so the zone stays on the summary.
 * Works on saved titles too. @param {string|null|undefined} title
 */
export const listTitle = (title) => title?.replace(/^(\d+ steady minutes), heart rate Z\d$/, '$1') ?? null;
