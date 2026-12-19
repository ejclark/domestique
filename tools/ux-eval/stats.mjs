/**
 * Small-sample statistics for UX rounds, from the published methods the
 * ux-research skill cites. Pure and dependency-free.
 *
 * - adjustedWald: confidence interval for a task success rate. Lewis and
 *   Sauro (2006, Journal of Usability Studies 1(3)): add z²/2 successes and
 *   z² trials (2 and 4 at 95%), then use the Wald formula. Recommended for
 *   any n, and needed under 20.
 * - successEstimate: their best point estimate by observed rate (Laplace at
 *   0.9 and up, the plain rate between 0.5 and 0.9, Wilson at 0.5 and under).
 * - meanCi: t-interval for a mean rating (SEQ 1-7), for a round's ease.
 *
 * Caveat every caller repeats: these treat each task attempt as independent.
 * One rider answering ten tasks is a cluster, so the true interval is wider.
 */

/** z for a two-sided confidence level we use. */
export const Z = { 0.9: 1.645, 0.95: 1.96, 0.99: 2.576 };

/**
 * Adjusted Wald interval for x successes out of n.
 * @param {number} x successes
 * @param {number} n attempts
 * @param {number} [conf] 0.9, 0.95 or 0.99
 * @returns {{lo: number, hi: number, p: number, n: number} | null} null when n is 0
 */
export function adjustedWald(x, n, conf = 0.95) {
  if (!n) return null;
  const z = Z[conf] ?? Z[0.95];
  const nAdj = n + z * z;
  const pAdj = (x + (z * z) / 2) / nAdj;
  const half = z * Math.sqrt((pAdj * (1 - pAdj)) / nAdj);
  return { lo: Math.max(0, pAdj - half), hi: Math.min(1, pAdj + half), p: x / n, n };
}

/**
 * Best point estimate of a success rate for small samples (Lewis and Sauro 2006).
 * @param {number} x @param {number} n
 * @returns {{value: number, method: 'laplace'|'mle'|'wilson'} | null}
 */
export function successEstimate(x, n) {
  if (!n) return null;
  const p = x / n;
  if (p >= 0.9) return { value: (x + 1) / (n + 2), method: 'laplace' };
  if (p > 0.5) return { value: p, method: 'mle' };
  const z2 = Z[0.95] ** 2;
  return { value: (x + z2 / 2) / (n + z2), method: 'wilson' };
}

/** Two-sided 95% t critical values by degrees of freedom (1-30); 1.96 past that. */
const T95 = [12.706, 4.303, 3.182, 2.776, 2.571, 2.447, 2.365, 2.306, 2.262, 2.228, 2.201, 2.179, 2.16, 2.145, 2.131,
  2.12, 2.11, 2.101, 2.093, 2.086, 2.08, 2.074, 2.069, 2.064, 2.06, 2.056, 2.052, 2.048, 2.045, 2.042];

/**
 * 95% t-interval for a mean (a round's SEQ ratings).
 * @param {number[]} xs
 * @returns {{mean: number, lo: number, hi: number, n: number} | null} null under 2 values
 */
export function meanCi(xs) {
  const v = xs.filter((x) => Number.isFinite(x));
  if (v.length < 2) return null;
  const mean = v.reduce((a, b) => a + b, 0) / v.length;
  const sd = Math.sqrt(v.reduce((s, x) => s + (x - mean) ** 2, 0) / (v.length - 1));
  const t = T95[v.length - 2] ?? 1.96;
  const half = (t * sd) / Math.sqrt(v.length);
  return { mean, lo: mean - half, hi: mean + half, n: v.length };
}

/** "70-95%" for an interval of proportions. */
export const pct = (ci) => (ci ? `${Math.round(ci.lo * 100)}-${Math.round(ci.hi * 100)}%` : '-');
