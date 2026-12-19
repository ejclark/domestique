/**
 * The eval runner's core: behavior cases written Given / When / Then, run
 * over many samples (riders, seeds, histories, commits), scored as a pass
 * rate with a 95% interval instead of one pass or fail (docs/evals.md).
 *
 * A case: { id, area, kind, given, when, then: [{ it, check }], samples }.
 * - kind 'regression': guards what works; must stay at 100%. Any failing
 *   sample fails the case, and the first failures are printed with why.
 * - kind 'capability': a skill we are growing; its rate is the number.
 * - samples(): an array of sample objects (built once, so cases that share
 *   a sweep share its cost).
 * - check(sample): true when the Then holds, or a short string saying why not.
 * A sample passes when every Then holds. Pure and dependency-free.
 */
import { adjustedWald } from '../ux-eval/stats.mjs';

/** Seeded random numbers (mulberry32), so a sweep is the same every run. @param {number} seed */
export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Run one case over its samples.
 * @returns {{id: string, area: string, kind: string, given: string, when: string, then: string[], n: number, pass: number, rate: number|null, ci: [number, number]|null, ok: boolean, failures: string[]}}
 */
export function runCase(c) {
  const samples = c.samples();
  let pass = 0;
  const failures = [];
  for (const s of samples) {
    const why = [];
    for (const t of c.then) {
      let r;
      try { r = t.check(s); } catch (e) { r = `threw: ${e.message}`; }
      if (r !== true) why.push(`${t.it}: ${r === false ? 'no' : r}`);
    }
    if (!why.length) pass++;
    else if (failures.length < 5) failures.push(`${s.label ?? JSON.stringify(s).slice(0, 60)} -> ${why.join('; ')}`);
  }
  const n = samples.length;
  const ci = adjustedWald(pass, n);
  return {
    id: c.id, area: c.area, kind: c.kind, given: c.given, when: c.when, then: c.then.map((t) => t.it),
    n, pass, rate: n ? pass / n : null, ci: ci ? [round(ci.lo), round(ci.hi)] : null,
    ok: c.kind === 'regression' ? n > 0 && pass === n : true, failures,
  };
}

/** pass^k: the chance all k tries pass, from a per-try rate (tau-bench, Yao et al. 2024). */
export const passHatK = (rate, k) => (rate === null ? null : round(rate ** k));

const round = (x) => Math.round(x * 1000) / 1000;

/** One case as Given / When / Then text, for people and for prompts. */
export function gherkin(r) {
  return [`Scenario ${r.id} (${r.kind})`, `  Given ${r.given}`, `  When ${r.when}`, ...r.then.map((t, i) => `  ${i ? 'And' : 'Then'} ${t}`)].join('\n');
}
