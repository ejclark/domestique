#!/usr/bin/env node
/**
 * A blind round in two commands, so the orchestrating session stops doing
 * its ~25 deterministic steps by hand (F-67; LESSONS: "if an agent does the
 * same deterministic step twice, script it").
 *
 *   node tools/ux-eval/round.mts prep --round 11 --out <dir> [--heldout <bank.json>] [--full | --slice]
 *                                     [--bank <tuned bank>] [--panel 3] [--riders 3] [--batch 15] [--force] [--changed-since <sha>]
 *   node tools/ux-eval/round.mts report --out <dir> [--commit <sha>] [--log [--date YYYY-MM-DD] [--tokens N | tuned=N,heldout=N,experts=N]] [--partial] [--accept-flags "<reason>"]
 *
 * prep renders three parts into <dir>/tuned, <dir>/experts, <dir>/heldout
 * with render.mts (tuned: --batch 15 --bank-personas --ask; experts:
 * --mode expert --ask --batch 15, mixed personas; held-out: like tuned, the
 * round's 5-task slice (slice.mts) on odd rounds, the full set on even
 * rounds or with --full), then writes <dir>/spawn.json: one entry per rider
 * agent, each marked kind panel|separate (ADR 0029). Tuned and held-out ride
 * as panels: one agent per batch answers it as --panel N riders in turn
 * ({answers: [b<i>-p1-r1.json ...]}, panelPrompt); --panel 0 brings back
 * --riders separate agents per batch. Experts stay one separate agent per
 * batch. Plus one separate rider per round (riderPrompt, check: true) on a
 * panel batch rotated by round number, wearing one panel rider's habit
 * (rotated too), the independence check. It prints
 * the agent count (batches + 1) and a cost estimate (agents x the per-agent
 * average in metrics/round-cost.jsonl).
 *
 * --changed-since <sha>: tuned and held-out riders get only the tasks whose
 * screen text or voice lines changed since that commit (changed.mts, the
 * screen render as a virtual DOM), plus a fixed sample of 3 unchanged tasks
 * per bank (changed.mts sample(), deterministic by round) so drift elsewhere
 * still shows; it replaces the held-out slice. Experts ride as before. A
 * narrowed part counts as a slice (a drift check, never a full run). The
 * counts (changed, sample, skipped) go in spawn.json and the round-cost
 * note; files the screen render can't show are listed as a warning.
 *
 * The session holding the Agent tool spawns one blind-rider per spawn.json
 * entry, passing `prompt` verbatim; each writes its JSON to `answer`, or a
 * panel to every file in `answers`.
 *
 * report joins each part's replies into <dir>/<part>/all.json, grades the
 * blind parts with score.mts (dry unless --log; each panel rider counts as
 * a rider), and writes <dir>/report.md (with an Independence check: the
 * separate rider's pass/fail agreement with its panel's majority against
 * chance, and its gaps to the matched panel rider and the panel mean pooled
 * across rounds from metrics/rounds.jsonl (--rounds-file); word overlap is
 * shown, not flagged; flags become candidate process rows in
 * findings-draft.jsonl)
 * (success with 95% CI and ease per bank, per-task ease lowest first, misses
 * with the failing must group and the answer quoted, expert severity 3+ with
 * blind-rider corroboration, ideas by task) and <dir>/findings-draft.jsonl:
 * candidate F rows under ADR 0015's rule, for the session to review. It
 * never appends findings. --log appends the blind rows to docs/ux-scores.csv,
 * folds rounds (tools/metrics/rounds.mts) and, with --tokens, writes
 * round-cost rows; panel riders' rows go in as method blind-panel, the
 * separate rider's as blind (review ab0f8b9). It refuses a partial round
 * (missing or unreadable replies) unless --partial, a round with an open
 * independence flag unless --accept-flags "<reason>" (the reason is kept on
 * the round's rounds.jsonl row), and a round already logged at that date and
 * commit. Expert answers are read for friction only, never logged as
 * scores. Dependency-free.
 */
