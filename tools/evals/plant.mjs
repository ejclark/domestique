#!/usr/bin/env node
/**
 * Planted-bug check for the bug museum: does the test that names a fixed
 * finding still fail when that finding's bug comes back? (E-1 came back 20
 * minutes after its fix while every test passed, docs/evals.md.)
 *
 *   node tools/evals/plant.mjs              run every plant in tools/evals/plants.json
 *   node tools/evals/plant.mjs F-57a F-14   just these
 *   node tools/evals/plant.mjs --json
 *
 * Each plant runs in its own scratch copy of the working tree (never the repo
 * itself: a killed run can't leave a bug behind, LESSONS "A killed mutation
 * run"), replaces `find` once, and runs only the test files that name the
 * finding. Caught = at least one fails. A `find` that no longer matches is
 * reported as stale, never as caught. Exit 1 if any plant escapes or is stale.
 */
import { readFileSync, writeFileSync, mkdtempSync, rmSync, cpSync, readdirSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../../', import.meta.url).pathname;

/** Test files (relative paths) whose text names an id like "F-57". */
export function testsNaming(id, root = ROOT) {
  const out = [];
  const walk = (dir) => {
    for (const n of readdirSync(join(root, dir))) {
      const rel = join(dir, n);
      if (statSync(join(root, rel)).isDirectory()) walk(rel);
      else if (/\.test\.m?js$/.test(n) && new RegExp(`\\b${id}\\b`).test(readFileSync(join(root, rel), 'utf8'))) out.push(rel);
    }
  };
  walk('test');
  return out.sort();
}

/** Apply a plant to source text: the text with `find` replaced, or null when it doesn't match exactly once. */
export function applyPlant(text, { find, replace }) {
  const at = text.indexOf(find);
  if (at < 0 || text.indexOf(find, at + 1) >= 0) return null;
  return text.slice(0, at) + replace + text.slice(at + find.length);
}

/** Run one plant in a scratch copy. @returns {{id, finding, tests: string[], result: 'caught'|'escaped'|'stale'|'no-test', failed: string[]}} */
export function runPlant(p) {
  const tests = testsNaming(p.finding);
  const base = { id: p.id, finding: p.finding, why: p.why, tests };
  if (!tests.length) return { ...base, result: 'no-test', failed: [] };
  const src = readFileSync(join(ROOT, p.file), 'utf8');
  const planted = applyPlant(src, p);
  if (planted === null) return { ...base, result: 'stale', failed: [] };
  const dir = mkdtempSync(join(tmpdir(), `plant-${p.id}-`));
  try {
    cpSync(ROOT, dir, { recursive: true, filter: (s) => !s.includes('/.git') });
    writeFileSync(join(dir, p.file), planted);
    const failed = tests.filter((t) => spawnSync(process.execPath, ['--test', t], { cwd: dir, stdio: 'ignore', timeout: 300000 }).status !== 0);
    return { ...base, result: failed.length ? 'caught' : 'escaped', failed };
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
}

function main(argv) {
  const all = JSON.parse(readFileSync(join(ROOT, 'tools/evals/plants.json'), 'utf8')).plants;
  const want = argv.filter((a) => !a.startsWith('--'));
  const results = (want.length ? all.filter((p) => want.includes(p.id)) : all).map(runPlant);
  if (argv.includes('--json')) console.log(JSON.stringify(results, null, 2));
  else {
    const caught = results.filter((r) => r.result === 'caught').length;
    console.log(`Planted bugs: ${caught} of ${results.length} caught by the tests that name their finding\n`);
    for (const r of results) console.log(`${r.result.padEnd(8)} ${r.id.padEnd(6)} ${r.why}  (${r.result === 'caught' ? `failed: ${r.failed.join(', ')}` : `ran: ${r.tests.join(', ') || 'none'}`})`);
  }
  if (results.some((r) => r.result !== 'caught')) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
