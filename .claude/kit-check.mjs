#!/usr/bin/env node
/**
 * Measures the agent kit itself and flags waste, for the retro (docs/agent-kit.md).
 *
 *   node .claude/kit-check.mjs [--days 7] [--logs <dir>] [--json]
 *
 * Reports, from the repo alone (metrics/ and stream logs only if present):
 * - brief sizes: lines and words of CLAUDE.md, each skill and agent, against
 *   budgets, and growth over the file's last 5 versions in git;
 * - skill use: skills named in stream log lines (`skills=a,b`); any never named
 *   is flagged once at least 10 lines name skills (too early otherwise);
 * - rework: reverts and "Fix" commits in the window, as a share of commits;
 * - phase tags: commits with a `Phase:` trailer, and untagged ones;
 * - metrics/*.jsonl row counts, and tried vs shipped from variants.jsonl;
 * - structural commits with no ADR, since docs/adr/ began (isStructural);
 * - days since the Anthropic docs we rely on were checked (docs/anthropic-docs.json).
 * Prints findings for people, or one JSON line with --json.
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

/**
 * A structural commit (docs/adr/README.md): touches a workflow, the ride
 * state (src/*state*.js) or package.json, adds a top-level folder or page,
 * or says `Structural: yes`. `Structural: no` opts a routine edit out.
 * @param {{files: {status: string, path: string}[], body: string, parentTop: Set<string>}} c
 */
