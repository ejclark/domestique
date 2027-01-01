/**
 * The app's own rules, loaded from any copy of the app: this folder, another commit, or a copy with one thing changed. The
 * season asks these for every decision; nothing here or in season.ts knows a rule by heart.
 */
import { execFileSync } from 'node:child_process';
import { cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { onDisk } from '../ts/js.mts';

export const REPO = fileURLToPath(new URL('../..', import.meta.url));
const FILES = ['library', 'program', 'week-plan', 'build-up', 'planner', 'session', 'next-load', 'progression', 'store', 'summary', 'lift-rows', 'render', 'finish-line'];
/** Not in every version: the count that times a set, and the limits on a raise. */
const LATER = ['pace', 'limits', 'limits-live'];

/** @param dir a copy of the app @returns everything those files export, in one object */
export async function loadRules(dir: string = REPO): Promise<Loose> {
  const all = await Promise.all(FILES.map((f) => import(pathToFileURL(onDisk(join(dir, 'src', 'strength', `${f}.ts`))).href)));
  const more = LATER.map((f) => onDisk(join(dir, 'src', 'strength', `${f}.ts`))).filter(Boolean);
  return Object.assign({}, ...all, ...(await Promise.all(more.map((f) => import(pathToFileURL(f).href)))));
}

const folder = () => mkdtempSync(join(tmpdir(), 'domestique-season-'));

/** The app's rules as another commit has them. @returns the folder */
export function copyAt(ref: string): string {
  const dir = folder();
  execFileSync('tar', ['-x', '-C', dir], { input: execFileSync('git', ['-C', REPO, 'archive', '--format=tar', ref, 'src', 'package.json'], { maxBuffer: 1 << 28 }) });
  return dir;
}

/** A copy with a few lines changed. @param edits file, what is there, what it becomes */
export function copyWith(edits: [string, string, string][], from: string = REPO) {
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
