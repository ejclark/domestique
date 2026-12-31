/** Rspack, just as package-lock.json here pins it (npm checks every byte against it). Fetched once a machine, whoever builds first, and never into the repository. */
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, mkdirSync, mkdtempSync, readFileSync, renameSync, rmSync } from 'node:fs';
import { homedir } from 'node:os';
import { join } from 'node:path';

const here = (f) => new URL(f, import.meta.url), FILES = ['package.json', 'package-lock.json'];
let ready = null;
export const pinned = () => (ready ??= get());
async function get() {
  const all = join(homedir(), '.cache/domestique'), home = join(all, `rspack-${createHash('sha256').update(readFileSync(here('package-lock.json'))).digest('hex').slice(0, 12)}`), lib = join(home, 'node_modules/@rspack/core/dist/index.js');
  if (!existsSync(lib)) {
    mkdirSync(all, { recursive: true }); const tmp = mkdtempSync(join(all, 'new-')); for (const f of FILES) copyFileSync(here(f), join(tmp, f));
    execFileSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: tmp, timeout: 120000, stdio: ['ignore', 'ignore', 'inherit'] });
    try { renameSync(tmp, home); } catch { rmSync(tmp, { recursive: true, force: true }); } // somebody else was first
  }
  return (await import(lib)).rspack;
}
