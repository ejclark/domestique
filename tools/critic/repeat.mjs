/**
 * A complaint that comes back after a release (ADR 0113). A critic said the lifting page doesn't name the lift
 * just before a set; two rechecks found it still there, our tool copied the first answer onto both, and then the owner couldn't tell which lift he was on. So on a
 * page with "repeats": "ask" (tools/critic/screens.json) an answer in words is good for the release it was given for. The same point
 * again is fixed, or it is put to the owner as one question; his decision, once written down, rests.
 */
import { execFileSync } from 'node:child_process';
import { receipts, together } from './gate.mjs';

export const ASKED = 'Asked the owner:', HIS = 'The owner decided:';
/** Only his decision rests for good. A question to him holds for one release, as any answer does. @param {string} [answer] */
export const settled = (answer = '') => answer.startsWith(HIS);

const stems = (t) => new Set((String(t).toLowerCase().match(/[a-z]{4,}/g) ?? []).map((w) => w.slice(0, 4)));
/** How much of the shorter text's words the longer one has, 0 to 1. */
export function alike(a, b) {
  const [x, y] = [stems(a), stems(b)].sort((p, q) => p.size - q.size);
  return x.size < 3 ? 0 : [...x].filter((w) => y.has(w)).length / x.size;
}

/**
 * Was this said before, answered in words, and released? The same point in nearly the same words, or a like one given the same answer.
 * @param {{what: string}} stop @param {string} why the answer about to be given
 * @param {{id: string, stops?: {n: number, what: string}[], answers: Record<string, string>}[]} rows the page's other receipts
 * @param {Set<string>} shipped "K-3 2" for every answer that is on main
 * @returns {string} the receipt that had it, or '' when it is new or the owner has it already
 */
export function repeats(stop, why, rows, shipped) {
  let first = '';
  for (const r of rows) for (const s of r.stops ?? []) {
    const old = r.answers[s.n];
    if (!old) continue;
    const near = alike(stop.what, s.what);
    if (!(near >= 0.6 || (near >= 0.3 && alike(why, old) >= 0.7))) continue;
    if (settled(old)) return '';
    if (shipped.has(`${r.id} ${s.n}`)) first ||= `${r.id}, point ${s.n}`;
  }
  return first;
}

/** Every answer that went out: what main's own ledger holds, looked up afresh. No main to look at: it says so, since guessing would switch the rule off. @param {string} root */
export function shippedOf(root) {
  try { execFileSync('git', ['fetch', '-q', 'origin', 'main'], { cwd: root, stdio: 'ignore', timeout: 20_000 }); } catch { /* offline: what is here has to do */ }
  try {
    const git = (...a) => execFileSync('git', a, { cwd: root, stdio: ['ignore', 'pipe', 'ignore'], maxBuffer: 64e6 }).toString();
    const own = git('ls-tree', '-r', '--name-only', 'origin/main', '--', 'metrics/critic/rows/').split('\n').filter(Boolean).map((f) => git('show', `origin/main:${f}`));
    return new Set(receipts(together(git('show', 'origin/main:metrics/critic.jsonl'), own)).flatMap((r) => Object.keys(r.answers).map((n) => `${r.id} ${n}`)));
  } catch { throw new Error('Can\'t see what went out: there is no origin/main here. Run: git fetch origin main'); }
}
