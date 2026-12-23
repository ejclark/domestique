#!/usr/bin/env node
/**
 * Which evals have gone stale? Reads registry.json, run.mjs's case list, the score logs and git; no tokens, a second.
 *
 *   node .claude/skills/evals/scripts/stale.mjs [--json]
 *
 * BROKEN (exit 1), a guarantee nobody can see any more:
 *   gone       a guarded file no longer exists
 *   no-reason  an active eval with no `why`, or nothing it guards
 *   no-note    parked or retired without saying why and what guards it now
 *   lost       a case was scored once and no longer runs, with no line in its row's `dropped`; or a row was once
 *              committed here and is gone
 * LOOK, a judgement for the skill's life cycle:
 *   overdue    guarded files changed since its longest-unscored task was scored (or it has never been scored)
 *   resampled  its last two runs used different samples: don't read a change in the rate as a change in the app
 *   rotate     a held-out bank ridden in 2+ rounds (ADR 0015)
 *   too-easy   costs tokens, and these tasks never failed in MIN_TRIES+ tries over MIN_COMMITS+ commits
 *   graduate   a code capability case at 100% in its last two recorded runs: make it a regression case
 * What it can't see: a guard path taken off a row, a check inside a case that got weaker, and the age of an eval
 * with `log: null`. Code suites' ids come from run.mjs itself, so an unwired suite counts as gone. Pure functions take values; only main() reads files and git.
 */
import { readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../../../', import.meta.url));
/** 9 passes in a row still allow a true miss rate near 30% (95% interval), so fewer say nothing; 3 commits so one build can't earn it. */
export const MIN_TRIES = 9;
export const MIN_COMMITS = 3;

/** Score rows of any log, as {task, at, sha, pass}. CSV: date,commit,task,persona,pass,ease,method; JSONL: at, sha, id, rate. */
export function parseLog(file, text) {
  const lines = text.split('\n').filter((l) => l.trim());
  if (file.endsWith('.csv')) return lines.slice(1).map((l) => { const [at, sha, task, , pass, , method] = l.split(','); return { line: l, at, sha, task, pass: pass === '1', method }; });
  return lines.map((l) => { const r = JSON.parse(l); return { line: l, at: r.at, sha: r.sha ?? null, task: r.id ?? null, kind: r.kind, n: r.n, pass: r.rate === undefined ? null : r.rate === 1 }; });
}

/** The rows of `rows` that belong to an eval. */
export const rowsOf = (e, rows) => rows.filter((r) => (e.log.task ? new RegExp(e.log.task).test(r.task ?? '') : new RegExp(e.log.rows).test(r.line)));

/** Task ids that never failed, over enough tries and commits to mean something. */
export function neverFailed(rows, tries = MIN_TRIES, commits = MIN_COMMITS) {
  const by = new Map();
  for (const r of rows) { const t = by.get(r.task) ?? { n: 0, fails: 0, shas: new Set() }; t.n++; t.fails += r.pass ? 0 : 1; t.shas.add(r.sha); by.set(r.task, t); }
  return { total: by.size, ids: [...by].filter(([, t]) => !t.fails && t.n >= tries && t.shas.size >= commits).map(([id]) => id) };
}

/** Capability cases whose last two recorded runs were both perfect. */
export function toGraduate(rows) {
  const by = new Map();
  for (const r of rows) by.set(r.task, [...(by.get(r.task) ?? []), r]);
  return [...by].filter(([, rs]) => rs.at(-1).kind === 'capability' && rs.length > 1 && rs.slice(-2).every((r) => r.pass)).map(([id]) => id);
}

/** Cases whose last two runs had different sample counts. */
export function resampled(rows) {
  const by = new Map();
  for (const r of rows) if (r.n !== undefined) by.set(r.task, [...(by.get(r.task) ?? []), r.n]);
  return [...by].filter(([, n]) => n.length > 1 && n.at(-1) !== n.at(-2)).map(([id, n]) => `${id} ${n.at(-2)} to ${n.at(-1)}`);
}

/** Each task's last score date. */
export function lastByTask(rows) {
  const by = new Map();
  for (const r of rows) if (!by.has(r.task) || by.get(r.task) < r.at) by.set(r.task, r.at);
  return by;
}

/**
 * @param {object[]} evals registry rows
 * @param {{logs: Record<string, object[]>, exists: (p: string) => boolean, live: Set<string>, everRows: string[], changedSince: (paths: string[], at: string) => number}} w
 * @returns {{level: 'BROKEN'|'LOOK', eval: string, flag: string, say: string}[]}
 */
export function stale(evals, w) {
  const out = [];
  const add = (level, e, flag, say) => out.push({ level, eval: e, flag, say });
  for (const e of evals) {
    if (e.status !== 'active') { if (!e.note) add('BROKEN', e.id, 'no-note', `${e.status} without saying why and what guards it now`); continue; }
    if (!e.why || !e.guards?.length) add('BROKEN', e.id, 'no-reason', 'say what it guards and the failure it came from');
    for (const g of (e.guards ?? []).filter((g) => !w.exists(g))) add('BROKEN', e.id, 'gone', `${g} is gone: point it at what replaced it, or retire it`);
    if (!e.log) continue;
    const rows = rowsOf(e, w.logs[e.log.file] ?? []);
    if (!rows.length) { add('LOOK', e.id, 'overdue', 'never scored'); continue; }
    const last = lastByTask(rows), ids = [...last.keys()].filter((id) => !e.dropped?.[id]);
    if (e.cases) {
      const lost = ids.filter((id) => !w.live.has(id));
      if (lost.length) add('BROKEN', e.id, 'lost', `scored before, no longer run: ${lost.join(', ')}. Say why in the row's "dropped"`);
    }
    const oldest = ids.map((id) => last.get(id)).sort()[0] ?? rows[0].at, n = w.changedSince(e.guards ?? [], oldest);
    if (n) add('LOOK', e.id, 'overdue', `last scored in full ${oldest.slice(0, 10)}; ${n} commit(s) to what it guards since`);
    const other = e.grows ? [] : resampled(rows); // commits only pile up: a bigger n is the point there
    if (other.length) add('LOOK', e.id, 'resampled', `not comparable with the run before: ${other.join(', ')}`);
    if (e.heldout && new Set(rows.map((r) => r.sha)).size >= 2) add('LOOK', e.id, 'rotate', `ridden on ${new Set(rows.map((r) => r.sha)).size} commits: due a fresh set, and this one joins the tuned bank`);
    if (e.cost && e.log.task) {
      const s = neverFailed(rows), old = s.ids.filter((id) => w.changedSince(e.guards ?? [], last.get(id)));
      if (s.ids.length) add('LOOK', e.id, 'too-easy', `${s.ids.length} of ${s.total} tasks never failed: ${s.ids.join(', ')}${old.length ? ` (${old.length} last scored before those commits: score them once more before demoting)` : ''}`);
    }
    if (!e.cost) for (const id of toGraduate(rows)) add('LOOK', e.id, 'graduate', `${id} held 100% twice: make it a regression case`);
  }
  const gone = w.everRows.filter((id) => !evals.some((e) => e.id === id));
  if (gone.length) add('BROKEN', 'registry.json', 'lost', `rows once here, now deleted: ${gone.join(', ')}. Put them back as retired, with a note`);
  for (const [file, rows] of Object.entries(w.logs)) {
    const mine = evals.filter((e) => e.log?.file === file && (e.log.task || file === 'metrics/evals.jsonl'));
    if (!mine.length) continue;
    const seen = new Set(mine.flatMap((e) => rowsOf(e, rows).map((r) => r.task)));
    const lost = [...new Set(rows.map((r) => r.task))].filter((t) => t && !seen.has(t));
    if (lost.length) add('BROKEN', file, 'lost', `scored before, covered by no row: ${lost.join(', ')}`);
  }
  return out.sort((a, b) => a.level.localeCompare(b.level));
}

async function main(argv) {
  const { evals } = JSON.parse(readFileSync(new URL('../registry.json', import.meta.url), 'utf8'));
  const logs = {};
  for (const f of new Set(evals.map((e) => e.log?.file).filter(Boolean))) logs[f] = existsSync(join(ROOT, f)) ? parseLog(f, readFileSync(join(ROOT, f), 'utf8')) : [];
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' }).trim();
  const shallow = git('rev-parse', '--is-shallow-repository') === 'true';
  const { SUITES } = await import('../../../../tools/evals/run.mjs');
  const live = new Set([...(await Promise.all(Object.values(SUITES).map((f) => f()))).flat(), ...JSON.parse(readFileSync(join(ROOT, 'test/ux/tasks.json'), 'utf8')).tasks].map((c) => c.id));
  const everRows = [...new Set([...git('log', '--format=', '-p', '--', '.claude/skills/evals/registry.json').matchAll(/^[+-]\s*\{ "id": "([\w-]+)"/gm)].map((m) => m[1]))];
  const found = stale(evals, { logs, exists: (p) => existsSync(join(ROOT, p)), live, everRows, changedSince: (paths, at) => (paths.length ? Number(git('rev-list', '--count', `--since=${at.length === 10 ? `${at}T23:59:59Z` : at}`, 'HEAD', '--', ...paths)) : 0) });
  const count = (s) => evals.filter((e) => e.status === s).length;
  if (argv.includes('--json')) console.log(JSON.stringify({ shallow, found }, null, 2));
  else {
    console.log(`${count('active')} active evals, ${count('parked')} parked, ${count('retired')} retired${shallow ? '\nShallow clone: commit counts are too low. git fetch --unshallow origin main' : ''}`);
    for (const f of found) console.log(`${f.level.padEnd(6)} ${f.eval.padEnd(15)} ${f.flag.padEnd(9)} ${f.say}`);
    if (!found.length) console.log('Nothing stale.');
  }
  if (found.some((f) => f.level === 'BROKEN')) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv.slice(2));
