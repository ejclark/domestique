#!/usr/bin/env node
/**
 * The ratchet on types (ADR 0153): a change may bring no complaint that the code it starts from didn't have, and no new hole. What was there may stay until somebody
 * gets to it, so the pile only shrinks. Nobody keeps a list: the checker reads both versions, this one and the one it starts from, in about 3 s each.
 *   node tools/types/check.mts [--base origin/main] [--list src/strength] [--json]     --list: what is still open in a folder, for whoever clears it
 * Strict: a folder named there is held to every strict rule and to none open. A folder is added when it is clean and never taken out (this check says so too).
 */
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync, symlinkSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { kept } from '../ci/kept.mts';
import { comingIn } from '../coach/ratchet.mts';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
type Found = { file: string, line: number, code: string, says: string };

/** The checker, as package-lock.json pins it: fetched the first time it is asked for. */
export function tsc(root: string = ROOT): string {
  const at = join(root, 'node_modules/typescript/bin/tsc');
  if (!existsSync(at)) execFileSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: root, timeout: 120_000, stdio: ['ignore', 'ignore', 'inherit'] });
  return at;
}

/**
 * @param dir a checkout @returns what the checker has to say about it. All of it is read each time, in about 3 s: with its own notes of the last time (`--incremental`) it was 1.5 s
 * faster and wrong, it kept complaints that were mended and let new ones by (TypeScript 7.0.2, Jan 1).
 */
export async function complaints(dir: string, config = 'tsconfig.json'): Promise<Found[]> {
  const args = [tsc(), '-p', join(dir, config), '--pretty', 'false'];
  const r = await new Promise<{ error: Error | null, stdout: string, stderr: string }>((done) => { execFile(process.execPath, args, { cwd: dir, encoding: 'utf8', maxBuffer: 1e9 }, (error, stdout, stderr) => done({ error, stdout, stderr })); });
  const out = [...r.stdout.matchAll(/^(.+?)\((\d+),\d+\): error (TS\d+): (.*)$/gm)].map(([, file, line, code, says]) => ({ file, line: Number(line), code, says: says.replaceAll(dir.replace(/\/$/, ''), '') }));
  if (r.error && !out.length) throw new Error(`the type checker did not run: ${r.error.message.slice(0, 300)} ${r.stdout.slice(0, 500)}${r.stderr.slice(0, 500)}`);
  return out;
}

/** Mistakes the checker has to stop, each under a note that says so: the one file where such a note is no hole. */
const LIES = 'test/kit/lies.ts';
/** Ways to say nothing about a type. Each is a hole that a mistake fits through. */
const HOLES = /\bany\b(?!\w)|\bLoose\b|@ts-(?:ignore|expect-error|nocheck)/g;
/** The code without its strings and notes, near enough to count by. @ts- lines are notes, and count. */
const bare = (t: string) => t.replace(/\/\*[\s\S]*?\*\/|\/\/(?!\s*@ts-).*|'(?:[^'\\\n]|\\.)*'|"(?:[^"\\\n]|\\.)*"|`(?:[^`\\]|\\.)*`/g, ' ');
export const holesIn = (text: string): number => (bare(text).match(HOLES) ?? []).length;
function holes(dir: string): Map<string, number> {
  const files = execFileSync('git', ['-C', dir, 'ls-files', '--cached', '--others', '--exclude-standard', '*.ts', '*.mts'], { encoding: 'utf8', maxBuffer: 1e9 }).trim().split('\n').filter((f) => existsSync(join(dir, f)));
  return new Map(files.filter((f) => f !== LIES).map((f) => [f, holesIn(readFileSync(join(dir, f), 'utf8'))]));
}

/** What is new: the same kind about the same name in the same file, counted, so a line that only moved isn't, nor one whose long type reads a little differently now. A file
 * that only got another name isn't either. */
export function fresh(now: Found[], was: Found[], renamed: Map<string, string> = new Map()): Found[] {
  const key = (f: Found, name = f.file) => `${name} ${f.code} ${[...f.says.matchAll(/'([\w$.]+)'/g)].map((m) => m[1]).join()}`, left = new Map<string, number>();
  for (const f of was) left.set(key(f), (left.get(key(f)) ?? 0) + 1);
  return now.filter((f) => { const k = key(f, renamed.get(f.file) ?? f.file), n = left.get(k) ?? 0; if (n) left.set(k, n - 1); return !n; });
}

