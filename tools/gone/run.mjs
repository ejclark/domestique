#!/usr/bin/env node
/**
 * What did the old version have that the new one lacks? Nobody remembers what isn't there any more, so the page says it: both versions are
 * walked the same way in a real browser, every door opened (doors.mjs), one workout lived through (tools/critic/walk.mjs), and whatever the
 * old one said, showed or offered and the new one doesn't is listed (compare.mjs). No AI. On trial (docs/gone.md): it reports, it stops nothing.
 *
 *   node tools/gone/run.mjs --before <commit> --after <commit> --out <dir> [--said <file>]    about 6 minutes, needs Chrome
 *   node tools/gone/run.mjs --out <dir> --proof [--after <commit>]                           can it see? one version twice, and once with things taken out
 *   node tools/gone/run.mjs --from <dir> [--said <file>]                                      the report again from what was met, no browser
 *
 * Leaves met.json (all that was met) and report.txt. --said: a file with a line for each loss that was meant, "what: why".
 */
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { findChrome, serve } from '../e2e/run.mjs';
import { compare, report } from './compare.mjs';
import { doors } from './doors.mjs';
import { wordsIn } from './words.mjs';

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const run = promisify(execFile);
const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8' }).trim();

/** Taken out of a throwaway copy for --proof: a line on a screen, a line said out loud, a button deep in a workout. */
export const PLANTS = [
  { file: 'src/strength/week-view.js', from: 'a few of the smaller lifts change for variety. ', to: '', lost: 'smaller lifts change for variety', kind: 'words' },
  { file: 'src/strength/kick-up.js', from: /Knees kick them up, one, then the other\./g, to: '', lost: 'Knees kick them up', kind: 'says' },
  { file: 'strength.css', from: /$/, to: '\n#drop { display: none !important; }\n', lost: 'Skip this lift', kind: 'button' },
];

/** Everything one checkout says, shows and offers. Its own walk lives through the workout: every version keeps that one working. */
export async function gather(root, out, chrome) {
  const got = { trouble: [], code: wordsIn(root) };
  const site = await serve(root);
  try { got.doors = await doors({ url: site.url, chrome }); } catch (e) { got.trouble.push(`the doors: ${e.message}`); }
  site.close();
  const walk = join(existsSync(join(root, 'tools/critic/walk.mjs')) ? root : ROOT, 'tools/critic/walk.mjs');
  got.walks = await Promise.all([['phone', []], ['laptop', ['--laptop']]].map(async ([name, more]) => {
    const dir = join(out, name);
    try { await run(process.execPath, [walk, '--root', root, '--out', dir, ...more], { maxBuffer: 1 << 26, env: { ...process.env, CHROME: chrome } }); } catch (e) { got.trouble.push(`the workout, ${name}: ${String(e.stderr || e.message).trim().split('\n').at(-1)}`); }
    const file = join(dir, 'walk.jsonl');
    const rows = existsSync(file) ? readFileSync(file, 'utf8').trim().split('\n').map((l) => JSON.parse(l)) : [];
    return { name, rows: rows.filter((r) => ['PICTURE', 'IT SAYS', 'SCREEN'].includes(r.who)).map(({ s, who, what, why, shows, gone }) => ({ s, who, what, why, shows, gone })) };
  }));
  return got;
}

async function main(a) {
  const opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  const said = opt('--said') ? readFileSync(opt('--said'), 'utf8').split('\n').map((l) => l.trim()).filter(Boolean) : [];
  if (opt('--from')) { const m = JSON.parse(readFileSync(join(opt('--from'), 'met.json'), 'utf8')); return report(m.before, m.after, said); }
  const chrome = findChrome();
  if (!chrome) throw new Error('no Chrome found (set CHROME=/path/to/chrome)');
  if (!opt('--out')) throw new Error('--out <dir> is needed');
  const out = resolve(opt('--out'));
  const tmp = mkdtempSync(join(tmpdir(), 'gone-'));
  const at = (name, commit) => { const root = join(tmp, name); git('worktree', 'add', '--detach', '-f', root, commit); return root; };
  const proof = a.includes('--proof');
  const after = opt('--after', 'HEAD');
  const roots = proof ? { before: at('one', after), after: at('two', after), planted: at('three', after) } : { before: at('before', opt('--before', 'origin/main')), after: at('after', after) };
  if (proof) for (const p of PLANTS) { const f = join(roots.planted, p.file); const was = readFileSync(f, 'utf8'); const now = was.replace(p.from, p.to); if (now === was) throw new Error(`nothing to take out of ${p.file} any more: "${p.lost}" (PLANTS, tools/gone/run.mjs)`); writeFileSync(f, now); }
  try {
    const met = Object.fromEntries(await Promise.all(Object.entries(roots).map(async ([k, root]) => [k, await gather(root, join(tmp, 'walks', k), chrome)])));
    mkdirSync(out, { recursive: true });
    writeFileSync(join(out, 'met.json'), JSON.stringify(met));
    let text = report(met.before, met.after, said);
    if (proof) {
      const lost = compare(met.before, met.planted, met.planted.code);
      const twice = compare(met.before, met.after, met.after.code);
      const found = PLANTS.map((p) => `${lost.gone.some((g) => g.kind === p.kind && g.text.includes(p.lost)) ? 'found ' : 'MISSED'} ${p.kind}: ${p.lost}`);
      const extra = lost.gone.filter((g) => !PLANTS.some((p) => g.text.includes(p.lost)));
      text = `Taken out on purpose:\n${found.map((x) => `  ${x}`).join('\n')}\n  other lines it called gone there: ${extra.length}${extra.map((g) => `\n    ${g.kind}: ${g.text.slice(0, 100)} (${g.where.slice(0, 100)})`).join('')}\nOne version walked twice: ${twice.gone.length} gone, ${twice.reworded.length} reworded, ${twice.farther.length} farther${[...twice.gone, ...twice.reworded].slice(0, 20).map((g) => `\n    ${g.kind}: ${g.text.slice(0, 100)} (${g.where.slice(0, 100)})`).join('')}\nTrouble: ${Object.values(met).flatMap((m) => m.trouble).join(' | ') || 'none'}\n`;
    }
    writeFileSync(join(out, 'report.txt'), text);
    return text;
  } finally {
    for (const r of Object.values(roots)) { try { git('worktree', 'remove', '--force', r); } catch { /* the folder goes below */ } }
    rmSync(tmp, { recursive: true, force: true });
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) main(process.argv.slice(2)).then((t) => { console.log(t); process.exit(0); }, (e) => { console.error(e.message); process.exit(1); });
