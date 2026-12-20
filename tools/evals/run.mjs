#!/usr/bin/env node
/**
 * Run the evals: behavior cases (Given / When / Then) over many samples,
 * each scored as a pass rate with a 95% interval (docs/evals.md, ADR 0020).
 *
 *   node tools/evals/run.mjs                 every suite (the voice sweep, 84 rides, takes ~4 min)
 *   node tools/evals/run.mjs --suite agents  one suite: voice | readiness | difficulty | agents | plants | closes | arc
 *   node tools/evals/run.mjs --gherkin       print the cases as Given / When / Then, run nothing
 *   node tools/evals/run.mjs --json          one JSON object for agents
 *   node tools/evals/run.mjs --record        append one row per case to metrics/evals.jsonl
 *
 * Exit code 1 when a regression case falls under 100%: regression evals
 * guard what works; capability evals measure what we are growing.
 */
import { appendFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { runCase, gherkin } from './core.mjs';

const ROOT = new URL('../../', import.meta.url);

/** Suites by name, loaded on demand so one suite doesn't pay for another. */
export const SUITES = {
  voice: async () => { const m = await import('./coach.mjs'); return m.voiceCases(() => m.voiceSweep()); },
  readiness: async () => (await import('./coach.mjs')).readinessCases(),
  difficulty: async () => (await import('./coach.mjs')).difficultyCases(),
  agents: async () => (await import('./agents.mjs')).agentCases(),
  plants: async () => {
    const { readFileSync } = await import('node:fs');
    const { runPlant } = await import('./plant.mjs');
    const plants = JSON.parse(readFileSync(new URL('./plants.json', import.meta.url), 'utf8')).plants;
    return [{
      id: 'M-1', area: 'museum', kind: 'regression',
      given: "a fixed finding's bug, planted back in a scratch copy (tools/evals/plants.json)",
      when: 'the tests that name the finding run',
      then: [{ it: 'at least one of them fails', check: (r) => r.result === 'caught' || `${r.result}: ran ${r.tests.join(', ') || 'no test'}` }],
      samples: () => plants.map((p) => ({ ...runPlant(p), label: `${p.id} ${p.why}` })),
    }];
  },
  closes: async () => (await import('./closes.mjs')).closeCases(),
  arc: async () => (await import('./arc.mjs')).arcCases(),
};

/**
 * Summary numbers for the loop board: per area the mean pass rate of its
 * capability cases, and the share of regression cases at 100%.
 * @param {ReturnType<typeof runCase>[]} results
 */
export function summary(results) {
  const mean = (xs) => (xs.length ? Math.round((xs.reduce((a, b) => a + b, 0) / xs.length) * 1000) / 1000 : null);
  const reg = results.filter((r) => r.kind === 'regression' && r.n);
  const cap = (areas) => mean(results.filter((r) => r.kind === 'capability' && r.n && areas.includes(r.area)).map((r) => r.rate));
  return { regression: reg.length ? reg.filter((r) => r.ok).length / reg.length : null, coach: cap(['voice', 'readiness', 'difficulty']), agents: cap(['agents']) };
}

const pct = (x) => (x === null ? '  —  ' : `${Math.round(x * 100)}%`.padStart(4));

async function main(argv) {
  const want = argv.includes('--suite') ? [argv[argv.indexOf('--suite') + 1]] : Object.keys(SUITES);
  const cases = (await Promise.all(want.map((s) => SUITES[s]()))).flat();
  if (argv.includes('--gherkin')) {
    for (const c of cases) console.log(gherkin({ ...c, then: c.then.map((t) => t.it) }) + '\n');
    return;
  }
  const results = cases.map(runCase);
  const sum = summary(results);
  const sha = (() => { try { return execFileSync('git', ['rev-parse', '--short=7', 'HEAD'], { cwd: ROOT, encoding: 'utf8' }).trim(); } catch { return null; } })();
  if (argv.includes('--record')) {
    const at = new Date().toISOString();
    appendFileSync(new URL('metrics/evals.jsonl', ROOT), results.map((r) => JSON.stringify({ at, sha, id: r.id, area: r.area, kind: r.kind, n: r.n, pass: r.pass, rate: r.rate, ci95: r.ci })).join('\n') + '\n');
  }
  if (argv.includes('--json')) console.log(JSON.stringify({ sha, summary: sum, results }, null, 2));
  else {
    console.log(`Evals at ${sha} (rate = samples passing; [95% interval]; regression must be 100%)\n`);
    for (const r of results) {
      const flag = r.kind === 'regression' ? (r.ok ? 'ok  ' : 'FAIL') : 'grow';
      console.log(`${flag} ${r.id.padEnd(4)} ${r.area.padEnd(10)} ${pct(r.rate)} [${pct(r.ci?.[0] ?? null)}-${pct(r.ci?.[1] ?? null)}] n=${String(r.n).padStart(4)}  ${r.then.join('; ')}`);
      for (const f of r.kind === 'regression' && !r.ok ? r.failures : r.failures.slice(0, 2)) console.log(`       ${f}`);
    }
    console.log(`\nregression cases at 100%: ${pct(sum.regression)} · coach capability: ${pct(sum.coach)} · agent capability: ${pct(sum.agents)}`);
  }
  if (results.some((r) => r.kind === 'regression' && !r.ok)) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv.slice(2));
