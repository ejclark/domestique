#!/usr/bin/env node
/**
 * Which expert lenses a change needs (ADR 0017), from the files it touches
 * and the lines it adds, so the gate costs no tokens to decide, and whether it
 * needs a fresh reader: one helper who didn't build it, for every lens named.
 * Nobody reviews their own change: that asked for changes 6 times in 199. Lenses and
 * their triggers: .claude/skills/review/lenses.json; checklists: lenses.md.
 *
 *   node tools/loop/reviewers.mjs                  lenses for this branch vs origin/main, plus uncommitted work
 *   node tools/loop/reviewers.mjs --base HEAD~1    against another base
 *   node tools/loop/reviewers.mjs --files a,b [--created b]  for named files (no diff content); --created marks new ones, a new folder as `name/`
 *   node tools/loop/reviewers.mjs --show           also print the needed checklists
 *   node tools/loop/reviewers.mjs --json           the routing as JSON
 *   node tools/loop/reviewers.mjs --log architect --sha abc1234 --verdict pass|changes [--raised F-60,F-61] [--independent]
 *                                                  record one lens of a review in metrics/reviews.jsonl (--independent: a fresh reader's)
 *
 * Reviewer value is measured from that log and the findings each lens
 * raised (`reviewer` field): tools/loop/research.mjs, and the lap card.
 */
