#!/usr/bin/env node
/**
 * LESSONS.md upkeep (virtual-DOM epic, piece 1: context diet). Builders read
 * the Rules index at the top instead of the whole file. The index is grouped
 * under "### " themes; each line is a rule (merged when lessons say the same
 * thing) ending in the ids of the entries it comes from, e.g. "... [4, 10]".
 * Entries are numbered ("- **12. Title (Dec 19):**" or "## 12. Title") and
 * keep the story; entries older than a week move to docs/lessons-archive.md,
 * ids and all, while the rule lines citing them stay.
 *
 * A new lesson is a file of its own, docs/lessons/<name>.md (ADR 0125): "# What went wrong (Dec 30, where)", what happened, and one line
 * "Rule: ...". Its name is its id. Nobody edits a shared line for it, so two pull requests that each learned something never clash.
 * LESSONS.md keeps the numbered ones and takes no more.
 *
 *   node tools/kit/lessons.mjs --rules                 every rule, the index and the new files' own: read this before your first edit
 *   node tools/kit/lessons.mjs --check                 every numbered entry cited by a rule line, every new file with its rule (exit 1 if not)
 *   node tools/kit/lessons.mjs --archive [--days 7] [--now 2026-12-27]
 *   node tools/kit/lessons.mjs --list                  one line a lesson, to pick from before briefing a builder
 *   node tools/kit/lessons.mjs --show 33,64,pause-lost  those lessons as a block to paste into the brief
 *
 * Before you hand a job out, read --list against its text and put the (at most
 * three) lessons it is likeliest to repeat into the brief with --show. A
 * lesson named in the brief stopped a mistake that the Rules index alone let
 * through; matching lessons to files by path or words picked too few right ones.
 *
 * An entry is a "## " section with prose, or one "- **N. Title (Dec 19):** ..."
 * bullet in a section of bullets. Its date is the first "Mon D" in its title,
 * else in its text; an undated entry is never archived. The check reads ids
 * in both files: every entry has a unique id, every id is cited by at least
 * one rule line, every cite names an entry, and the index stays under
 * INDEX_MAX bytes (merge lines rather than grow it).
 * A "## Performance" section banks what cut cost or time: each entry carries
 * "delta: <before> → <after>" with numbers (a performance lesson).
 * Pure parts (parse, entryDate, check, archive) take text; main() reads files.
 */
