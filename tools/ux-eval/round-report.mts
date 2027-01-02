/**
 * The pure half of a blind round's close (tools/ux-eval/round.mts report):
 * join rider replies, grade them with score.mts, rank tasks by ease, list
 * misses, check each expert severity 3+ against what blind riders found
 * hard, group riders' ideas, and draft candidate finding rows. No file or
 * process access here, so tests feed it synthetic answers.
 *
 * Grading is score.mts's (grade, scoreRound, headline, byPersona); friction
 * grouping is friction.mts's (aggregate); intervals are stats.mts's. Nothing
 * is re-implemented, so a round read here and one read by hand agree.
 */
import { scoreRound, headline, byPersona, type Answer, type Row } from './score.mts';
import { aggregate } from './friction.mts';
import { heldoutOf } from '../metrics/rounds.mts';
import { binomTail, pooledMean } from './stats.mts';

/** Ease at or under this counts as "hard" for corroboration (owner's bar is 6; 4 is the scale's middle). */
export const HARD_EASE = 4;

/**
 * A rider's reply as an answer array. Riders sometimes wrap the JSON in a
 * code fence or a sentence; take the outermost [...] and parse that.
 * @returns throws when no JSON array can be read
 */
export function parseAnswers(text: string): Answer[] {
  const s = String(text ?? '');
  const a = s.indexOf('['), b = s.lastIndexOf(']');
  if (a < 0 || b < a) throw new Error('no JSON array in the reply');
  const v = JSON.parse(s.slice(a, b + 1));
  if (!Array.isArray(v)) throw new Error('reply is not a JSON array');
  return v.filter((x) => x && typeof x === 'object' && x.id);
}

/**
 * Join one part's replies into one answer list, each tagged with its rider
 * (the reply file's name without .json, e.g. b1-r2), which score.mts and
 * friction.mts ignore.
 * @param replies text null: the file is missing
 * */
export function joinReplies(replies: Array<{rider: string, text: string|null}>): {answers: Answer[], missing: string[], broken: Array<{rider: string, error: string}>} {
  const answers = [], missing = [], broken = [];
  for (const { rider, text } of replies) {
    if (text == null) { missing.push(rider); continue; }
    try { for (const a of parseAnswers(text)) answers.push({ ...a, rider }); } catch (e) { broken.push({ rider, error: e.message }); }
  }
  return { answers, missing, broken };
}

/**
 * Grade one part: score.mts's round plus each row's rider, aligned the way
 * scoreRound orders rows (tasks in bank order, answers in reply order).
 * @param tasks the bank's tasks that were rendered for this part
 * @param answers joinReplies' answers
 */
export function gradePart(tasks: Loose[], answers: Answer[]) {
  const r = scoreRound(tasks, answers);
  const byId = new Map();
  for (const a of answers) byId.set(a.id, [...(byId.get(a.id) ?? []), a]);
  const aligned = tasks.flatMap((t) => byId.get(t.id) ?? [undefined]);
  r.rows.forEach((row, i) => { row.rider = aligned[i]?.rider ?? null; row.idea = aligned[i]?.idea ?? ''; });
  return r;
}

/**
 * Per task: riders, passes, mean and lowest ease; lowest mean ease first
 * (fails break ties), so the hardest task leads.
 * @param rows gradePart rows
 */
export function taskTable(rows: Loose[]) {
  const m = new Map();
  for (const r of rows) m.set(r.task, [...(m.get(r.task) ?? []), r]);
  return [...m].map(([task, rs]) => {
    const e = rs.map((r) => r.ease).filter((x) => x != null);
    return { task, n: rs.length, pass: rs.filter((r) => r.pass).length, ease: e.length ? Math.round((e.reduce((a, b) => a + b, 0) / e.length) * 10) / 10 : null, minEase: e.length ? Math.min(...e) : null, hard: rs.filter((r) => !r.pass || (r.ease != null && r.ease <= HARD_EASE)).length };
  }).sort((a, b) => (a.ease ?? 0) - (b.ease ?? 0) || (a.pass / a.n) - (b.pass / b.n) || a.task.localeCompare(b.task));
}

/** Short quote of an answer for a report line. */
export const quote = (s, n = 140) => { const t = String(s ?? '').replace(/\s+/g, ' ').trim(); return t.length > n ? `${t.slice(0, n - 1)}…` : t; };

