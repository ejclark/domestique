#!/usr/bin/env node
/**
 * Has a site change on main gone undeployed too long? (docs/adr/0016)
 * Run by .github/workflows/stall-watch.yml every 15 minutes; exits 1 on a
 * stall so the failed run alerts the repo owner the way any failed workflow
 * does. Caught today's 25-minute hang only by luck (metrics/incidents.jsonl).
 *
 *   node tools/ci/stall.mjs [--url <site>] [--limit 30]
 *
 * A stall: the live site (version.json) is behind main by at least one
 * site-changing commit (tools/ci/deploy-filter.mjs decides), and the oldest
 * undeployed commit is older than the limit. A run is capped at 20 minutes (8
 * for its tests, 12 for the ship) and takes about 5; a newer push replaces any
 * waiting one, so a healthy queue deploys anything within ~25 minutes. Not a stall: docs-only changes, a
 * deliberate rollback still in place, or a live version that can't be read
 * (the smoke check owns a broken site). Also fails on a pull request marked
 * ready that has not moved past the limit (ADR 0048). Never throws.
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { decide } from './deploy-filter.mjs';

const REPO = process.env.GITHUB_REPOSITORY || 'ejclark/domestique';

/**
 * The oldest of the listed commits that is main's own: walk first parents back
 * from the newest. A pull request lands as a merge (ADR 0048) and brings its
 * branch's commits along with their old dates; those never waited to deploy.
 */
export function oldestOnMain(commits) {
  const bySha = new Map(commits.map((c) => [c.sha, c]));
  let at = commits.at(-1);
  while (at && bySha.has(at.parents?.[0]?.sha)) at = bySha.get(at.parents[0].sha);
  return at;
}

/**
 * @param {{live: string|null, cmp: object|null, lastRun: object|null, now: Date, limitMin: number}} o
 *   cmp: GitHub compare live...main; lastRun: newest test-and-deploy run
 * @returns {{stalled: boolean, reason: string, minutes?: number}}
 */
export function stalled({ live, cmp, lastRun, now, limitMin }) {
  if (!live) return { stalled: false, reason: 'live version unreadable; the smoke check owns a broken site' };
  if (!cmp) return { stalled: false, reason: 'compare failed; try the next run' };
  if (cmp.status === 'identical' || cmp.status === 'behind') return { stalled: false, reason: `live ${live} is main's head or newer` };
  if (/^rollback to /.test(lastRun?.display_title || '')) return { stalled: false, reason: `deliberate rollback in place (${lastRun.display_title})` };
  const d = decide(live, cmp);
  if (!d.deploy) return { stalled: false, reason: d.reason };
  const first = oldestOnMain(cmp.commits || []);
  const at = first?.commit?.committer?.date || first?.commit?.author?.date;
  if (!at) return { stalled: false, reason: 'no undeployed commit dates' };
  const minutes = Math.round((now - new Date(at)) / 60000);
  if (minutes <= limitMin) return { stalled: false, reason: `${d.reason}; oldest undeployed is ${minutes} min old, within ${limitMin}`, minutes };
  return { stalled: true, reason: `STALL: ${d.reason}; oldest undeployed commit ${first.sha.slice(0, 7)} is ${minutes} min old (limit ${limitMin})`, minutes };
}

/**
 * Pull requests marked ready that nobody's check is moving (ADR 0048): a conflict starts no check, and a red one just sits.
 * Only this repo's own branches: a stranger's pull request waits for the owner, not for a machine.
 * @param {object[]} prs open pull requests from GitHub's list
 */
export function sitting(prs, now, limitMin) {
  return (prs || [])
    .filter((p) => !p.draft && p.head?.repo?.full_name && p.head.repo.full_name === p.base?.repo?.full_name)
    .map((p) => ({ number: p.number, minutes: Math.round((now - new Date(p.updated_at)) / 60000) }))
    .filter((p) => p.minutes > limitMin);
}

const gh = (path) => {
  try { return JSON.parse(execFileSync('gh', ['api', path], { encoding: 'utf8', maxBuffer: 64 << 20, stdio: ['ignore', 'pipe', 'ignore'] })); } catch { return null; }
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const opt = (k, d) => (args.includes(k) ? args[args.indexOf(k) + 1] : d);
  const url = opt('--url', 'https://ejclark.github.io/domestique/');
  let live = null;
  try {
    const res = await fetch(`${url.replace(/\/?$/, '/')}version.json?t=${Date.now()}`, { signal: AbortSignal.timeout(5000), cache: 'no-store' });
    live = String((await res.json()).version ?? '').split(' ')[0] || null;
  } catch {}
  const cmp = live ? gh(`repos/${REPO}/compare/${live}...main`) : null;
  const lastRun = gh(`repos/${REPO}/actions/workflows/deploy.yml/runs?branch=main&per_page=1`)?.workflow_runs?.[0] ?? null;
  const r = stalled({ live, cmp, lastRun, now: new Date(), limitMin: Number(opt('--limit', 30)) });
  console.log(r.reason);
  const waits = sitting(gh(`repos/${REPO}/pulls?state=open&per_page=100`), new Date(), Number(opt('--limit', 30)));
  for (const w of waits) console.log(`SITTING: pull request ${w.number} is marked ready and has not moved for ${w.minutes} min: a conflict, a red check, or auto-merge is off. Run node tools/ci/push.mjs on its branch, or make it a draft again.`);
  process.exitCode = r.stalled || waits.length ? 1 : 0;
}
