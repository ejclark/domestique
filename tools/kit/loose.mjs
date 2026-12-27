#!/usr/bin/env node
/**
 * Loose ends that close themselves (ADR 0097). Two dozen tasks were parked "built, with open ends" and nobody looked
 * again for two days, while later work had closed most of them. So an open end is written down with what would show it
 * closed (`until`), and this looks at all of them again, for free: what is closed goes, what hasn't moved comes up.
 *
 *   node tools/kit/loose.mjs                      look again at every open end; what closed, what is stuck, what is his
 *   node tools/kit/loose.mjs --area lift          only what is open there: finish that before starting anything new. Writes nothing
 *   node tools/kit/loose.mjs --add rows.json      new ones, or a whole new row for one that moved or opened again (same task and `what`)
 *   --json, --dry (write nothing), --ledger <file>, --repo <clone>, --shared <folder>
 *
 * A row: { task, title, area, what, holder: "us"|"him"|"ride"|"workout", cause, next, size,
 *   until: { commit } | { file, has } | { kept, has } | { lacks, has } }   lacks: a file on main without those words any more
 * or, to close one by hand, { task, what, closed: "why: replaced by ..., or dropped because ...", by: "him"|"us" }.
 * One line a row in loop/loose.jsonl; the newest row of an end counts, whole. It fetches origin/main itself.
 *
 * What it can't do: see an open end nobody wrote down, or tell whether `until` asks for the right thing. "ride" and
 * "workout" ends never close here: only his report can. Two machines writing in the same second may lose a row, so
 * --add reads the ledger back.
 */