import { readFileSync, writeFileSync, mkdirSync, readdirSync, existsSync, rmSync, appendFileSync } from 'node:fs';
import { join, resolve, basename, relative, isAbsolute } from 'node:path';
import { execFileSync } from 'node:child_process';
import { pathToFileURL, fileURLToPath } from 'node:url';
import { loadBank, DEFAULT_BANK } from './bank.mts';
import { csvLines, CSV_HEADER } from './score.mts';
import { SLICE_SIZE, FULL_EVERY } from './slice.mts';
import { bankOf, ranFull } from './bank-size.mts';
import { DEFAULT_BATCH } from './render.mts';
import { costRow } from '../metrics/round-cost.mts';
import { changedTasks, sample, SAMPLE } from './changed.mts';
import { joinReplies, gradePart, hardTasks, expertSev3, ideasByTask, draftFindings, nextFindingId, reportMd, heldoutKey, costFlags, wordOverlap, independence, pooledGaps, processFindings } from './round-report.mts';
import { methodFor } from './method.mts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const RENDER = fileURLToPath(new URL('./render.mts', import.meta.url));
export const RIDERS = 3;
/** Riders one panel agent answers as, per tuned and held-out batch (ADR 0029); 0 means separate riders. */
export const PANEL = 3;
/** Each panel rider's reading habit, in turn (repeats past five). */
export const PANEL_STYLES = ['skims', 'reads every word', 'is impatient', 'is new to the jargon', 'glances between efforts'];
export const PARTS = ['tuned', 'experts', 'heldout'];
/** One bank to ride in a round. slice: only some of its tasks; selection: which, when they were picked by what changed. */

/** The one-file rider prompt (blind-rider agent): read one batch, write one JSON file, say done. habit: a panel rider's reading habit to wear (the check rider). */
export const riderPrompt = (batch, answer, habit = null) => `Read the file ${batch} and do exactly what it says${habit ? `, as a rider who ${habit}` : ''}. Read no other file, run no other command, and don't search the web. Do not call any mcp__hearthbot__ tools. Write the JSON array your answer calls for to ${answer} using the Write tool, then make your final message only the word done.`;

const letter = (i) => String.fromCharCode(65 + i);

/**
 * The panel prompt (ADR 0029): one agent answers one batch as answers.length
 * riders in turn, each with its own reading habit, and writes one file per
 * rider. Measured (LESSONS, Dec 20): 172k tokens for three riders against
 * 500k for three agents, with equal scores and more varied answers.
 * @param batch the batch file
 * @param answers one answer file per rider, in rider order
 */
export function panelPrompt(batch: string, answers: string[]) {
  const n = answers.length;
  const who = answers.map((_, i) => `rider ${letter(i)} ${PANEL_STYLES[i % PANEL_STYLES.length]}`).join(', ');
  const to = answers.map((f, i) => `rider ${letter(i)} to ${f}`).join(', ');
  return `Read the file ${batch} and do what it says ${n} times, as ${n} different riders in turn: ${who}. Each rider answers every task on their own: vary the wording and the ease where a real person would, and never copy an earlier rider's answer. Read no other file, run no other command, and don't search the web. Do not call any mcp__hearthbot__ tools. With the Write tool, write each rider's JSON array as the file asks: ${to}. Then make your final message only the word done.`;
}

/** One part to render. selection: what --changed-since left of it. */
type Part = { part: string, bank: string, args: string[], riders: number, panel?: number, slice?: boolean, selection?: { since: string, changed: number, sample: string[], skipped: number } };

/**
 * What to render for each part: render.mts arguments, riders per batch and
 * panel size. Tuned and held-out ride as one panel agent per batch (panel
 * riders, ADR 0029) unless panel is 0, which means `riders` separate agents;
 * experts are always one separate agent per batch.
 * Held-out runs a slice on odd rounds and the full set on even ones
 * (slice.mts FULL_EVERY), unless --full or --slice says otherwise.
 * */
export function plan({ round, tuned, heldout = null, batch = DEFAULT_BATCH, riders = RIDERS, panel = PANEL, full = false, slice = false }: {round: number, tuned: string, heldout?: string|null, batch?: number, riders?: number, panel?: number, full?: boolean, slice?: boolean}): Part[] {
  const b = ['--batch', String(batch)];
  const blind = panel > 0 ? { riders: panel, panel } : { riders, panel: 0 };
  const parts: Part[] = [
    { part: 'tuned', bank: tuned, args: [...b, '--bank-personas', '--ask'], ...blind },
    { part: 'experts', bank: tuned, args: ['--mode', 'expert', '--ask', ...b], riders: 1, panel: 0 },
  ];
  if (heldout) {
    const sliced = slice || (!full && round % FULL_EVERY !== 0);
    parts.push({ part: 'heldout', bank: heldout, args: [...b, '--bank-personas', '--ask', ...(sliced ? ['--slice', String(SLICE_SIZE), '--round', String(round)] : [])], ...blind, slice: sliced });
  }
  return parts;
}

