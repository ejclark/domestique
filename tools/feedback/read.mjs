#!/usr/bin/env node
/**
 * One feedback issue's words, for the session that sorts it (ADR 0053, skill `feedback`). It prints them only when they
 * are still the words the gate let through: anyone can change their own issue later, and a comment can say anything.
 *
 *   node tools/feedback/read.mjs <number>           what the gate passed; exit 1 and the reason when it didn't, or they changed
 *   A whole ride's issue comes back as `comments`, every one, numbered from 1 by their place (skill `feedback` picks it apart).
 *   node tools/feedback/read.mjs <number> --owner   the owner asked for this one himself: shown unchecked, to sort and not to build
 */
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { STARTED, commentsOf, mark, wordsOf } from './gate.mjs';

/**
 * @param {{title: string, body: string, state: string, labels: {name: string}[]}} issue
 * @param {{user?: {login: string}, body?: string}[]} comments
 * @returns {string|null} why these words may not be used, or null when they may
 */
export function stop(issue, comments) {
  if (issue.state !== 'open') return 'it is closed';
  const names = issue.labels.map((l) => l.name);
  if (!names.includes('feedback')) return 'it is not feedback';
  if (names.some((l) => /^feedback: (fix|idea|for the owner)$/.test(l))) return 'it is already sorted';
  const passed = comments.filter((c) => c.user?.login === 'github-actions[bot]' && c.body?.startsWith(STARTED)).at(-1);
  if (!passed) return 'the gate never passed it';
  return passed.body.includes(mark(issue)) ? null : 'the words changed after the gate passed them';
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const n = Number(process.argv[2]);
  if (!Number.isInteger(n) || n < 1) throw new Error('Give one issue number.');
  const gh = (path) => JSON.parse(execFileSync('gh', ['api', `repos/ejclark/domestique/issues/${n}${path}`], { encoding: 'utf8' }));
  const issue = gh('');
  const comments = [];
  for (let page = 1; page <= 10; page++) {
    const got = gh(`/comments?per_page=100&page=${page}`);
    comments.push(...got);
    if (got.length < 100) break;
  }
  const why = stop(issue, comments);
  if (why && !process.argv.includes('--owner')) {
    console.error(`Stop: ${why}.`);
    process.exit(1);
  }
  const ride = commentsOf(issue.body);
  console.log(JSON.stringify({ issue: n, checked: !why, ...(ride ? { comments: ride } : { words: wordsOf(issue.body).slice(0, 1200) }) }));
}
