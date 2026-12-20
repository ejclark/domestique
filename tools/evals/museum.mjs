#!/usr/bin/env node
/**
 * The bug museum: every problem we fixed should have a check that fails if it
 * comes back (E-1 came back 20 minutes after its fix, docs/evals.md). This
 * reads each finding's latest row in metrics/findings.jsonl and, for the
 * fixed and verified ones, looks for a test that names it (its id, e.g.
 * "F-35", in test/**). An unnamed fix is unguarded as far as anyone can tell.
 *
 *   node tools/evals/museum.mjs            coverage and the unguarded list, worst first
 *   node tools/evals/museum.mjs --json     the same for agents
 *
 * A finding with nothing code can check says so with a later row
 * `{"id": "F-n", "guard": "none: why"}`; it is listed apart, not counted.
 * Convention it relies on: a test that guards a finding names its id in the
 * test title or a comment (most acceptance tests already do). Pure read.
 */
import { readFileSync, readdirSync, statSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../../', import.meta.url).pathname;

/** Each finding's merged latest state (later rows override earlier ones). @param {object[]} rows */
export function latest(rows) {
  const out = new Map();
  for (const r of rows) if (/^F-\d+$/.test(r.id)) out.set(r.id, { ...(out.get(r.id) ?? {}), ...r });
  return out;
}

/** Every finding id a body of test text names. @param {string} text */
export function named(text) {
  return new Set(text.match(/\bF-\d+\b/g) ?? []);
}

/**
 * Coverage of fixed findings by tests that name them.
 * @param {Map<string, object>} findings @param {Set<string>} guarded
 * @returns {{fixed: number, guarded: number, coverage: number|null, unguarded: object[], exempt: object[]}}
 */
export function museum(findings, guarded) {
  // a finding whose latest rows say `guard: "none: why"` has nothing code can check (a process miss); it is
  // listed apart, so the rate counts only what a test could guard
  const all = [...findings.values()].filter((f) => f.status === 'fixed' || f.status === 'verified');
  const fixed = all.filter((f) => !/^none\b/.test(f.guard ?? ''));
  const unguarded = fixed.filter((f) => !guarded.has(f.id))
    .sort((a, b) => (b.severity ?? 0) - (a.severity ?? 0) || Number(a.id.slice(2)) - Number(b.id.slice(2)))
    .map((f) => ({ id: f.id, severity: f.severity ?? null, stream: f.stream ?? null, where: f.where ?? '' }));
  const exempt = all.filter((f) => /^none\b/.test(f.guard ?? '')).map((f) => ({ id: f.id, why: f.guard }));
  return { fixed: fixed.length, guarded: fixed.length - unguarded.length, coverage: fixed.length ? (fixed.length - unguarded.length) / fixed.length : null, unguarded, exempt };
}

/** All test file text under test/. */
function testText(dir = join(ROOT, 'test')) {
  let out = '';
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out += testText(p);
    else if (/\.(m?js)$/.test(name)) out += readFileSync(p, 'utf8') + '\n';
  }
  return out;
}

function main(argv) {
  const file = join(ROOT, 'metrics/findings.jsonl');
  const rows = existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l)) : [];
  const m = museum(latest(rows), named(testText()));
  if (argv.includes('--json')) return console.log(JSON.stringify(m, null, 2));
  console.log(`Bug museum: ${m.guarded} of ${m.fixed} fixed problems have a test that names them (${Math.round((m.coverage ?? 0) * 100)}%)\n`);
  for (const e of m.exempt) console.log(`${e.id.padEnd(5)} exempt (${e.why})`);
  if (m.exempt.length) console.log('');
  for (const u of m.unguarded) console.log(`${u.id.padEnd(5)} sev ${u.severity ?? '?'} ${String(u.stream ?? '').padEnd(4)} ${u.where.slice(0, 100)}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