/**
 * Narrow tuned and held-out parts to changed tasks plus a fixed sample of
 * unchanged ones (--changed-since). Drops the held-out slice; experts stay.
 * @param changes changed.mts changedTasks()
 * @param n unchanged tasks sampled per bank
 */
export function narrow(parts: Part[], changes: {from: string, to?: string, banks: Array<{bank: string, changed: string[], unchanged: string[], total: number}>}, round: number, n: number = SAMPLE): Part[] {
  return parts.map((p) => {
    if (p.part === 'experts') return p;
    // a full held-out round (even round or --full) stays full: it is the honest bar (review of 167ad5e)
    if (p.part === 'heldout' && !p.slice) return p;
    const c = changes.banks.find((b) => b.bank === p.bank);
    if (!c) throw new Error(`--changed-since has no screen diff for ${p.bank}`);
    const picked = sample(c.unchanged, round, n, p.part);
    const ids = c.changed.concat(picked);
    const skipped = c.total - ids.length;
    const args = p.args.filter((a, i, all) => !['--slice', '--round'].includes(a) && !['--slice', '--round'].includes(all[i - 1]));
    return { ...p, args: [...args, '--ids', ids.join(',')], slice: skipped > 0, selection: { since: changes.from, changed: c.changed.length, sample: picked, skipped } };
  });
}

/** One agent of a round. answers: a panel's, one a rider; answer: a rider's who works alone. */
type Agent = {name: string, part: string, kind: string, batch: string, answers?: string[], answer?: string, prompt: string};

/**
 * spawn.json's agents for one rendered part: with a panel, one agent per
 * batch ({kind: 'panel', answers: [b<i>-p1-r1.json ...]}); without, riders
 * separate agents per batch ({kind: 'separate', answer}).
 * @param o batches: batch file names in order
 */
export function agentsFor({ round, part, dir, batches, riders, panel = 0 }: {round: number, part: string, dir: string, batches: string[], riders: number, panel?: number}): Agent[] {
  if (panel > 0) {
    return batches.map((file, i) => {
      const batch = join(dir, file);
      const answers = Array.from({ length: panel }, (_, r) => join(dir, `b${i + 1}-p1-r${r + 1}.json`));
      return { name: `r${round}-${part}-b${i + 1}-panel`, part, kind: 'panel', batch, answers, prompt: panelPrompt(batch, answers) };
    });
  }
  return batches.flatMap((file, i) => Array.from({ length: riders }, (_, r) => {
    const tag = `b${i + 1}${riders > 1 ? `-r${r + 1}` : ''}`;
    const batch = join(dir, file), answer = join(dir, `${tag}.json`);
    return { name: `r${round}-${part}-${tag}`, part, kind: 'separate', batch, answer, prompt: riderPrompt(batch, answer) };
  }));
}

/**
 * The round's one separate rider (the independence check, ADR 0029): the
 * one-file prompt on a panel batch picked by round number, so the checked
 * batch rotates, wearing one panel rider's reading habit (review ab0f8b9),
 * which turns over each time the batch comes round again, so it is compared
 * with that rider like for like and, pooled over rounds, with the panel
 * mean. `matched` is that rider's answer file. null when the round has no panel.
 * @param o panels: panel agents in spawn order
 */
export function checkRider({ round, panels }: {round: number, panels: Loose[]}) {
  if (!panels.length) return null;
  const p = panels[round % panels.length];
  const k = Math.floor(round / panels.length) % p.answers.length;
  const habit = PANEL_STYLES[k % PANEL_STYLES.length];
  const answer = p.answers[0].replace(/-p1-r1\.json$/, '-s1.json');
  return { name: p.name.replace(/-panel$/, '-sep'), part: p.part, kind: 'separate', check: true, panel: p.name, habit, matched: p.answers[k], batch: p.batch, answer, prompt: riderPrompt(p.batch, answer, habit) };
}

/** Every answer file an agent writes. */
export const answerFiles = (a) => a.answers ?? [a.answer];

