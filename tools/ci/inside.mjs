#!/usr/bin/env node
/**
 * Which open drafts go live inside this release? (ADR 0124) Several drafts often go out as one, under a new number, and nothing closed
 * the ones that went in: 32 stood open on Dec 29. The release check stops until the pull request says of each `Closes #12` (GitHub closes
 * it with the merge) or `Stays open: #12, why`. It reads and never writes: no comment, no close.
 *
 *   node tools/ci/inside.mjs <number>          by hand, before marking it ready: the lines to put in the pull request
 *   node tools/ci/inside.mjs <number> --tell   says it and passes (a draft)
 *
 * On GitHub HEAD is the merge it made, main beside it. By hand: this branch with main merged in, as the push tool leaves it.
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

/** Of a draft's own lines, how many are in the release: nine in ten, since joining rewrites a few. */
export const MOST = 0.9;
/** A shorter line stands in many files and says nothing about whose it is. */
const TELLS = 15;

const telling = (lines) => lines.map((l) => l.trim()).filter((l) => l.length > TELLS);

/**
 * The drafts this release brings to main.
 * @param {{cwd?: string, base: string, head: string, drafts: {number: number|string, sha: string}[]}} o base: main without the release
 * @returns {{number: number|string, sha: string, share: number}[]}
 */
export function inside({ cwd, base, head, drafts }) {
  const git = (...a) => execFileSync('git', a, { cwd, encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] });
  const holds = (tree) => new Set(telling(git('grep', '-hI', '', tree).split('\n')));
  const under = (sha, of) => { try { git('merge-base', '--is-ancestor', sha, of); return true; } catch { return false; } };
  const [now, before] = [holds(head), holds(base)];
  return drafts.flatMap((d) => {
    if (under(d.sha, base)) return [];
    // What is its own: from where it parted from this release, so of a next step built on it only that step. Merged in already: from where
    // it left main, and the lines still have to be here, because a join can take one side whole (Dec 27: two fixes counted as in, and gone)
    const own = telling(git('diff', '-U0', '--no-ext-diff', '--no-renames', `${under(d.sha, head) ? base : head}...${d.sha}`).split('\n').filter((l) => /^\+(?!\+\+ )/.test(l)).map((l) => l.slice(1)));
    const share = (set) => own.filter((l) => set.has(l)).length / own.length;
    return own.length && share(now) >= MOST && share(before) < MOST ? [{ ...d, share: share(now) }] : [];
  });
}

/** What a pull request's text says of others. GitHub closes a pull request by these words as it does an issue, each number under its own. */
export function said(body) {
  const all = (re) => new Set([...(body ?? '').matchAll(re)].map((m) => Number(m[1])));
  return { closes: all(/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):? #(\d+)\b/gi), stays: all(/^\W*stays open: #(\d+)\b[,:. ]+\w/gim) };
}

/** Those the text says nothing of. */
export const unsaid = (drafts, body) => { const { closes, stays } = said(body); return drafts.filter((d) => !closes.has(d.number) && !stays.has(d.number)); };

function main([number, ...flags]) {
  if (!/^\d+$/.test(number ?? '')) { console.error('Which pull request? node tools/ci/inside.mjs <number> [--tell]'); process.exit(2); }
  const repo = process.env.GITHUB_REPOSITORY ?? 'ejclark/domestique';
  const api = (path) => JSON.parse(execFileSync('gh', ['api', `repos/${repo}/${path}`], { encoding: 'utf8', maxBuffer: 1 << 28 }));
  const open = [];
  for (let page = 1, got; page === 1 || got.length === 100; page += 1) open.push(...(got = api(`pulls?state=open&per_page=100&page=${page}`)));
  const drafts = open.filter((p) => p.draft && p.number !== Number(number) && p.head.repo?.full_name === repo).map((p) => ({ number: p.number, sha: p.head.sha, title: p.title }));
  if (drafts.length) execFileSync('git', ['fetch', '-q', 'origin', ...drafts.map((d) => `refs/pull/${d.number}/head`)], { stdio: 'inherit' });
  const base = process.env.GITHUB_ACTIONS ? 'HEAD^1' : 'origin/main';
  const left = unsaid(inside({ base, head: 'HEAD', drafts }), api(`pulls/${number}`).body); // as it reads now, so a run started again sees a changed text
  if (!left.length) { console.log(`${drafts.length} other drafts looked at: none goes live in here unsaid.`); return; }
  const tell = flags.includes('--tell');
  for (const d of left) console.log(`${tell ? '::notice' : '::error'} title=Goes live in here::#${d.number} ${d.title}: ${Math.floor(d.share * 100)}% of its lines are in this one.`);
  console.log(`\n${tell ? 'Before this is marked ready, its' : 'Its'} text needs one line for each:\n${left.map((d) => `Closes #${d.number}`).join('\n')}\nor, for one that has more to give:\nStays open: #${left[0].number}, why\n${tell ? '' : 'Then start the failed jobs again.'}`);
  if (!tell) process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
