#!/usr/bin/env node
/**
 * The one-way ratchet on how the code is built (ADR 0154): what Coach finds may not get worse from one release to the next. Two rules stop a change, and there is no list to keep.
 *   layers   an import that layers.json forbids, always.
 *   knots    Coach scores how hard a function is to follow (cognitive complexity). It flags from 15 and calls 30 "high"; what stands above 30 is the pile. A change may not
 *            make the pile bigger: a new function starts at 30 or less, and whoever adds to an old knot takes as much out, there or in another one.
 * It compares the files as they stand, committed or not, with the commit they started from, so the line moves down by itself. Types have their own ratchet (tools/types/check.mts).
 * Every other rule of Coach stays on: what a change brings is shown, and doesn't stop it. One finding, never a rule, can be marked fine with its reason (fine.json).
 * The mark holds only while the flagged lines read as they did, so a later, different finding in the same place is shown again. Nothing that stops a change can be marked.
 *
 *   npm run review                                                     this and the types: what the end of a turn asks (.claude/agents/hooks)
 *   node tools/coach/ratchet.mts [--base origin/main] [--types] [--no-layers] [--json]     exit 1: worse; 2: a tool didn't run, which stops it too
 *   node tools/coach/ratchet.mts --fine src/a.ts:12 "why it is fine"
 */
