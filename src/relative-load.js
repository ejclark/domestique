/**
 * Today's load against the rider's own recent riding. TrainingPeaks'
 * "Applying the Numbers, Part 2" (Friel): fitness is the average daily load
 * over the last 42 days, and a workout can be sized against it: easy about
 * 25% under it, moderate about 25% over, hard 50 to 100% over. The article
 * calls these "ballpark numbers", so the line says so.
 */

const DAY = 86400000;

/** The window Friel's fitness averages over. */
export const WINDOW_DAYS = 42;

/** Less history than this and there is no fair average yet. */
export const MIN_DAYS = 14;

/**
 * Average daily load over the last 42 days (days without a ride count as 0),
 * or over the days since the first saved ride when that is shorter.
 * @param {{at: number, load: number|null}[]} rides  @param {number} now
 * @returns {{perDay: number, days: number}|null}
 */
export function dailyAverage(rides, now) {
  const from = now - WINDOW_DAYS * DAY;
  const inWindow = rides.filter((r) => r.at >= from && r.at < now && Number.isFinite(r.load));
  if (!inWindow.length) return null;
  const oldest = Math.min(...inWindow.map((r) => r.at));
  const days = Math.min(WINDOW_DAYS, Math.ceil((now - oldest) / DAY));
  if (days < MIN_DAYS) return null;
  return { perDay: Math.round(inWindow.reduce((a, r) => a + r.load, 0) / days), days };
}

/**
 * Where today's load sits against that average. Borders sit halfway between
 * Friel's targets: easy 0.75, moderate 1.25, hard 1.5 to 2.
 * @param {number|null} load  @param {{perDay: number, days: number}|null} avg
 */
export function relativeLoad(load, avg) {
  if (!Number.isFinite(load) || !avg || !(avg.perDay > 0)) return null;
  const ratio = load / avg.perDay;
  const kind = ratio < 1 ? 'easy' : ratio < 1.375 ? 'moderate' : ratio <= 2 ? 'hard' : 'beyond';
  return { ratio, kind, perDay: avg.perDay, days: avg.days };
}

const SAYS = {
  easy: 'By Friel’s ballpark, that was an easy ride for you: easy is about three quarters of it.',
  moderate: 'By Friel’s ballpark, that was a moderate ride for you: moderate is about 1.25 times it.',
  hard: 'By Friel’s ballpark, that was a hard ride for you: hard is 1.5 to 2 times it.',
  beyond: 'By Friel’s ballpark, a hard ride for you is 1.5 to 2 times it, so this was more than that.',
};

/** The summary's sentence. @param {ReturnType<typeof relativeLoad>} r */
export function relativeText(r) {
  if (!r) return '';
  return `That’s ${r.ratio.toFixed(1)} times your daily average over the last ${r.days} days (${r.perDay}). ${SAYS[r.kind]}`;
}
