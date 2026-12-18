/**
 * Glance test: does each reading on the Focus dial actually read from the
 * saddle? A Lab experiment (lab.js) that checks the persona audit
 * (tools/audit) against the rider's own eyes at their real distance.
 *
 * The dial is covered, shown for one second, covered again, and one
 * question asks what a reading said, with four choices that differ from
 * the answer by a digit or so, so a lucky guess is hard. Ten rounds take
 * about two minutes. The score per reading says which ones work.
 *
 * The pure parts (choices, PICKS, score) are tested; glance-ui.js runs it.
 */

/** Seconds the dial stays uncovered each round. */
export const FLASH_MS = 1000;
export const ROUNDS = 10;

/**
 * Four choices for a number: the answer and three near misses that change
 * one digit (or add or take a few), all distinct and positive, shuffled.
 * @param {number} answer
 * @param {() => number} [rand] 0..1, for tests
 * @returns {number[]}
 */
export function numberChoices(answer, rand = Math.random) {
  const s = String(answer);
  const near = new Set();
  // Change one digit, the kind of slip a blurred glance makes (8↔3, 1↔7)
  const LOOK = { 0: '86', 1: '74', 2: '73', 3: '852', 4: '91', 5: '63', 6: '58', 7: '12', 8: '306', 9: '47' };
  for (let i = 0; i < s.length; i++) for (const d of LOOK[s[i]]) {
    const v = Number(s.slice(0, i) + d + s.slice(i + 1));
    if (v > 0 && v !== answer && String(v).length === s.length) near.add(v);
  }
  for (const d of [3, -3, 5, -5, 10, -10]) if (answer + d > 0) near.add(answer + d);
  near.delete(answer);
  const pool = [...near];
  const pick = [];
  while (pick.length < 3 && pool.length) pick.push(pool.splice(Math.floor(rand() * pool.length), 1)[0]);
  const out = [answer, ...pick];
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/**
 * What the test can ask about, each read straight off the dial as it was
 * shown. read(doc) returns the answer as text, or null when that reading
 * isn't on the dial right now (skip it that round).
 */
export const PICKS = [
  { key: 'big', ask: 'The big number?', read: (d) => num(d.querySelector('.tile.is-hero .num')) },
  { key: 'side', ask: 'The number at the lower left?', read: (d) => num(d.querySelector('.zi-v')) },
  { key: 'cadence', ask: 'Cadence, at the lower right?', read: (d) => num(d.querySelector('.zi-cad-v')) },
  { key: 'pill', ask: 'What did the pill say to do?', read: (d) => PILL[d.querySelector('.tile.is-hero')?.dataset.gap] ?? null, choices: () => Object.values(PILL) },
  { key: 'target', ask: 'The low end of the target?', read: (d) => num(d.querySelector('.tile.is-hero .dband'), true) },
];

const PILL = { in: 'Hold it', up: 'Push harder', down: 'Ease off', settling: 'Hold it' };

/** First whole number in an element's text, as a string; null if none. */
function num(el, first = false) {
  const m = el?.textContent?.match(/\d+/g);
  return m ? (first ? m[0] : m[m.length - 1]) : null;
}

/**
 * Score per reading from the rounds played.
 * @param {{key: string, right: boolean}[]} rounds
 * @returns {{key: string, right: number, of: number}[]} in PICKS order
 */
export function score(rounds) {
  return PICKS.map((p) => ({
    key: p.key,
    right: rounds.filter((r) => r.key === p.key && r.right).length,
    of: rounds.filter((r) => r.key === p.key).length,
  })).filter((s) => s.of);
}
