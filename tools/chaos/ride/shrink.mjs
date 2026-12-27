/**
 * From a pile of broken rides to a few causes: each break is ridden again (does it repeat?), then with one trouble less at a
 * time, until taking any more away makes it hold. What is left is its cause; the same rule and trouble is the same cause.
 */
import { TROUBLE } from './seed.mjs';
import { RULES, known } from './rules.mjs';

/** Do two finds share a cause, before shrinking? One of each is enough to look into. */
const looksLike = (rule, ride) => `${rule} ${[...new Set(ride.trouble.map((t) => t.kind))].sort().join()}`;

/**
 * @param {{ride: object, found: {rule: string, sec: number, why: string}[]}[]} broken
 * @param {(ride: object) => Promise<{rule: string}[]>} play rides it, says what broke
 * @param {{most?: number, until?: number}} [o] most: how many to look into, the worst first; until: when to stop (Date.now())
 * @returns {Promise<{rule: string, kinds: string[], needs: object[], seed: number, sec: number, why: string, known: object|null, repeats: boolean, times: number, score: number}[]>}
 */
export async function causes(broken, play, { most = 16, until = Infinity } = {}) {
  const seen = new Map();
  for (const { ride, found } of broken) for (const f of found) {
    // only the trouble up to the break can have caused it; the fewest first is the quickest to shrink
    const at = { ...ride, trouble: ride.trouble.filter((t) => t.at <= f.sec) };
    const key = looksLike(f.rule, at);
    const was = seen.get(key);
    if (was) was.times += 1;
    else seen.set(key, { ride: at, ...f, times: 1 });
  }
  const worst = (f) => (RULES[f.rule]?.bad ?? 3) * 100 - f.ride.trouble.length;
  const todo = [...seen.values()].sort((a, b) => worst(b) - worst(a));
  // one of each rule first, so a common break can't crowd out the others
  const turns = new Map();
  for (const f of todo) { f.turn = turns.get(f.rule) ?? 0; turns.set(f.rule, f.turn + 1); }
  todo.sort((a, b) => a.turn - b.turn);
  const out = new Map();
  await Promise.all(todo.slice(0, most).map(async (f) => {
    const breaks = async (trouble) => {
      for (let i = 0; i < 2; i++) { // some breaks hang on a tenth of a second
        if (Date.now() > until) return false;
        if ((await play({ ...f.ride, trouble })).some((x) => x.rule === f.rule)) return true;
      }
      return false;
    };
    let { trouble } = f.ride;
    const repeats = await breaks(trouble);
    for (let i = trouble.length - 1; repeats && i >= 0; i--) {
      const less = trouble.toSpliced(i, 1);
      if (await breaks(less)) trouble = less;
    }
    const kinds = [...new Set(trouble.map((t) => t.kind))].sort();
    const key = `${f.rule} ${repeats ? kinds.join() : `? ${f.ride.seed}`}`;
    const was = out.get(key);
    if (was) return void (was.times += f.times);
    const likely = Math.min(3, ...kinds.map((k) => TROUBLE[k].likely));
    out.set(key, { rule: f.rule, kinds, needs: trouble, seed: f.ride.seed, sec: f.sec, why: f.why, known: known(f.rule, kinds), repeats, times: f.times, score: (RULES[f.rule]?.bad ?? 3) * likely });
  }));
  return [...out.values()].sort((a, b) => Number(b.repeats) - Number(a.repeats) || b.score - a.score);
}

/** The night's report: what is new first. @param {object[]} list causes() @param {object} sum the run's own numbers */
export function report(list, sum) {
  const row = (c) => `- **${c.rule}** (${c.score}): ${RULES[c.rule]?.says ?? ''}. ${c.kinds.length ? `Takes ${c.kinds.map((k) => TROUBLE[k].says).join(' + ')}` : 'Takes no trouble at all'}. ${c.times} ride${c.times === 1 ? '' : 's'}; \`--seed ${c.seed}\` at ${c.sec} s: ${c.why}`;
  const [fresh, old, once] = [list.filter((c) => c.repeats && !c.known), list.filter((c) => c.repeats && c.known), list.filter((c) => !c.repeats)];
  return [
    `## Chaos rides: ${fresh.length ? `${fresh.length} new cause${fresh.length === 1 ? '' : 's'}` : 'nothing new'}`,
    `${sum.rides} made-up rides, ${sum.hours} hours ridden, ${sum.withTrouble} broke a rule.`,
    ...(fresh.length ? ['', '### New', ...fresh.map(row)] : []),
    ...(old.length ? ['', '### Known, not fixed', ...old.map((c) => `- ${c.rule}, ${c.times} rides: ${c.known.why}`)] : []),
    ...(once.length ? ['', '### Did not repeat', ...once.map((c) => `- ${c.rule}, \`--seed ${c.seed}\`: ${c.why}`)] : []),
  ].join('\n');
}