/**
 * Every failed answer with what its key wanted: the first pattern of each
 * must group it missed (as score.mts prints them) and any forbidden phrase.
 * @param rows gradePart rows
 */
export function misses(rows: Loose[]) {
  return rows.filter((r) => !r.pass).map((r) => ({ task: r.task, rider: r.rider, persona: r.persona, ease: r.ease, missing: r.missing.map((g) => g[0]), forbidden: r.forbidden, answer: quote(r.answer) || '(no answer)' }));
}

/**
 * Which tasks blind riders found hard: any fail, or an ease at or under
 * HARD_EASE, across every blind part (tuned and held-out).
 * */
export function hardTasks(parts: Array<{part: string, rows: Loose[]}>): Map<string, {n: number, fails: number, low: number, ease: number|null, part: string}> {
  const m = new Map();
  for (const { part, rows } of parts) {
    for (const t of taskTable(rows)) {
      const rs = rows.filter((r) => r.task === t.task);
      const low = rs.filter((r) => r.pass && r.ease != null && r.ease <= HARD_EASE).length;
      if (t.n - t.pass || low) m.set(t.task, { n: t.n, fails: t.n - t.pass, low, ease: t.ease, part });
    }
  }
  return m;
}

/** "blind 1/3 fail, ease 2.3" for a hard task, or null. */
const hardText = (h) => (h ? `blind ${[h.fails ? `${h.fails}/${h.n} fail` : '', h.low ? `${h.low}/${h.n} passed at ease ≤${HARD_EASE}` : ''].filter(Boolean).join(', ')}, mean ease ${h.ease ?? '-'}` : null);

/**
 * Expert friction at severity 3+, grouped by friction.mts, each with how
 * many expert riders named it and whether blind riders found any of its
 * tasks hard (corroboration).
 * @param expertAnswers joinReplies' answers for the expert part
 * @param hard hardTasks()
 */
export function expertSev3(expertAnswers: Pick<Answer, 'id'|'persona'|'rider'|'friction'>[], hard: Map<any, any>) {
  return aggregate(expertAnswers).filter((g) => g.maxSeverity >= 3).map((g) => {
    const riders = new Set(expertAnswers.filter((a) => g.tasks.includes(a.id) && (a.friction ?? []).some((f) => Number(f.severity) >= 3)).map((a) => a.rider));
    const corroborated = g.tasks.filter((t) => hard.has(t)).map((t) => `${t}: ${hardText(hard.get(t))}`);
    return { ...g, riders: riders.size, corroborated };
  });
}

/** Riders' open-question ideas, grouped by task (empty ones dropped). */
export function ideasByTask(answers: Loose[]) {
  const m = new Map();
  for (const a of answers) {
    const idea = quote(a.idea, 200);
    if (idea) m.set(a.id, [...(m.get(a.id) ?? []), { rider: a.rider, persona: a.persona ?? null, idea }]);
  }
  return new Map([...m].sort((x, y) => x[0].localeCompare(y[0])));
}

/**
 * ADR 0015's severity rule as a function: open when two or more riders
 * found it (for blind riders, fails only: a pass at low ease is no second
 * rider), it is a held-out blind miss, or it is severity 4; otherwise a
 * candidate. Blind riders finding the task hard corroborates an expert's
 * single severity 3 but does not confirm it (only a second rider of the same
 * kind or a reviewer does, ADR 0015; review 8104a0e): the draft stays a
 * candidate and its evidence notes the corroboration.
 */
export function draftStatus({ riders = 0, heldoutMiss = false, severity = null }) {
  return riders >= 2 || heldoutMiss || severity === 4 ? 'open' : 'candidate';
}

/** Next free F-n id after the ledger's highest. @param rows findings.jsonl rows */
export function nextFindingId(rows: Loose[]) {
  const n = rows.map((r) => Number((String(r.id).match(/^F-(\d+)$/) || [])[1]) || 0);
  return Math.max(0, ...n) + 1;
}

/**
 * Candidate finding rows for the session to review (never appended by the
 * tool): one per expert severity 3+ group, and one per blind-hard task that
 * no expert row already covers. Blind rows carry severity null: judging it
 * (frequency x impact x persistence) is the reviewer's call.
 * */
