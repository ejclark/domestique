#!/usr/bin/env node
/**
 * Deploy shots: one folder of before/after artifacts per deploy, for the
 * owner to rate it from (docs/deploy-shots.md).
 *
 *   node tools/deploy-shots/run.mts --before <sha> --after <sha> --out <dir>
 *   node tools/deploy-shots/run.mts --before X --after X --out dir --control   # noise check: must keep nothing
 *   node tools/deploy-shots/run.mts range     # CI: before=, after=, short= for $GITHUB_OUTPUT
 *   node tools/deploy-shots/run.mts index <index.json> <sha> <run>   # CI: add, print folders to drop
 *
 * The folder: before-/after-<screen>-<theme>.png for screens whose pixels
 * differ (shots.mts), voice-diff.md when coaching files changed (voice.mts),
 * numbers.md when the after-ride numbers changed, NOTE.md always, and
 * meta.json (what ran, how long). Both commits are checked out as git
 * worktrees in a temp folder and removed after. Synthetic data only.
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync, existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findChrome } from '../e2e/run.mts';
import { classify, themesFor, keepPairs, pairFiles, voiceDiff, numbersDiff, noteText, pickBefore, updateIndex, SCREENS } from './plan.mts';
import { comparePng } from './png.mts';
import { RIDES } from './voice.mts';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const git = (...a) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8', maxBuffer: 64 << 20 }).trim();

/** Run voice.mts on a checkout for some rides; resolves its JSON. */
function voiceOf(root, rides) {
  return new Promise((resolve, reject) => {
    const p = spawn(process.execPath, [join(ROOT, 'tools/deploy-shots/voice.mts'), '--root', root, '--rides', rides.join(',')], { stdio: ['ignore', 'pipe', 'pipe'] });
    let out = '';
    let err = '';
    p.stdout.on('data', (d) => (out += d));
    p.stderr.on('data', (d) => (err += d));
    p.on('exit', (code) => (code === 0 ? resolve(JSON.parse(out)) : reject(new Error(`voice.mts failed: ${err.slice(-300)}`))));
  });
}

/** Both checkouts' spoken lines, the rides split over two processes each. */
async function voices(roots) {
  const halves = [RIDES.filter((_, i) => i % 2 === 0), RIDES.filter((_, i) => i % 2 === 1)];
  const res = await Promise.all(Object.values(roots).flatMap((root) => halves.map((h) => voiceOf(root, h))));
  const join2 = (a, b) => ({ harness: a.harness, rides: [...a.rides, ...b.rides] });
  return { before: join2(res[0], res[1]), after: join2(res[2], res[3]) };
}

type Kept = { screen: string, theme: string, kept: boolean, changed: number|null, strong: number|null, dh: number|null, box: ReturnType<typeof comparePng>['box'] };
/** meta.json: what was looked at, and how long it took. */
type Meta = {
  before: string, after: string, paths: number, kinds: ReturnType<typeof classify>, themes: string[], ms: Record<string, number>, skipped: string[],
  screens?: Kept[], voice?: { harness: { before: string, after: string }, rides: number, changed: number }, kept?: string[],
};

/**
 * Make the folder for a range.
 * @param o
 *   control: shoot and ride every screen even if no path calls for it (run it with before = after to measure noise)
 */