/** Batch files in a rendered folder, in number order, and the task ids its prompt files name. */
export function rendered(dir) {
  const files = readdirSync(dir).filter((f) => f.endsWith('.md'));
  const batches = files.filter((f) => /^batch-\d+\.md$/.test(f)).sort((a, b) => Number(a.match(/\d+/)[0]) - Number(b.match(/\d+/)[0]));
  const ids = [...new Set(files.filter((f) => !batches.includes(f)).map((f) => f.replace(/\.md$/, '').split('--')[0]))].sort();
  return { batches, ids };
}

/** Per-agent token average from round-cost rows (measured, not projected), or null. */
export function perAgent(rows) {
  const real = rows.filter((r) => !r.projected && r.agents > 0 && r.agent_tokens > 0);
  const a = real.reduce((s, r) => s + r.agents, 0);
  return a ? Math.round(real.reduce((s, r) => s + r.agent_tokens, 0) / a) : null;
}

const jsonl = (file) => (existsSync(file) ? readFileSync(file, 'utf8').split('\n').filter((l) => l.trim()).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);
const gitHead = () => { try { return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { cwd: ROOT }).toString().trim(); } catch { return null; } };
const fmt = (n) => n.toLocaleString('en-US');

/**
 * Refuse an --out inside the repo unless git ignores it (review 8104a0e):
 * rendered prompts and held-out keys must never be committable.
 * @param out absolute path
 * @param root repo root
 * @param ignored is a repo path gitignored?
 */
export function checkOut(out: string, root: string = ROOT, ignored: (p: string) => boolean = gitIgnored) {
  const rel = relative(root, out);
  if (rel.startsWith('..') || isAbsolute(rel)) return out;
  if (!rel || !ignored(out)) throw new Error(`--out ${out} is inside the repo and not gitignored, so rendered prompts (and held-out keys) could be committed; use a folder outside the repo (for example under /tmp) or a gitignored one such as tools/ux-eval/out/`);
  return out;
}
const gitIgnored = (p) => { try { execFileSync('git', ['check-ignore', '-q', '--no-index', p], { cwd: ROOT, stdio: 'ignore' }); return true; } catch { return false; } };

/** prep: render every part and write spawn.json. Returns the spawn object. */
export function prep(o, io: { changes?: typeof changedTasks } = {}) {
  const round = Number(o.round);
  if (!Number.isInteger(round)) throw new Error('prep needs --round <integer>');
  if (!o.out) throw new Error('prep needs --out <dir>');
  const out = checkOut(resolve(o.out));
  const panel = o.panel == null ? PANEL : Number(o.panel);
  if (!Number.isInteger(panel) || panel < 0) throw new Error('--panel N: riders per panel agent (0: separate riders)');
  let parts = plan({ round, tuned: resolve(o.bank ?? DEFAULT_BANK), heldout: o.heldout ? resolve(o.heldout) : null, batch: Number(o.batch) || DEFAULT_BATCH, riders: Number(o.riders) || RIDERS, panel, full: !!o.full, slice: !!o.slice });
  const since = typeof o['changed-since'] === 'string' ? o['changed-since'] : null;
  const changes = since ? (io.changes ?? changedTasks)({ from: since, to: 'HEAD', banks: [...new Set(parts.map((p) => p.bank))] }) : null;
  if (changes) parts = narrow(parts, changes, round);
  // a slice is a drift check against a full round of the same bank: a bank never run in full runs in full first (review 8104a0e)
  const recorded = jsonl(resolve(typeof o['rounds-file'] === 'string' ? o['rounds-file'] : join(ROOT, 'metrics/rounds.jsonl')));
  for (const p of parts.filter((x) => x.slice)) {
    const key = bankOf(loadBank(p.bank).tasks[0]?.id);
    if (!ranFull(key, recorded)) throw new Error(`${key} has never run in full (metrics/rounds.jsonl), so a slice of it would have nothing to stand beside; run this round with --full first`);
  }
  for (const p of PARTS) {
    const dir = join(out, p);
    const answers = existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.json')) : [];
    if (answers.length && !o.force) throw new Error(`${dir} already holds replies (${answers.slice(0, 3).join(', ')}…); pick a new --out or pass --force`);
  }
  const agents = [], meta = [], log = [];
  for (const p of parts) {
    const dir = join(out, p.part);
    if (existsSync(dir)) for (const f of readdirSync(dir).filter((x) => x.endsWith('.md') || x.endsWith('.json'))) rmSync(join(dir, f));
    mkdirSync(dir, { recursive: true });
    log.push(`${p.part}: ${execFileSync(process.execPath, [RENDER, '--bank', p.bank, '--out', dir, ...p.args], { cwd: ROOT }).toString().trim().replace(/\n/g, ' ')}`);
    const { batches, ids } = rendered(dir);
    const a = agentsFor({ round, part: p.part, dir, batches, riders: p.riders, panel: p.panel });
    agents.push(...a);
    meta.push({ part: p.part, bank: p.bank, bank_size: loadBank(p.bank).tasks.length, dir, ...(p.slice ? { slice: true } : {}), ...(p.selection ? { selection: p.selection } : {}), tasks: ids, batches: batches.length, panel: p.panel, riders: a.reduce((s, x) => s + answerFiles(x).length, 0), agents: a.length });
  }
  const check = checkRider({ round, panels: agents.filter((a) => a.kind === 'panel') });
  if (check) {
    agents.push(check);
    const m = meta.find((x) => x.part === check.part);
    m.riders += 1; m.agents += 1;
  }
  const avg = perAgent(jsonl(join(ROOT, 'metrics/round-cost.jsonl')));
  const spawn = { round, created: new Date().toISOString(), commit: gitHead(), out, ...(changes ? { changed_since: { from: changes.from, to: changes.to, unseen: changes.unseen ?? [] } } : {}), ...(check ? { check: { name: check.name, part: check.part, panel: check.panel } } : {}), parts: meta, estimate: avg ? { agents: agents.length, tokens_per_agent: avg, tokens: agents.length * avg } : null, agents };
  writeFileSync(join(out, 'spawn.json'), `${JSON.stringify(spawn, null, 2)}\n`);
  return { spawn, log };
}

