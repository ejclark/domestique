/** Cut a failing run down: the fewest faults, on the plainest workout, that still break the same rule the same way. */
import { play } from './sim.mjs';
import { FAULTS } from './faults.mjs';

export const nameOf = (b) => `${b.rule}:${b.key}`;
const PLAIN = { day: 'easy', superset: false, short: true, echo: false, follows: true, usual: 'set' };

/**
 * @param {{seed: number|string, plan: object, faults: object[]}} run @param {string} name the break to keep, "rule:key"
 * @param {{tries?: number}} [o] @returns {Promise<{seed: number|string, plan: object, faults: object[], broke: object, tries: number}|null>} null: it didn't play again
 */
export async function shrink({ seed, plan, faults }, name, { tries = 24 } = {}) {
  let n = 0;
  const test = async (p, f) => {
    n += 1;
    const r = await play({ seed, plan: p, faults: f, until: name });
    return r.broke.find((b) => nameOf(b) === name) ?? null;
  };
  let best = { plan, faults, broke: await test(plan, faults) };
  if (!best.broke) return null;
  const attempt = async (p, f) => {
    if (n >= tries) return false;
    const broke = await test(p, f);
    if (broke) best = { plan: p, faults: f, broke };
    return Boolean(broke);
  };
  if (!(await attempt(plan, []))) {
    for (const f of [...faults]) if (faults.length > 1 && (await attempt(plan, [f]))) break; // one alone is the usual case
    for (let again = best.faults.length > 1; again;) {
      again = false;
      for (const f of [...best.faults]) if (best.faults.length > 1 && (await attempt(best.plan, best.faults.filter((x) => x !== f)))) again = true;
    }
  }
  if (JSON.stringify(best.plan) !== JSON.stringify(PLAIN)) await attempt(PLAIN, best.faults);
  if (best.plan.echo) await attempt({ ...best.plan, echo: false }, best.faults);
  // earlier in the workout is quicker to look at
  if (best.faults.length === 1) {
    const [f] = best.faults;
    const [, phase, k] = /^(\D+)(\d+)$/.exec(f.at);
    for (const to of [1, 2, 3, 4]) if (to < Number(k) && FAULTS[f.kind].on.includes(phase) && (await attempt(best.plan, [{ ...f, at: `${phase}${to}` }]))) break;
  }
  return { seed, ...best, tries: n };
}
