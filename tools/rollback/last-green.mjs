#!/usr/bin/env node
/**
 * Print the newest green build's commit: the head sha of the latest
 * successful push run of test-and-deploy on main (tested, deployed and, since
 * the smoke check landed, smoke-passed). Used by the auto-revert in
 * deploy.yml and by tools/rollback.sh.
 *
 *   node tools/rollback/last-green.mjs [--exclude <sha>] [--list n]
 *
 * Reads the Actions REST API through `gh api` (GH_TOKEN in CI).
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const REPO = process.env.GITHUB_REPOSITORY || 'ejclark/domestique';

/**
 * Green push runs on main, newest first, skipping any sha in `exclude`.
 * @param {{head_sha: string, conclusion: string, event: string, head_branch: string, created_at: string}[]} runs
 * @param {string[]} [exclude] full or short shas to skip
 * @returns {{sha: string, at: string}[]}
 */
export function greenBuilds(runs, exclude = []) {
  const skip = (sha) => exclude.some((x) => x && sha.startsWith(x));
  const seen = new Set();
  return [...runs]
    .filter((r) => r.conclusion === 'success' && r.event === 'push' && r.head_branch === 'main' && !skip(r.head_sha))
    .sort((a, b) => b.created_at.localeCompare(a.created_at))
    .filter((r) => !seen.has(r.head_sha) && seen.add(r.head_sha))
    .map((r) => ({ sha: r.head_sha, at: r.created_at }));
}

/** Fetch recent successful push runs of the deploy workflow. */
export function fetchRuns(perPage = 30) {
  const out = execFileSync('gh', ['api', `repos/${REPO}/actions/workflows/deploy.yml/runs?branch=main&event=push&status=success&per_page=${perPage}`], { encoding: 'utf8' });
  return JSON.parse(out).workflow_runs;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  const list = Number(opt('--list') || 0);
  const builds = greenBuilds(fetchRuns(Math.max(30, list)), [opt('--exclude')]);
  if (!builds.length) {
    console.error('no green build found');
    process.exit(1);
  }
  if (list) for (const b of builds.slice(0, list)) console.log(`${b.sha.slice(0, 7)}  ${b.at}`);
  else console.log(builds[0].sha);
}
