#!/usr/bin/env node
/**
 * Log a spark: something a piece of work surfaced that is worth doing or
 * thinking about next (a feature, an opportunity, a what-if). Doing work
 * queues up work (the owner, Dec 19): every builder, rider round and lap
 * leaves 1-3 sparks behind (docs/loop.md). Appends a P-n opportunity row to
 * metrics/findings.jsonl, where next.mjs ranks it in the grow lane.
 *
 *   node tools/loop/spark.mjs "Riders asked what last week looked like" --type feature --from 6570b83 --stream W6
 *   node tools/loop/spark.mjs "What if the coach went silent when you're on target?" --type provocation --from ho-11
 *   node tools/loop/spark.mjs "..." --type opportunity --moves 10 --confidence 0.5 --cost S
 *
 * type: feature | opportunity | provocation | question. source defaults to
 * byproduct (use rider, expert, owner, data, research). Public repo: generic
 * words, no numbers from the owner's account (ADR 0003).
 */
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { jsonl } from './next.mjs';

export const TYPES = ['feature', 'opportunity', 'provocation', 'question'];
const FILE = new URL('../../metrics/findings.jsonl', import.meta.url);

/** Next free P-n id given existing ledger rows. */
export function nextId(rows) {
  const n = rows.map((r) => Number((String(r.id).match(/^P-(\d+)$/) || [])[1]) || 0);
  return `P-${Math.max(0, ...n) + 1}`;
}

/**
 * Build a spark row, or throw with what's wrong.
 * @param {string} text what the work surfaced
 * @param {Record<string, string>} f flags
 * @param {object[]} rows existing ledger rows (for the id)
 */
export function spark(text, f, rows, now = new Date()) {
  if (!text || !text.trim()) throw new Error('say what the work surfaced, in quotes');
  const type = f.type || 'opportunity';
  if (!TYPES.includes(type)) throw new Error(`--type must be one of ${TYPES.join(', ')}`);
  const row = { id: nextId(rows), kind: 'opportunity', type, at: now.toISOString().slice(0, 10), where: text.trim(), source: f.source || 'byproduct', from: f.from || null, stream: f.stream || null, status: 'open' };
  for (const k of ['moves', 'confidence']) if (f[k] !== undefined) row[k] = Number(f[k]);
  if (f.cost) row.cost = f.cost;
  return row;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const argv = process.argv.slice(2);
  const f = {};
  const words = [];
  for (let i = 0; i < argv.length; i++) argv[i].startsWith('--') ? (f[argv[i].slice(2)] = argv[++i]) : words.push(argv[i]);
  try {
    const rows = jsonl(existsSync(FILE) ? readFileSync(FILE, 'utf8') : '');
    const r = spark(words.join(' '), f, rows);
    appendFileSync(FILE, JSON.stringify(r) + '\n');
    console.log(`${r.id} ${r.type}: ${r.where}`);
  } catch (e) { console.error(e.message); process.exit(1); }
}
