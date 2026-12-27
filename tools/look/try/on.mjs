#!/usr/bin/env node
/**
 * For a moment only, gone again with a later push: a look at the next laptop version with a change on it that is on no branch yet (change.patch).
 *   node tools/look/ask.mjs run tools/look/try/on.mjs tools/critic/rest.mjs --out "{out}"
 */
import { execFileSync, spawnSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const here = fileURLToPath(new URL('./', import.meta.url)), base = readFileSync(`${here}base.txt`, 'utf8').trim(), to = '/tmp/changed', git = (...a) => execFileSync('git', a, { stdio: 'inherit' });
git('fetch', '-q', '--depth', '1', 'https://github.com/ejclark/domestique', base);
git('worktree', 'add', '-q', '--detach', to, base);
execFileSync('git', ['apply', `${here}change.patch`], { cwd: to, stdio: 'inherit' });
execFileSync('sh', ['-c', 'git add -A && git -c user.name=look -c user.email=look@example.com commit -qm look'], { cwd: to });
const [tool, ...args] = process.argv.slice(2), own = here + tool; // a tool of this folder, or one of the changed version's
const r = spawnSync(process.execPath, [existsSync(own) ? own : tool, ...args], { cwd: to, stdio: 'inherit' });
process.exit(r.status ?? 1);