export async function deployShots({ before, after, out, chrome = findChrome(), control = false }: {before: string, after: string, out: string, chrome?: string|null, control?: boolean}) {
  const t0 = Date.now();
  before = git('rev-parse', before);
  after = git('rev-parse', after);
  mkdirSync(out, { recursive: true });
  const paths = git('diff', '--name-only', before, after).split('\n').filter(Boolean);
  const subjects = git('log', '--no-merges', '--format=%s', '--reverse', `${before}..${after}`).split('\n').filter(Boolean);
  const kinds = classify(paths);
  if (control) Object.assign(kinds, { visual: true, voice: true }); // a self-check: the same commit both sides must keep nothing
  const styled = paths.filter((p) => /\.(css|html)$/.test(p) || p === 'src/theme.ts');
  const themes = control ? ['day', 'night'] : themesFor(paths, styled.length ? git('diff', before, after, '--', ...styled) : '');
  const meta: Meta = { before, after, paths: paths.length, kinds, themes, ms: {} as Record<string, number>, skipped: [] };
  let pairs = [];
  let voice = null;
  let numbers = null;
  if (kinds.visual || kinds.voice) {
    const tmp = mkdtempSync(join(tmpdir(), 'deploy-shots-'));
    const roots = { before: join(tmp, 'before'), after: join(tmp, 'after') };
    git('worktree', 'add', '--detach', '-f', roots.before, before);
    git('worktree', 'add', '--detach', '-f', roots.after, after);
    try {
      const tasks = [];
      if (kinds.visual) {
        if (!chrome) meta.skipped.push('screens: no Chrome on this machine');
        else {
          tasks.push((async () => {
            const t = Date.now();
            const { shootCheckouts } = await import('./shots.mts');
            const shots = await shootCheckouts({ roots, screens: SCREENS, themes, chrome });
            const list = [];
            for (const screen of SCREENS) {
              for (const theme of themes) {
                const k = `${screen}|${theme}`;
                const b = shots.before[k];
                const a = shots.after[k];
                if (b?.error || a?.error) {
                  meta.skipped.push(`${screen} (${theme}): ${b?.error ?? a?.error}`);
                  continue;
                }
                list.push({ screen, theme, before: b?.png ?? null, after: a?.png ?? null, diff: b?.png && a?.png ? comparePng(b.png, a.png) : null });
              }
            }
            pairs = keepPairs(list);
            for (const p of pairs) {
              const f = pairFiles(p);
              if (p.before) writeFileSync(join(out, f.before), p.before);
              if (p.after) writeFileSync(join(out, f.after), p.after);
            }
            meta.screens = list.map((s) => ({ screen: s.screen, theme: s.theme, kept: pairs.some((p) => p.screen === s.screen && p.theme === s.theme), changed: s.diff?.changed ?? null, strong: s.diff?.strong ?? null, dh: s.diff?.dh ?? null, box: s.diff?.box ?? null }));
            const nd = numbersDiff(shots.before.numbers ?? null, shots.after.numbers ?? null);
            if (nd.changed) {
              numbers = nd;
              writeFileSync(join(out, 'numbers.md'), nd.md);
            }
            meta.ms.screens = Date.now() - t;
          })());
        }
      }
      if (kinds.voice) {
        tasks.push((async () => {
          const t = Date.now();
          try {
            const v = await voices(roots);
            voice = voiceDiff(v.before.rides, v.after.rides);
            meta.voice = { harness: { before: v.before.harness, after: v.after.harness }, rides: RIDES.length, changed: voice.changed };
            writeFileSync(join(out, 'voice-diff.md'), voice.md);
          } catch (err) {
            meta.skipped.push(`voice: ${err.message}`);
          }
          meta.ms.voice = Date.now() - t;
        })());
      }
      await Promise.all(tasks);
    } finally {
      for (const r of Object.values(roots)) {
        try {
          git('worktree', 'remove', '--force', r);
        } catch {
          /* removed below */
        }
      }
      rmSync(tmp, { recursive: true, force: true });
    }
  }
  const note = noteText({ before, after, subjects, kinds, pairs, voice, numbers, skipped: meta.skipped });
  writeFileSync(join(out, 'NOTE.md'), note);
  meta.ms.total = Date.now() - t0;
  meta.kept = pairs.map((p) => `${p.screen}-${p.theme}:${p.status}`);
  writeFileSync(join(out, 'meta.json'), `${JSON.stringify(meta, null, 2)}\n`);
  return { note, meta };
}

/** CI: the range to show, from the workflow's environment. */
function range() {
  const env = process.env;
  const after = git('rev-parse', env.AFTER || 'HEAD');
  let before = env.BEFORE ? git('rev-parse', env.BEFORE) : '';
  if (!before) {
    const parent = git('rev-parse', `${after}^`);
    let runs = [];
    if (env.RUN_ID) {
      try {
        const json = execFileSync('gh', ['api', `repos/${env.GITHUB_REPOSITORY}/actions/workflows/deploy.yml/runs?branch=main&event=push&status=success&per_page=30`], { encoding: 'utf8' });
        runs = JSON.parse(json).workflow_runs ?? [];
      } catch (err) {
        console.error(`could not list deploy runs (${err.message}); comparing with the parent`);
      }
    }
    before = pickBefore(runs, { runId: Number(env.RUN_ID) || null, after, parent });
    try {
      git('cat-file', '-e', `${before}^{commit}`);
    } catch {
      before = parent;
    }
  }
  console.log(`before=${before}\nafter=${after}\nshort=${after.slice(0, 7)}`);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  if (args[0] === 'range') range();
  else if (args[0] === 'index') {
    const [, file, sha, run] = args;
    const index = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : [];
    const note = existsSync(join(file, '..', sha, 'NOTE.md')) ? readFileSync(join(file, '..', sha, 'NOTE.md'), 'utf8').split('\n')[2] ?? '' : '';
    const r = updateIndex(index, { sha, at: new Date().toISOString(), run, note });
    writeFileSync(file, `${JSON.stringify(r.index, null, 2)}\n`);
    for (const d of r.drop) console.log(d);
  } else {
    const r = await deployShots({ before: opt('--before'), after: opt('--after') ?? 'HEAD', out: opt('--out') ?? join(ROOT, 'tools/deploy-shots/out'), control: args.includes('--control') });
    console.log(r.note);
    console.log(JSON.stringify({ ms: r.meta.ms, kept: r.meta.kept, skipped: r.meta.skipped }));
    // readable from the API as a check-run annotation, without the artifact host
    if (process.env.GITHUB_ACTIONS) console.log(`::notice title=deploy shots::${r.note.split('\n')[2]} kept=${r.meta.kept.join(',') || 'none'} ms=${r.meta.ms.total}`);
  }
}
