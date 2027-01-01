/**
 * Our files, by name, for whatever goes over them: what git tracks and what is new and not ignored. It stops when it finds none. Three checks passed for a
 * night on no file at all, because they looked for .js when every script had become .ts (docs/lessons/a-check-that-read-nothing-stayed-green.md).
 */
import { execFileSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
let all           = [];

/** @param which the names wanted, from the top of the repo: /^src\/.*\.ts$/ @param but those left out */
export function files(which        , but         )           {
  if (!all.length) all = execFileSync('git', ['-C', ROOT, 'ls-files', '--cached', '--others', '--exclude-standard'], { encoding: 'utf8', maxBuffer: 1e8 }).split('\n').filter((f) => f && existsSync(join(ROOT, f)));
  const found = all.filter((f) => which.test(f) && !but?.test(f));
  if (!found.length) throw new Error(`no file of ours is called ${which}${but ? `, leaving out ${but}` : ''}: this would pass on nothing`);
  return found;
}
