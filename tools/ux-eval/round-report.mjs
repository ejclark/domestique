/**
 * The pure half of a blind round's close (tools/ux-eval/round.mjs report):
 * join rider replies, grade them with score.mjs, rank tasks by ease, list
 * misses, check each expert severity 3+ against what blind riders found
 * hard, group riders' ideas, and draft candidate finding rows. No file or
 * process access here, so tests feed it synthetic answers.
 *
 * Grading is score.mjs's (grade, scoreRound, headline, byPersona); friction
 * grouping is friction.mjs's (aggregate); intervals are stats.mjs's. Nothing
 * is re-implemented, so a round read here and one read by hand agree.
 */
import { scoreRound, headline, byPersona } from './score.mjs';
import { aggregate } from './friction.mjs';
import { heldoutOf } from '../metrics/rounds.mjs';

/** Ease at or under this counts as "hard" for corroboration (owner's bar is 6; 4 is the scale's middle). */
export const HARD_EASE = 4;

/**
 * A rider's reply as an answer array. Riders sometimes wrap the JSON in a
 * code fence or a sentence; take the outermost [...] and parse that.
 * @param {string} text
 * @returns {object[]} throws when no JSON array can be read
 */
export function parseAnswers(text) {
  const s = String(text ?? '');
  const a = s.indexOf('['), b = s.lastIndexOf(']');
  if (a < 0 || b < a) throw new Error('no JSON array in the reply');
  const v = JSON.parse(s.slice(a, b + 1));
  if (!Array.isArray(v)) throw new Error('reply is not a JSON array');
  return v.filter((x) => x && typeof x === 'object' && x.id);
}

/**
 * Join one part's replies into one answer list, each tagged with its rider
 * (the reply file's name without .json, e.g. b1-r2), which score.mjs and
 * friction.mjs ignore.
 * @param {Array<{rider: string, text: string|null}>} replies text null: the file is missing
 * @returns {{answers: object[], missing: string[], broken: Array<{rider: string, error: string}>}}
 */
export function joinReplies(replies) {
  const answers = [], missing = [], broken = [];
  for (const { rider, text } of replies) {
    if (text == null) { missing.push(rider); continue; }
    try { for (const a of parseAnswers(text)) answers.push({ ...a, rider }); } catch (e) { broken.push({ rider, error: e.message }); }
  }
  return { answers, missing, broken };
}

/**
 * Grade one part: score.mjs's round plus each row's rider, aligned the way
 * scoreRound orders rows (tasks in bank order, answers in reply order).
 * @param {object[]} tasks the bank's tasks that were rendered for this part
 * @param {object[]} answers joinReplies' answers
 */
