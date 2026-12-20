#!/usr/bin/env node
/**
 * LESSONS.md upkeep (virtual-DOM epic, piece 1: context diet). Builders read
 * the Rules index at the top (one line per lesson, the rule only) instead of
 * the whole file; entries keep the story behind each rule, and entries older
 * than a week move to docs/lessons-archive.md while their rule lines stay.
 *
 *   node tools/kit/lessons.mjs --check                 every lesson has a rule line (exit 1 if not)
 *   node tools/kit/lessons.mjs --archive [--days 7] [--now 2026-12-27]
 *
 * An entry is a "## " section with prose, or one "- **Title (Dec 19):** ..."
 * bullet in a section of bullets. Its date is the first "Mon D" in its title,
 * else in its text; an undated entry is never archived. The check counts
 * entries in both files against the Rules lines, so adding a lesson without
 * its rule (or dropping a rule while archiving) fails the tests.
 * A "## Performance" section banks what cut cost or time: each entry carries
 * "delta: <before> → <after>" with numbers (the performance loop, docs/loop.md).
 * Pure parts (parse, entryDate, check, archive) take text; main() reads files.
 */
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
export const LESSONS = `${ROOT}LESSONS.md`;
export const ARCHIVE = `${ROOT}docs/lessons-archive.md`;
export const ARCHIVE_HEAD = '# Lessons archive\n\nEntries from LESSONS.md older than a week (tools/kit/lessons.mjs --archive). Their rules stay in the Rules index at the top of LESSONS.md; this file keeps the story behind each one.\n';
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

/**
 * One rule line per lesson, across LESSONS.md and the archive, and a
 * measured delta on every Performance lesson.
 * @returns {{ok: boolean, rules: number, entries: number, message: string}}
 */
export function check(lessonsText, archiveText = '') {
  const p = parse(lessonsText);
  const n = entriesOf(p).length + entriesOf(parse(archiveText)).length;
  if (!p.rules) return { ok: false, rules: 0, entries: n, message: 'LESSONS.md has no "## Rules" index at the top' };
  const nodelta = missingDeltas(p);
  if (p.rules.length === n && nodelta.length) return { ok: false, rules: p.rules.length, entries: n, message: `Performance lessons need a measured "delta: <before> → <after>" line: ${nodelta.join('; ')}` };
  const ok = p.rules.length === n;
  return { ok, rules: p.rules.length, entries: n, message: ok ? `${n} lessons, ${n} rule lines` : `${p.rules.length} rule lines for ${n} lessons (LESSONS.md + docs/lessons-archive.md): add the new lesson's rule as one line in the Rules index at the top of LESSONS.md, in entry order${p.rules.length > n ? ', or drop the rule of a lesson that was removed' : ''}` };
}

/**
 * Move entries older than `days` from LESSONS text to the archive text. The
 * Rules index is left as it is (every rule stays); a section left empty goes.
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

function main(argv) {
  const opt = (k) => (argv.includes(`--${k}`) ? argv[argv.indexOf(`--${k}`) + 1] : null);
  const read = (f) => (existsSync(f) ? readFileSync(f, 'utf8') : '');
  if (argv.includes('--archive')) {
    const now = opt('now') ? new Date(`${opt('now')}T23:59:59Z`) : new Date();
    const r = archive(read(LESSONS), read(ARCHIVE), { days: Number(opt('days') ?? 7), now });
    if (r.moved.length) { writeFileSync(LESSONS, r.lessons); writeFileSync(ARCHIVE, r.archive); }
    console.log(r.moved.length ? `Moved ${r.moved.length} entries to docs/lessons-archive.md: ${r.moved.join('; ')}` : 'No entry older than the cutoff; nothing moved');
  }
  const c = check(read(LESSONS), read(ARCHIVE));
  console.log(c.message);
  if (!c.ok) process.exitCode = 1;
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) main(process.argv.slice(2));
