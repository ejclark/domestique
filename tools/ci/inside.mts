#!/usr/bin/env node
/**
 * Which open drafts go live inside this release? (ADR 0124) Several drafts often go out as one, under a new number, and nothing closed
 * the ones that went in: 32 stood open on Dec 29. The release check stops until the pull request says of each `Closes #12` (GitHub closes
 * it with the merge) or `Stays open: #12, why`. It reads and never writes: no comment, no close.
 *
 * One merged in as it stands GitHub marks merged by itself. There only its lines matter: a join can take one side whole, and then it counts
 * as in while its work is gone (Dec 27: two fixes). Those have to be spoken for: `Left out: #12, why`.
 *
 *   node tools/ci/inside.mts <number>          by hand, before marking it ready: the lines to put in the pull request
 *   node tools/ci/inside.mts <number> --tell   says it and passes (a draft)
 *
 * On GitHub HEAD is the merge it made, main beside it. By hand: this branch with main merged in, as the push tool leaves it.
 */
import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Of the lines a draft would bring to main, how many are in the release: nine in ten, since joining rewrites a few. */
export const MOST = 0.9;
/** Merged in with fewer of its lines than this still there: a join dropped it. */
export const LOST = 0.5;
/** A shorter line stands in many files and says nothing about whose it is. */
const TELLS = 15;

const telling = (lines) => lines.map((l) => l.trim()).filter((l) => l.length > TELLS);

/**
 * The drafts whose work this release brings to main, and those it was joined with and lost.
 * @param o base: main without the release
 * @returns share: of its new lines, how many are here; joined: git counts it as merged
 */
export function inside({ cwd, base, head, drafts }: {cwd?: string, base: string, head: string, drafts: {number: number|string, sha: string}[]}): {number: number|string, sha: string, share: number, joined: boolean}[] {
  const git = (...a) => execFileSync('git', a, { cwd, encoding: 'utf8', maxBuffer: 1 << 30, stdio: ['ignore', 'pipe', 'ignore'] });
  const holds = (tree) => new Set(telling(git('grep', '-hI', '', tree).split('\n')));
  const under = (sha, of) => { try { git('merge-base', '--is-ancestor', sha, of); return true; } catch { return false; } };
  const [now, before] = [holds(head), holds(base)];
  return drafts.flatMap((d) => {
    if (under(d.sha, base)) return [];
    const joined = under(d.sha, head);
    // What it would bring: from where it parted from this release, so of a next step built on it only that step; joined, from where it left
    // main. A line main already has is moved or indented code, and says nothing (189 was four fifths of that: half of it looked like all)
    const own = telling(git('diff', '-U0', '--no-ext-diff', '--no-renames', `${joined ? base : head}...${d.sha}`).split('\n').filter((l) => /^\+(?!\+\+ )/.test(l)).map((l) => l.slice(1))).filter((l) => !before.has(l));
    const share = own.filter((l) => now.has(l)).length / own.length;
    return own.length && (share >= MOST || (joined && share < LOST)) ? [{ ...d, share, joined }] : [];
  });
}

/** The text as GitHub reads its closing words: not in a comment, nor in anything set as code. */
const plain = (body) => (body ?? '').replace(/<!--[^]*?(?:-->|$)/g, '').replace(/^([ \t]*)(`{3,}|~{3,})[^]*?(?:^[ \t]*\2[`~]*[ \t]*$|(?![^]))/gm, '').replace(/(`+)(?!`)[^]*?[^`]\1(?!`)/g, '');

/** What a pull request's text says of others. GitHub closes a pull request by these words as it does an issue, each number under its own. */
export function said(body) {
  const all = (re) => new Set([...plain(body).matchAll(re)].map((m) => Number(m[1])));
  return { closes: all(/\b(?:close[sd]?|fix(?:e[sd])?|resolve[sd]?):? #(\d+)\b/gi), stays: all(/^\W*stays open: #(\d+)\b[,:. ]+\w/gim), left: all(/^\W*left out: #(\d+)\b[,:. ]+\w/gim) };
}

/** Those the text still has to speak of. One joined whole needs no word: GitHub marks it merged. */
export function unsaid(drafts, body) {
  const { closes, stays, left } = said(body);
  return drafts.filter((d) => (d.joined ? d.share < LOST && !left.has(d.number) : !closes.has(d.number) && !stays.has(d.number)));
}

/** Once more after a moment: the line to GitHub drops now and then, and that is no reason to hold a release. */
const twice = (fn) => { try { return fn(); } catch { execFileSync('sleep', ['3']); return fn(); } };

function main([number, ...flags]: string[]) {
  if (!/^\d+$/.test(number ?? '')) { console.error('Which pull request? node tools/ci/inside.mts <number> [--tell]'); process.exit(2); }
  const repo = process.env.GITHUB_REPOSITORY ?? 'ejclark/domestique';
  const api = (path) => JSON.parse(twice(() => execFileSync('gh', ['api', `repos/${repo}/${path}`], { encoding: 'utf8', maxBuffer: 1 << 28 })));
  const open = [];
  for (let page = 1, got; page === 1 || got.length === 100; page += 1) open.push(...(got = api(`pulls?state=open&per_page=100&page=${page}`)));
  const drafts = open.filter((p) => p.draft && p.number !== Number(number) && p.head.repo?.full_name === repo).map((p) => ({ number: p.number, sha: `refs/inside/${p.number}`, title: p.title }));
  if (drafts.length) twice(() => execFileSync('git', ['fetch', '-q', 'origin', ...drafts.map((d) => `+refs/pull/${d.number}/head:${d.sha}`)], { stdio: 'inherit' })); // what is there now, whatever the list said a moment ago
  const base = process.env.GITHUB_ACTIONS ? 'HEAD^1' : 'origin/main';
  const left = unsaid(inside({ base, head: 'HEAD', drafts }), api(`pulls/${number}`).body); // as it reads now, so a run started again sees a changed text
  if (!left.length) { console.log(`${drafts.length} other drafts looked at: none goes live in here unsaid.`); return; }
  const tell = flags.includes('--tell');
  for (const d of left) console.log(`${tell ? '::notice' : '::error'} title=${d.joined ? 'Joined in here, and lost' : 'Goes live in here'}::#${d.number} ${d.title}: ${Math.floor(d.share * 100)}% of its new lines are in this one.`);
  const whole = left.filter((d) => !d.joined), lost = left.filter((d) => d.joined);
  console.log(`\n${tell ? 'Before this is marked ready, its' : 'Its'} text needs one line for each, as plain text:`);
  if (whole.length) console.log(`${whole.map((d) => `Closes #${d.number}`).join('\n')}\nor, for one that has more to give:\nStays open: #${whole[0].number}, why`);
  if (lost.length) console.log(`GitHub will mark ${lost.map((d) => `#${d.number}`).join(', ')} merged, and the work isn't here. Bring it back, or, when it was meant to go:\n${lost.map((d) => `Left out: #${d.number}, why`).join('\n')}`);
  if (tell) { if (process.env.GITHUB_OUTPUT) appendFileSync(process.env.GITHUB_OUTPUT, 'unsaid=yes\n'); return; } // a draft's green must not carry into a merge (ADR 0110)
  console.log('Then start the failed jobs again.');
  process.exit(1);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
