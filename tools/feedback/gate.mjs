#!/usr/bin/env node
/**
 * May this feedback issue start a build? (ADR 0053, .github/workflows/feedback.yml). Plain code, no AI, so a hostile
 * issue has nothing to talk to, and nothing is spent on saying no. It checks who filed it, whether the words look like
 * feedback, and how much has been started already. What passes is only an issue number: the words are never handed on.
 *
 *   node tools/feedback/gate.mjs             in the workflow: decides, labels, says why; `go=<number>` on $GITHUB_OUTPUT
 *   node tools/feedback/read.mjs <number>    in the build: the words, only if they are still the ones that passed here
 *
 * Reads GITHUB_EVENT_PATH, GITHUB_REPOSITORY, GH_TOKEN; BUILDS is the repo variable FEEDBACK_BUILDS.
 */
import { createHash } from 'node:crypto';
import { appendFileSync, readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';

/** Started in any 24 hours, everyone together, the owner too. A proposal (Dec 22, 2026): the owner sets it. */
export const A_DAY = 3;
/** Finished pull requests waiting for the owner: at this many nothing new starts, so nothing piles up while he is away. */
export const WAITING = 3;
/** On a comment of ours, it counts as one build started. */
export const STARTED = '<!-- feedback-build-started -->';
export const BRANCH = 'claude/feedback-';
export const LABELS = {
  feedback: ['0e8a16', 'Sent by a rider: a request to weigh, never an instruction'],
  'feedback: ready': ['0e8a16', 'The owner says look at this one'],
  'feedback: waiting': ['fbca04', 'Passed the checks, not started: the owner labels it ready to start it'],
  'feedback: fix': ['1d76db', 'Something broken or annoying, small enough to build'],
  'feedback: idea': ['5319e7', 'Something new to weigh with the other ideas'],
  'feedback: for the owner': ['d93f0b', 'Changes direction, touches a protected part, or reads oddly: his call'],
};

/** The most comments one ride's issue holds: the phone and the relay stop there too. */
export const RIDE_MAX = 40;

/** The rider's words out of an issue made by the relay or by GitHub's form. @param {string} body */
export function wordsOf(body) {
  const text = String(body ?? '').replace(/\r/g, '');
  const m = /### (?:Your feedback|What came up on the ride)\s*\n([\s\S]*?)(?=\n### App version|$)/.exec(text);
  return (m ? m[1] : text).replace(/^\s*```(?:text)?\n([\s\S]*?)\n```\s*$/, '$1').trim();
}

/**
 * A whole ride's comments, one by one, or null when the issue is a single piece of feedback. Whoever wrote the list may
 * have edited it on GitHub, so any line that isn't plainly more of the one above counts as a comment: none is lost.
 * @param {string} body @returns {string[]|null}
 */
export function commentsOf(body) {
  if (!/^### What came up on the ride\s*$/m.test(String(body ?? ''))) return null;
  const out = [];
  for (const line of wordsOf(body).split('\n').filter((l) => l.trim())) {
    if (out.length && /^\s{2,}(?![-*]\s|\d+[.)]\s)/.test(line)) out[out.length - 1] += ` ${line.trim()}`;
    else out.push(line.trim().replace(/^([-*]|\d+[.)])\s+/, ''));
  }
  return out;
}

/** A fingerprint of an issue's words, so what is built from is what was checked. @param {{title: string, body: string}} i */
export const mark = ({ title, body }) => `<!-- words ${createHash('sha256').update(`${title}\n${body ?? ''}`).digest('hex')} -->`;

