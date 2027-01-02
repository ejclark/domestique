/**
 * The places the checker can't see into (ADR 0153): what `--strict` has to say, over the whole repository. Each is a spot where a mistake would pass without a word, so a change
 * may not write a new one, and the count as a whole only goes down.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

export type Found = { file: string, line: number, code: string, says: string };
/** A finding in the version a change starts from, short enough to keep 36,000 of: its line is gone by then, so the words on it say whether it only moved. */
export type Spot = { file: string, kind: string, on: string };

/** One kind about one name, wherever its line stands now and however its long type reads. */
export const kindOf = (f: Found): string => `${f.code} ${[...f.says.matchAll(/'([\w$.]+)'/g)].map((m) => m[1]).join()}`;
/** The words on a line; sending a thing out of its file is no new thing. */
const worded = (text: string): string => text.trim().replace(/^export (?:default )?/, '').slice(0, 80);

/** @param read the lines of a file */
export function spot(f: Found, read: (file: string) => string[]): Spot { return { file: f.file, kind: kindOf(f), on: worded(read(f.file)[f.line - 1] ?? '') }; }
/** The files of a folder, line by line, each read once. */
export function linesOf(dir: string): (file: string) => string[] {
  const had = new Map<string, string[]>();
  return (file) => { let at = had.get(file); if (!at) { at = readFileSync(join(dir, file), 'utf8').split('\n'); had.set(file, at); } return at; };
}

/** Those of `now` that `was` has none left for, counted: the same thing a second time is a new one. */
function without<T extends Spot>(now: T[], was: Spot[], by: (s: Spot) => string): T[] {
  const left = new Map<string, number>();
  for (const w of was) left.set(by(w), (left.get(by(w)) ?? 0) + 1);
  return now.filter((t) => { const k = by(t), n = left.get(k) ?? 0; if (n) left.set(k, n - 1); return !n; });
}

/** The lines a change wrote, by file, out of `git diff -U0`. */
export function wrote(diff: string): Map<string, Set<number>> {
  const out = new Map<string, Set<number>>(); let on = new Set<number>();
  for (const l of diff.split('\n')) {
    if (l.startsWith('+++ b/')) { on = new Set(); out.set(l.slice(6), on); }
    const m = /^@@ -\S+ \+(\d+)(?:,(\d+))? @@/.exec(l);
    if (m) for (let i = 0; i < Number(m[2] ?? 1); i++) on.add(Number(m[1]) + i);
  }
  return out;
}

/**
 * What a change adds to the blind spots, file by file, so that what one file wins can't hide what another loses.
 * `mine`: in a file that has more than before, on a line this change wrote. Refused, always.
 * `seen`: in such a file, on a line nobody touched: a type somewhere else let the checker look in here for the first time. Fine while the whole count goes down.
 * What only moved to another file, word for word, is neither.
 */
export function blind(now: Found[], was: Spot[], lines: Map<string, Set<number>>, read: (file: string) => string[], renamed: Map<string, string> = new Map()): { mine: Found[], seen: Found[] } {
  const old = (f: string) => renamed.get(f) ?? f, count = new Map<string, number>(), here = now.map((f) => ({ ...spot(f, read), file: old(f.file), f }));
  for (const s of here) count.set(s.file, (count.get(s.file) ?? 0) + 1);
  for (const s of was) count.set(s.file, (count.get(s.file) ?? 0) - 1);
  const same = (s: Spot) => `${s.file} ${s.kind}`, moved = (s: Spot) => `${s.kind} ${s.on}`, by = new Map<string, Found[]>();
  for (const s of without(without(here, was, same), without(was, here, same), moved)) by.set(s.file, [...(by.get(s.file) ?? []), s.f]);
  const mine: Found[] = [], seen: Found[] = [];
  for (const [file, all] of by) {
    const more = Math.max(0, count.get(file) ?? 0), own = all.filter((f) => lines.get(f.file)?.has(f.line)), rest = all.filter((f) => !own.includes(f)), k = Math.min(more, own.length);
    mine.push(...own.slice(0, k)); seen.push(...rest.slice(0, more - k));
  }
  return { mine, seen };
}

/** Where a file belongs, in the words Eric uses; the first that fits. */
const AREAS: [string, RegExp][] = [
  ['3D lifter', /^src\/lifter3d\//], ['lifting', /^src\/(?:strength\/|lift)/], ['home', /^(?:src\/home|home)\//], ['tests', /^test\//], ['tools', /^tools\//], ['rides and shared', /./],
];
const describe = (code: string): 'undescribed' | 'missing' | 'other' => (code.startsWith('TS7') ? 'undescribed' : /^TS(?:1804[789]|253[123])$/.test(code) ? 'missing' : 'other');
/** How many blind spots each area has: nobody said what it is, it might not be there, the rest. */
export function table(found: Found[]): string {
  const row = (name: string, of: Found[]) => { const n = (k: string) => String(of.filter((f) => describe(f.code) === k).length).padStart(12); return `${name.padEnd(17)}${n('undescribed')}${n('missing')}${n('other')}${String(of.length).padStart(8)}`; };
  const area = (f: Found) => AREAS.find(([, fits]) => fits.test(f.file))?.[0];
  return [`${'blind spots in'.padEnd(17)} undescribed     missing       other     all`, ...AREAS.map(([name]) => row(name, found.filter((f) => area(f) === name))), row('all', found)].join('\n');
}
