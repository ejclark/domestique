#!/usr/bin/env node
/**
 * The disk has TypeScript, the browser always sees JavaScript: one rule, in one place (ADR 0153). The types are taken out by Node's own stripper, which puts
 * spaces where they stood, so a line and a column in the browser are the same line and column in the source, and no map is needed.
 *   node tools/ts/js.mts <built site>      every .ts in it becomes the .js that the pages ask for (build-site.sh)
 * The servers we look at the source with (tools/e2e/run.mts, tools/local/serve.mts) do the same to a file as it is asked for.
 */
import { spawnSync } from 'node:child_process';
import { existsSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import * as node from 'node:module';
import { join } from 'node:path';

/** @param text a TypeScript file @returns the same file for a browser: no types, and every script it names by its .js name */
export const js = (text        )         => plain(text).replace(/\.(m?)ts(?=['"`])/g, '.$1js');

/** The same file without its types, its names as they are: for a tool that loads the scripts itself, off the disk. */
export function plain(text        )         {
  if (!node.stripTypeScriptTypes) return text; // a Node before 22.13 has no stripper: only the laptop's copy runs on one, and it is plain already (tools/local/for-laptop.mts)
  const warn = process.emitWarning; process.emitWarning = () => {}; // "experimental", once a run: Node runs all our tools by this very code
  try { return node.stripTypeScriptTypes(text); } finally { process.emitWarning = warn; }
}

/** The file on the disk that an address means: itself, or the TypeScript it is made from. Also for a version from before the move. @returns null: no such file */
export const onDisk = (file        )                => (existsSync(file) ? file : /\.m?js$/.test(file) && existsSync(file.replace(/js$/, 'ts')) ? file.replace(/js$/, 'ts') : /\.m?ts$/.test(file) && existsSync(file.replace(/ts$/, 'js')) ? file.replace(/ts$/, 'js') : null);

/** What a browser gets for a file on the disk. */
export const served = (file        )                  => (/\.m?ts$/.test(file) ? js(readFileSync(file, 'utf8')) : readFileSync(file));

/** What is wrong with the writing of a script, or null. `node --check` says nothing about a .ts file, whatever is in it, so the types come out first. */
export function trouble(file        )                {
  let text; try { text = readFileSync(file, 'utf8'); if (/\.m?ts$/.test(file)) text = plain(text); } catch (e) { return String(e); }
  const r = spawnSync(process.execPath, ['--check', '--input-type=module', '-'], { input: text, encoding: 'utf8' });
  return r.status === 0 ? null : r.stderr.split('\n').find((l) => /Error/.test(l)) ?? 'not valid';
}

/** A whole site, in place. @returns how many */
export function emit(dir        )         {
  let n = 0;
  for (const e of readdirSync(dir, { recursive: true, withFileTypes: true })) if (e.isFile() && /\.m?ts$/.test(e.name)) {
    const at = join(e.parentPath, e.name);
    if (!at.endsWith('.d.js')) { writeFileSync(at.replace(/ts$/, 'js'), js(readFileSync(at, 'utf8'))); n++; }
    rmSync(at);
  }
  return n;
}

if (import.meta.main) console.log(`${emit(process.argv[2])} scripts`);
