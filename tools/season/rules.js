/**
 * The app's own rules, loaded from any copy of the app: this folder, another commit, or a copy with one thing changed. The
 * season asks these for every decision; nothing here or in season.js knows a rule by heart.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

export const REPO = fileURLToPath(new URL('../..', import.meta.url));
const FILES = ['library', 'program', 'week-plan', 'build-up', 'planner', 'session', 'next-load', 'progression', 'store', 'summary', 'lift-rows', 'render', 'finish-line'];

/** @param {string} [dir] a copy of the app @returns {Promise<object>} everything those files export, in one object */
export async function loadRules(dir = REPO) {
  const all = await Promise.all(FILES.map((f) => import(pathToFileURL(join(dir, 'src', 'strength', `${f}.js`)).href)));
  return Object.assign({}, ...all);
}

const folder = () => mkdtempSync(join(tmpdir(), 'domestique-season-'));

/** The app's rules as another commit has them. @param {string} ref @returns {string} the folder */
export function copyAt(ref) {
  const dir = folder();
  execFileSync('tar', ['-x', '-C', dir], { input: execFileSync('git', ['-C', REPO, 'archive', '--format=tar', ref, 'src', 'package.json'], { maxBuffer: 1 << 28 }) });
  return dir;
}

/** A copy with a few lines changed. @param {[string, string, string][]} edits file, what is there, what it becomes @param {string} [from] */
export function copyWith(edits, from = REPO) {
  const dir = folder();
  mkdirSync(join(dir, 'src'), { recursive: true });
  cpSync(join(from, 'src'), join(dir, 'src'), { recursive: true });
  cpSync(join(from, 'package.json'), join(dir, 'package.json'));
  for (const [file, was, is] of edits) {
    const text = readFileSync(join(dir, file), 'utf8');
    if (text.split(was).length !== 2) throw new Error(`"${was.slice(0, 60)}" is in ${file} ${text.split(was).length - 1} times: this change no longer fits`);
    writeFileSync(join(dir, file), text.replace(was, () => is));
  }
  return dir;
}
