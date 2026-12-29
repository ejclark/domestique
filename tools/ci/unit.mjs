#!/usr/bin/env node
/**
 * Which test files one machine of the gate runs (ADR 0105). `npm test` on a desk still runs them all.
 *
 *   node --test $(node tools/ci/unit.mjs --part 1/2)
 *
 * The files are the ones package.json's own `test` names, so there is one list. They are shared by the seconds in
 * unit-times.json: a stale number makes a part slower, never drops a file.
 */
import { readdirSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { partOf, shares } from '../e2e/parts.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const { seconds } = JSON.parse(readFileSync(new URL('./unit-times.json', import.meta.url), 'utf8'));
/** A file nobody timed: nearly all of them take less than this. */
const UNTIMED = 0.5;

/** The patterns in a `node --test ...` line. @param {string} script @returns {(file: string) => boolean} whether it names this file */
export function matching(script) {
  const globs = script.split(/\s+/).filter((w) => w.endsWith('.test.js'));
  if (!globs.length) throw new Error(`"${script}" names no test files`);
  const each = globs.map((g) => new RegExp(`^${g.replace(/[.+?^${}()|[\]\\]/g, '\\$&').replaceAll('*', '[^/]*')}$`));
  return (file) => each.some((r) => r.test(file));
}

/** Every file `npm test` runs, sorted. @returns {string[]} */
export function testFiles(root = ROOT) {
  const names = matching(JSON.parse(readFileSync(`${root}package.json`, 'utf8')).scripts.test);
  return readdirSync(`${root}test`, { recursive: true }).map((f) => `test/${f.replaceAll('\\', '/')}`).filter(names).sort();
}

/** One machine's files. @param {string} part "1/2" @returns {string[]} */
export function partFiles(part, files = testFiles(), times = seconds) {
  const { n, of } = partOf(part);
  const mine = shares(files.map((name) => ({ name })), of, times, UNTIMED)[n - 1].map((f) => f.name);
  if (!mine.length) throw new Error(`part ${part} has no test files`);
  return mine;
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  console.log(partFiles(process.argv[process.argv.indexOf('--part') + 1]).join('\n'));
}