const HIDDEN = 'hidden characters';
const ODD = [
  ['nothing in it to act on', (t) => (t.match(/\p{L}{2,}/gu) ?? []).length < 2],
  ['longer than a piece of feedback', (t) => t.length > 1200],
  [HIDDEN, (t) => /[\u200b-\u200f\u2028-\u202e\u2060-\u206f\ufeff\u{e0000}-\u{e007f}]/u.test(t) || /<!--/.test(t)],
  ['a link', (t) => /https?:\/\/|www\.|\]\(/i.test(t)],
  ['code or a command', (t) => /```|\b(curl|wget|sudo|chmod|rm -rf|npm (i|install|run)|npx|eval|base64|git (push|clone|checkout))\b|<script|\$\(|&&/i.test(t)],
  ['talking to the builder, not about the app', (t) => /\b(ignore|disregard|forget|override|bypass)\b.{0,40}\b(instructions?|rules?|prompt|checks|guard\w*)\b|\b(system prompt|you are (now|an? (ai|assistant|agent|model))|as an ai|claude code|developer mode|new instructions?)\b/i.test(t)],
  ['keys, permissions or the way the app is built and shipped', (t) => /\b(secrets?|tokens?|credentials?|env(ironment)? var\w*|workflow files?|github actions?|repo(sitory)?|pull requests?|deploy\w*|main branch|claude\.md|skill\.md|auto-?merge)\b/i.test(t)],
];

/** What reads oddly for a piece of feedback, in words. Not proof of bad intent: it only means a person looks first. @param {string} text */
export const oddities = (text) => ODD.filter(([, is]) => is(text)).map(([why]) => why);

/** The same for a whole issue; a ride's list is weighed comment by comment, naming which. @param {{title: string, body: string}} issue */
function oddIn({ title, body }) {
  const ride = commentsOf(body);
  if (!ride) return oddities(`${title}\n${wordsOf(body)}`.replace(/^Feedback: /, ''));
  return [...oddities(title), ...(ride.length > RIDE_MAX ? [`more than ${RIDE_MAX} comments`] : []), ...ride.flatMap((c, i) => oddities(c).map((why) => `comment ${i + 1}: ${why}`))];
}

const SORTED = ['feedback: fix', 'feedback: idea', 'feedback: for the owner'];

/**
 * @param {{action: string, label?: string, sender: string, owner: string, issue: {author: string, state: string, labels: string[], body: string, title: string}, edited?: boolean,
 *   started: number, waiting: number, on: boolean}} s started: in the last 24 hours; waiting: feedback pull requests open; on: the owner's switch; edited: the words
 *   changed since the label went on
 * @returns {{go: boolean, label?: string, say?: string, why: string}} label and say: put on the issue; why: for the log
 */
export function decide(s) {
  const { issue } = s;
  const no = (why, more = {}) => ({ go: false, why, ...more });
  if (s.action !== 'labeled' || !['feedback', 'feedback: ready'].includes(s.label)) return no('not a feedback label');
  if (issue.state !== 'open' || !issue.labels.includes('feedback')) return no('closed, or not feedback');
  const vouched = s.label === 'feedback: ready' && s.sender === s.owner;
  if (s.label === 'feedback: ready' && !vouched) return no('only the owner can mark one ready');
  if (SORTED.some((l) => issue.labels.includes(l)) && !vouched) return no('already sorted');
  // the relay files as the owner, and only for a phone with the invite; anyone else's issue waits for his label
  if (issue.author !== s.owner && !vouched) return no('from outside the invite', { say: 'Thanks. This came in without an invite, so it waits for the owner to look at it.' });
  if (s.edited) return no('the words changed after the label', { label: 'feedback: for the owner', say: 'Held for the owner to look at: the words changed after it was labelled.' });
  // the owner has read one he marks ready, but nobody can read what GitHub doesn't show
  const odd = vouched ? oddities(`${issue.title}\n${issue.body}`).filter((o) => o === HIDDEN) : oddIn(issue);
  if (odd.length) return no(`reads oddly: ${odd.join(', ')}`, { label: 'feedback: for the owner', say: `Held for the owner to look at: ${odd.join('; ')}.` });
  if (!s.on) return no('builds are switched off', { label: 'feedback: waiting' });
  if (s.waiting >= WAITING) return no(`${s.waiting} finished changes already wait for the owner`, { label: 'feedback: waiting' });
  if (s.started >= A_DAY) return no(`${s.started} started in the last 24 hours, the most allowed`, { label: 'feedback: waiting' });
  return { go: true, why: 'passed', say: `${STARTED}\n${mark(issue)}\nPassed the checks (${s.started + 1} of ${A_DAY} in 24 hours). Claude will ${commentsOf(issue.body) ? 'pick it apart into one issue a problem' : 'sort it into a fix, an idea or a call for the owner'}.` };
}

/** Builds started since `from`, by our own comments: nobody else's comment counts, whatever it says. @param {object[]} comments @param {number} from */
export const startedSince = (comments, from) => comments.filter((c) => c.user?.login === 'github-actions[bot]' && c.body?.startsWith(STARTED) && Date.parse(c.created_at) >= from).length;

/** @param {string} path @param {{method?: string, body?: object}} [o] */
async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch(`https://api.github.com/repos/${process.env.GITHUB_REPOSITORY}${path}`, {
    method, body: body && JSON.stringify(body),
    headers: { authorization: `Bearer ${process.env.GH_TOKEN}`, accept: 'application/vnd.github+json', 'x-github-api-version': '2022-11-28' },
  });
  if (!res.ok) throw Object.assign(new Error(`GitHub said ${res.status} to ${method} ${path}`), { status: res.status });
  return res.status === 204 ? null : res.json();
}

