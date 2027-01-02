#!/usr/bin/env node
/**
 * Does the app send anything twice as big as it has to be? (docs/adr/0130) It runs in every release (test/ship/weight.test.ts) on the very folder that is published,
 * and stops it. A limit on size only knows a number that somebody chose, and on Dec 29 it was raised past the fault; this one tries to pack each file better.
 *   node tools/weight/check.mts [<built site>] [--all]     --all: also what is under the mark
 *   node tools/weight/check.mts --raise <limit>            write down a new size limit, refused while its files could be packed better
 */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, extname, join, relative } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { filesIn } from './slim.mts';
import { look, sent } from './rules.mts';

const ROOT = fileURLToPath(new URL('../../', import.meta.url)), LIMITS = join(ROOT, 'tools/weight/limits.json'), KB = 1024;
/** Too much: this share of a file and this many bytes. many: the same for all files of a kind together, where each alone is small. */
export const MARK = { share: 0.05, bytes: 8 * KB, many: 24 * KB };
/** Asked for only when body.bin is refused (src/lifter3d/body.ts). */
const SPARE = 'src/lifter3d/body/body.txt';
/** Sent to nobody who trains: our own numbers, and the made-up rides of the tests. */
const OURS = /^(metrics|test|voice|two-mics)\//;
const over = (left, now, bytes) => left > bytes && left > now * MARK.share;

/**
 * Waste we know of and can't take out yet (limits.json, known): by the file's very bytes, so a changed or a new file is never covered, with why. All of it together
 * has to stay under this, which is less than any fault worth the name: the film man's was 750 KB.
 */
export const KNOWN_MOST = 130 * KB;
const kept = () => JSON.parse(readFileSync(LIMITS, 'utf8'));

/** Every script that a page asks for by two addresses: it is fetched twice, and runs twice. */
export function twice(files, read) {
  const at = 'https://x/', by = new Map();
  for (const page of files.filter((f) => f.endsWith('.html'))) {
    const seen = new Set(), todo = [...read(page).toString().matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^":]+\.(?:js|css)(?:\?[^"]*)?)"/g)].map((m) => new URL(m[1], at).href);
    while (todo.length) { const u = todo.pop(), f = new URL(u).pathname.slice(1); if (seen.has(u) || !files.includes(f)) continue; seen.add(u); if (!by.has(f)) by.set(f, new Set()); by.get(f).add(u); if (f.endsWith('.js')) for (const m of read(f).toString().matchAll(/(?:\bfrom|\bimport)\s*\(?\s*["'](\.[^"']+)["']/g)) todo.push(new URL(m[1], u).href); }
  }
  return [...by].filter(([, u]) => u.size > 1).map(([f]) => f);
}

/** @param site a built one @returns rows: every file, the most to win first; wrong: why it can't go out */
export async function check(site: string, { known = kept().known }: { known?: any } = {}): Promise<{ rows: Loose[], wrong: string[] }> {
  let excused = 0; const files = filesIn(site).map((f) => relative(site, f)).filter((f) => !OURS.test(f) && f !== SPARE), read = (f) => readFileSync(join(site, f)), rows = [], wrong = [], same = new Map(), kinds: Loose = {};
  const say = (f, left, now, how) => wrong.push(`${f}: ${Math.round(left / KB)} of ${Math.round(now / KB)} KB could go with nothing lost. ${how}`);
  for (const f of files) {
    const b = read(f), now = sent(f, b), r = await look(f, b, (n) => (existsSync(join(site, dirname(f), n)) ? read(join(dirname(f), n)) : null));
    if (r.stop) wrong.push(`${f}: ${r.stop}`); const old = known.find((x) => x.file === f && x.sha === createHash('sha256').update(b).digest('hex').slice(0, 16)); if (old) excused += r.left ?? 0;
    const left = old ? 0 : r.left ?? 0; rows.push({ file: f, now, left }); if (over(left, now, MARK.bytes)) say(f, left, now, r.how);
    const k = (kinds[extname(f)] ??= { left: 0, now: 0, how: r.how, n: 0 }); k.left += left; k.now += now; k.n++;
    if (now > MARK.many) { const is = createHash('sha256').update(b).digest('hex'); if (same.has(is)) wrong.push(`${f}: the same ${Math.round(now / KB)} KB as ${same.get(is)}. Keep one, and point both at it`); else same.set(is, f); }
  }
  for (const [kind, k] of Object.entries(kinds)) if (over(k.left, k.now, MARK.many)) say(`all ${k.n} ${kind} files together`, k.left, k.now, k.how);
  if (excused > KNOWN_MOST) wrong.push(`known waste is ${Math.round(excused / KB)} KB by now, and ${KNOWN_MOST / KB} is the most: take some of it out (known in tools/weight/limits.json)`);
  for (const f of twice(files, read)) wrong.push(`${f}: a page asks for it by two addresses, so it comes twice and runs twice. Name it one way in the page, and let tools/bundle put it in one file`);
  wrong.push(...manyFiles(files, read));
  return { rows: rows.sort((a, b) => b.left - a.left), wrong };
}

