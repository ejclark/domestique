/**
 * Grade blind-rider answers against the frozen task bank (test/ux/tasks.json,
 * or any bank in the same format with --bank) and log one row per task to
 * docs/ux-scores.csv, so rounds compare.
 *
 *   node tools/ux-eval/score.mts answers.json [--bank tasks.json] [--commit abc1234] [--date 2026-12-19] [--dry]
 *   node tools/ux-eval/score.mts --screen [--bank tasks.json]    log evidence.mts's on-screen check as method screen
 *
 * answers.json: [{ "id": "live-01", "answer": "...", "ease": 6 }, ...]
 * (a "persona" field, from a mixed panel, is logged in place of the task's;
 * an expert rider's "friction" list is ignored here: tools/ux-eval/friction.mts).
 * (ease is the Single Ease Question, 1 very hard to 7 very easy).
 * Prints overall task success, mean ease and each miss.
 */
import { readFileSync, writeFileSync, existsSync, appendFileSync } from 'node:fs';
import { execSync } from 'node:child_process';
import { bankPath, loadBank, positionals } from './bank.mts';
import { adjustedWald, meanCi, pct } from './stats.mts';

/** method: blind (fresh riders answered), or screen (evidence.mts: the answer is on the screen at all; no ease). */
export const CSV_HEADER = 'date,commit,task,persona,pass,ease,method';

/**
 * Does one answer meet its task's key?
 * */
export function grade(task: {must?: string[][], mustNot?: string[]}, answer: string): {pass: boolean, missing: string[][], forbidden: string[]} {
  const text = String(answer ?? '');
  const hit = (re) => new RegExp(re, 'i').test(text);
  const missing = (task.must ?? []).filter((group) => !group.some(hit));
  const forbidden = (task.mustNot ?? []).filter(hit);
  return { pass: text.trim() !== '' && !missing.length && !forbidden.length, missing, forbidden };
}

/** One task as a rider answered it. rider: the reply's file; idea, friction: what else they were asked (render.mts batchHead). */
export type Answer = { id: string, answer: string, ease?: number, persona?: string, rider?: string, idea?: string, friction?: Loose[] };
/** The same, graded. */
export type Row = { task: string, persona: string, area: string, pass: boolean, ease: number|null, answer: string, missing: string[][], forbidden: string[], rider?: string|null, idea?: string };

/**
 * Grade a round. A task with no answer counts as a fail with no ease. A
 * task ridden by several personas (render.mts --personas) gives one row per
 * answer, logged under the answer's persona. Other fields (an expert
 * rider's friction list) are ignored here; friction.mts reads them.
 * @param tasks the bank's tasks
 * @param answers
 * successCi: 95% adjusted Wald interval (stats.mts); easeCi: 95% t-interval
 * of the ratings. Both treat each answer as independent (one rider's tasks
 * are a cluster, so the honest interval is wider).
 * */
export function scoreRound(tasks: Loose[], answers: Answer[]): {rows: Row[], successPct: number, ease: number|null, successCi: Loose|null, easeCi: Loose|null} {
  const byId = new Map();
  for (const a of answers) byId.set(a.id, [...(byId.get(a.id) ?? []), a]);
  const rows = tasks.flatMap((t) => (byId.get(t.id) ?? [undefined]).map((a) => {
    const g = grade(t, a?.answer);
    const ease = Number.isFinite(Number(a?.ease)) && a?.ease !== '' && a?.ease != null ? Math.max(1, Math.min(7, Number(a.ease))) : null;
    return { task: t.id, persona: a?.persona ? String(a.persona).replace(/[,\s]+/g, '-') : t.persona, area: t.area, pass: g.pass, ease, answer: a?.answer ?? '', missing: g.missing, forbidden: g.forbidden };
  }));
  const eases = rows.map((r) => r.ease).filter((e) => e != null);
  return {
    rows,
    successCi: adjustedWald(rows.filter((r) => r.pass).length, rows.length),
    easeCi: meanCi(eases),
    successPct: rows.length ? Math.round((rows.filter((r) => r.pass).length / rows.length) * 100) : 0,
    ease: eases.length ? Math.round((eases.reduce((a, b) => a + b, 0) / eases.length) * 10) / 10 : null,
  };
}

/**
 * Success and ease per persona, so a mixed panel shows who struggles
 * (a tech-averse rider's low ease is a signal, not noise).
 * @param rows scoreRound's rows
 * */