import { execFile, execFileSync } from 'node:child_process';
import { copyFileSync, cpSync, existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';

export const LINE = 30;
type Found = { rule_id: string; path: string; subject?: string; evidence?: string; location: { start_row?: number }; related_locations?: { location: { start_row?: number } }[] };
type Fine = { rule: string; path: string; subject: string; evidence: string; code: string[]; why: string };
type Look = Omit<Fine, 'why'> & { row: number; was?: number };
/** A finding now and what it was before: nothing for a new one, no `now` for one that is gone. */
type Pair = { was?: Found; now?: Found };
type Knot = { where: string; was: number; now: number };

const score = (f: Found) => Number(/=(\d+)/.exec(f.evidence ?? '')?.[1] ?? 0);
const above = (n: number) => Math.max(n - LINE, 0);

/**
 * The findings of two versions side by side. Coach can hold two commits against each other itself, but of a file that was renamed or copied it says it can't tell, and a knot
 * could slip through with it. So each version is read whole: first the same place, then, among those left over, the same function in another file. A copy finds no partner.
 */
export function paired(was: Found[], now: Found[]): Pair[] {
  const keys = [(f: Found) => `${f.rule_id} ${f.path} ${f.subject ?? ''} ${f.evidence ?? ''}`, (f: Found) => `${f.rule_id} ${f.path} ${f.subject ?? ''}`, (f: Found) => (f.subject ? `${f.rule_id} ${f.subject} ${f.evidence ?? ''}` : ''), (f: Found) => (f.subject ? `${f.rule_id} ${f.subject}` : '')];
  const out: Pair[] = [];
  for (const key of keys) {
    const left = Map.groupBy(was, key);
    now = now.filter((f) => { const old = key(f) && left.get(key(f))?.shift(); if (old) out.push({ was: old, now: f }); return !old; });
    was = was.filter((f) => !out.some((p) => p.was === f));
  }
  return [...out, ...now.map((f) => ({ now: f })), ...was.map((f) => ({ was: f }))];
}
/** Every knot that changed, and by how much the pile did. */
export function pile(pairs: Pair[]): { by: number; knots: Knot[] } {
  const knots = pairs.filter((p) => (p.now ?? p.was)!.rule_id === 'complexity.cognitive_complexity')
    .map((p) => ({ where: `${(p.now ?? p.was)!.path} ${(p.now ?? p.was)!.subject ?? ''}`, was: p.was ? above(score(p.was)) : 0, now: p.now ? above(score(p.now)) : 0 }))
    .filter((k) => k.now !== k.was).sort((a, b) => (b.now - b.was) - (a.now - a.was));
  return { by: knots.reduce((n, k) => n + k.now - k.was, 0), knots };
}
export const crossed = (found: Found[]) => found.filter((f) => f.rule_id.startsWith('architecture.')).map((f) => (f.evidence ?? f.path).replace(/ \(lifecycle is.*/s, ''));
const STOPS = (f: Found) => f.rule_id.startsWith('architecture.') || (f.rule_id.endsWith('cognitive_complexity') && score(f) > LINE);

/** What a change brings that doesn't stop it, whatever the rule. An old one whose number moved is shown only if it rose. */
export function shown(pairs: Pair[], lineOf: (path: string, row: number) => string): Look[] {
  return pairs.flatMap(({ was, now: f }) => {
    const before = was && score(was);
    if (!f || STOPS(f) || (was && (!before || before >= score(f)))) return [];
    const row = f.location.start_row ?? 0, rows = [...new Set([row, ...(f.related_locations ?? []).map((l) => l.location.start_row ?? 0)])];
    return [{ rule: f.rule_id, path: f.path, subject: f.subject ?? '', evidence: f.evidence ?? '', code: rows.map((n) => lineOf(f.path, n).trim()), row: row + 1, was: before }];
  });
}
const same = (a: Omit<Fine, 'why'>) => JSON.stringify([a.rule, a.path, a.subject, a.evidence, a.code]);
/** The ones somebody marked fine, with the reason, and the rest. */
export function sorted(looks: Look[], fine: Fine[]): { look: Look[]; fine: (Look & { why: string })[] } {
  const why = new Map(fine.map((f) => [same(f), f.why]));
  return { look: looks.filter((l) => !why.has(same(l))), fine: looks.flatMap((l) => (why.has(same(l)) ? [{ ...l, why: why.get(same(l))! }] : [])) };
}
const MARKS = 'tools/coach/fine.json';
const marks = (): Fine[] => (existsSync(MARKS) ? JSON.parse(readFileSync(MARKS, 'utf8')) : []);

const run = promisify(execFile), ROOT = fileURLToPath(new URL('../..', import.meta.url));
/** Coach, as package-lock.json pins it: fetched the first time it is asked for. */
function tool(): string {
  const at = join(ROOT, 'node_modules/.bin/coach');
  if (!process.env.COACH && !existsSync(at)) execFileSync('npm', ['ci', '--ignore-scripts', '--no-audit', '--no-fund'], { cwd: ROOT, timeout: 120_000, stdio: 'ignore' });
  return process.env.COACH ?? at;
}
export async function coach(cwd: string, ...args: string[]): Promise<Found[]> {
  const { stdout } = await run(tool(), ['codesignal', ...args, '--no-interactive', '--format', 'json'], { cwd, maxBuffer: 256e6 });
  return JSON.parse(stdout).signals;
}

const git = (...a: string[]) => execFileSync('git', a, { encoding: 'utf8', maxBuffer: 256e6 }).trim();
/** The files as they stand in this folder, saved or not committed yet, as git would keep them: the same question at the end of a turn, before a push and at a release. */
function asItStands(): string {
  const dir = mkdtempSync(join(tmpdir(), 'ratchet-index-')), env = { ...process.env, GIT_INDEX_FILE: join(dir, 'index') };
  try {
    copyFileSync(git('rev-parse', '--git-path', 'index'), env.GIT_INDEX_FILE);
    execFileSync('git', ['add', '-A', ':/'], { env, stdio: 'ignore' });
    return execFileSync('git', ['write-tree'], { env, encoding: 'utf8' }).trim();
  } finally { rmSync(dir, { recursive: true, force: true }); }
}
/** One state of the files in an empty folder of its own, for Coach reads commits and work that isn't committed has none. `away` takes it down, also when the time ran out. */
const open = new Set<string>();
export function laid(state: string): string {
  const dir = mkdtempSync(join(tmpdir(), 'ratchet-')); open.add(dir);
  git('worktree', 'add', '-q', '--detach', '--no-checkout', dir, git('-c', 'user.name=ratchet', '-c', 'user.email=ratchet@localhost', 'commit-tree', `${state}^{tree}`, '-m', 'ratchet'));
  return dir;
}
export function away(dir: string) { open.delete(dir); try { git('worktree', 'remove', '--force', dir); } catch { rmSync(dir, { recursive: true, force: true }); } }
for (const s of ['SIGTERM', 'SIGINT'] as const) process.once(s, () => { for (const d of [...open]) away(d); process.exit(2); });

type Seen = { by: number; knots: Knot[]; over: string[]; look: Look[]; fine: (Look & { why: string })[] };
const isWorse = (s: Seen) => s.by > 0 || s.over.length > 0;

/** What a builder reads, a line each. */
export function words(s: Seen): string[] {
  const out = s.over.map((l) => `STOP  ${l}`);
  if (s.by > 0) out.push(`STOP  harder to follow by ${s.by}. Take as much out, here or in another function above ${LINE}:`);
  const sign = (n: number) => (n > 0 ? `+${n}` : `${n}`);
  out.push(...s.knots.slice(0, 10).map((k) => `      ${sign(k.now - k.was)}  ${k.where} (now ${k.now ? k.now + LINE : `${LINE} or less`})`));
  const told = (l: Look) => `${l.path}:${l.row} ${l.subject} ${l.rule.split('.').pop()} (${l.evidence}${l.was ? `, was ${l.was}` : ''})`;
  out.push(...s.look.slice(0, 20).map((l) => `look  ${told(l)}`), ...(s.look.length > 20 ? [`look  and ${s.look.length - 20} more: --json`] : []));
  out.push(...s.fine.map((l) => `fine  ${told(l)}: ${l.why}`));
  if (!isWorse(s)) out.push(s.by < 0 ? `The pile is ${-s.by} smaller.` : 'coach: no worse than it was.');
  return out;
}

/** The files themselves, and Coach's own copy of the type checker, which it needs to follow an import: it takes no link that leads out of the folder. */
export function filled(dir: string): string {
  execFileSync('git', ['-C', dir, 'checkout', 'HEAD', '--', ':(glob)**/*.ts', ':(glob)**/*.mts', ':(glob)**/*.json'], { stdio: 'ignore' }); // no pictures, no films
  tool(); cpSync(join(ROOT, 'node_modules'), join(dir, 'node_modules'), { recursive: true, verbatimSymlinks: true });
  return dir;
}
/** The commit this work started from. Main's own progress since then is no doing of this change. */
function startedFrom(base: string): string { try { return git('merge-base', comingIn(), base); } catch { return base; } }
/** What the change stands on: HEAD, or while a merge with clashes waits to be committed, what is merged in. Compared with the old start, all that main did meanwhile counted as this change's (Jan 1). */
export function comingIn(): string { try { return git('rev-parse', '-q', '--verify', 'MERGE_HEAD'); } catch { return 'HEAD'; } }

const LAYERS = 'tools/coach/layers.json';
/** All that Coach finds in one version. With its layers it takes 15 s, without them 1. */
export async function all(dir: string, layers: boolean): Promise<Found[]> {
  return layers && existsSync(join(filled(dir), LAYERS)) ? coach(dir, '--baseline', '--project-config', LAYERS) : coach(dir, '--baseline');
}
/** Of two versions only the files that differ, each side as a small tree of its own: what stands the same in both can't have got worse, and the whole app takes Coach 8 s. */
function differing(was: string, now: string): [string, string] {
  const raw = git('diff-tree', '-r', '-z', '--no-renames', was, now).split('\0').filter(Boolean);
  const side = (mode: number, sha: number) => {
    const dir = mkdtempSync(join(tmpdir(), 'ratchet-index-')), env = { ...process.env, GIT_INDEX_FILE: join(dir, 'index') };
    const lines = raw.flatMap((l, i) => { const m = l.split(' '); return i % 2 === 0 && /\.m?tsx?$/.test(raw[i + 1]) && !/^:?0+$/.test(m[mode]) ? [`${m[mode].replace(':', '')} ${m[sha]}\t${raw[i + 1]}`] : []; });
    try {
      execFileSync('git', ['update-index', '--index-info'], { env, input: lines.join('\n') });
      return execFileSync('git', ['write-tree'], { env, encoding: 'utf8' }).trim();
    } finally { rmSync(dir, { recursive: true, force: true }); }
  };
  return [side(0, 2), side(1, 3)];
}
async function found(tree: string): Promise<Found[]> {
  const dir = laid(tree);
  try { return await all(dir, false); } finally { away(dir); }
}
async function crossing(tree: string): Promise<string[]> {
  const dir = laid(tree);
  try { return crossed(await all(dir, true)); } finally { away(dir); }
}
async function look(base: string, layers: boolean): Promise<Seen> {
  const here = asItStands(), from = git('rev-parse', `${startedFrom(base)}^{tree}`);
  const [a, b] = differing(from, here), [was, now, over] = await Promise.all([found(a), found(b), layers ? crossing(here) : []]), pairs = paired(was, now);
  return { ...pile(pairs), over, ...sorted(shown(pairs, (path, row) => git('show', `${here}:${path}`).split('\n')[row] ?? ''), marks()) };
}

async function main(argv: string[]) {
  process.chdir(ROOT);
  const at = argv.indexOf('--base'), mark = argv.indexOf('--fine');
  tool(); // before the types start beside it: two that fetch into one folder at once break each other
  const base = at < 0 ? 'origin/main' : argv[at + 1];
  const types = argv.includes('--types') ? run(process.execPath, ['tools/types/check.mts', '--base', base], { maxBuffer: 256e6 }).then((r) => ({ bad: false, says: r.stdout }), (e) => ({ bad: true, says: `${e.stdout || e.stderr}` })) : null;
  const seen = await look(base, !argv.includes('--no-layers')), typed = await types;
  if (mark >= 0) {
    const [where, why] = argv.slice(mark + 1), these = seen.look.filter((l) => `${l.path}:${l.row}` === where);
    if (!these.length || !why?.trim()) throw new Error(`say which finding, as it is shown, and why it is fine: --fine ${where ?? 'src/a.ts:12'} "why"`);
    writeFileSync(MARKS, `${JSON.stringify([...marks(), ...these.map(({ rule, path, subject, evidence, code }) => ({ rule, path, subject, evidence, code, why }))], null, 1)}\n`);
    return;
  }
  console.log(argv.includes('--json') ? JSON.stringify(seen) : words(seen).join('\n'));
  if (typed) console.log(`${typed.bad ? 'STOP  ' : ''}${typed.says.trim()}`);
  process.exitCode = isWorse(seen) || typed?.bad ? 1 : 0;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main(process.argv.slice(2)).catch((e) => { console.error(`It didn't run, which stops a release too: ${String(e.stderr || e).slice(0, 600)}`); process.exitCode = 2; });
