/** Does a line sound said to a trainer, or to anybody else? Its words and pairs of words, each with a weight learned from made-up lines (to-whom.ts, ADR 0100). */

/** A line's words and pairs of words, its beginning and end marked, numbers all alike. */
export function parts(text: string): string[] {
  const w = String(text).toLowerCase().replace(/['’]/g, '').replace(/[^a-z0-9 ]+/g, ' ').split(/\s+/).filter(Boolean).map((x) => (/^\d+$/.test(x) ? '#' : x));
  return [...new Set([...w, ...['^', ...w].map((x, i) => `${x} ${w[i] ?? '$'}`)])];
}

/** Over 0: likelier said to the trainer. */
export function scoreOf(text: string, { bias, weights }: {bias: number, weights: Record<string, number>}) {
  const known = parts(text).map((p) => (Object.hasOwn(weights, p) ? weights[p] : null)).filter((v) => v !== null);
  return bias + known.reduce((s, v) => s + v, 0) / Math.sqrt(Math.max(1, known.length));
}
