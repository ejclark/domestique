/**
 * Where the eval tools read their task bank from. The frozen bank in the
 * repo is the default; `--bank <path>` points render, score and evidence
 * at any other file in the same format (relative paths resolve from the
 * current directory), so a bank kept outside the repo can be measured with
 * the same tools without its tasks ever landing here.
 */
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

/** The frozen task bank. */
export const DEFAULT_BANK = fileURLToPath(new URL('../../test/ux/tasks.json', import.meta.url));

/** Options that take a value, so their values never read as positional args. */
const VALUED = new Set(['--bank', '--out', '--ids', '--area', '--batch', '--commit', '--date', '--method', '--personas', '--mode', '--slice', '--round']);

/**
 * The bank path named by `--bank`, else the default.
 * @param {string[]} argv
 * @returns {string} an absolute path
 */
export function bankPath(argv) {
  const i = argv.indexOf('--bank');
  if (i < 0) return DEFAULT_BANK;
  const p = argv[i + 1];
  if (!p || p.startsWith('--')) throw new Error('--bank needs a path');
  return resolve(p);
}

/**
 * Read and check a bank: it must have a tasks array and a personas map.
 * @param {string} [path]
 * @returns {{personas: Record<string, string>, tasks: object[]}}
 */
export function loadBank(path = DEFAULT_BANK) {
  const bank = JSON.parse(readFileSync(path, 'utf8'));
  if (!Array.isArray(bank.tasks) || !bank.personas || typeof bank.personas !== 'object') throw new Error(`${path}: not a task bank (needs tasks and personas)`);
  return bank;
}

/**
 * Arguments that are neither options nor an option's value.
 * @param {string[]} argv
 */
export function positionals(argv) {
  return argv.filter((a, i) => !a.startsWith('--') && !VALUED.has(argv[i - 1]));
}