export function draftFindings({ expert, hard, round, commit, at, firstId }: {expert: ReturnType<typeof expertSev3>, hard: Map<any, any>, round: number|string, commit: string, at: string, firstId: number}) {
  let id = firstId;
  const rows = [];
  const covered = new Set();
  for (const g of expert) {
    g.tasks.forEach((t) => covered.add(t));
    const heuristic = g.heuristic.split(' ')[0];
    rows.push({ id: `F-${id++}`, at, task: g.tasks[0] ?? null, where: g.where, severity: g.maxSeverity, heuristic: heuristic === 'H?' ? null : heuristic, stream: null, source: 'expert', sha: commit, status: draftStatus({ riders: g.riders, severity: g.maxSeverity }), ...(g.corroborated.length ? { corroboration: g.corroborated.join('; ') } : {}), evidence: `round ${round}: ${g.riders} expert rider(s) sev ${g.maxSeverity} on ${g.tasks.join(' ')}${g.corroborated.length ? `; corroborated, ${g.corroborated.join('; ')}` : '; not corroborated by blind riders'}`, note: quote(g.notes[0] ?? '', 200), draft: true });
  }
  for (const [task, h] of hard) {
    if (covered.has(task)) continue;
    const heldout = h.part === 'heldout';
    const riders = h.fails; // only fails count as riders who found it; low-ease passes are in the evidence
    rows.push({ id: `F-${id++}`, at, task, where: null, severity: null, heuristic: null, stream: null, source: heldout ? 'heldout' : 'blind', sha: commit, status: draftStatus({ riders, heldoutMiss: heldout && h.fails > 0 }), evidence: `round ${round}: ${hardText(h)}`, note: 'write where (what the rider meets) and judge severity from the misses before appending', draft: true });
  }
  return rows;
}

const cell = (s) => String(s ?? '').replace(/\|/g, '/').replace(/\s+/g, ' ');

/**
 * The round report in Markdown.
 * @param o independence: independence()'s result
 */
export function reportMd({ round, commit, parts, expert, expertMissing = [], ideas, drafts, independence: ind = null }: {round: any, commit: string, parts: Array<{part: string, bank: string, slice?: boolean, graded: ReturnType<typeof gradePart>, missing: string[], broken: Loose[], riders: number}>, expert: Loose[], expertMissing?: string[], ideas: Map<any, any>, drafts: Loose[], independence?: Loose|null}) {
  const out = [`# Round ${round} at ${commit}`, ''];
  out.push('## Banks', '', '| bank | riders | answers | result |', '|---|---|---|---|');
  for (const p of parts) out.push(`| ${p.part}${p.slice ? ' (slice: a drift check, not the full set)' : ''} | ${p.riders} | ${p.graded.rows.length} | ${headline(p.graded)} |`);
  const gaps = [...parts.flatMap((p) => p.missing.map((m) => `${p.part}/${m}`)), ...expertMissing.map((m) => `experts/${m}`)];
  const broken = parts.flatMap((p) => p.broken.map((b) => `${p.part}/${b.rider} (${b.error})`));
  if (gaps.length) out.push('', `Missing replies: ${gaps.join(', ')}`);
  if (broken.length) out.push('', `Unreadable replies: ${broken.join(', ')}`);
  for (const p of parts) {
    const who = byPersona(p.graded.rows);
    if (who.length > 1) out.push('', `${p.part} by persona: ${who.map((w) => `${w.persona} ${w.successPct}% ease ${w.ease ?? '-'} (${w.n})`).join(' · ')}`);
  }
  for (const p of parts) {
    out.push('', `## ${p.part}: per-task ease, lowest first`, '', '| task | riders | pass | ease | lowest |', '|---|---|---|---|---|');
    for (const t of taskTable(p.graded.rows)) out.push(`| ${t.task} | ${t.n} | ${t.pass}/${t.n} | ${t.ease ?? '-'} | ${t.minEase ?? '-'} |`);
  }
  out.push('', '## Misses (read the answers, not just the %)', '');
  const all = parts.flatMap((p) => misses(p.graded.rows).map((m) => ({ ...m, part: p.part })));
  if (!all.length) out.push('None.');
  for (const m of all) out.push(`- ${m.part} ${m.task} (${m.rider ?? '?'}${m.persona ? `, ${m.persona}` : ''}) ease ${m.ease ?? '-'}${m.missing.length ? ` · missing ${m.missing.join(' / ')}` : ''}${m.forbidden.length ? ` · said ${m.forbidden.join(' / ')}` : ''}: "${m.answer}"`);
  out.push('', `## Expert friction at severity 3+ (bar: none open)`, '');
  if (!expert.length) out.push('None.');
  for (const g of expert) out.push(`- sev ${g.maxSeverity} ${cell(g.heuristic)} · ${cell(g.where)} · ${g.tasks.join(' ')} · ${g.riders} expert rider(s) · ${g.corroborated.length ? `corroborated: ${g.corroborated.join('; ')}` : 'not corroborated'}${g.notes[0] ? `\n    "${quote(g.notes[0])}"` : ''}`);
  out.push('', '## Riders\' ideas by task', '');
  if (!ideas.size) out.push('None.');
  for (const [task, list] of ideas) out.push(`- ${task}: ${list.map((i) => `"${i.idea}" (${i.rider}${i.persona ? `, ${i.persona}` : ''})`).join('; ')}`);
  out.push(...independenceMd(ind));
  out.push('', '## Draft findings', '', `${drafts.length} rows in findings-draft.jsonl (${drafts.filter((d) => d.status === 'open').length} open, ${drafts.filter((d) => d.status === 'candidate').length} candidate). Review each: merge with an existing F row if it repeats one, fill stream and where in generic words (public repo, ADR 0003), judge blind rows' severity, drop the draft field, renumber if the ledger moved since this report, then append to metrics/findings.jsonl. Nothing was appended.`);
  return `${out.join('\n')}\n`;
}