/** "changed 2, sample 3, skipped 25 since abc1234". */
export const selectionText = (s) => `changed ${s.changed}, sample ${s.sample.length}, skipped ${s.skipped} since ${s.since}`;

/** Read a reply file, or null when it isn't there. */
const readOr = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : null);

/** "N" or "tuned=N,heldout=N,experts=N" to a number or a per-part map. */
export function parseTokens(s) {
  if (/^\d+$/.test(String(s))) return Number(s);
  const m = Object.fromEntries(String(s).split(',').map((kv) => kv.split('=')).map(([k, v]) => [k.trim(), Number(v)]));
  if (!Object.keys(m).length || Object.entries(m).some(([k, v]) => !PARTS.includes(k) || !Number.isInteger(v) || v < 1)) throw new Error('--tokens N (round total) or tuned=N,heldout=N,experts=N');
  return m;
}

/**
 * What this round knows about its banks, for the rounds fold (rounds.mts
 * --explicit): each blind part's bank key, recorded size and whether it was
 * a slice, so no reader has to guess (review 8104a0e).
 * */
export function explicitBanks({ date, commit, blind, independence = null }): Record<string, {size?: number, slice: boolean, date: string, commit: string}> {
  const out: Loose = {};
  for (const p of blind) {
    const key = bankOf(p.rows[0]?.task);
    out[key] = { ...(p.bank_size ? { size: p.bank_size } : {}), slice: !!p.slice, date, commit, ...(Number.isInteger(p.agents) ? { agents: p.agents } : {}), ...(p.panel ? { panel: p.panel } : {}), ...(independence && independence.part === p.part ? { independence: (({ part, ...rest }) => rest)(independence) } : {}) };
  }
  return out;
}

/**
 * Append a graded round to the scores CSV, fold rounds, and log its cost.
 * Paths and the fold are injectable so tests never touch the repo's ledgers.
 * Panel riders' rows go in as method blind-panel, every other rider's as
 * blind (methodFor, by rider tag; review ab0f8b9); the fold learns each
 * part's agents and panel size and the round's independence record.
 * @returns what it did, one line each
 */