const git = (...a: string[]) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8', maxBuffer: 1e9 }).trim();
const STRICT = 'tsconfig.strict.json';
/** The folders held to every strict rule. */
const strictOf = (dir: string): string[] => (existsSync(join(dir, STRICT)) ? JSON.parse(readFileSync(join(dir, STRICT), 'utf8')).include : []);

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const opt = (n: string) => (process.argv.includes(n) ? process.argv[process.argv.indexOf(n) + 1] : null), t0 = performance.now(), list = opt('--list');
  if (list !== null) { const all = (await complaints(ROOT)).filter((f) => f.file.startsWith(list)); for (const f of all) console.log(`${f.file}:${f.line} ${f.code} ${f.says}`); console.log(`${all.length} open in ${list}`); process.exit(0); }
  const base = git('merge-base', comingIn(), opt('--base') ?? 'origin/main');
  if (!git('ls-tree', '--name-only', base, 'tsconfig.json')) { console.log(`types: ${base.slice(0, 7)} is from before TypeScript; the count begins here, at ${(await complaints(ROOT)).length} open`); process.exit(0); }
  const dirs: string[] = [];
  /** A version as it was: what the checker says of it, and its holes. */
  const look = (at: string) => kept(`types-${git('rev-parse', `${at}^{tree}`)}`, async () => {
    const dir = mkdtempSync(join(tmpdir(), 'types-')); dirs.push(dir);
    git('worktree', 'add', '-q', '--detach', '--no-checkout', dir, at); execFileSync('git', ['-C', dir, 'checkout', at, '--', ...['*.ts', '*.mts', '*.js', '*.mjs', '*.json'].map((x) => `:(glob)**/${x}`)], { stdio: 'ignore' }); /* no pictures, no films */ tsc(); symlinkSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'));
    return { said: await complaints(dir), holes: [...holes(dir)], strict: strictOf(dir) };
  });
  try {
    const reading = [complaints(ROOT), complaints(ROOT, STRICT)]; // both at once, while the older version is looked up
    const { said: was, holes: wasHoles, strict: wasStrict } = await look(base), w = new Map(wasHoles);
    // A draft from before the move brings JavaScript of its own, and that is old pile too: what stood in it the moment it came over (typescript/carry.sh) is no mistake of its next commit.
    const over = git('log', '-1', '--format=%H', '--grep=^Come over to TypeScript$', `${base}..HEAD`);
    if (over) { const o = await look(over); was.push(...fresh(o.said, was)); for (const [f, n] of o.holes) w.set(f, Math.max(n, w.get(f) ?? 0)); }
    const renamed = new Map(git('diff', '-M', '--diff-filter=R', '--name-status', base).split('\n').filter(Boolean).map((l) => l.split('\t')).map(([, from, to]) => [to, from]));
    const now = await reading[0], bad = fresh(now, was, renamed), sum = (m: Map<string, number>) => [...m.values()].reduce((a, b) => a + b, 0), h = holes(ROOT);
    const wider = sum(h) > sum(w) ? [...h].filter(([f, n]) => n > (w.get(renamed.get(f) ?? f) ?? 0)).map(([f, n]) => `${f}: ${n - (w.get(renamed.get(f) ?? f) ?? 0)} more`) : [];
    const held = strictOf(ROOT), let_go = wasStrict.filter((x) => !held.includes(x)), ours = held.map((x) => x.replace(/\*.*/, '')), strict = (await reading[1]).filter((f) => ours.some((x) => f.file.startsWith(x))); // what such a folder borrows from others is theirs
    if (process.argv.includes('--json')) console.log(JSON.stringify({ open: now.length, before: was.length, holes: sum(h), holesBefore: sum(w), fresh: bad, wider, strict, let_go }));
    else {
      for (const f of bad) console.log(`${f.file}:${f.line} ${f.code} ${f.says}`);
      for (const f of wider) console.log(`${f} of any, Loose or @ts-: say what it is, or take as many out somewhere else`);
      for (const f of strict) console.log(`strict folder: ${f.file}:${f.line} ${f.code} ${f.says}`);
      for (const f of let_go) console.log(`tsconfig.strict.json no longer has ${f}: a folder goes in and never out`);
      console.log(`types: ${bad.length} new, ${now.length} open (${was.length} before), ${sum(h)} holes (${sum(w)} before), ${((performance.now() - t0) / 1000).toFixed(1)} s`);
    }
    process.exitCode = bad.length || wider.length || strict.length || let_go.length ? 1 : 0;
  } finally { for (const dir of dirs) try { git('worktree', 'remove', '--force', dir); } catch { rmSync(dir, { recursive: true, force: true }); } }
}
