#!/usr/bin/env node
/**
 * Where does the lifting page name a single lift? One screen shows every lift, so what is tested on it once holds for all of them, for as long as its code doesn't know them by
 * name. What a lift needs differently is a row of data in library.js; its drawing, pose and words are its own and are checked when that lift is added or changed (ADR 0131).
 *
 *   node tools/strength/by-name.mjs          every file that names lifts, the most first
 *   node tools/strength/by-name.mjs --json
 */
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { EXERCISES } from '../../src/strength/library.js';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const walk = (dir) => readdirSync(join(ROOT, dir), { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(dir, e.name)) : e.name.endsWith('.js') ? [join(dir, e.name)] : []));
/** The code without what is only said about it. */
const code = (text) => text.replace(/\/\*[\s\S]*?\*\//g, '').replace(/(^|[\s;{(,])\/\/.*$/gm, '$1');

/** The lifts a piece of code names, each as often as it does: 'row', "row" or row: as a key. @param {string} text @param {string[]} ids */
export function named(text, ids = Object.keys(EXERCISES)) {
  const c = code(text);
  return ids.flatMap((id) => { const n = (c.match(new RegExp(`(['"\`])${id}\\1|(?<=[{,]\\s*)${id}(?=\\s*:)`, 'g')) ?? []).length; return n ? [[id, n]] : []; });
}

/** @returns {{file: string, times: number, lifts: string[]}[]} */
export function byName() {
  return walk('src/strength').map((file) => { const got = named(readFileSync(join(ROOT, file), 'utf8')); return { file: file.replace('src/strength/', ''), times: got.reduce((a, [, n]) => a + n, 0), lifts: got.map(([id]) => id) }; })
    .filter((r) => r.times).sort((a, b) => b.times - a.times);
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = byName();
  console.log(process.argv.includes('--json') ? JSON.stringify(all) : all.map((r) => `${String(r.times).padStart(4)}  ${r.file}  (${r.lifts.length} lifts)`).join('\n'));
}
