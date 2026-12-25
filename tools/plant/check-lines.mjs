#!/usr/bin/env node
/**
 * What plain code can say about the lines of a whole workout, from the critics' walk (tools/critic/walk.mjs): how long an
 * answer stays, how much is said to someone in the middle of a set, and whether what is written down is what was counted.
 * No model, no tokens. Each rule stands for something a person ran into and no reader named every time.
 *
 *   node tools/plant/check-lines.mjs <walk.jsonl> [...]     exit 1 when something is broken
 */
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const words = (s) => s.split(/\s+/).filter((w) => /\w/.test(w)).length;
/** Two seconds to notice that something came, then an easy pace from across a room: 150 words a minute. */
export const readable = (text) => 2 + words(text) / 2.5;
/** The most words for someone who is lifting: about four seconds of speech. */
const MID_SET = 12;

/** @param {{s: number, who: string, what?: string, shows?: string[], gone?: {line: string, sec: number}[]}[]} rows */
export function checkLines(rows) {
  const out = [];
  const add = (rule, at, why) => { if (!out.some((o) => o.rule === rule && o.why === why)) out.push({ rule, at, why }); };
  let asked = -99, answer = null, setFrom = null, count = null, goal = null, side = null, sides = false;
  for (const r of rows) {
    const shows = r.shows ?? [];
    if (r.who === 'I SAY' && !/\b(done|ready|go|skip)\b/i.test(r.what)) asked = r.s;
    const label = shows.find((l) => /^(Set|Warm-up) \d+ of \d+/.test(l));
    if (label && setFrom === null) { setFrom = r.s; [count, goal, side, sides] = [null, null, null, false]; }
    for (const l of [...shows, ...(r.gone ?? []).map((g) => g.line)]) {
      const m = /^(\d+) \/ (\d+) reps(?: (right|left) (?:arm|leg))?/.exec(l);
      if (m && setFrom !== null) { goal = Number(m[2]); if (m[3] && m[3] !== side) { sides ||= side !== null; side = m[3]; count = null; } } // the walk folds a running number, so only the spoken count is sure
    }
    if (r.who === 'IT SAYS') {
      const n = /^(\d+)\.$/.exec(r.what);
      if (n && setFrom !== null) count = Math.max(count ?? 0, Number(n[1]));
      else if (r.s - asked < 15 && words(r.what) > 4) answer = r.what;
      if (setFrom !== null && r.s - setFrom > 40 && words(r.what) > MID_SET && r.s - asked > 15) add('short in a set', r.s, `${words(r.what)} words to someone in the middle of a set: "${r.what}"`);
    }
    for (const g of r.gone ?? []) if (answer && g.line.startsWith(answer) && g.sec < readable(answer) - 0.5) add('an answer stays', r.s, `the answer "${answer}" is gone after ${g.sec} s; reading it takes ${readable(answer).toFixed(0)}`);
    // the rest shows what was written down
    const log = shows.map((l) => /^(\d+) reps done$/.exec(l) ?? /^Logged .*: (\d+) reps/.exec(l)).find(Boolean);
    if (shows.includes('Rest') || log) {
      if (log && setFrom !== null && goal && count && r.s - setFrom < 200) {
        if (count < goal && Number(log[1]) === goal) add('written down as done', r.s, `it counted to ${count}, he said done, and ${goal} is written down; nobody asks`);
        else if (side && !sides) add('written down as done', r.s, `only the ${side} side was done, and the whole set is written down`);
      }
      setFrom = null;
    }
  }
  return out;
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  let bad = 0;
  for (const f of process.argv.slice(2)) {
    const got = checkLines(readFileSync(f, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)));
    bad += got.length;
    console.log(`${f}: ${got.length ? '' : 'nothing broken'}`);
    for (const g of got) console.log(`  ✗ ${g.rule} (${Math.floor(g.at / 60)}:${String(g.at % 60).padStart(2, '0')}): ${g.why}`);
  }
  process.exitCode = bad ? 1 : 0;
}