import { appendFileSync, existsSync, readFileSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { pathToFileURL } from 'node:url';
import { proofWhy, repoEyes } from './task-done.mjs';

export const LEDGER = `${process.env.LOOP_PRIVATE_DIR || '/mnt/project-files/domestique/loop'}/loose.jsonl`;
/** Unmoved this long, an end of ours comes up with its reason. A first pick; the counts it prints say whether it is right. */
export const STUCK_DAYS = 2;
/** Most ends that may wait for the owner at once (his word, Dec 27). */
export const HIS_LIMIT = 3;
const HOLDERS = ['us', 'him', 'ride', 'workout'];
const DAY = 864e5;

const SHAPES = ['commit', 'file', 'kept', 'lacks'];
const words = (x) => typeof x === 'string' && x.trim() !== '';

/** What is wrong with a row as written, or null. An end of ours that nothing could close, or that is closed already, is refused. @param {object} [eyes] to look whether `until` is true already */
export function badRow(r, eyes) {
  if (!words(r?.task) || !words(r.what)) return 'needs task and what';
  if (r.closed) return ['him', 'us'].includes(r.by) ? null : 'needs by: "him" when it was his word, else "us"';
  if (!words(r.title) || !words(r.area)) return 'needs title and area';
  if (!HOLDERS.includes(r.holder)) return `holder is one of ${HOLDERS.join(', ')}`;
  if (!words(r.next)) return 'needs next: the one step that moves it';
  if (!r.until) return r.holder === 'us' ? 'needs until: what on main or in the shared folder would show it closed' : null;
  const kinds = SHAPES.filter((k) => words(r.until[k]));
  if (kinds.length !== 1 || (r.until.lacks && !words(r.until.has))) return `until names one of ${SHAPES.join(', ')}; lacks also needs has`;
  return eyes && missing(r.until, eyes) === null ? 'until is true already, so it would close at once: name what is still to come' : null;
}

/** The newest row of each end, whole; a closing keeps the title, area and holder of the row it closes. */
export function latest(rows) {
  const by = new Map();
  for (const r of rows) {
    const k = JSON.stringify([r.task, r.what]), was = by.get(k);
    by.set(k, r.closed ? { title: was?.title, area: was?.area, holder: was?.holder, ...r } : r);
  }
  return [...by.values()];
}

/** Has what would close it come true? null when it has, or what is still missing. */
export function missing(until, eyes) {
  if (!until) return 'nothing here can show it';
  if (!until.lacks) return proofWhy(until, eyes);
  if (!until.has) return 'lacks needs has: the words that should be gone';
  const there = eyes.file(until.lacks, until.has);
  if (there === null) return `${until.lacks} still says "${until.has}"`;
  return eyes.file(until.lacks) ?? null; // a file that isn't there at all is no proof
}

/** Tasks whose every end is closed, the last one since a day. Worked out from the rows each time, so an unread look loses nothing. */
export function finished(rows, since) {
  const by = new Map();
  for (const r of latest(rows)) by.set(r.task, [...(by.get(r.task) ?? []), r]);
  return [...by].filter(([, l]) => l.every((r) => r.closed) && l.some((r) => Date.parse(r.at) >= since)).map(([task, l]) => ({ task, title: l.find((r) => r.title)?.title ?? task }));
}

/**
 * Look again at every end.
 * @param {object[]} rows @param {{eyes: object, now: number}} world
 * @returns {{closed: object[], stuck: object[], his: object[], more: number, real: object[], moving: object[]}}
 *   closed: came true since; his: at most HIS_LIMIT, oldest first, more: how many wait behind them; real: only a ride or workout can tell
 */
export function look(rows, { eyes, now }) {
  const open = latest(rows).filter((r) => !r.closed);
  const closed = open.filter((r) => ['us', 'him'].includes(r.holder) && r.until && missing(r.until, eyes) === null);
  const left = open.filter((r) => !closed.includes(r)).sort((a, b) => (Date.parse(a.at) || 0) - (Date.parse(b.at) || 0));
  const his = left.filter((r) => r.holder === 'him');
  const ours = left.filter((r) => r.holder === 'us');
  const fresh = (r) => now - Date.parse(r.at) < STUCK_DAYS * DAY; // a date nobody can read counts as old, so it comes up
  return {
    closed, his: his.slice(0, HIS_LIMIT), more: Math.max(0, his.length - HIS_LIMIT), real: left.filter((r) => ['ride', 'workout'].includes(r.holder)),
    stuck: ours.filter((r) => !fresh(r)), moving: ours.filter(fresh),
  };
}

/** Since a day: how many closed, how many of them without him (the number to watch), and how many closed ones were opened again. */
export function score(rows, since) {
  const c = latest(rows).filter((r) => r.closed && Date.parse(r.at) >= since);
  const seen = new Set(); let reopened = 0;
  for (const r of rows) {
    const k = JSON.stringify([r.task, r.what]);
    if (r.closed) seen.add(k); else if (seen.delete(k) && Date.parse(r.at) >= since) reopened++;
  }
  return { closed: c.length, withoutHim: c.filter((r) => ['proof', 'us'].includes(r.by)).length, reopened };
}

const line = (r) => `- ${r.title ?? r.task}: ${r.what}. Next: ${r.next}${r.cause ? ` (${r.cause})` : ''}`;
/** At most five a group, so a morning run stays short. */
const group = (head, list) => (list.length ? [`${head} (${list.length}):`, ...list.slice(0, 5).map(line), ...(list.length > 5 ? [`- and ${list.length - 5} more: --json`] : [])] : []);

export function say(r, s, ready = []) {
  const real = (h) => r.real.filter((x) => x.holder === h);
  return [
    `${r.closed.length} closed by themselves on this look; in 7 days ${s.withoutHim} of ${s.closed} closed without him, ${s.reopened} opened again.`,
    ...(ready.length ? [`No open end left, so run task-done.mjs on: ${ready.map((t) => t.title).join('; ')}`] : []),
    ...group(`Not moved for ${STUCK_DAYS} days, ours to finish or drop with a reason`, r.stuck),
    ...group('His', r.his), ...(r.more ? [`${r.more} more wait behind those: bring none until one leaves.`] : []),
    `Moving: ${r.moving.length}.`,
    ...['ride', 'workout'].filter((h) => real(h).length).map((h) => `Only a ${h} can tell: ${[...new Set(real(h).map((x) => x.title))].join('; ')}.`),
  ].join('\n');
}

/** The ledger's rows, and the numbers of the lines that can't be read: said out loud, never a reason to stop looking. */
export function rowsIn(file) {
  const rows = [], bad = [];
  readFileSync(file, 'utf8').split('\n').forEach((l, i) => { if (l.trim()) try { rows.push(JSON.parse(l)); } catch { bad.push(i + 1); } });
  return { rows, bad };
}

/** Bring origin/main up to date, or say how old what we look at is. Without one there is nothing to look at. */
function fresh(repo) {
  const git = (...a) => execFileSync('git', a, { cwd: repo, stdio: ['ignore', 'pipe', 'ignore'], timeout: 60_000 }).toString().trim();
  let got = true;
  try { git('fetch', '-q', 'origin', 'main:refs/remotes/origin/main'); } catch { got = false; }
  try { const when = git('log', '-1', '--format=%cI', 'origin/main'); return got ? null : `Could not fetch: looked at main as of ${when}.`; } catch { throw new Error('no origin/main here to look at: run it in a clone'); }
}

function main(argv, now = Date.now()) {
  const f = {};
  for (let i = 0; i < argv.length; i++) if (argv[i].startsWith('--')) f[argv[i].slice(2)] = argv[i + 1] && !argv[i + 1].startsWith('--') ? argv[++i] : true;
  const ledger = typeof f.ledger === 'string' ? f.ledger : LEDGER;
  const at = new Date(now).toISOString();
  const keep = (list) => {
    const had = existsSync(ledger) ? readFileSync(ledger, 'utf8') : '';
    appendFileSync(ledger, (had && !had.endsWith('\n') ? '\n' : '') + list.map((r) => `${JSON.stringify({ ...r, at })}\n`).join(''));
  };
  const stale = fresh(f.repo ?? process.cwd());
  const eyes = repoEyes(f.repo, f.shared);
  if (f.add) {
    const list = [].concat(JSON.parse(readFileSync(f.add, 'utf8')));
    const wrong = list.map((r, i) => [i, badRow(r, eyes)]).filter(([, why]) => why);
    if (wrong.length) throw new Error(`nothing written:\n${wrong.map(([i, why]) => `- row ${i + 1}: ${why}`).join('\n')}`);
    if (f.dry) return console.log(`${list.length} fine, none written.`);
    keep(list);
    const back = rowsIn(ledger).rows.filter((r) => r.at === at).length;
    if (back < list.length) throw new Error(`only ${back} of ${list.length} are in the ledger: add them again`);
    return console.log(`${list.length} written.`);
  }
  if (!existsSync(ledger)) throw new Error(`no ledger at ${ledger}: nothing was looked at`);
  const { rows, bad } = rowsIn(ledger), area = typeof f.area === 'string' ? f.area : null;
  const r = look(rows, { eyes, now });
  const news = r.closed.map(({ task, title, area: a, what }) => ({ task, title, area: a, what, closed: 'its proof is there', by: 'proof', at }));
  if (!f.dry && !area && news.length) keep(news);
  const all = [...rows, ...news], week = now - 7 * DAY, s = score(all, week), ready = area ? [] : finished(all, week);
  if (area) for (const k of ['closed', 'his', 'stuck', 'moving', 'real']) r[k] = r[k].filter((x) => x.area === area);
  if (f.json) return console.log(JSON.stringify({ ...r, ready, score: s, unreadable: bad, stale }));
  console.log([stale, bad.length && `Can't read line ${bad.join(', ')} of the ledger: mend it.`, say(r, s, ready)].filter(Boolean).join('\n'));
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
