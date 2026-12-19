#!/usr/bin/env node
/**
 * Measures the agent kit itself and flags waste, for the retro skill.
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
 * - metrics/*.jsonl row counts, and tried vs shipped from variants.jsonl.
 * Prints findings for people, or one JSON line with --json.
 */
import { readFileSync, readdirSync, existsSync, statSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';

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

// Skill use from stream logs: lines like "... skills=stream-pickup,scored-loop ..."
const use = Object.fromEntries(skills.map((s) => [s, 0]));
let logLines = 0, logLinesWithSkills = 0;
if (existsSync(logDir)) {
  for (const f of readdirSync(logDir).filter((f) => f.endsWith('.log'))) {
    for (const line of read(join(logDir, f)).split('\n').filter(Boolean)) {
      logLines++;
      const m = line.match(/skills=([\w,-]+)/);
      if (!m) continue;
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

// metrics/*.jsonl (owned by the metrics stream; schema in metrics/README.md).
const metrics = {};
let tried = 0, shipped = 0;
if (existsSync('metrics')) {
  for (const f of readdirSync('metrics').filter((f) => f.endsWith('.jsonl'))) {
    const rows = read(join('metrics', f)).split('\n').filter(Boolean);
    metrics[f] = rows.length;
    if (f === 'variants.jsonl') for (const r of rows) {
      try { const o = JSON.parse(r); tried++; if (o.shipped === true || o.kept === true || o.outcome === 'shipped') shipped++; } catch {}
    }
  }
}

const report = {
  date: new Date().toISOString(), commit: git('rev-parse', '--short', 'HEAD').trim(), days,
  briefs, skillUse: use, logLines, logLinesWithSkills,
  commits: subjects.length, reverts, fixes, reworkPct: subjects.length ? Math.round(((reverts + fixes) / subjects.length) * 100) : 0,
  phase, metrics, variants: { tried, shipped },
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
if (tried && shipped / tried > 0.8) flags.push(`variants: ${shipped}/${tried} shipped. Fan-outs may be too narrow or the judge too lenient.`);

console.log(`Kit check, last ${days} days at ${report.commit}`);
for (const b of briefs) console.log(`  ${b.path.padEnd(42)} ${String(b.lines).padStart(4)} lines ${String(b.words).padStart(5)} words${b.growthPct ? `  ${b.growthPct > 0 ? '+' : ''}${b.growthPct}%` : ''}`);
console.log(`  commits ${subjects.length}, rework ${report.reworkPct}%, phase ${JSON.stringify(phase)}, variants ${tried} tried / ${shipped} shipped`);
console.log(flags.length ? `Findings:\n- ${flags.join('\n- ')}` : 'Findings: none by rule. Still walk the retro checklist.');
