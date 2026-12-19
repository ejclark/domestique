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

// "For you" sets this apart from the effort word above it, which is on a fixed scale:
// a "hard ride" can be more than a hard ride for someone who rides less
const VERDICT = { easy: 'an easy ride', moderate: 'a moderate ride', hard: 'a hard ride', beyond: 'more than a hard ride' };
const RANGE = { easy: 'an easy one at about 0.75 times', moderate: 'a moderate one at about 1.25 times', hard: 'a hard one at 1.5 to 2 times', beyond: 'a hard one at 1.5 to 2 times' };

/** The summary's sentence. @param {ReturnType<typeof relativeLoad>} r */
export function relativeText(r) {
  if (!r) return '';
  return `For you, ${VERDICT[r.kind]}: ${r.ratio.toFixed(1)} times your daily average load over the last ${r.days} days (${r.perDay}). Friel puts ${RANGE[r.kind]}.`;
}

/** The collapsed part's line: what the ratio at the top means, without repeating it. @param {ReturnType<typeof relativeLoad>} r */
export function relativeWhy(r) {
  if (!r) return '';
  return `Against your own recent riding, ${VERDICT[r.kind]}: Friel puts ${DAYS[r.kind]} of your daily average, which over the last ${r.days} days is ${r.perDay} (rest days count as zero).`;
}

/** The ratio said as days of your usual load (round 12: "times your daily average" read as "times your usual ride"). */
const DAYS = { easy: 'an easy ride at about 0.75 days', moderate: 'a moderate one at about 1.25 days', hard: 'a hard one at 1.5 to 2 days', beyond: 'a hard one at 1.5 to 2 days' };

/** The top's short form: "2.3 days of your recent riding". @param {ReturnType<typeof relativeLoad>} r */
export const relativeDays = (r) => (r ? `as much as ${r.ratio.toFixed(1)} days of your recent riding` : ''); // "as much as": an amount, not a time to recover (round 12 retest)