export function byPersona(rows: Loose[]): Array<{persona: string, n: number, successPct: number, ease: number|null}> {
  const groups = new Map();
  for (const r of rows) groups.set(r.persona, [...(groups.get(r.persona) ?? []), r]);
  return [...groups].map(([persona, rs]) => {
    const e = rs.map((r) => r.ease).filter((x) => x != null);
    return { persona, n: rs.length, successPct: Math.round((rs.filter((r) => r.pass).length / rs.length) * 100), ease: e.length ? Math.round((e.reduce((a, b) => a + b, 0) / e.length) * 10) / 10 : null };
  }).sort((a, b) => a.successPct - b.successPct || (a.ease ?? 0) - (b.ease ?? 0));
}

/**
 * The round's headline with 95% intervals, so a reader sees how sure it is:
 * "Task success 87% (26/30, 95% CI 70-95%), ease 5.9 / 7 (95% CI 5.5-6.3)".
 * */
export function headline(r: ReturnType<typeof scoreRound>) {
  const k = r.rows.filter((x) => x.pass).length;
  const e = r.easeCi ? ` (95% CI ${r.easeCi.lo.toFixed(1)}-${r.easeCi.hi.toFixed(1)})` : '';
  return `Task success ${r.successPct}% (${k}/${r.rows.length}, 95% CI ${pct(r.successCi)}), ease ${r.ease ?? '-'} / 7${e}`;
}

/** CSV lines for a graded round. */
export function csvLines(rows: Loose[], date: string, commit: string, method: string = 'blind') {
  return rows.map((r) => [date, commit, r.task, r.persona, r.pass ? 1 : 0, r.ease ?? '', method].join(','));
}

function main(argv) {
  if (argv.includes('--screen')) return logScreen(argv);
  const file = positionals(argv)[0];
  if (!file) {
    console.error('usage: node tools/ux-eval/score.mts answers.json [--bank tasks.json] [--commit sha] [--date YYYY-MM-DD] [--dry]');
    process.exit(2);
  }
  const opt = (k) => argv[argv.indexOf(`--${k}`) + 1];
  const root = new URL('../../', import.meta.url);
  const bank = loadBank(bankPath(argv));
  const answers = JSON.parse(readFileSync(file, 'utf8'));
  const ids = new Set(answers.map((a) => a.id));
  const tasks = argv.includes('--all') ? bank.tasks : bank.tasks.filter((t) => ids.has(t.id));
  const commit = argv.includes('--commit') ? opt('commit') : execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim();
  const date = argv.includes('--date') ? opt('date') : new Date().toISOString().slice(0, 10);
  const r = scoreRound(tasks, answers);
  console.log(headline(r));
  const who = byPersona(r.rows);
  if (who.length > 1) console.log(`By persona: ${who.map((p) => `${p.persona} ${p.successPct}% ease ${p.ease ?? '-'} (${p.n})`).join(' · ')}`);
  for (const x of r.rows.filter((x) => !x.pass || (x.ease ?? 7) < 6)) {
    console.log(`- ${x.task}${x.persona && x.persona !== bank.tasks.find((t) => t.id === x.task)?.persona ? ` (${x.persona})` : ''} ${x.pass ? 'pass' : 'FAIL'} ease ${x.ease ?? '-'}${x.missing.length ? ` · missing ${x.missing.map((g) => g[0]).join(' / ')}` : ''}${x.forbidden.length ? ` · said ${x.forbidden.join(' / ')}` : ''}\n    "${String(x.answer).slice(0, 200)}"`);
  }
  if (argv.includes('--dry')) return;
  const csv = new URL('docs/ux-scores.csv', root);
  if (!existsSync(csv)) writeFileSync(csv, `${CSV_HEADER}\n`);
  appendFileSync(csv, `${csvLines(r.rows, date, commit, opt('method') && argv.includes('--method') ? opt('method') : 'blind').join('\n')}\n`);
  console.log(`Logged ${r.rows.length} rows to docs/ux-scores.csv`);
}

/** Log the on-screen evidence check (evidence.mts) as one row per task, method screen. */
async function logScreen(argv) {
  const { evidence } = await import('./evidence.mts');
  const root = new URL('../../', import.meta.url);
  const bank = loadBank(bankPath(argv));
  const commit = execSync('git rev-parse --short HEAD', { cwd: root }).toString().trim();
  const date = new Date().toISOString().slice(0, 10);
  const persona = new Map(bank.tasks.map((t) => [t.id, t.persona]));
  const rows = evidence(bank).map((e) => ({ task: e.id, persona: persona.get(e.id), pass: e.shown, ease: null }));
  console.log(`Answer on screen ${rows.filter((r) => r.pass).length}/${rows.length}`);
  if (argv.includes('--dry')) return;
  const csv = new URL('docs/ux-scores.csv', root);
  if (!existsSync(csv)) writeFileSync(csv, `${CSV_HEADER}\n`);
  appendFileSync(csv, `${csvLines(rows, date, commit, 'screen').join('\n')}\n`);
}

if (import.meta.url === `file://${process.argv[1]}`) main(process.argv.slice(2));
