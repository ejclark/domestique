#!/usr/bin/env node
/**
 * Keeps what the last releases had and this one hasn't, for a few days: a page that was opened before a release can still load a piece it asks for later (the 3D
 * lifter, a lift's lesson). Scripts and styles by their own names, since a changed one has a new name; a shape keeps its name when it changes, so the old one
 * stays as b/is/<hash>, where sw.ts looks. Reads the live site; when that can't be done the release goes out without them, as every release did before.
 *   node tools/weight/keep.mts <built site> <address of the live site> [<source>]     source: whose scripts to look for by name, if what is live was never bundled
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';
import { hashOf } from './list.mts';
import { filesIn } from './slim.mts';

const DAYS = 3, MOST = 40e6, NAME = 'kept.json';
/** One file kept for a while. from: what the live site calls it; gone: when a release first went without it. */
type Kept = { from: string; hash: string|null; gone: number };
/** @param get a file of the live site, or null @param names scripts to look for by name, should the live site be from before there were lists @returns what was kept */
export async function keep(site: string, get: (path: string) => Promise<Buffer|null>, names: string[] = [], now: number = Date.now()): Promise<string[]> {
  const json = async (f) => { try { return JSON.parse(String((await get(f)) ?? 'null')); } catch { return null; } }, was: Record<string, Kept> = (await json(NAME)) ?? {}, live: { files: Record<string, string|null> } = (await json('files.json')) ?? { files: Object.fromEntries(names.map((f) => [f, null])) };
  const mine = existsSync(join(site, 'files.json')) ? JSON.parse(readFileSync(join(site, 'files.json'), 'utf8')).files : Object.fromEntries(Object.keys(live.files).filter((f) => existsSync(join(site, f))).map((f) => [f, hashOf(readFileSync(join(site, f)))])), have = new Set(Object.values(mine)), want: Record<string, Kept> = {};
  for (const [f, is] of Object.entries(was)) if (now - is.gone < DAYS * 86400000) want[f] = is;
  for (const [f, hash] of Object.entries(live.files)) if (mine[f] !== hash) { if (f.startsWith('b/') || !hash) want[f] = { from: f, hash, gone: now }; else if (f.endsWith('.bin')) want[`b/is/${hash}.bin`] = { from: f, hash, gone: now }; }
  const all = Object.entries(want).filter(([f]) => /^(b\/(is\/)?[\w-]+\.([jt]s|css|bin)|src\/([\w-]+\/)*[\w-]+\.[jt]s)$/.test(f) && !have.has(want[f].hash) && !existsSync(join(site, f))).sort((a, b) => b[1].gone - a[1].gone), got: Record<string, Kept> = {}; let room = MOST;
  await Promise.all(Array.from({ length: 16 }, async () => { while (all.length && room > 0) {
    const [f, is] = all.shift(), bytes = (await get(is.from).catch(() => null)) ?? null; if (!bytes || (is.hash && hashOf(bytes) !== is.hash)) continue; // half a file, or another one, helps nobody
    room -= bytes.length; mkdirSync(dirname(join(site, f)), { recursive: true }); writeFileSync(join(site, f), bytes); got[f] = { from: f, hash: hashOf(bytes), gone: is.gone };
  } }));
  writeFileSync(join(site, NAME), JSON.stringify(got)); return Object.keys(got);
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const [site, from, src] = process.argv.slice(2), names = src ? filesIn(join(src, 'src')).filter((f) => /\.[jt]s$/.test(f)).map((f) => relative(src, f).replace(/ts$/, 'js')) : [];
  const get = async (path) => { const r = await fetch(new URL(path, from), { cache: 'no-store', signal: AbortSignal.timeout(20000) }); return r.ok ? Buffer.from(await r.arrayBuffer()) : null; };
  try { console.log(`kept from the last releases: ${(await keep(site, get, names)).length} files`); } catch (e) { console.error(`::warning::nothing kept from the last release: ${e.message}`); }
}
