#!/usr/bin/env node
/**
 * Did a change of types change what runs? Every script that differs from a base, types taken out and squeezed by the release's own minifier, before against after (ADR 0153).
 *   node tools/types/same.mts [base, or else origin/main]     names each one that runs differently, with the first place, for a look by eye
 */
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { pinned } from '../bundle/rspack.mts';
import { plain } from '../ts/js.mts';

const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 1e9 }), rspack = await pinned();
const base = git('merge-base', 'HEAD', process.argv[2] ?? 'origin/main').trim();
/** A stand-in is what it was given (made-up.mts hands it straight back), so its name is no difference. */
const given = (text: string): string => { const own = text.replace(/^import \{ madeUp \} from '[^']*types\/made-up\.mts';$/m, ''); return own === text ? text : own.replace(/\bmadeUp\(/g, '('); };
/** What runs, without what only reads: no types, no notes, no spaces. */
const runs = async (text: string): Promise<string> => (await rspack.experiments.swc.minify(plain(given(text.replace(/^#!.*/, ''))), { module: true, compress: true, mangle: false, format: { comments: false } })).code;
const files = git('diff', '--name-only', '--diff-filter=M', base, '--', '*.ts', '*.mts').split('\n').filter((f) => f && !f.endsWith('.d.ts'));
let same = 0;
for (const f of files) {
  const [was, now] = await Promise.all([runs(git('show', `${base}:${f}`)), runs(readFileSync(f, 'utf8'))]);
  if (was === now) { same += 1; continue; }
  const at = [...was].findIndex((c, i) => c !== now[i]), near = (t: string) => t.slice(Math.max(0, at - 50), at + 90);
  console.log(`${f}\n  was ${near(was)}\n  now ${near(now)}`);
}
console.log(`${same} of ${files.length} changed scripts run just as before`);
