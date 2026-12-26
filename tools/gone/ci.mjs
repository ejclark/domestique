/** On GitHub's machine, which has a Chrome: gather two versions and pack what was met (docs/deploy-shots.md, the control run). */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { gather } from './run.mjs';

export async function twoVersions({ before, after, out }) {
  mkdirSync(out, { recursive: true });
  const tmp = mkdtempSync(join(tmpdir(), 'gone-'));
  const notes = [];
  const two = [['old', before], ['new', after]];
  for (const [name, sha] of two) execFileSync('git', ['worktree', 'add', '--detach', '-f', join(tmp, name), sha]);
  await Promise.all(two.map(async ([name, sha]) => {
    const root = join(tmp, name);
    const t0 = Date.now();
    const got = await gather(root, join(tmp, 'met', name), { pictures: true });
    notes.push(`${name} ${sha.slice(0, 7)}: ${Math.round((Date.now() - t0) / 1000)} s; ${got.doors?.map((d) => `${d.who} ${d.places.length} places, ${d.shut.length} shut`).join('; ')}; trouble: ${got.trouble.join(' | ') || 'none'}`);
    console.log(notes.at(-1));
  }));
  execFileSync('tar', ['-czf', join(out, 'met.tar.gz'), '-C', join(tmp, 'met'), 'old/met.json', 'new/met.json']);
  writeFileSync(join(out, 'NOTE.md'), `# Two versions, everything met\n\n${notes.join('\n')}\n`);
  writeFileSync(join(out, 'meta.json'), '{}\n');
}
