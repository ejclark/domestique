#!/usr/bin/env node
/**
 * Where does the lifting page name a single lift? One screen shows every lift, so what is tested on it once holds for all of them, for as long as its code doesn't know them by
 * name. What a lift needs differently is a row of data in library.js; its drawing, pose and words are its own and are checked when that lift is added or changed (ADR 0131).
 *
 *   node tools/strength/by-name.mjs          the shared code that names single lifts, the most first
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

/** Words that are something else as well: a muscle, a line of a table, a movement. Only in quotes do the last two mean the lift, and the first can't be told apart. */
const ALSO = { triceps: 'never', row: 'quoted', curl: 'quoted' };
/** What belongs to one lift: its row of data, its pose, words, drawing and lesson. Checked when that lift is added or changed. */
export const OWN = /^(library|program)\.js$|^(moves|technique-sheets|teaching|leads|lesson)\//;

/** The lifts a piece of code names, each as often as it does: 'row', "row" or row: as a key. @param {string} text @param {string[]} ids */
export function named(text, ids = Object.keys(EXERCISES)) {
  const c = code(text);
  return ids.filter((id) => ALSO[id] !== 'never').flatMap((id) => { const n = (c.match(new RegExp(`(['"\`])${id}\\1${ALSO[id] ? '' : `|(?<=[{,]\\s*)${id}(?=\\s*:)`}`, 'g')) ?? []).length; return n ? [[id, n]] : []; });
}

/** @returns {{file: string, times: number, lifts: string[]}[]} */
export function byName() {
  return walk('src/strength').map((file) => { const got = named(readFileSync(join(ROOT, file), 'utf8')); return { file: file.replace('src/strength/', ''), times: got.reduce((a, [, n]) => a + n, 0), lifts: got.map(([id]) => id) }; })
    .filter((r) => r.times).sort((a, b) => b.times - a.times);
}

/** The page's shared code that names some lifts: a table with a row for every one of them is data, wherever it stands. @returns {Record<string, string[]>} */
export const shared = () => Object.fromEntries(byName().filter((r) => !OWN.test(r.file) && r.lifts.length < Object.keys(EXERCISES).length - Object.keys(ALSO).length).map((r) => [r.file, r.lifts]));

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const all = Object.entries(shared()).sort((a, b) => b[1].length - a[1].length);
  console.log(process.argv.includes('--json') ? JSON.stringify(Object.fromEntries(all)) : `${all.map(([f, l]) => `${String(l.length).padStart(3)}  ${f}: ${l.join(' ')}`).join('\n')}\n${all.reduce((n, [, l]) => n + l.length, 0)} in all, in ${all.length} files`);
}
