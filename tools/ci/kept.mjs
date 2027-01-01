/** What a check found in one version of the files, kept beside git's own things and named by what the files hold: it can't go stale, and the same version is never read twice. */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, readdirSync, renameSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
/** The newest stay; an older one is worked out again when it is asked for. */
const MOST = 40;

export function shelf()         {
  const dir = join(resolve(ROOT, execFileSync('git', ['-C', ROOT, 'rev-parse', '--git-common-dir'], { encoding: 'utf8' }).trim()), 'domestique-checks');
  mkdirSync(dir, { recursive: true });
  return dir;
}
/** @param name says what was read and of which version @param work runs only when nobody did it before */
export async function kept   (name        , work                      )             {
  const dir = shelf(), at = join(dir, `${name}.json`);
  try { return JSON.parse(readFileSync(at, 'utf8')); } catch { /* not read before, or just cleared away */ }
  const found = await work(), half = `${at}.${process.pid}`;
  writeFileSync(half, JSON.stringify(found)); renameSync(half, at); // whole or not at all: two checks often run side by side
  const old = readdirSync(dir).filter((f) => f.endsWith('.json')).map((f) => join(dir, f)).sort((a, b) => statSync(b).mtimeMs - statSync(a).mtimeMs).slice(MOST);
  for (const f of old) rmSync(f, { force: true });
  return found;
}
