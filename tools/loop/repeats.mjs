#!/usr/bin/env node
/**
 * The same kind of miss a third time starts its own fix (ADR 0071). Counted
 * by code, never by a model.
 *
 *   node tools/loop/repeats.mjs            every kind at three or more, and the one to start now
 *   node tools/loop/repeats.mjs --json
 *
 * Each owner reaction is logged with the kind of miss it is and what could
 * have caught it (`signal.mjs --miss <kind> --catch check|question|judgment`);
 * the third since the kind's last fix prints START at once, and the lap card
 * names it at the top. Kinds and fixes: metrics/repeats.json,
 * generic words only. The rows hold his words, so they stay in the private
 * folder: owner-signals.jsonl, and misses.jsonl (his history before Dec 24).
 *
 * The fix follows from the rows, not from habit:
 *   a fix is on record and three more came   change  (replace or remove that fix; don't stack a second)
 *   a script could have seen most of them    check
 *   one question up front would have         question
 *   neither: it takes judgment               skill   (baseline without it first; keep it only if it wins)
 * Said twice in two days, its `ask` goes into the next briefs by itself (brief.mjs): a mistake named in the
 * brief stopped coming back, one line in a long list didn't. Said once is a note: it may be a passing thought.
 *
 * One is started at a time, the kind with the most in the last seven days. Off
 * switch: "on": false in metrics/repeats.json.
 */
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const AT = 3;
export const CATCHES = ['check', 'question', 'judgment'];
export const FIXES = ['check', 'question', 'skill', 'remove'];
export const KINDS_FILE = fileURLToPath(new URL('../../metrics/repeats.json', import.meta.url));
const DAY = 864e5;
/** A fix marked as being built this long ago has stalled: the next one may start. */
export const STALE_DAYS = 3;

/** Whether a kind's fix is being built: `building` is when it started, and runs out. */
export const busy = (k, now = new Date()) => Boolean(k.building) && now - new Date(k.building) < STALE_DAYS * DAY;

/** What to build for a kind, from what could have caught its rows. */
export function fixFor(rows, fixed) {
  if (fixed) return 'change';
  const n = (c) => rows.filter((r) => r.catch === c).length;
  if (n('check') && n('check') >= n('question') && n('check') >= n('judgment')) return 'check';
  return n('question') >= n('judgment') && n('question') ? 'question' : 'skill';
}

/**
 * Kinds with three or more misses since their last fix, the most recent-heavy first.
 * @param {Array<{at: string, miss?: string, catch?: string}>} rows
 * @param {{kinds: Array<{id: string, name: string, fix?: {kind: string, at: string}|null}>}} reg
 */
export function due(rows, reg, now = new Date()) {
  if (reg.on === false) return [];
  const week = new Date(now - 7 * DAY).toISOString();
  return reg.kinds.map((k) => {
    const mine = rows.filter((r) => r.miss === k.id && (!k.fix || r.at > k.fix.at));
    return { id: k.id, name: k.name, since: mine.length, week: mine.filter((r) => r.at >= week).length, building: busy(k, now), fix: fixFor(mine, k.fix) };
  }).filter((k) => k.since >= AT).sort((a, b) => b.week - a.week || b.since - a.since || a.id.localeCompare(b.id));
}

/** The one to start now: none while one is being built, so fixes don't pile up in flight. */
export const start = (list, reg, now = new Date()) => (reg.kinds.some((k) => busy(k, now)) ? null : list[0] ?? null);

/** A kind said this often in the last REMIND.days reaches the next brief: once is a note, since it may be a passing thought. */
export const REMIND = { times: 2, days: 2, top: 3 };

/**
 * The lines the next brief carries: what he said twice in two days, most said first, three at most.
 * On his record (243 remarks, Dec 17 to 27) this carried the right line for 65, an hour or more before he said it again.
 */
export function reminders(rows, reg, now = new Date()) {
  if (reg.on === false) return [];
  const from = new Date(now - REMIND.days * DAY).toISOString();
  return reg.kinds.map((k) => ({ ask: k.ask, at: rows.filter((r) => r.miss === k.id && r.at >= from).map((r) => r.at).sort() }))
    .filter((k) => k.ask && k.at.length >= REMIND.times)
    .sort((a, b) => b.at.length - a.at.length || b.at.at(-1).localeCompare(a.at.at(-1)))
    .slice(0, REMIND.top).map((k) => k.ask);
}