export function logRound({ date, commit, round, blind, cost, tokens = null, independence = null }: {date: string, commit: string, round: number|string, blind: Array<{part: string, rows: Loose[], agents?: number, panel?: number, slice?: boolean, bank_size?: number}>, cost: Array<{part: string, agents: number, key?: string, slice?: boolean}>, tokens?: number|Loose|null, independence?: Loose|null}, io: {csv?: string, costFile?: string, fold?: (e?: object) => string} = {}): string[] {
  const csv = io.csv ?? join(ROOT, 'docs/ux-scores.csv');
  const costFile = io.costFile ?? join(ROOT, 'metrics/round-cost.jsonl');
  const fold = io.fold ?? ((ex) => execFileSync(process.execPath, [join(ROOT, 'tools/metrics/rounds.mts'), '--explicit', JSON.stringify(ex)], { cwd: ROOT, stdio: ['ignore', 'pipe', 'pipe'] }).toString() || 'rounds.jsonl folded');
  const ids = new Set(blind.flatMap((p) => p.rows.map((r) => r.task)));
  const have = existsSync(csv) ? readFileSync(csv, 'utf8').split('\n').filter((l) => l.startsWith(`${date},${commit},`) && ids.has(l.split(',')[2])) : [];
  if (have.length) throw new Error(`docs/ux-scores.csv already has ${have.length} rows for ${date} at ${commit}; not logging twice`);
  if (!existsSync(csv)) writeFileSync(csv, `${CSV_HEADER}\n`);
  const lines = blind.flatMap((p) => p.rows.map((r) => csvLines([r], date, commit, methodFor(r.rider))[0]));
  appendFileSync(csv, `${lines.join('\n')}\n`);
  const did = [`Logged ${lines.length} rows to docs/ux-scores.csv`, String(fold(explicitBanks({ date, commit, blind, independence })) ?? '').trim()];
  if (tokens != null) {
    const rows = costFlags({ date, commit, parts: cost, tokens, round }).map((f) => costRow(f));
    appendFileSync(costFile, rows.map((r) => JSON.stringify(r)).join('\n') + '\n');
    did.push(...rows.map((r) => `round-cost: ${r.round} ${r.part} ${r.agents} agents, ${fmt(r.agent_tokens)} tokens`));
  }
  return did;
}