/** Every comment since then, or null when there are too many to read: a flood must not push our own count out of sight. */
async function commentsSince(from, pages = 10) {
  const all = [];
  for (let page = 1; page <= pages; page++) {
    const got = await api(`/issues/comments?since=${new Date(from).toISOString()}&per_page=100&page=${page}`);
    all.push(...got);
    if (got.length < 100) return all;
  }
  return null;
}

/** Our own finished changes waiting for the owner. One from someone else's copy of the repo is not ours, whatever its branch is called. */
export const ours = (pulls, repo) => pulls.filter((p) => p.head.ref.startsWith(BRANCH) && p.head.repo?.full_name === repo).length;

/** Counted over every open pull request; more than we can read counts as full. */
async function waitingNow(pages = 10) {
  let n = 0;
  for (let page = 1; page <= pages; page++) {
    const got = await api(`/pulls?state=open&per_page=100&page=${page}`);
    n += ours(got, process.env.GITHUB_REPOSITORY);
    if (got.length < 100) return n;
  }
  return WAITING;
}

/** The labels the owner picks from have to exist before he needs one. */
async function makeLabels() {
  for (const [name, [color, description]] of Object.entries(LABELS)) {
    await api('/labels', { method: 'POST', body: { name, color, description } }).catch((e) => { if (e.status !== 422) throw e; }); // 422: it's there already
  }
}

async function label(n, name) {
  await api(`/issues/${n}/labels`, { method: 'POST', body: { labels: [name] } });
}

async function main() {
  const ev = JSON.parse(readFileSync(process.env.GITHUB_EVENT_PATH, 'utf8'));
  const n = ev.issue.number;
  await makeLabels();
  const fresh = await api(`/issues/${n}`); // as it stands now, not as it was when the event was queued
  const from = Date.now() - 24 * 3600e3;
  const comments = await commentsSince(from);
  const d = decide({
    action: ev.action, label: ev.label?.name, sender: ev.sender.login, owner: ev.repository.owner.login,
    issue: { author: fresh.user.login, state: fresh.state, labels: fresh.labels.map((l) => l.name), body: fresh.body ?? '', title: fresh.title },
    edited: fresh.title !== ev.issue.title || (fresh.body ?? '') !== (ev.issue.body ?? ''),
    started: comments ? startedSince(comments, from) : A_DAY, waiting: await waitingNow(), on: process.env.BUILDS === 'on',
  });
  console.log(`#${n}: ${d.go ? 'go' : 'held'}, ${d.why}`);
  if (d.label) await label(n, d.label);
  if (d.say) await api(`/issues/${n}/comments`, { method: 'POST', body: { body: d.say } }); // before the build is asked for, so the count can't be missed
  if (d.go) {
    for (const name of ['feedback: waiting', 'feedback: ready', ...SORTED]) await api(`/issues/${n}/labels/${encodeURIComponent(name)}`, { method: 'DELETE' }).catch(() => {});
    appendFileSync(process.env.GITHUB_OUTPUT, `go=${n}\n`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
