#!/usr/bin/env node
/**
 * Pull CI facts from the GitHub Actions REST API into metrics/ci.jsonl.
 * Agents run this before planning (CI never commits it, so it never
 * collides with builders):
 *
 *   node tools/metrics/pull.mjs [--since 2026-12-19] [--dry]
 *
 * One row per run of test-and-deploy on main, appended only once it is
 * settled (a cancelled push waits for the run that shipped it, a red one for
 * the run that turned main green again). Fields: see metrics/README.md.
 * Dependency-free: shells out to `gh api`.
 */
import { execFileSync } from 'node:child_process';
import { readFileSync, appendFileSync, existsSync, mkdirSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

const REPO = process.env.GITHUB_REPOSITORY || 'ejclark/domestique';
const FILE = new URL('../../metrics/ci.jsonl', import.meta.url);

const secs = (a, b) => (a && b ? Math.round((Date.parse(b) - Date.parse(a)) / 1000) : null);

/**
 * Facts from one run's jobs: when it went live, its smoke, whether it reverted,
 * and seconds per step (old two-job runs and the one-job ship alike).
 * @param {object} run Actions run
 * @param {object[]} jobs its jobs, with steps
 */
export function runFacts(run, jobs) {
  const steps = jobs.flatMap((j) => j.steps ?? []).filter((s) => s.conclusion && s.conclusion !== 'skipped');
  const find = (re) => steps.find((s) => re.test(s.name));
  const deploy = find(/^(Deploy|Run actions\/deploy-pages@v\d)$/);
  const smoke = find(/^Smoke$/);
  const revert = find(/^Revert$/);
  const docsOnly = Boolean(find(/^Docs only/)); // tested, deploy skipped (docs/adr/0009)
  const started = jobs.filter((j) => j.conclusion !== 'skipped').map((j) => j.started_at).filter(Boolean).sort()[0];
  const step_s = {};
  for (const j of jobs) {
    const own = {};
    for (const s of (j.steps ?? []).filter((x) => steps.includes(x))) {
      const name = s.name.replace(/^Run /, '');
      own[name] = (own[name] ?? 0) + (secs(s.started_at, s.completed_at) ?? 0);
    }
    // the parts of the gate run side by side (ADR 0105): what a release waits for is the longer one, not both added up
    for (const [name, s] of Object.entries(own)) step_s[name] = Math.max(step_s[name] ?? 0, s);
  }
  const title = run.display_title ?? '';
  const kind = run.event === 'push' ? 'push' : /^rollback to/.test(title) ? 'rollback' : /drill/.test(title) ? 'drill' : 'manual';
  return {
    kind,
    deployed_sha: kind === 'rollback' ? title.replace(/^rollback to\s*/, '').slice(0, 7) : run.head_sha.slice(0, 7),
    live_at: deploy?.conclusion === 'success' ? deploy.completed_at : null,
    verified_at: smoke?.conclusion === 'success' ? smoke.completed_at : null,
    smoke: smoke ? (smoke.conclusion === 'success' ? 'pass' : 'fail') : 'none',
    reverted: revert?.conclusion === 'success',
    docs_only: docsOnly,
    queue_s: secs(run.created_at, started),
    step_s,
  };
}

/**
 * Turn runs (with facts) into settled ci.jsonl rows, oldest first.
 * A cancelled push went live with the next successful push run; a failed
 * run that turned main red owns the red minutes until the next success.
 * @param {(object & {facts: object})[]} runs
 * @returns {object[]}
 */
export function toRows(runs) {
  const sorted = [...runs].filter((r) => r.status === 'completed').sort((a, b) => a.created_at.localeCompare(b.created_at));
  const pushes = sorted.filter((r) => r.event === 'push');
  const nextGreen = (r) => pushes.find((p) => p.created_at > r.created_at && p.conclusion === 'success');
  const rows = [];
  for (const r of sorted) {
    const f = r.facts;
    const row = { run_id: r.id, sha: r.head_sha.slice(0, 7), kind: f.kind, deployed_sha: f.deployed_sha, pushed_at: r.created_at, live_at: f.live_at, push_to_live_s: null, verified_s: null, conclusion: r.conclusion, red_minutes: 0, smoke: f.smoke, reverted: f.reverted, docs_only: Boolean(f.docs_only), batched: false, queue_s: f.queue_s, step_s: f.step_s };
    if (r.event === 'push' && (r.conclusion === 'cancelled' || (r.conclusion === 'success' && !f.live_at && !f.docs_only))) {
      const g = nextGreen(r);
      if (!g) continue; // not settled yet
      row.live_at = g.facts.live_at;
      row.batched = true;
    }
    if (r.conclusion === 'failure') {
      if (f.reverted) row.live_at = null; // it went live, then came back down
      const prev = [...pushes].reverse().find((p) => p.created_at < r.created_at && p.conclusion !== 'cancelled');
      const turnedRed = r.event === 'push' && (!prev || prev.conclusion === 'success');
      if (turnedRed) {
        const g = nextGreen(r);
        if (!g) continue; // still red: wait
        row.red_minutes = Math.round((Date.parse(g.updated_at) - Date.parse(r.updated_at)) / 6000) / 10;
      }
    }
    row.push_to_live_s = secs(row.pushed_at, row.live_at);
    row.verified_s = row.batched ? null : secs(row.pushed_at, f.verified_at);
    rows.push(row);
  }
  return rows;
}

/** GET a REST path through gh. */
function api(path) {
  return JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8', maxBuffer: 64 << 20 }));
}

/** Run ids already in ci.jsonl. */
export function storedIds(text) {
  return new Set(
    text
      .split('\n')
      .filter(Boolean)
      .map((l) => JSON.parse(l).run_id),
  );
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  const text = existsSync(FILE) ? readFileSync(FILE, 'utf8') : '';
  const have = storedIds(text);
  const last = text.trim().split('\n').filter(Boolean).map((l) => JSON.parse(l).pushed_at).sort().at(-1);
  // look back a day before the newest stored row, so late-settling runs land
  const since = opt('--since') || (last ? new Date(Date.parse(last) - 864e5).toISOString().slice(0, 10) : new Date().toISOString().slice(0, 10));
  const runs = [];
  for (let page = 1; page < 30; page++) {
    const got = api(`repos/${REPO}/actions/workflows/deploy.yml/runs?branch=main&per_page=100&page=${page}&created=%3E%3D${since}`).workflow_runs;
    runs.push(...got.filter((r) => r.event === 'push' || r.event === 'workflow_dispatch'));
    if (got.length < 100) break;
  }
  // stored runs reuse their row; only new runs cost a jobs call
  const byId = new Map(text.split('\n').filter(Boolean).map((l) => JSON.parse(l)).map((row) => [row.run_id, row]));
  for (const r of runs) {
    if (r.status !== 'completed') continue;
    const old = byId.get(r.id);
    r.facts = old && !old.batched ? { ...old, verified_at: null } : runFacts(r, api(`repos/${REPO}/actions/runs/${r.id}/jobs?per_page=50`).jobs);
  }
  const fresh = toRows(runs).filter((row) => !have.has(row.run_id));
  if (args.includes('--dry')) for (const row of fresh) console.log(JSON.stringify(row));
  else {
    mkdirSync(new URL('.', FILE), { recursive: true });
    if (fresh.length) appendFileSync(FILE, fresh.map((r) => JSON.stringify(r)).join('\n') + '\n');
    console.error(`ci.jsonl: +${fresh.length} rows (${runs.length} runs since ${since})`);
  }
}
