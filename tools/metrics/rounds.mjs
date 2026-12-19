#!/usr/bin/env node
/**
 * Fold docs/ux-scores.csv into metrics/rounds.jsonl: one row per UX round
 * (date, commit, method), appended once; rows already there are kept.
 *
 *   node tools/metrics/rounds.mjs [--dry]
 *
 * Fields: see metrics/README.md. Dependency-free.
 */
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const CSV = new URL('../../docs/ux-scores.csv', import.meta.url);
const FILE = new URL('../../metrics/rounds.jsonl', import.meta.url);

/**
 * Rounds from score rows: pass rate overall and per persona, mean ease (SEQ).
 * @param {string} csv text of docs/ux-scores.csv
 * @returns {object[]}
 */
export function roundsFromCsv(csv) {
  const [head, ...lines] = csv.trim().split('\n');
  const cols = head.split(',');
  const groups = new Map();
  for (const line of lines) {
    const r = Object.fromEntries(line.split(',').map((v, i) => [cols[i], v]));
    // Held-out rows (task ids ho-*) are their own round, so a tuned-bank
    // score never hides a held-out one; tuned rounds keep the 3-part key.
    const id = String(r.task || '');
    const held = id.startsWith('hv2-') ? 'heldout-v2' : id.startsWith('ho-') ? 'heldout' : '';
    const key = `${r.date}|${r.commit}|${r.method}${held ? `|${held}` : ''}`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push(r);
  }
  return [...groups].map(([key, rs]) => {
    const [date, commit, method, held] = key.split('|');
    const by_persona = {};
    for (const r of rs) {
      const p = (by_persona[r.persona] ??= { n: 0, pass: 0 });
      p.n++;
      p.pass += Number(r.pass) || 0;
    }
    const eases = rs.map((r) => Number(r.ease)).filter((n) => n > 0);
    const pass = rs.reduce((s, r) => s + (Number(r.pass) || 0), 0);
    return { round: key, date, commit, method, bank: held || 'tuned', tasks: rs.length, pass_rate: Math.round((pass / rs.length) * 1000) / 1000, seq_mean: eases.length ? Math.round((eases.reduce((a, b) => a + b, 0) / eases.length) * 10) / 10 : null, by_persona, source: 'docs/ux-scores.csv' };
  });
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const have = new Set(existsSync(FILE) ? readFileSync(FILE, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l).round) : []);
  const fresh = roundsFromCsv(readFileSync(CSV, 'utf8')).filter((r) => !have.has(r.round));
  if (process.argv.includes('--dry')) fresh.forEach((r) => console.log(JSON.stringify(r)));
  else if (fresh.length) appendFileSync(FILE, fresh.map((r) => JSON.stringify(r)).join('\n') + '\n');
  console.error(`rounds.jsonl: +${fresh.length}`);
}