/** report: join, grade, write report.md and findings-draft.jsonl; with --log, log. */
export function report(o, io: { csv?: string, costFile?: string, findings?: string, fold?: (e?: object) => string } = {}) {
  if (!o.out) throw new Error('report needs --out <dir> (the folder prep wrote spawn.json to)');
  const out = resolve(o.out);
  const spawn = JSON.parse(readFileSync(join(out, 'spawn.json'), 'utf8'));
  const commit = typeof o.commit === 'string' ? o.commit : spawn.commit;
  if (!commit) throw new Error('report needs --commit <sha> (the commit the riders saw)');
  const date = typeof o.date === 'string' ? o.date : new Date().toISOString().slice(0, 10);
  const blind = [], cost = [];
  let expertAnswers = [], expertMissing = [], expertBroken = [];
  for (const meta of spawn.parts) {
    const agents = spawn.agents.filter((a) => a.part === meta.part);
    const joined = joinReplies(agents.flatMap(answerFiles).map((f) => ({ rider: basename(f, '.json'), text: readOr(f) })));
    writeFileSync(join(meta.dir, 'all.json'), `${JSON.stringify(joined.answers, null, 2)}\n`);
    const key = meta.part === 'heldout' ? heldoutKey(meta.tasks) : null;
    cost.push({ part: meta.part, agents: agents.length, ...(meta.panel ? { panel: meta.panel } : {}), ...(key ? { key } : {}), ...(meta.slice ? { slice: true } : {}), ...(meta.selection ? { selection: meta.selection } : {}) });
    if (meta.part === 'experts') { expertAnswers = joined.answers; expertMissing = joined.missing; expertBroken = joined.broken; continue; }
    // grade only tasks someone answered (as score.mts does): a missing reply is a gap to rerun, not a rider's miss
    const answered = new Set(joined.answers.map((a) => a.id));
    const tasks = loadBank(meta.bank).tasks.filter((t) => meta.tasks.includes(t.id) && answered.has(t.id));
    const unanswered = meta.tasks.filter((id) => !answered.has(id));
    blind.push({ part: meta.part, bank: meta.bank, ...(meta.bank_size ? { bank_size: meta.bank_size } : {}), slice: !!meta.slice, agents: agents.length, panel: meta.panel || 0, graded: gradePart(tasks, joined.answers), answers: joined.answers, missing: [...joined.missing, ...unanswered.map((id) => `no answer for ${id}`)], broken: joined.broken, riders: agents.flatMap(answerFiles).length });
  }
  const hard = hardTasks(blind.map((p) => ({ part: p.part, rows: p.graded.rows })));
  const expert = expertSev3(expertAnswers, hard);
  const ideas = ideasByTask([...blind.flatMap((p) => p.graded.rows.map((r) => ({ id: r.task, rider: `${p.part}/${r.rider}`, idea: r.idea }))), ...expertAnswers.map((a) => ({ ...a, rider: `experts/${a.rider}` }))]);
  const findings = io.findings ?? join(ROOT, 'metrics/findings.jsonl');
  const appFindings = draftFindings({ expert, hard, round: spawn.round, commit, at: date, firstId: nextFindingId(jsonl(findings)) });
  const history = jsonl(resolve(typeof o['rounds-file'] === 'string' ? o['rounds-file'] : join(ROOT, 'metrics/rounds.jsonl'))).filter((r) => !(r.date === date && r.commit === commit));
  const ind = independenceOf(spawn, blind, history);
  const drafts = [...appFindings, ...processFindings({ flags: ind.flags, round: spawn.round, commit, at: date, firstId: nextFindingId([...jsonl(findings), ...appFindings]) })];
  writeFileSync(join(out, 'report.md'), reportMd({ round: spawn.round, commit, parts: blind, expert, expertMissing, ideas, drafts, independence: ind }));
  writeFileSync(join(out, 'findings-draft.jsonl'), drafts.map((d) => JSON.stringify(d)).join('\n') + (drafts.length ? '\n' : ''));
  const lines = blind.map((p) => `${p.part}${p.slice ? ' (slice)' : ''}: ${reportHeadline(p)}`);
  if (ind.panels.length || ind.check) lines.push(`independence: ${ind.flags.length} flag${ind.flags.length === 1 ? '' : 's'}${ind.check?.missing ? ' (separate rider reply missing)' : ''}${ind.flags.length ? `: ${ind.flags.join('; ')}` : ''}`);
  lines.push(`experts: ${expertAnswers.length} answers, ${expert.length} friction groups at severity 3+ (${expert.filter((g) => g.corroborated.length).length} corroborated)`);
  const gaps = [...blind.flatMap((p) => [...p.missing, ...p.broken.map((b) => b.rider)].map((m) => `${p.part}/${m}`)), ...[...expertMissing, ...expertBroken.map((b) => b.rider)].map((m) => `experts/${m}`)];
  if (gaps.length) lines.push(`missing or unreadable replies: ${gaps.join(', ')}`);
  lines.push(`Wrote ${join(out, 'report.md')} and findings-draft.jsonl (${drafts.length} rows: ${drafts.filter((d) => d.status === 'open').length} open, ${drafts.filter((d) => d.status === 'candidate').length} candidate); review before appending`);
  if (!o.log) { lines.push('Dry run: nothing logged (pass --log to append scores, fold rounds and, with --tokens, log cost)'); return lines; }
  if (gaps.length && !o.partial) throw new Error(`not logging a partial round (${gaps.join(', ')}); rerun those riders or pass --partial`);
  // an open independence flag means the panel's numbers may not stand alone (review ab0f8b9): fix it, or log with a stated reason
  const accepted = typeof o['accept-flags'] === 'string' && o['accept-flags'].trim() ? o['accept-flags'].trim() : null;
  if (ind.flags.length && !accepted) throw new Error(`not logging with ${ind.flags.length} open independence flag${ind.flags.length === 1 ? '' : 's'} (${ind.flags.join('; ')}); rerun the batch with --panel 0, or pass --accept-flags "<reason>"`);
  if (ind.flags.length) lines.push(`accepted ${ind.flags.length} open independence flag${ind.flags.length === 1 ? '' : 's'}: ${accepted}`);
  const c = ind.check && !ind.check.missing ? ind.check : null;
  const record = c ? { part: c.part, round: spawn.round, ...(c.matched ? { matched: c.matched } : {}), ...(spawn.agents.find((a) => a.check)?.habit ? { habit: spawn.agents.find((a) => a.check).habit } : {}), agreement: c.agreement, gaps: c.gaps, flags: ind.flags, ...(accepted && ind.flags.length ? { accepted } : {}) } : null;
  return [...lines, ...logRound({ date, commit, round: spawn.round, blind: blind.map((p) => ({ part: p.part, rows: p.graded.rows, slice: p.slice, agents: p.agents, panel: p.panel, ...(p.bank_size ? { bank_size: p.bank_size } : {}) })), cost, tokens: o.tokens != null && o.tokens !== true ? parseTokens(o.tokens) : null, independence: record }, io)];
}

