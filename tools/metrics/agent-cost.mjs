#!/usr/bin/env node
/**
 * The agent cost ledger: what each agent run cost in tokens (and time, when
 * known), one row per agent or batch, in metrics/agent-cost.jsonl
 * (append-only, union-merged). It is the denominator side of tokens per
 * validated change, the headline cost number (tools/metrics/performance.mjs,
 * "Performance is a North Star", Dec 20). round-cost.jsonl stays the UX
 * round view; this ledger covers every agent kind.
 *
 *   node tools/metrics/agent-cost.mjs --kind builder --tokens 291808 [--sha abc1234] [--task "F-67"] [--ms 900000] [--name f67] [--agents 1] [--at 2026-12-20]
 *   node tools/metrics/agent-cost.mjs --show [--json]    totals per kind
 *
 * Row: {at, kind, agents, tokens, name?, sha?, task?, ms?} (metrics/README.md).
 * `at` is when the agent finished: an ISO time, or a date when the time is
 * unknown (a date-only row can't be split by hour, so decoupling skips it).
 * The session that spawned the agent logs it, from the usage its tool reports.
 * Dependency-free; costRow, valid and totals are pure.
 */
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const FILE = new URL('../../metrics/agent-cost.jsonl', import.meta.url);
export const KINDS = ['builder', 'rider', 'judge', 'reviewer', 'expert'];
const DATE = /^\d{4}-\d\d-\d\d(T\d\d:\d\d(:\d\d(\.\d+)?)?Z)?$/;
const whole = (v) => Number.isInteger(Number(v)) && String(v).trim() !== '' ? Number(v) : NaN;

/**
 * One ledger row, or throw with what's wrong.
 * @param {Record<string, string|boolean>} f flags: kind, tokens, agents, name, sha, task, ms, at
 */
export function costRow(f, now = new Date()) {
  if (!KINDS.includes(f.kind)) throw new Error(`--kind must be one of ${KINDS.join('|')}`);
  const tokens = whole(f.tokens);
  if (!(tokens >= 1)) throw new Error('--tokens N: the agent\'s total tokens, a whole number');
  const agents = f.agents === undefined ? 1 : whole(f.agents);
  if (!(agents >= 1)) throw new Error('--agents N: agents in this row (default 1)');
  if (f.sha !== undefined && !/^[0-9a-f]{7,40}$/.test(String(f.sha))) throw new Error('--sha: a commit sha (7-40 hex)');
  const ms = f.ms === undefined ? undefined : whole(f.ms);
  if (ms !== undefined && !(ms >= 0)) throw new Error('--ms N: wall time in milliseconds');
  if (f.at !== undefined && !DATE.test(String(f.at))) throw new Error('--at: an ISO time (2026-12-20T04:10:00Z) or a date (2026-12-20)');
  return {
    at: typeof f.at === 'string' ? f.at : now.toISOString(), kind: f.kind, agents, tokens,
    ...(typeof f.name === 'string' ? { name: f.name } : {}),
    ...(typeof f.sha === 'string' ? { sha: f.sha } : {}),
    ...(typeof f.task === 'string' ? { task: f.task } : {}),
    ...(ms !== undefined ? { ms } : {}),
  };
}

/** Does a ledger row fit the schema? true, or the reason. */
export function valid(r) {
  try {
    const f = { ...r, tokens: String(r.tokens), agents: String(r.agents), ...(r.ms !== undefined ? { ms: String(r.ms) } : {}) };
    const back = costRow(f);
    const extra = Object.keys(r).filter((k) => !(k in back));
    return extra.length ? `unknown field ${extra.join(', ')}` : true;
  } catch (e) { return e.message; }
}

/** Totals per kind, in KINDS order: rows, agents, tokens. */
export function totals(rows) {
  return KINDS.map((kind) => {
    const xs = rows.filter((r) => r.kind === kind);
    return { kind, rows: xs.length, agents: xs.reduce((a, r) => a + r.agents, 0), tokens: xs.reduce((a, r) => a + r.tokens, 0) };
  }).filter((t) => t.rows);
}

function main(argv) {
  const f = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) f[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  const rows = existsSync(FILE) ? readFileSync(FILE, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  if (f.show) {
    const t = totals(rows);
    if (f.json) return console.log(JSON.stringify(t, null, 2));
    for (const x of t) console.log(`${x.kind.padEnd(9)} ${String(x.agents).padStart(4)} agents ${x.tokens.toLocaleString('en-US').padStart(12)} tokens (${x.rows} rows)`);
    return;
  }
  const r = costRow(f);
  appendFileSync(FILE, JSON.stringify(r) + '\n');
  console.log(`agent-cost: ${r.kind} ${r.name ?? ''} ${r.agents} agent${r.agents === 1 ? '' : 's'}, ${r.tokens} tokens`.replace(/  +/g, ' '));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
