#!/usr/bin/env node
/**
 * One ride's feedback, picked apart into one issue a problem (ADR 0053, skill `feedback`). A session reads the comments and
 * writes the plan: which are the same problem, what each problem is, what needs nothing. This checks that every comment has
 * a place, then files. Repeats are squashed into one issue that keeps how often it came up: the clue to what matters most.
 *
 *   node tools/feedback/split.mjs --list               open feedback nobody has sorted yet, most comments first
 *   node tools/feedback/split.mjs <n> plan.json        check the plan and print what would be filed
 *   node tools/feedback/split.mjs <n> plan.json --file file it, put the map on the ride's issue and close that
 *
 * plan.json: { "problems": [{ "title": "...", "comments": [2, 4], "sort": "fix" | "idea" | "owner" }],
 *              "known": [{ "issue": 12, "comments": [1] }],               an open issue about the same problem
 *              "left": [{ "comments": [5], "why": "Praise, nothing to change" }] }
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { cleanLine } from '../../src/send-note.js';
import { commentsOf } from './gate.mjs';

const REPO = 'repos/ejclark/domestique';
const SORTS = { fix: 'feedback: fix', idea: 'feedback: idea', owner: 'feedback: for the owner' };
const TITLE_MAX = 90;

const times = (n) => (n === 1 ? 'once' : `${n} times`);
const byTimes = (problems) => [...problems].sort((a, b) => b.comments.length - a.comments.length);
/** The rider's own words, fenced so nothing in them mentions, links or formats. */
const quoted = (nums, comments) => ['```text', ...nums.map((k) => comments[k - 1].replace(/`/g, "'")), '```'].join('\n');
/** Also how a second run knows what the first one filed. */
const origin = (nums, ride) => `Picked out of #${ride}, ${nums.length === 1 ? 'comment' : 'comments'} ${nums.join(', ')}.`;

/** What is wrong with a plan, in words; empty when every comment has a place. @param {object} plan @param {string[]} comments */
export function errorsIn({ problems = [], known = [], left = [] }, comments) {
  const out = [];
  const placed = new Set();
  const all = [...problems, ...known, ...left];
  for (const { comments: nums } of all) {
    if (!nums?.length) out.push('an entry names no comments');
    for (const k of nums ?? []) comments[k - 1] === undefined ? out.push(`there is no comment ${k}`) : placed.add(k);
  }
  comments.forEach((_, i) => { if (!placed.has(i + 1)) out.push(`comment ${i + 1} is in no problem, known issue or left out with a reason`); });
  for (const p of problems) {
    if (!SORTS[p.sort]) out.push(`"${p.title}": sort is fix, idea or owner`);
    if (!p.title || p.title.length > TITLE_MAX || cleanLine(p.title) !== p.title) out.push(`"${p.title}": a plain title under ${TITLE_MAX} characters, with no link, name or mark-up`);
  }
  for (const k of known) if (!Number.isInteger(k.issue) || k.issue < 1) out.push('known needs an issue number');
  for (const l of left) {
    if (!l.why) out.push('what is left out needs a why');
    for (const k of l.comments ?? []) if ([...problems, ...known].some((x) => x.comments?.includes(k))) out.push(`comment ${k} is both left out and a problem`);
  }
  return out;
}

/** The issue for one problem, in the shape every reader of feedback knows. @param {object} p @param {string[]} comments @param {{ride: number, build: string}} o */
export const childOf = (p, comments, { ride, build }) => ({
  title: `Feedback: ${p.title}`,
  labels: ['feedback', SORTS[p.sort]],
  body: ['### Your feedback', '', quoted(p.comments, comments), '', '### App version', '', build, '', `Raised ${times(p.comments.length)} on one ride. ${origin(p.comments, ride)}`].join('\n'),
});

/** Where every comment went, for the ride's own issue. @param {object} plan @param {number[]} filed issue numbers, in the order of byTimes */
export function mapOf({ problems = [], known = [], left = [] }, filed) {
  const n = new Set([...problems, ...known, ...left].flatMap((x) => x.comments)).size;
  return [`Picked apart, ${n} comments:`,
    ...byTimes(problems).map((p, i) => `- #${filed[i]}, raised ${times(p.comments.length)} (${p.comments.join(', ')})`),
    ...known.map((k) => `- #${k.issue}, known already (${k.comments.join(', ')})`),
    ...left.map((l) => `- Left: ${l.why} (${l.comments.join(', ')})`)].join('\n');
}

const gh = (path, body, method = body ? 'POST' : 'GET') => JSON.parse(execFileSync('gh', ['api', '-X', method, `${REPO}${path}`, ...(body ? ['--input', '-'] : [])], { encoding: 'utf8', input: body && JSON.stringify(body) }));
/** Every page: a repeat run must see all that was filed. */
function every(path) {
  const all = [];
  for (let page = 1; ; page++) {
    const got = gh(`${path}${path.includes('?') ? '&' : '?'}per_page=100&page=${page}`);
    all.push(...got);
    if (got.length < 100) return all;
  }
}

/** By title, not label: GitHub's form drops a label the repository doesn't have, and such an issue must still be found. */
function list() {
  const open = every('/issues?state=open').filter((i) => !i.pull_request && /^(Ride feedback|Feedback): /.test(i.title) && !i.labels.some((l) => Object.values(SORTS).includes(l.name)));
  open.map((i) => ({ issue: i.number, by: i.user.login, comments: commentsOf(i.body)?.length ?? 1 })).sort((a, b) => b.comments - a.comments).forEach((r) => console.log(JSON.stringify(r)));
}

function main([n, planFile, flag]) {
  if (n === '--list') return list();
  const ride = Number(n);
  if (!Number.isInteger(ride) || !planFile) throw new Error('Give the ride\'s issue number and the plan file.');
  const issue = gh(`/issues/${ride}`);
  const comments = commentsOf(issue.body);
  if (!comments) throw new Error(`#${ride} is one piece of feedback, not a ride's list.`);
  const plan = JSON.parse(readFileSync(planFile, 'utf8'));
  const bad = errorsIn(plan, comments);
  if (bad.length) throw new Error(`The plan isn't whole:\n- ${bad.join('\n- ')}`);
  const build = /### App version\s*\n+([\w.-]{1,20})/.exec(issue.body)?.[1] ?? 'unknown';
  const children = byTimes(plan.problems ?? []).map((p) => ({ ...childOf(p, comments, { ride, build }), from: origin(p.comments, ride) }));
  if (flag !== '--file') return console.log([...children.map((c) => `${c.title}  [${c.labels[1]}]\n${c.body}`), mapOf(plan, children.map(() => '?'))].join('\n\n'));
  const before = children.length ? every('/issues?state=all&labels=feedback') : [];
  const filed = children.map(({ from, ...c }) => before.find((i) => i.body?.includes(from))?.number ?? gh('/issues', c).number); // a run that broke off goes on where it stopped
  const said = (k) => every(`/issues/${k.issue}/comments`).some((c) => c.body?.includes(origin(k.comments, ride)));
  for (const k of (plan.known ?? []).filter((x) => !said(x))) gh(`/issues/${k.issue}/comments`, { body: `Raised ${times(k.comments.length)} more on a ride. ${origin(k.comments, ride)}\n\n${quoted(k.comments, comments)}` });
  if (issue.state === 'open') {
    gh(`/issues/${ride}/comments`, { body: mapOf(plan, filed) });
    gh(`/issues/${ride}`, { state: 'closed', state_reason: 'completed' }, 'PATCH');
  }
  console.log(mapOf(plan, filed));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try {
    main(process.argv.slice(2));
  } catch (e) {
    console.error(e.message);
    process.exit(1);
  }
}
