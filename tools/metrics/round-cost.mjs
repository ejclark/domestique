#!/usr/bin/env node
/**
 * Log what a UX round cost in agents and tokens, one line per part of a
 * round, in metrics/round-cost.jsonl (append-only). Riders drive the cost:
 * each blind rider agent carries ~155k tokens of fixed overhead before its
 * first task (Dec 20 process audit), so the agent count is the lever and
 * this ledger shows whether bigger batches and held-out slices pull it down.
 *
 *   node tools/metrics/round-cost.mts --round "2026-12-19|9641149|blind" --agents 9 --tokens 1503213 [--part tuned] [--note "..."]
 *   node tools/metrics/round-cost.mts --show [--json] totals per round date and commit
 *
 * --round is the rounds.jsonl key the agents scored (date|commit|method,
 * plus |heldout-vN), or that key plus |experts for an expert pass. --part
 * defaults from the key: tuned, heldout (any held-out bank) or experts.
 * Row: {at, round, part, agents, agent_tokens, tokens_per_agent, slice?, note?}
 * (metrics/README.md). Dependency-free.
 */
import { readFileSync, appendFileSync, existsSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const FILE = new URL('../../metrics/round-cost.jsonl', import.meta.url);
export const PARTS = ['tuned', 'heldout', 'experts', 'other'];

/** The part of a round a key names. */
export const partOf = (round) => (/\|experts?$/.test(round) ? 'experts' : /\|heldout/.test(round) ? 'heldout' : /^\d{4}-\d\d-\d\d\|[^|]+\|[^|]+$/.test(round) ? 'tuned' : 'other');

/**
 * One ledger row, or throw with what's wrong.
 * @param f flags: round, agents, tokens, part, slice, note
 */
export function costRow(f                                , now = new Date()) {
  const round = typeof f.round === 'string' ? f.round.trim() : '';
  if (!/^\d{4}-\d\d-\d\d\|/.test(round)) throw new Error('--round "<date|commit|method[|bank]>" (a rounds.jsonl key, or one plus |experts)');
  const agents = Number(f.agents), tokens = Number(f.tokens);
  if (!Number.isInteger(agents) || agents < 1) throw new Error('--agents N: the agents the round spawned (riders, experts, judges)');
  if (!Number.isInteger(tokens) || tokens < 1) throw new Error('--tokens T: their total tokens');
  const part = typeof f.part === 'string' ? f.part : partOf(round);
  if (!PARTS.includes(part)) throw new Error(`--part must be one of ${PARTS.join(', ')}`);
  return { at: now.toISOString(), round, part, agents, agent_tokens: tokens, tokens_per_agent: Math.round(tokens / agents), ...(f.slice ? { slice: true } : {}), ...(typeof f.note === 'string' ? { note: f.note } : {}) };
}

/** Totals per round (date|commit), in file order: agents, tokens, and each part. */
export function totals(rows) {
  const m = new Map();
  for (const r of rows.filter((x) => x.round && !x.projected)) {
    const k = r.round.split('|').slice(0, 2).join('|');
    const t = m.get(k) || { round: k, agents: 0, agent_tokens: 0, parts: {} };
    t.agents += r.agents;
    t.agent_tokens += r.agent_tokens;
    t.parts[r.part] = (t.parts[r.part] || 0) + r.agents;
    m.set(k, t);
  }
  return [...m.values()];
}

function main(argv) {
  const f        = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) f[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  const rows = existsSync(FILE) ? readFileSync(FILE, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  if (f.show && f.json) return console.log(JSON.stringify({ rounds: totals(rows), projected: rows.filter((r) => r.projected) }, null, 2));
  if (f.show) {
    for (const t of totals(rows)) console.log(`${t.round}: ${t.agents} agents, ${t.agent_tokens.toLocaleString('en-US')} tokens (${Object.entries(t.parts).map(([p, n]) => `${p} ${n}`).join(', ')})`);
    for (const p of rows.filter((r) => r.projected)) console.log(`projected ${p.round}: ${p.agents} agents (${p.note})`);
    return;
  }
  const r = costRow(f);
  appendFileSync(FILE, JSON.stringify(r) + '\n');
  console.log(`round-cost: ${r.round} ${r.part} ${r.agents} agents, ${r.agent_tokens} tokens (${r.tokens_per_agent} each)`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