import { readFileSync, appendFileSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';

const ROOT = new URL('../../', import.meta.url);
const DIR = new URL('.claude/skills/review/', ROOT);

/** The lens registry. */
export function loadLenses(dir = DIR) {
  return JSON.parse(readFileSync(new URL('lenses.json', dir), 'utf8'));
}

const any = (res, s) => (res || []).some((re) => new RegExp(re, 'i').test(s));
const areaOf = (f) => (f.includes('/') ? f.split('/')[0] : f.endsWith('.md') ? 'docs-root' : 'site-root');

/**
 * Route a change to lenses.
 * @param {string[]} files changed paths, repo-relative
 * @param {string[]} added added lines (diff content), may be empty
 * @param {{lenses: object[], areaIgnore?: string[]}} registry
 * @param {string[]} [created] the subset of files the change adds (pathsAdded, independentAdded)
 * @returns {Array<{id: string, name: string, why: string, files: string[], content: string[], independent: string[]}>}
 *   independent: the files (or added lines, named in words) that call for a fresh reader; one lens with any calls one reader for all of them
 */
export function route(files, added, registry, created = []) {
  // Tests, docs and ledgers ride along with most changes; they don't make a change cross-cutting.
  const areas = new Set(files.map(areaOf).filter((a) => !(registry.areaIgnore || []).includes(a)));
  const out = [];
  for (const l of registry.lenses) {
    const hit = [...new Set([...files.filter((f) => any(l.paths, f)), ...created.filter((f) => any(l.pathsAdded, f))])];
    const content = (l.content || []).filter((re) => added.some((line) => new RegExp(re, 'i').test(line)));
    const cross = l.crossAreas && areas.size >= l.crossAreas;
    if (!hit.length && !content.length && !cross) continue;
    const said = Object.entries(l.independentContent || {}).filter(([re]) => added.some((line) => new RegExp(re).test(line))).map(([, name]) => name);
    const independent = [...new Set([...files.filter((f) => any(l.independent, f)), ...created.filter((f) => any(l.independentAdded, f)), ...said])];
    out.push({ id: l.id, name: l.name, why: cross && !hit.length && !content.length ? `spans ${areas.size} areas` : l.why, files: hit, content, independent });
  }
  return out;
}

/** The `## <id>` section of lenses.md. */
export function section(md, id) {
  const m = md.split(/\n(?=## )/).find((b) => b.startsWith(`## ${id}\n`));
  return m ? m.trim() : `## ${id}\n(no checklist written yet)`;
}

/**
 * One review row for metrics/reviews.jsonl.
 * @param {Record<string, string|boolean>} f flags: log (lens), sha, verdict, raised, independent, by
 * @param {{lenses: object[]}} registry
 */
export function reviewRow(f, registry, now = new Date()) {
  if (!registry.lenses.some((l) => l.id === f.log)) throw new Error(`unknown lens ${f.log}; one of ${registry.lenses.map((l) => l.id).join(', ')}`);
  if (!['pass', 'changes'].includes(f.verdict)) throw new Error('--verdict pass|changes');
  const raised = f.raised && f.raised !== true ? String(f.raised).split(',').map((s) => s.trim()).filter(Boolean) : [];
  return { at: now.toISOString(), sha: f.sha || null, lens: f.log, verdict: f.verdict, raised, independent: f.independent === true || f.independent === 'true' };
}

/** The files that call for a fresh reader; none, and the change goes without one. @param {ReturnType<typeof route>} routed */
export const callsFor = (routed) => [...new Set(routed.flatMap((r) => r.independent))];

/** Plain text: whether a fresh reader is needed and which files call for one, then a lens a line with why and what triggered it. */
export function text(routed) {
  if (!routed.length) return 'Reviewers: none needed by rule for this change.';
  const by = callsFor(routed);
  const some = (l, n) => `${l.slice(0, n).join(', ')}${l.length > n ? ', ...' : ''}`;
  if (!by.length) return `No fresh reader needed by rule. Checklists that fit, if you want one (--show): ${routed.map((r) => r.id).join(', ')}`;
  const page = routed.some((r) => r.id === 'information-architecture' && r.independent.length);
  return [`One fresh reader needed, who didn't build this (skill review), called for by ${some(by, 4)}. Lenses, all for that one reader (--show; then --log each with --independent):`,
    ...routed.map((r) => `- ${r.id}: ${r.why}; ${[some(r.files, 4), ...r.content.map((c) => `adds /${c}/`)].filter(Boolean).join(', ')}`),
    ...(page ? ['A new page also gets the plain question under information-architecture, from a second reader who sees only its pictures (ADR 0069).'] : [])].join('\n');
}

function git(args) {
  try { return execFileSync('git', args, { cwd: new URL(ROOT).pathname, stdio: ['ignore', 'pipe', 'ignore'] }).toString(); } catch { return ''; }
}

/** Top-level folders these new files start (`fuel/`), so that a new one can call a reader. @param {string[]} created @param {string} base */
export const newFolders = (created, base) => [...new Set(created.filter((f) => f.includes('/')).map((f) => `${f.split('/')[0]}/`))]
  .filter((d) => git(['rev-parse', '--verify', base]) && !git(['ls-tree', '-d', '--name-only', base, d.slice(0, -1)]).trim());

/** Changed files and added lines on this branch since base, plus uncommitted and untracked work. */
export function diffOf(base = 'origin/main') {
  const untracked = git(['ls-files', '--others', '--exclude-standard']).split('\n').map((s) => s.trim()).filter(Boolean);
  const names = [git(['diff', '--no-renames', '--name-only', `${base}...HEAD`]), git(['diff', '--no-renames', '--name-only', 'HEAD']), ...untracked].join('\n');
  const files = [...new Set(names.split('\n').map((s) => s.trim()).filter(Boolean))];
  const created = [...new Set([...git(['diff', '--no-renames', '--name-only', '--diff-filter=A', `${base}...HEAD`]).split('\n'), ...git(['diff', '--no-renames', '--name-only', '--diff-filter=A', '--cached']).split('\n'), ...untracked].map((s) => s.trim()).filter(Boolean))];
  const patch = git(['diff', '-U0', `${base}...HEAD`]) + git(['diff', '-U0', 'HEAD']);
  const added = patch.split('\n').filter((l) => l.startsWith('+') && !l.startsWith('+++')).map((l) => l.slice(1));
  // New files have no diff yet: their whole text is added (small text files only).
  for (const f of untracked) {
    const p = new URL(f, ROOT);
    try { if (statSync(p).size < 200_000) added.push(...readFileSync(p, 'utf8').split('\n')); } catch { /* unreadable: paths still route */ }
  }
  return { files, added, created: [...created, ...newFolders(created, base)] };
}

function main(argv) {
  const f = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) f[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  const registry = loadLenses();
  if (f.log) {
    const r = reviewRow(f, registry);
    appendFileSync(new URL('metrics/reviews.jsonl', ROOT), JSON.stringify(r) + '\n');
    console.log(`review logged: ${r.lens} ${r.verdict}${r.raised.length ? ` raised ${r.raised.join(',')}` : ''}`);
    return;
  }
  const { files, added, created } = f.files
    ? { files: String(f.files).split(','), added: [], created: typeof f.created === 'string' ? f.created.split(',') : [] }
    : diffOf(typeof f.base === 'string' ? f.base : 'origin/main');
  const routed = route(files, added, registry, created);
  if (f.json) return console.log(JSON.stringify({ files, readerNeeded: callsFor(routed).length > 0, calledForBy: callsFor(routed), lenses: routed }, null, 2));
  console.log(text(routed));
  if (f.files) console.log('(by path only: a reversed decision, stored data or a new address inside these files is not looked for)');
  if (f.show) {
    const md = readFileSync(new URL('lenses.md', DIR), 'utf8');
    for (const r of routed) console.log(`\n${section(md, r.id)}`);
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