import { readFileSync, writeFileSync, existsSync, readdirSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const LESSONS = `${ROOT}LESSONS.md`;
export const ARCHIVE = `${ROOT}docs/lessons-archive.md`;
/** Where a new lesson goes, a file each. */
export const OWN = `${ROOT}docs/lessons`;
/** The last number LESSONS.md takes: a few past the newest, for the pull requests that were open when it closed (Dec 30). */
export const LAST = 250;
/** Bytes a new lesson's rule may have: all of them are read before the first edit. */
export const RULE_MAX = 300;
export const ARCHIVE_HEAD = '# Lessons archive\n\nEntries from LESSONS.md older than a week (tools/kit/lessons.mjs --archive). Rule lines in the Rules index at the top of LESSONS.md still cite them by id; this file keeps the story behind each one.\n';
const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

/**
 * Split LESSONS text into its head, Rules lines and entries.
 * @param {string} text
 * @returns {{head: string, rules: string[]|null, rulesText: string, sections: Array<{title: string, text: string, entries: Array<{title: string, text: string, bullet: boolean}>}>}}
 */
export function parse(text) {
  const parts = text.split(/^(?=## )/m);
  const head = parts[0].startsWith('## ') ? '' : parts.shift();
  let rules = null, rulesText = '';
  const sections = [];
  for (const p of parts) {
    const title = p.slice(3, p.indexOf('\n') < 0 ? p.length : p.indexOf('\n')).trim();
    if (/^Rules\b/.test(title)) { rulesText = p; rules = p.split('\n').filter((l) => l.startsWith('- ')).map((l) => l.slice(2).trim()); continue; }
    const body = p.split('\n').slice(1).filter((l) => l.trim());
    const bullets = body.length > 0 && body.every((l) => l.startsWith('- **'));
    const entries = bullets
      ? body.map((l) => ({ title: (l.match(/^- \*\*(.+?):?\*\*/) || [, l])[1].replace(/:$/, ''), text: `${l}\n`, bullet: true }))
      : [{ title, text: p, bullet: false }];
    sections.push({ title, text: p, entries });
  }
  return { head, rules, rulesText, sections };
}

/** Every entry, in file order. */
export const entriesOf = (parsed) => parsed.sections.flatMap((s) => s.entries);

/**
 * An entry's date: the first "Mon D" in its title, else its text; year from
 * `now` (the year before when that would be in the future). Null if undated.
 * @param {{title: string, text: string}} e
 * @param {Date} now
 */
export function entryDate(e, now) {
  const re = new RegExp(`\\b(${MONTHS.join('|')}) (\\d{1,2})\\b`);
  const m = e.title.match(re) || e.text.match(re);
  if (!m) return null;
  let d = new Date(Date.UTC(now.getUTCFullYear(), MONTHS.indexOf(m[1]), Number(m[2])));
  if (d > now) d = new Date(Date.UTC(now.getUTCFullYear() - 1, MONTHS.indexOf(m[1]), Number(m[2])));
  return d;
}

/** A measured delta: `delta:` then a number, an arrow, and a number (before → after). */
export const DELTA = /delta:[^→\n]*\d[^→\n]*→[^\d\n]*\d/;

/**
 * Titles of Performance lessons (entries under a "## Performance" section)
 * that bank no measured delta: what cut cost or time, by how much.
 */
export const missingDeltas = (parsed) => parsed.sections.filter((s) => /^Performance\b/.test(s.title)).flatMap((s) => s.entries).filter((e) => !DELTA.test(e.text)).map((e) => e.title);

/** Bytes the Rules index may hold; past it, merge lines instead of adding them. */
export const INDEX_MAX = 5000;

/** An entry's id: the number its title starts with ("12. Title"), or null. */
export const entryId = (e) => { const m = e.title.match(/^(\d+)\.\s/); return m ? Number(m[1]) : null; };

/** The entry ids a rule line cites: its trailing "[4, 10]", or []. */
export const citations = (rule) => { const m = rule.match(/\[(\d+(?:,\s*\d+)*)\]\s*$/); return m ? m[1].split(',').map(Number) : []; };

/** A new lesson from its file. @param {string} name without .md @param {string} text */
export function own(name, text) {
  const title = text.match(/^# (.+)$/m)?.[1].trim() ?? '';
  return { name, title, rule: text.match(/^Rule: (.+)$/m)?.[1].trim() ?? '', text: text.replace(/^# (.+)$/m, '## $1'), bullet: false };
}

/** The new lessons on disk, by name. @returns {ReturnType<typeof own>[]} */
export const ownOnes = (dir = OWN) => (existsSync(dir) ? readdirSync(dir).filter((f) => f.endsWith('.md')).sort().map((f) => own(f.slice(0, -3), readFileSync(`${dir}/${f}`, 'utf8'))) : []);

/** What is wrong with a new lesson's file, in words, or ''. */
export function wrongWith(e) {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(e.name) || /^\d+$/.test(e.name)) return 'its name is small letters and hyphens, a few words of what went wrong';
  if (!e.title) return 'its first line is "# What went wrong (Dec 30, where)"';
  if (!e.rule) return 'one line starts with "Rule: "';
  return Buffer.byteLength(e.rule) > RULE_MAX ? `its rule is over ${RULE_MAX} bytes: say it shorter` : '';
}

/** Every rule to read before the first edit: the index, then the new files' own. */
export const rulesOf = (lessonsText, news = []) => `${parse(lessonsText).rulesText.trimEnd()}\n${news.length ? `\n### New (docs/lessons/, a file each)\n${news.map((e) => `- ${e.rule} [${e.name}]`).join('\n')}\n` : ''}`;

/** One past the highest entry id in LESSONS.md and the archive. */
export const nextId = (lessonsText, archiveText = '') => Math.max(0, ...[...entriesOf(parse(lessonsText)), ...entriesOf(parse(archiveText))].map(entryId).filter((n) => n !== null)) + 1;

/**
 * Every lesson (LESSONS.md and the archive) has a unique id cited by at
 * least one rule line, every rule line cites entries that exist, the index
 * stays under INDEX_MAX bytes, and every Performance lesson has a delta.
 * @returns {{ok: boolean, rules: number, entries: number, next: number, message: string}}
 */
export function check(lessonsText, archiveText = '', news = []) {
  const p = parse(lessonsText);
  const all = [...entriesOf(p), ...entriesOf(parse(archiveText))];
  const n = all.length, next = nextId(lessonsText, archiveText);
  const res = (ok, message) => ({ ok, rules: p.rules?.length ?? 0, entries: n, next, message });
  if (!p.rules) return res(false, 'LESSONS.md has no "## Rules" index at the top');
  const bad = news.map((e) => [e.name, wrongWith(e)]).filter(([, w]) => w);
  if (bad.length) return res(false, bad.map(([name, w]) => `docs/lessons/${name}.md: ${w}`).join('; '));
  if (next - 1 > LAST) return res(false, `LESSONS.md takes no more entries (the last is ${LAST}): a new lesson is a file of its own, docs/lessons/<name>.md, with "# What went wrong (Dec 30, where)", what happened, and one line "Rule: ...". Take ${next - 1} out of LESSONS.md and its index`);
  const fix = `add the entry with the next id (${next}), then its rule under the matching theme in the Rules index, merged into a line that already says it (append the id to its [..]) or as a new line ending [${next}]`;
  const noid = all.filter((e) => entryId(e) === null).map((e) => e.title);
  if (noid.length) return res(false, `Lessons with no id (title must start "N. "): ${noid.join('; ')}. Number them from the next id ${next}`);
  const seen = new Set(), dup = [];
  for (const e of all) { const id = entryId(e); if (seen.has(id)) dup.push(id); seen.add(id); }
  if (dup.length) return res(false, `Lesson ids used twice: ${dup.join(', ')}; give the later one the next id (${next}) and fix the rule lines citing it`);
  const bare = p.rules.filter((r) => !citations(r).length);
  if (bare.length) return res(false, `Rule lines that cite no entries: ${bare.map((r) => `"${r}"`).join('; ')}; end each with the ids it comes from, e.g. [4, 10]`);
  const cited = new Set(p.rules.flatMap(citations));
  const dangling = [...cited].filter((id) => !seen.has(id)).sort((a, b) => a - b);
  if (dangling.length) return res(false, `Rule lines cite no entry: ${dangling.join(', ')}; drop the id (or the line, if it was that entry's only rule) or restore the entry`);
  const uncited = all.map(entryId).filter((id) => !cited.has(id));
  if (uncited.length) return res(false, `Lessons not cited by any rule line: ${uncited.join(', ')}; ${fix}`);
  const size = Buffer.byteLength(p.rulesText, 'utf8');
  if (size > INDEX_MAX) return res(false, `Rules index is ${size.toLocaleString('en-US')} bytes, over ${INDEX_MAX.toLocaleString('en-US')}: merge lines that say the same thing (keep every id) rather than adding lines`);
  const nodelta = missingDeltas(p);
  if (nodelta.length) return res(false, `Performance lessons need a measured "delta: <before> → <after>" line: ${nodelta.join('; ')}`);
  return res(true, `${n} lessons, all cited by ${p.rules.length} rule lines${news.length ? `, and ${news.length} in a file of their own` : ''}; a new one goes in docs/lessons/<name>.md`);
}

/**
 * Move entries older than `days` from LESSONS text to the archive text, ids
 * kept. The Rules index is left as it is (its cites still resolve, now in the
 * archive); a section left empty goes.
 * @param {string} lessonsText
 * @param {string} archiveText '' starts a new archive
 * @param {{days?: number, now?: Date}} [o]
 * @returns {{lessons: string, archive: string, moved: string[]}}
 */
export function archive(lessonsText, archiveText = '', { days = 7, now = new Date() } = {}) {
  const p = parse(lessonsText);
  const cutoff = new Date(now.getTime() - days * 864e5);
  const old = (e) => { const d = entryDate(e, now); return !!d && d < cutoff; };
  const moved = [], out = [];
  let keep = p.head + p.rulesText;
  for (const s of p.sections) {
    const gone = s.entries.filter(old);
    for (const e of gone) { moved.push(e.title); out.push(e.bullet ? `## ${e.title}\n${e.text.replace(/^- \*\*.+?\*\*\s*/, '')}\n` : e.text.endsWith('\n\n') ? e.text : `${e.text.replace(/\n*$/, '\n')}\n`); }
    const left = s.entries.filter((e) => !old(e));
    if (!gone.length) keep += s.text;
    else if (left.length && s.entries[0].bullet) keep += `## ${s.title}\n${left.map((e) => e.text).join('')}\n`;
  }
  const base = archiveText || `${ARCHIVE_HEAD}\n`;
  return { lessons: keep.replace(/\n{3,}/g, '\n\n'), archive: moved.length ? `${base.replace(/\n*$/, '\n\n')}${out.join('')}`.replace(/\n{3,}/g, '\n\n') : base, moved };
}

/** A lesson on one line: what happened (its title, undated), then its rule. An entry that names no rule keeps its first sentence. */
export function oneLine(e) {
  const flat = e.text.replace(/\s+/g, ' ');
  const title = e.title.replace(/^\d+\.\s*/, '').replace(/\s*\((?:[A-Z][a-z]{2} \d|[^)]*\b[A-Z][a-z]{2} \d{1,2}\b)[^)]*\)/, '').replace(/[.:]$/, '');
  const told = flat.replace(/^- \*\*.+?\*\*\s*/, '').replace(`## ${e.title}`, '').trim();
  const rule = told.match(/\bRule: (.+?[.!?])(?= [A-Z(]|$)/)?.[1] ?? told.match(/^.+?[.!?](?= [A-Z(]|$)/)?.[0] ?? told;
  return `${e.name ?? entryId(e)}. ${title}. ${rule[0]?.toUpperCase() ?? ''}${rule.slice(1)}`;
}

/** Every lesson on one line, by id. @returns {string} */
export const listed = (lessonsText, archiveText = '', news = []) => [...[...entriesOf(parse(lessonsText)), ...entriesOf(parse(archiveText))]
  .filter((e) => entryId(e) !== null).sort((a, b) => entryId(a) - entryId(b)), ...news].map(oneLine).join('\n');

/** At most this many lessons go in a brief: a long list reads like the index the builder already has. */
export const BRIEF_MAX = 3;

/** The picked lessons as a block for a builder's brief. @param {(number|string)[]} ids a number, or a new one's name @returns {string} */
export function forBrief(ids, lessonsText, archiveText = '', news = []) {
  if (!ids.length || ids.length > BRIEF_MAX) throw new Error(`Name 1 to ${BRIEF_MAX} lessons, e.g. --show 33,64,40`);
  const all = new Map([...[...entriesOf(parse(lessonsText)), ...entriesOf(parse(archiveText))].map((e) => [entryId(e), e]), ...news.map((e) => [e.name, e])]);
  const gone = ids.filter((id) => !all.has(id));
  if (gone.length) throw new Error(`No lesson ${gone.join(', ')}`);
  return ['Past misses closest to this job:', ...ids.map((id) => `- LESSONS ${oneLine(all.get(id))}`)].join('\n');
}

/** "33,pause-lost" as ids. @param {string} s @returns {(number|string)[]} */
export const idsIn = (s) => s.split(',').map((x) => x.trim()).filter(Boolean).map((x) => (/^\d+$/.test(x) ? Number(x) : x));

function main(argv) {
  const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : null);
  const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : '');
  if (argv.includes('--rules')) return console.log(rulesOf(read(LESSONS), ownOnes()));
  if (argv.includes('--list')) return console.log(listed(read(LESSONS), read(ARCHIVE), ownOnes()));
  if (argv.includes('--show')) return console.log(forBrief(idsIn(opt('show') ?? ''), read(LESSONS), read(ARCHIVE), ownOnes()));
  if (argv.includes('--archive')) {
    const now = opt('now') ? new Date(`${opt('now')}T23:59:59Z`) : new Date();
    const r = archive(read(LESSONS), read(ARCHIVE), { days: Number(opt('days') ?? 7), now });
    if (r.moved.length) { writeFileSync(LESSONS, r.lessons); writeFileSync(ARCHIVE, r.archive); }
    console.log(r.moved.length ? `Moved ${r.moved.length} entries to docs/lessons-archive.md: ${r.moved.join('; ')}` : 'No entry older than the cutoff; nothing moved');
  }
  const c = check(read(LESSONS), read(ARCHIVE), ownOnes());
  console.log(c.message);
  if (!c.ok) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  try { main(process.argv.slice(2)); } catch (e) { console.error(e.message); process.exitCode = 1; }
}
