/**
 * Score-row methods for panel riders (ADR 0029, review ab0f8b9). A panel
 * rider (one agent answering a batch as several riders) is logged as method
 * `blind-panel`; the round's separate rider, and any rider with an agent of
 * its own, stays `blind`. Every reader treats both as blind for scope (one
 * round, one key `date|commit|blind`), but riders inside one agent are not
 * independent, so intervals use the effective sample: per task, a panel's
 * riders count as one observation (their mean pass), every other row as one.
 * Each task sits in one batch, so a task's panel rows in a round are one
 * agent's. Pure and dependency-free.
 */

export const PANEL_METHOD = 'blind-panel';

/** Is a score row's method a blind-rider method (separate or panel)? */
export const isBlind = (method) => method === 'blind' || method === PANEL_METHOD;

/** The method a round is keyed by: panel rows join their blind round. */
export const scopeOf = (method) => (method === PANEL_METHOD ? 'blind' : method);

/** The method a graded row is logged as, from its rider tag (b<i>-p<k>-r<n> is a panel rider). */
export const methodFor = (rider) => (/-p\d+-r\d+$/.test(String(rider ?? '')) ? PANEL_METHOD : 'blind');

/**
 * The effective sample of a round's rows.
 * @returns n observations, x their summed pass share, panel the most panel rows on one task (0: none)
 */
export function effectiveSample(rows: Array<{task: string, pass: boolean|number|string|null, method?: string}>): {n: number, x: number, rows: number, panel: number} {
  const panels = new Map();
  let n = 0, x = 0;
  for (const r of rows) {
    const p = Number(r.pass) ? 1 : 0;
    if (r.method === PANEL_METHOD) {
      const t = panels.get(r.task) ?? { k: 0, m: 0 };
      t.k += p; t.m += 1;
      panels.set(r.task, t);
    } else { n += 1; x += p; }
  }
  let panel = 0;
  for (const t of panels.values()) { n += 1; x += t.k / t.m; panel = Math.max(panel, t.m); }
  return { n, x, rows: rows.length, panel };
}