/** rounds.jsonl bank suffix for a held-out part's task ids, folded by rounds.mts's own heldoutOf (hv3-* to heldout-v3, ho-* to heldout). */
export function heldoutKey(ids) {
  return ids.map(heldoutOf).find(Boolean) || 'heldout';
}

/**
 * round-cost.jsonl flags per part, for round-cost.mts's costRow. tokens: a
 * round total (split by agents) or {tuned, heldout, experts}.
 * A part narrowed by --changed-since notes its counts (changed, sample, skipped);
 * a panel part notes its panel size, so panel rounds stay marked (ADR 0029).
 * */
export function costFlags({ date, commit, parts, tokens, round }: {date: string, commit: string, parts: Array<{part: string, agents: number, panel?: number, key?: string, slice?: boolean, selection?: {since: string, changed: number, sample: string[], skipped: number}}>, tokens: number|Record<string, number>, round: any}) {
  const total = parts.reduce((s, p) => s + p.agents, 0);
  return parts.filter((p) => p.agents > 0).map((p) => {
    const t = typeof tokens === 'number' ? Math.round((tokens * p.agents) / total) : tokens[p.part];
    const key = p.part === 'tuned' ? `${date}|${commit}|blind` : p.part === 'experts' ? `${date}|${commit}|blind|experts` : `${date}|${commit}|blind|${p.key}`;
    return { round: key, part: p.part, agents: String(p.agents), tokens: String(t), ...(p.slice ? { slice: true } : {}), note: `round ${round}, logged by round.mts report${typeof tokens === 'number' ? '; round total split by agents' : ''}${p.selection ? `; changed-since ${p.selection.since}: changed ${p.selection.changed}, sample ${p.selection.sample.length}, skipped ${p.selection.skipped}` : ''}${p.panel ? `; panel riders, ${p.panel} per agent (ADR 0029)` : ''}` };
  });
}

/** Independence check lines (ADR 0029): a panel this alike is clone thinking; a gap this wide says the panel drifted from a separate rider. */
/**
 * The independence check (ADR 0029 as amended after review ab0f8b9). Word
 * overlap is shown, never flagged: separate riders already overlap about
 * 0.75 and a panel is told to vary its wording, so overlap can't see shared
 * judgment. What can: the separate rider's pass/fail against the panel
 * majority on the same tasks (flagged when chance at that sample size
 * rarely gives as many disagreements, ALPHA), and its success and ease gaps
 * against the panel rider whose reading habit it wears and against the panel
 * mean, pooled across rounds and flagged only when the pooled 95% interval
 * excludes zero with at least POOL_MIN tasks (one round's gap on ~15 tasks
 * is noise: 15 points is about 1.7 standard errors).
 */