export function isStructural({ files, body, parentTop }) {
  if (/^Structural:\s*no\b/im.test(body)) return false;
  if (/^Structural:\s*yes\b/im.test(body)) return true;
  const newTop = ({ status, path }) => status.startsWith('A') && (path.includes('/') || path.endsWith('.html')) && !parentTop.has(path.split('/')[0]);
  return files.some((f) => /^\.github\/workflows\//.test(f.path) || /^src\/[^/]*state[^/]*\.js$/.test(f.path) || f.path === 'package.json' || newTop(f));
}

/** The commit writes or updates an ADR, or names the one that covers it (`ADR: 0007`). */
export const hasAdr = ({ files, body }) => files.some((f) => f.path.startsWith('docs/adr/')) || /^ADR:\s*\d{4}\b/im.test(body);

/** Parse `git show --name-status --format=%B%x00`: body, then status<TAB>path lines (renames: new path). */
export function parseShow(out) {
  const [body = '', rest = ''] = out.split('\0');
  const files = rest.split('\n').filter((l) => /^[ACDMRTU]\d*\t/.test(l)).map((l) => { const p = l.split('\t'); return { status: p[0], path: p.at(-1) }; });
  return { body, files };
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main();

function main() {
const args = process.argv.slice(2);
const opt = (k, d) => { const i = args.indexOf(k); return i < 0 ? d : args[i + 1]; };
const days = Number(opt('--days', 7));
const logDir = opt('--logs', '/mnt/project-files/domestique/streams');
const asJson = args.includes('--json');

const BUDGET = { 'CLAUDE.md': 120, skill: 90, agent: 40 };
const git = (...a) => { try { return execFileSync('git', a, { encoding: 'utf8' }); } catch { return ''; } };
const size = (text) => ({ lines: text.split('\n').length - (text.endsWith('\n') ? 1 : 0), words: text.split(/\s+/).filter(Boolean).length });
const read = (p) => (existsSync(p) ? readFileSync(p, 'utf8') : '');

function growth(path) {
  const shas = git('log', '-n', '5', '--format=%h', '--', path).split('\n').filter(Boolean);
  if (shas.length < 2) return 0;
  const old = size(git('show', `${shas.at(-1)}:${path}`)).lines;
  return old ? Math.round(((size(read(path)).lines - old) / old) * 100) : 0;
}

const briefs = [];
const add = (path, kind) => {
  const s = size(read(path));
  briefs.push({ path, kind, ...s, budget: BUDGET[kind], over: s.lines > BUDGET[kind], growthPct: growth(path) });
};
add('CLAUDE.md', 'CLAUDE.md');
const skillsDir = '.claude/skills';
const skills = existsSync(skillsDir) ? readdirSync(skillsDir).filter((d) => statSync(join(skillsDir, d)).isDirectory()) : [];
for (const s of skills) add(join(skillsDir, s, 'SKILL.md'), 'skill');
const agentsDir = '.claude/agents';
for (const a of existsSync(agentsDir) ? readdirSync(agentsDir).filter((f) => f.endsWith('.md')) : []) add(join(agentsDir, a), 'agent');

// Skill use from stream logs: lines like "... skills=scored-loop,evals ..."
const use = Object.fromEntries(skills.map((s) => [s, 0]));
let logLines = 0, logLinesWithSkills = 0;
if (existsSync(logDir)) {
  for (const f of readdirSync(logDir).filter((f) => f.endsWith('.log'))) {
    for (const line of read(join(logDir, f)).split('\n').filter(Boolean)) {
      logLines++;
      const m = line.match(/skills=([\w,-]+)/);
      if (!m || m[1] === 'none') continue; // none named: opened none, or didn't say
      logLinesWithSkills++;
      for (const s of m[1].split(',')) if (s in use) use[s]++;
    }
  }
}

// Rework and phase tags from git in the window.
const since = `${days} days ago`;
const subjects = git('log', `--since=${since}`, '--format=%s').split('\n').filter(Boolean);
const reverts = subjects.filter((s) => /^Revert/.test(s)).length;
const fixes = subjects.filter((s) => /^Fix\b/.test(s)).length;
const bodies = git('log', `--since=${since}`, '--format=%B%x00').split('\0');
const phase = { explore: 0, exploit: 0, untagged: 0 };
for (const b of bodies.filter((b) => b.trim())) {
  const m = b.match(/^Phase:\s*(explore|exploit)/mi);
  phase[m ? m[1].toLowerCase() : 'untagged']++;
}

// Structural commits with no ADR, counted from the commit that started docs/adr/.
const adrStart = git('log', '--diff-filter=A', '--format=%H', '--', 'docs/adr/README.md').trim().split('\n').filter(Boolean).at(-1);
const noAdr = [];
if (adrStart) {
  for (const sha of git('rev-list', `--since=${since}`, '--no-merges', `${adrStart}^..HEAD`).split('\n').filter(Boolean)) {
    const c = { ...parseShow(git('show', '--name-status', '--format=%B%x00', sha)), parentTop: new Set(git('ls-tree', '--name-only', `${sha}^`).split('\n').filter(Boolean)) };
    if (isStructural(c) && !hasAdr(c)) noAdr.push(`${sha.slice(0, 7)} ${c.body.split('\n')[0]}`);
  }
}

// metrics/*.jsonl (owned by the metrics stream; schema in metrics/README.md).
const metrics = {};
let tried = 0, shipped = 0;
if (existsSync('metrics')) {
  for (const f of readdirSync('metrics').filter((f) => f.endsWith('.jsonl'))) {
    const rows = read(join('metrics', f)).split('\n').filter(Boolean);
    metrics[f] = rows.length;
    if (f === 'variants.jsonl') for (const r of rows) {
      try { const o = JSON.parse(r); tried++; if (['shipped', 'kept'].includes(o.status)) shipped++; } catch {}
    }
  }
}

const docsChecked = existsSync('docs/anthropic-docs.json') ? JSON.parse(read('docs/anthropic-docs.json')).checked : null;
const docsAgeDays = docsChecked ? Math.floor((Date.now() - Date.parse(docsChecked)) / 864e5) : null;

const report = {
  date: new Date().toISOString(), commit: git('rev-parse', '--short', 'HEAD').trim(), days,
  briefs, skillUse: use, logLines, logLinesWithSkills,
  commits: subjects.length, reverts, fixes, reworkPct: subjects.length ? Math.round(((reverts + fixes) / subjects.length) * 100) : 0,
  phase, metrics, variants: { tried, shipped }, structuralNoAdr: noAdr, docsAgeDays,
};

if (asJson) { console.log(JSON.stringify(report)); process.exit(0); }

const flags = [];
for (const b of briefs) {
  if (b.over) flags.push(`${b.path}: ${b.lines} lines, budget ${b.budget}. Cut or move detail to a skill or doc.`);
  if (b.growthPct >= 25) flags.push(`${b.path}: grew ${b.growthPct}% over its last 5 versions. Check it isn't accreting procedure.`);
}
if (logLinesWithSkills >= 10) for (const [s, n] of Object.entries(use)) if (!n) flags.push(`skill ${s}: never named in stream logs. Merge, sharpen its description, or delete.`);
if (logLines && !logLinesWithSkills) flags.push('stream logs name no skills: log lines should carry skills=... so skill use can be measured.');
if (report.reworkPct >= 15) flags.push(`rework ${report.reworkPct}% of ${subjects.length} commits (${reverts} reverts, ${fixes} fixes). Read them: what check would have caught each?`);
if (phase.untagged > (phase.explore + phase.exploit)) flags.push(`${phase.untagged} of ${subjects.length} commits have no Phase: trailer; efficiency can't be judged.`);
if (noAdr.length) flags.push(`${noAdr.length} structural commit(s) with no ADR (write or update one in docs/adr/, or add an ADR: NNNN trailer next time): ${noAdr.slice(0, 5).join('; ')}`);
if (docsAgeDays > 14) flags.push(`Anthropic's docs last checked ${docsAgeDays} days ago: run node tools/kit/docs.mjs --changed, act on what moved, then --mark.`);
if (tried && shipped / tried > 0.8) flags.push(`variants: ${shipped}/${tried} shipped. Fan-outs may be too narrow or the judge too lenient.`);

console.log(`Kit check, last ${days} days at ${report.commit}`);
for (const b of briefs) console.log(`  ${b.path.padEnd(42)} ${String(b.lines).padStart(4)} lines ${String(b.words).padStart(5)} words${b.growthPct ? `  ${b.growthPct > 0 ? '+' : ''}${b.growthPct}%` : ''}`);
console.log(`  commits ${subjects.length}, rework ${report.reworkPct}%, phase ${JSON.stringify(phase)}, variants ${tried} tried / ${shipped} shipped`);
console.log(flags.length ? `Findings:\n- ${flags.join('\n- ')}` : 'Findings: none by rule. Still ask the retro\'s questions (docs/agent-kit.md).');
}