/** Why the count can't be trusted right now, or null: no row for two days, or rows of a kind nobody registered. */
export function quiet(rows, reg, now = new Date()) {
  const last = rows.map((r) => r.at).sort().at(-1), known = new Set(reg.kinds.map((k) => k.id)), odd = {};
  for (const r of rows) if (!known.has(r.miss)) odd[r.miss] = (odd[r.miss] ?? 0) + 1;
  const out = [];
  if (last && now - new Date(last) > 2 * DAY) out.push(`Nothing logged since ${last.slice(0, 10)}: he went quiet, or nobody wrote it down. Read his newest messages and log them (signal.mjs --miss) before trusting this count.`);
  if (Object.keys(odd).length) out.push(`Kinds not in metrics/repeats.json: ${Object.entries(odd).map(([k, n]) => `${k} (${n})`).join(', ')}.`);
  return out.join(' ') || null;
}

const HOW = {
  check: 'write a script that stops it, proven on a past case and on one that was fine',
  question: 'add one question to what is asked before work starts',
  skill: 'run past cases without a skill first, then the least text that beats that by more than two runs differ',
  change: 'the last fix is not holding: replace it or take it out, never add a second beside it',
};

/** One kind in a line. */
export const line = (k) => `${k.id}: ${k.name}, ${k.since} times since ${k.fix === 'change' ? 'its last fix' : 'we began counting'} (${k.week} in 7 days). Fix: ${k.fix}; ${HOW[k.fix]}`;

/** What to say right after a miss is logged. */
export function onMiss(id, rows, reg, now = new Date()) {
  if (reg.on === false) return `${id}: logged; counting is switched off in metrics/repeats.json`;
  const list = due(rows, reg, now), k = list.find((x) => x.id === id), first = start(list, reg, now);
  if (!k) return `${id}: ${rows.filter((r) => r.miss === id).length} on record; its own fix starts at ${AT} since the last one`;
  if (!first) return `Queued behind ${reg.kinds.find((x) => busy(x, now)).id}, which is being built. ${line(k)}`;
  const how = `START, without asking him: set "building" to now on ${first.id} in metrics/repeats.json. ${line(first)}`;
  return first.id === id ? how : `Third time or more for ${id}, but ${first.id} comes first. ${how}`;
}

/** What is wrong with the registry: every kind has a source and a date, every fix a date, a source and a way out. */
export function problems(reg, now = new Date()) {
  const out = [], seen = new Set();
  for (const k of reg.kinds) {
    if (!/^[a-z][a-z-]+$/.test(k.id ?? '') || seen.has(k.id)) out.push(`${k.id}: id missing, odd or used twice`);
    seen.add(k.id);
    for (const f of ['name', 'ask', 'source', 'added']) if (!k[f]) out.push(`${k.id}: no ${f}`);
    if (!k.fix) continue;
    if (!FIXES.includes(k.fix.kind)) out.push(`${k.id}: fix.kind is one of ${FIXES.join(', ')}`);
    if (k.fix.at && !/T\d\d:/.test(k.fix.at)) out.push(`${k.id}: fix.at needs the time too, or that day's older misses count against the fix`);
    for (const f of ['what', 'at', 'source', 'until']) if (!k.fix[f]) out.push(`${k.id}: its fix has no ${f}${f === 'until' ? ' (the day someone keeps it or removes it)' : ''}`);
  }
  return out;
}

/** Fixes whose day has come: keep with a new date, or remove. */
export const lapsed = (reg, now = new Date()) => reg.kinds.filter((k) => k.fix?.until && k.fix.until < now.toISOString().slice(0, 10)).map((k) => k.id);

const jsonl = (f) => (existsSync(f) ? readFileSync(f, 'utf8').split('\n').filter((l) => l.trim()).flatMap((l) => { try { return [JSON.parse(l)]; } catch { return []; } }) : []);

/** Every row that names a kind of miss, and the registry. */
export function load(dir, file = KINDS_FILE) {
  return { rows: [...jsonl(`${dir}/misses.jsonl`), ...jsonl(`${dir}/owner-signals.jsonl`)].filter((r) => r.miss), reg: JSON.parse(readFileSync(file, 'utf8')) };
}

function main(argv) {
  const { rows, reg } = load(process.env.LOOP_PRIVATE_DIR || '/mnt/project-files/domestique/loop');
  const list = due(rows, reg), now = start(list, reg), old = lapsed(reg);
  const silent = quiet(rows, reg), next = reminders(rows, reg);
  if (argv.includes('--json')) return console.log(JSON.stringify({ rows: rows.length, silent, reminders: next, start: now, due: list, lapsed: old }, null, 2));
  if (!rows.length) return console.log('No misses here: the private folder is not reachable, or nothing is logged yet.');
  if (silent) console.log(silent);
  if (next.length) console.log(['In the next briefs (said twice in two days):', ...next.map((a) => `  - ${a}`)].join('\n'));
  console.log([now ? `Start now: ${line(now)}` : list.length ? 'One is being built; the rest wait.' : 'No kind has come up three times since its last fix.', ...list.filter((k) => k !== now).map((k) => `  ${k.since}x ${k.id} (${k.fix})`), ...(old.length ? [`Keep or remove, their day has come: ${old.join(', ')}`] : [])].join('\n'));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