/** Files a page can't start without: each is a request, and before bundles it was 360 of them on the lifting page. A page that is over isn't bundled, or shares its code in too many pieces. */
export const START_FILES = 100;
export function manyFiles(files, read) {
  return files.filter((f) => /^[^/]+\.html$/.test(f)).map((f) => [f, (read(f).toString().match(/<(?:script|link)\b[^>]*?(?:src|href)="[^":]+\.(?:js|css)/g) ?? []).length + unbundled(f, files, read)]).filter(([, n]) => n > START_FILES).map(([f, n]) => `${f}: ${n} files before it can start, and ${START_FILES} is the most (tools/bundle/bundle.mts)`);
}
/** Scripts that a script of this page asks for and the page itself doesn't name: each layer of them waits for the one before. */
function unbundled(page, files, read) {
  const at = 'https://x/', named = new Set([...read(page).toString().matchAll(/<(?:script|link)\b[^>]*?(?:src|href)="([^":?]+\.[jt]s)/g)].map((m) => m[1])), todo = [...named], seen = new Set(named);
  while (todo.length) { const f = todo.pop(); if (files.includes(f)) for (const m of read(f).toString().matchAll(/\b(?:from|import)\s*["'](\.[^"']+)["']/g)) { const g = new URL(m[1], at + f).pathname.slice(1); if (!seen.has(g)) { seen.add(g); todo.push(g); } } }
  return seen.size - named.size;
}

/** Size limits that a person chose, and the files each is about. now(): the number as the check that holds it has it. */
const HELD = { lifter3d: { about: /^src\/lifter3d\/(man|body)\//, now: async () => (await import('../lifter3d/phone.mts')).SOON.kb, where: 'SOON.kb in tools/lifter3d/phone.mts' } };
/** A limit may only stand at a number whose files were tried first: how much was left in them is written beside it. */
export async function limits(rows, { held = HELD, set = kept() }: { held?: Record<string, { about: RegExp; now: () => Promise<number>|number; where: string }>; set?: any } = {}): Promise<string[]> {
  const wrong = [];
  for (const [name, { about, now, where }] of Object.entries(held)) {
    const kb = await now(), k = set[name], left = leftIn(rows, about), raise = `node tools/weight/check.mts --raise ${name}`;
    if (!k || kb > k.kb) wrong.push(`${where} went from ${k?.kb ?? 'nothing'} to ${kb} KB. First: is what it carries packed well? ${raise} looks, and writes the answer beside the limit`);
    else if (left > Math.max(k.couldGo, kb * 0.02) + 1) wrong.push(`${where}: ${left} KB of its files could go now, it was ${k.couldGo} when the limit was set. ${raise}`);
  }
  return wrong;
}
const leftIn = (rows, about) => Math.round(rows.filter((r) => about.test(r.file)).reduce((a, r) => a + r.left, 0) / KB);

/** Build the site as a release does. */
export function build(out) { execFileSync('bash', [join(ROOT, '.github/workflows/build-site.sh'), ROOT, out, 'abc1234def'], { stdio: ['ignore', 'ignore', 'inherit'] }); return out; }

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const a = process.argv.slice(2), raise = a.includes('--raise') ? a[a.indexOf('--raise') + 1] : null, own = a.find((x) => !x.startsWith('--') && x !== raise), site = own ?? build(mkdtempSync(join(tmpdir(), 'weight-')));
  const { rows, wrong } = await check(site); if (!own) rmSync(site, { recursive: true, force: true });
  if (a.includes('--all')) for (const r of rows.filter((x) => x.left > 512).slice(0, 40)) console.log(`${(r.left / KB).toFixed(1).padStart(7)} of ${(r.now / KB).toFixed(1).padStart(7)} KB  ${r.file}`);
  if (raise) {
    const h = HELD[raise]; if (!h) throw new Error(`limits: ${Object.keys(HELD)}`);
    const kb = await h.now(), left = leftIn(rows, h.about), bad = wrong.filter((w) => h.about.test(w)); bad.forEach((w) => console.error(w));
    if (bad.length || left > kb * 0.02) { console.error(`Not raised: ${left} KB of its files could go with nothing lost. Pack them first`); process.exit(1); }
    writeFileSync(LIMITS, `${JSON.stringify({ ...kept(), [raise]: { kb, couldGo: left } }, null, 1)}\n`); console.log(`${raise}: ${kb} KB, and ${left} KB of its files could still go`);
  } else { if (!own) wrong.push(...await limits(rows)); wrong.forEach((w) => console.error(w)); console.log(wrong.length ? `${wrong.length} to put right` : `${rows.length} files, nothing to win worth having`); process.exit(wrong.length ? 1 : 0); }
}