export const CLONE_OVERLAP = 0.7, ALPHA = 0.05, POOL_MIN = 10;


const r1 = (x) => Math.round(x * 10) / 10, r2 = (x) => Math.round(x * 100) / 100;
const wordSet = (s) => new Set(String(s ?? '').toLowerCase().match(/[a-z0-9']+/g) ?? []);
const jaccard = (a, b) => { const A = wordSet(a), B = wordSet(b); if (!A.size && !B.size) return 1; let n = 0; for (const w of A) if (B.has(w)) n++; return n / (A.size + B.size - n); };

/**
 * Word overlap within a panel: per task, the mean Jaccard overlap of word
 * sets over every pair of riders; then the mean over tasks. null when no
 * task has two riders. (LESSONS, Dec 20: one agent's panel 0.42, separate
 * riders 0.75.)
 * @param answers one panel's answers, each with id, answer, rider
 */
export function wordOverlap(answers: Loose[]) {
  const byTask = new Map();
  for (const a of answers) byTask.set(a.id, [...(byTask.get(a.id) ?? []), a.answer]);
  const per = [...byTask.values()].filter((xs) => xs.length > 1).map((xs) => {
    const pairs = xs.flatMap((x, i) => xs.slice(i + 1).map((y) => jaccard(x, y)));
    return pairs.reduce((s, v) => s + v, 0) / pairs.length;
  });
  return per.length ? r2(per.reduce((s, v) => s + v, 0) / per.length) : null;
}

/** Success % and mean ease of graded rows. */
const sum = (rows) => {
  const e = rows.map((r) => r.ease).filter((x) => x != null);
  return { n: rows.length, pass: rows.filter((r) => r.pass).length, successPct: rows.length ? Math.round((100 * rows.filter((r) => r.pass).length) / rows.length) : null, ease: e.length ? r1(e.reduce((a, b) => a + b, 0) / e.length) : null };
};

const byTask = (rows) => { const m = new Map(); for (const r of rows) m.set(r.task, [...(m.get(r.task) ?? []), r]); return m; };
const r4 = (x) => Math.round(x * 1e4) / 1e4;
const pts = (x) => Math.round(x * 100);

/**
 * Pass/fail agreement: on each task the separate rider and the panel both
 * answered (a tied panel has no majority and is skipped), does the separate
 * rider's pass/fail differ from the panel majority? The chance line treats
 * every rider as an independent draw at the round's pooled pass rate p on
 * those tasks: a majority of N passes with probability M (ties left out), so
 * a rider differs from it with q = p(1 - M) + (1 - p)M; the flag is an exact
 * binomial tail under ALPHA. Real tasks differ in difficulty, which lowers
 * true disagreement, so the line is conservative.
 * */
export function agreement(panelRows: Array<{task, pass; rider?: string}>, sepRows: Array<{task, pass; rider?: string}>): {n: number, disagree: number, share: number|null, expected: number|null, p: number|null, flag: boolean} {
  const panel = byTask(panelRows), sep = byTask(sepRows);
  let n = 0, disagree = 0, passes = 0, answers = 0, size = 0;
  for (const [task, ss] of sep) {
    const ps = panel.get(task);
    if (!ps?.length) continue;
    const share = ps.filter((r) => r.pass).length / ps.length;
    if (share === 0.5) continue;
    n++;
    size = Math.max(size, ps.length);
    if (!!ss[0].pass !== share > 0.5) disagree++;
    passes += ps.filter((r) => r.pass).length + ss.filter((r) => r.pass).length;
    answers += ps.length + ss.length;
  }
  if (!n) return { n, disagree, share: null, expected: null, p: null, flag: false };
  const p = passes / answers;
  const choose = (a, b) => { let c = 1; for (let i = 1; i <= b; i++) c = (c * (a - b + i)) / i; return c; };
  const at = (k) => choose(size, k) * p ** k * (1 - p) ** (size - k);
  let up = 0, down = 0;
  for (let k = 0; k <= size; k++) { if (k * 2 > size) up += at(k); else if (k * 2 < size) down += at(k); }
  const M = up + down ? up / (up + down) : 0.5;
  const q = p * (1 - M) + (1 - p) * M;
  const tail = binomTail(disagree, n, q);
  return { n, disagree, share: r4(disagree / n), expected: r4(q), p: r4(tail), flag: tail < ALPHA };
}

/**
 * Paired gaps, separate rider minus the other rows, per shared task (the
 * other rows averaged on each task): success (pass 1/0) and ease, kept as
 * sums ({n, sum, sq}) so rounds pool without keeping every value.
 * */
export function pairedGaps(sepRows: Array<{task, pass, ease}>, otherRows: Array<{task, pass, ease}>) {
  const other = byTask(otherRows);
  const acc = () => ({ n: 0, sum: 0, sq: 0 });
  const success = acc(), ease = acc();
  const add = (a, d) => { a.n++; a.sum = r4(a.sum + d); a.sq = r4(a.sq + d * d); };
  for (const [task, ss] of byTask(sepRows)) {
    const os = other.get(task);
    if (!os?.length) continue;
    const s = ss[0];
    add(success, (s.pass ? 1 : 0) - os.filter((r) => r.pass).length / os.length);
    const oe = os.map((r) => r.ease).filter((x) => x != null);
    if (s.ease != null && oe.length) add(ease, s.ease - oe.reduce((a, b) => a + b, 0) / oe.length);
  }
  return { success, ease };
}

const COMPARE = { matched: 'the matched panel rider (same reading habit)', mean: 'the panel mean' };

/**
 * Gaps pooled across rounds: this round's paired gaps plus every earlier
 * round's (rounds.jsonl `independence.gaps`). A flag when a pooled 95%
 * interval of at least POOL_MIN tasks lies wholly on one side of zero.
 * The separate rider's habit rotates by round, so pooled against the panel
 * mean the habits balance out.
 * @param history rounds.jsonl rows (those without independence gaps are skipped)
 * @param current pairedGaps per comparison
 */
export function pooledGaps(history: Loose[], current: {matched?: Loose|null, mean?: Loose|null}) {
  const parts = [...history.map((r) => r?.independence?.gaps).filter(Boolean), current].filter(Boolean);
  type Pooled = Record<'success'|'ease', ReturnType<typeof pooledMean> & {rounds: number}>;
  const out: {flags: string[], matched?: Pooled, mean?: Pooled} = { flags: [] };
  for (const c of Object.keys(COMPARE)) {
    out[c] = {};
    for (const m of ['success', 'ease']) {
      const got = parts.map((g) => g?.[c]?.[m]).filter((x) => x?.n > 0);
      const pooled = pooledMean(got);
      out[c][m] = pooled ? { ...pooled, rounds: got.length } : null;
      if (pooled && pooled.n >= POOL_MIN && (pooled.hi < 0 || pooled.lo > 0)) {
        const v = m === 'success' ? (x) => `${pts(x)} points` : (x) => r1(x);
        out.flags.push(`pooled over ${got.length} rounds (${pooled.n} tasks): separate rider vs ${COMPARE[c]}, ${m} gap ${v(pooled.mean)} (95% CI ${v(pooled.lo)} to ${v(pooled.hi)}), not zero: shared judgment or a habit the panel doesn't ride`);
      }
    }
  }
  return out;
}

/** What is read of a graded row to hold one rider against others. */
type Compared = Pick<Row, 'task'|'pass'|'ease'|'rider'>;
/**
 * The round's independence check: each panel's word overlap (information
 * only), and the separate rider against the panel on its batch: pass/fail
 * agreement (flagged against chance) and paired gaps against the matched
 * panel rider and the panel mean (pooled across rounds by pooledGaps; never
 * flagged from one round). A missing separate reply is a gap to rerun.
 * @param o check.panel: the panel agent's name; check.matched: the rider tag whose habit the separate rider wears
 * */
export function independence({ panels, check }: {panels: Array<{name: string, part: string, overlap: number|null}>, check: {name?: string, part: string, panel: string, matched?: string|null, panelRows: Compared[], sepRows: Compared[]}|null}): {panels: Loose[], check: Loose|null, flags: string[]} {
  const flags = [];
  if (!check) return { panels, check: null, flags };
  if (!check.sepRows.length) return { panels, check: { name: check.name, part: check.part, panelName: check.panel, missing: true }, flags };
  const matchedRows = check.matched ? check.panelRows.filter((r) => r.rider === check.matched) : [];
  const agree = agreement(check.panelRows, check.sepRows);
  if (agree.flag) flags.push(`separate rider vs ${check.panel}: pass/fail differs from the panel majority on ${agree.disagree} of ${agree.n} tasks; chance at this sample size gives that ${Math.round(agree.p * 1000) / 10}% of the time (independent riders differ on ${pts(agree.expected)}%)`);
  const gaps = { matched: matchedRows.length ? pairedGaps(check.sepRows, matchedRows) : null, mean: pairedGaps(check.sepRows, check.panelRows) };
  return { panels, check: { name: check.name, part: check.part, panelName: check.panel, matched: check.matched ?? null, separate: sum(check.sepRows), panel: sum(check.panelRows), matchedSum: matchedRows.length ? sum(matchedRows) : null, agreement: agree, gaps }, flags };
}

/** Candidate process finding rows, one per independence flag (never appended by the tool). */
export function processFindings({ flags, round, commit, at, firstId }) {
  return flags.map((f, i) => ({ id: `F-${firstId + i}`, at, task: null, where: 'blind round: panel riders', severity: null, heuristic: null, stream: null, source: 'process', sha: commit, status: 'candidate', evidence: `round ${round}: ${f}`, note: 'a process finding about the rider method, not the app: re-run the batch with separate riders before trusting its scores', draft: true }));
}

/** "-12 to 3" for a pooled interval, in points for success. */
const span = (x, m) => (x ? (m === 'success' ? `${pts(x.mean)} points (95% CI ${pts(x.lo)} to ${pts(x.hi)}, ${x.n} tasks, ${x.rounds} rounds)` : `${r1(x.mean)} (95% CI ${r1(x.lo)} to ${r1(x.hi)}, ${x.n} tasks, ${x.rounds} rounds)`) : '-');

/** The Independence check section of report.md, or [] when the round had no panel. */
export function independenceMd(ind) {
  if (!ind || (!ind.panels.length && !ind.check)) return [];
  const out = ['', '## Independence check', '', `Panels (one agent answering as several riders) against one separate rider wearing one panel rider's habit. Flags: pass/fail disagreement with the panel majority past chance (p < ${ALPHA}), or a gap pooled across rounds whose 95% interval excludes zero (${POOL_MIN}+ tasks). Word overlap is information only.`, ''];
  for (const p of ind.panels) out.push(`- ${p.name} (${p.part}): word overlap ${p.overlap ?? '- (fewer than 2 replies)'}${p.overlap != null && p.overlap > CLONE_OVERLAP ? ' (high: read the answers side by side)' : ''}`);
  const c = ind.check;
  if (c?.missing) out.push(`- separate rider ${c.name ?? ''}: reply missing, no check (rerun it)`);
  else if (c) {
    out.push(`- separate rider ${c.name}${c.matched ? ` (habit of ${c.matched})` : ''}: success ${c.separate.successPct}% (${c.separate.pass}/${c.separate.n}), ease ${c.separate.ease ?? '-'} · panel: success ${c.panel.successPct}% (${c.panel.pass}/${c.panel.n}), ease ${c.panel.ease ?? '-'}${c.matchedSum ? ` · matched rider: success ${c.matchedSum.successPct}%, ease ${c.matchedSum.ease ?? '-'}` : ''}`);
    const a = c.agreement;
    out.push(`- agreement: differs from the panel majority on ${a.disagree} of ${a.n} tasks${a.n ? ` (chance line ${pts(a.expected)}%, p ${a.p})` : ''}`);
  }
  if (ind.pooled) for (const k of Object.keys(COMPARE)) out.push(`- pooled vs ${COMPARE[k]}: success ${span(ind.pooled[k]?.success, 'success')}; ease ${span(ind.pooled[k]?.ease, 'ease')}`);
  out.push('', ind.flags.length ? `Flags (each a candidate process finding in findings-draft.jsonl): ${ind.flags.join('; ')}` : 'No flags.');
  return out;
}