/**
 * The round's independence check from its graded blind parts: each panel's
 * word overlap, and the separate rider against the panel it shares a batch
 * with (riders are tagged by answer file: b<i>-p1-r<k> and b<i>-s1), its
 * habit's panel rider as `matched`; gaps pool with `history` (rounds.jsonl
 * rows) and a pooled flag joins the round's flags.
 */
export function independenceOf(spawn, blind, history = []) {
  const tag = (f) => basename(f, '.json');
  const panels = spawn.agents.filter((a) => a.kind === 'panel').map((a) => {
    const tags = new Set(a.answers.map(tag));
    const answers = blind.find((p) => p.part === a.part)?.answers ?? [];
    return { name: a.name, part: a.part, overlap: wordOverlap(answers.filter((x) => tags.has(x.rider))) };
  });
  const sep = spawn.agents.find((a) => a.check);
  const pa = sep && spawn.agents.find((a) => a.name === sep.panel);
  const rows = (sep && blind.find((p) => p.part === sep.part)?.graded.rows) ?? [];
  const check = sep && pa ? { name: sep.name, part: sep.part, panel: pa.name, matched: sep.matched ? tag(sep.matched) : null, panelRows: rows.filter((r) => pa.answers.map(tag).includes(r.rider)), sepRows: rows.filter((r) => r.rider === tag(sep.answer)) } : null;
  const ind = independence({ panels, check });
  if (!ind.check || ind.check.missing) return ind;
  const pooled = pooledGaps(history, ind.check.gaps);
  return { ...ind, pooled, flags: [...ind.flags, ...pooled.flags] };
}

const reportHeadline = (p) => {
  const k = p.graded.rows.filter((r) => r.pass).length;
  return `${p.graded.successPct}% (${k}/${p.graded.rows.length}), ease ${p.graded.ease ?? '-'}`;
};

/** --flag value pairs; a flag with no value is true. */
export function flags(argv) {
  const f: Loose = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) f[argv[i].slice(2)] = argv[i + 1] != null && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  return f;
}

function main(argv) {
  const [cmd, ...rest] = argv;
  const f = flags(rest);
  if (cmd === 'prep') {
    const { spawn, log } = prep(f);
    for (const l of log) console.log(l);
    const by = spawn.parts.map((p) => `${p.part} ${p.agents}${p.selection ? ` (${selectionText(p.selection)})` : p.slice ? ' (slice)' : ''}`).join(', ');
    if (spawn.changed_since?.unseen.length) console.log(`Warning: ${spawn.changed_since.from}..${spawn.changed_since.to} changed site files the screen render can't show, so riders can't see them either: ${spawn.changed_since.unseen.join(', ')}`);
    const kinds = ['panel', 'separate'].map((k) => `${spawn.agents.filter((a) => a.kind === k).length} ${k}`).join(', ');
    console.log(`${spawn.agents.length} rider agents (${by}; ${kinds}); spawn list: ${join(spawn.out, 'spawn.json')}`);
    console.log(spawn.estimate ? `Estimated cost: ${spawn.agents.length} agents x ~${fmt(spawn.estimate.tokens_per_agent)} tokens each (metrics/round-cost.jsonl average) = ~${fmt(spawn.estimate.tokens)} tokens` : 'Estimated cost: no measured rows in metrics/round-cost.jsonl yet');
    console.log(`Next: spawn one blind-rider per spawn.json entry with its prompt (a panel entry writes every file in its answers), then node tools/ux-eval/round.mts report --out ${spawn.out} --commit ${spawn.commit ?? '<sha>'}`);
    return;
  }
  if (cmd === 'report') { for (const l of report(f)) console.log(l); return; }
  console.error('usage: node tools/ux-eval/round.mts prep --round N --out <dir> [--heldout <bank.json>] [--full|--slice]\n       node tools/ux-eval/round.mts report --out <dir> [--commit sha] [--log [--tokens N]] [--partial] [--accept-flags "<reason>"]');
  process.exitCode = 2;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