export function gradePart(tasks, answers) {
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
 * @param {object[]} rows gradePart rows
 */
export function taskTable(rows) {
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
 * must group it missed (as score.mjs prints them) and any forbidden phrase.
 * @param {object[]} rows gradePart rows
 */
export function misses(rows) {
  return rows.filter((r) => !r.pass).map((r) => ({ task: r.task, rider: r.rider, persona: r.persona, ease: r.ease, missing: r.missing.map((g) => g[0]), forbidden: r.forbidden, answer: quote(r.answer) || '(no answer)' }));
}

/**
 * Which tasks blind riders found hard: any fail, or an ease at or under
 * HARD_EASE, across every blind part (tuned and held-out).
 * @param {Array<{part: string, rows: object[]}>} parts
 * @returns {Map<string, {n: number, fails: number, low: number, ease: number|null, part: string}>}
 */
export function hardTasks(parts) {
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
 * Expert friction at severity 3+, grouped by friction.mjs, each with how
 * many expert riders named it and whether blind riders found any of its
 * tasks hard (corroboration).
 * @param {object[]} expertAnswers joinReplies' answers for the expert part
 * @param {Map} hard hardTasks()
 */
export function expertSev3(expertAnswers, hard) {
  return aggregate(expertAnswers).filter((g) => g.maxSeverity >= 3).map((g) => {
    const riders = new Set(expertAnswers.filter((a) => g.tasks.includes(a.id) && (a.friction ?? []).some((f) => Number(f.severity) >= 3)).map((a) => a.rider));
    const corroborated = g.tasks.filter((t) => hard.has(t)).map((t) => `${t}: ${hardText(hard.get(t))}`);
    return { ...g, riders: riders.size, corroborated };
  });
}

/** Riders' open-question ideas, grouped by task (empty ones dropped). @param {object[]} answers */
export function ideasByTask(answers) {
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

/** Next free F-n id after the ledger's highest. @param {object[]} rows findings.jsonl rows */
export function nextFindingId(rows) {
  const n = rows.map((r) => Number((String(r.id).match(/^F-(\d+)$/) || [])[1]) || 0);
  return Math.max(0, ...n) + 1;
}

/**
 * Candidate finding rows for the session to review (never appended by the
 * tool): one per expert severity 3+ group, and one per blind-hard task that
 * no expert row already covers. Blind rows carry severity null: judging it
 * (frequency x impact x persistence) is the reviewer's call.
 * @param {{expert: ReturnType<typeof expertSev3>, hard: Map, round: number|string, commit: string, at: string, firstId: number}} o
 */
export function draftFindings({ expert, hard, round, commit, at, firstId }) {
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
 * @param {{round: any, commit: string, parts: Array<{part: string, bank: string, slice?: boolean, graded: ReturnType<typeof gradePart>, missing: string[], broken: object[], riders: number}>, expert: object[], expertMissing?: string[], ideas: Map, drafts: object[]}} o
 */
export function reportMd({ round, commit, parts, expert, expertMissing = [], ideas, drafts }) {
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
  out.push('', '## Draft findings', '', `${drafts.length} rows in findings-draft.jsonl (${drafts.filter((d) => d.status === 'open').length} open, ${drafts.filter((d) => d.status === 'candidate').length} candidate). Review each: merge with an existing F row if it repeats one, fill stream and where in generic words (public repo, ADR 0003), judge blind rows' severity, drop the draft field, renumber if the ledger moved since this report, then append to metrics/findings.jsonl. Nothing was appended.`);
  return `${out.join('\n')}\n`;
}

/** rounds.jsonl bank suffix for a held-out part's task ids, folded by rounds.mjs's own heldoutOf (hv3-* to heldout-v3, ho-* to heldout). */
export function heldoutKey(ids) {
  return ids.map(heldoutOf).find(Boolean) || 'heldout';
}

/**
 * round-cost.jsonl flags per part, for round-cost.mjs's costRow. tokens: a
 * round total (split by agents) or {tuned, heldout, experts}.
 * A part narrowed by --changed-since notes its counts (changed, sample, skipped).
 * @param {{date: string, commit: string, parts: Array<{part: string, agents: number, key?: string, slice?: boolean, selection?: {since: string, changed: number, sample: string[], skipped: number}}>, tokens: number|Record<string, number>, round: any}} o
 */
export function costFlags({ date, commit, parts, tokens, round }) {
  const total = parts.reduce((s, p) => s + p.agents, 0);
  return parts.filter((p) => p.agents > 0).map((p) => {
    const t = typeof tokens === 'number' ? Math.round((tokens * p.agents) / total) : tokens[p.part];
    const key = p.part === 'tuned' ? `${date}|${commit}|blind` : p.part === 'experts' ? `${date}|${commit}|blind|experts` : `${date}|${commit}|blind|${p.key}`;
    return { round: key, part: p.part, agents: String(p.agents), tokens: String(t), ...(p.slice ? { slice: true } : {}), note: `round ${round}, logged by round.mjs report${typeof tokens === 'number' ? '; round total split by agents' : ''}${p.selection ? `; changed-since ${p.selection.since}: changed ${p.selection.changed}, sample ${p.selection.sample.length}, skipped ${p.selection.skipped}` : ''}` };
  });
}
