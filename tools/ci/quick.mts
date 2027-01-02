#!/usr/bin/env node
/**
 * Is this fit to commit? What a change touches, in about 2 seconds: its types and how it is built, held against main (npm run review), and the tests that import a file
 * it changed. The whole suite, the browser and the folders stay with GitHub, which runs them once. The plugin asks this before each commit (.claude/agents/hooks).
 *   node tools/ci/quick.mts --changed a.ts b.ts          only the tests, of these: the push, on a clean checkout
 *   node tools/ci/quick.mts          exit 1: something is wrong, and it is said
 */
import { execFile, execFileSync } from 'node:child_process';
import { existsSync, readFileSync } from 'node:fs';
import { availableParallelism } from 'node:os';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
/** What isn't done by then is GitHub's, and how much that is gets said, so nobody takes silence for a yes. */
const MOST_MS = Number(process.env.QUICK_MS || 2000);
const isTest = (f: string) => /^test\/.*\.test\.ts$/.test(f);

/** A test that reads every script itself (no handmade button, no day worked out twice): in one of these two places they take a third of a second. */
const readsAll = (f: string, text: string) => /^test\/(?:kit\/)?[^/]+$/.test(f) && /readdirSync|ls-files|ci\/files\.mts/.test(text);
/** The tests to run: those that changed, those that import a changed file themselves, and with a script of the app, or a lesson about them, those that read them all. @param textOf the files of the repo and what is in them */
export function touched(changed: string[], textOf: Map<string, string>): string[] {
  const ours = new Set(changed), app = changed.some((f) => /^(src|test\/lessons)\//.test(f)), out = changed.filter((f) => isTest(f) && textOf.has(f));
  for (const [f, text] of textOf) {
    if (!isTest(f) || ours.has(f)) continue;
    if ((app && readsAll(f, text)) || [...text.matchAll(/(?:from|import\(?)\s*['"](\.{1,2}\/[^'"]+)['"]/g)].some(([, to]) => ours.has(normalize(join(dirname(f), to))))) out.push(f);
  }
  const reach = (f: string) => (ours.has(f) ? 0 : textOf.get(f)!.match(/^import /gm)?.length ?? 0); // the test that is about little else goes first
  return out.sort((a, b) => reach(a) - reach(b));
}

const git = (...a: string[]) => execFileSync('git', ['-C', ROOT, ...a], { encoding: 'utf8', maxBuffer: 1e9 }).split('\n').filter(Boolean);
/** Asked from inside a test, node would skip every test and call that green. */
const { NODE_TEST_CONTEXT: _, ...ENV } = process.env;
type Ran = { bad: boolean, late: boolean, says: string };
const run = (args: string[], timeout = 0) => new Promise<Ran>((done) => {
  execFile(process.execPath, args, { cwd: ROOT, encoding: 'utf8', maxBuffer: 1e9, timeout, env: ENV }, (e, out, err) => done({ bad: Boolean(e) || (args[0] === '--test' && !/^# tests [1-9]/m.test(out)), late: Boolean(e?.killed), says: `${out}${err}`.trim() }));
});
/** Of what a test file printed, the tests that failed and why. */
const failed = (tap: string) => tap.split(/\n(?=(?:not )?ok \d+ )/).filter((b) => b.includes('not ok ')).slice(0, 4).map((b) => b.slice(b.indexOf('not ok ')).split('\n').slice(0, 14).join('\n')).join('\n');

/** Does a commit say why? Written out on the line, a body is a second -m, an empty line in the text, or a file; one that is mended keeps its own. */
export const saysWhy = (command: string) => !/\bgit\b[^\n|;&]*\bcommit\b/.test(command) || /\s(-F|--file|-C|-c|--amend|--no-edit|--fixup|--squash)\b/.test(command) || (command.match(/\s-[a-z]*m\b|\s--message\b/g)?.length ?? 0) !== 1 || /\n\s*\n/.test(command);

async function main() {
  if (!saysWhy(process.env.COMMIT ?? '')) { console.log('STOP  the commit says what and not why. Add it as a body: a second -m, in a sentence (ADR 0155).'); process.exitCode = 1; return; }
  const t0 = performance.now(), at = process.argv.indexOf('--changed'), given = at > 0 ? process.argv.slice(at + 1) : null;
  const changed = (given ?? [...git('diff', '--name-only', 'HEAD'), ...git('ls-files', '--others', '--exclude-standard')]).filter((f) => /\.m?ts$/.test(f));
  if (!changed.length) return;
  const tests = touched(changed, new Map(git('ls-files', '--cached', '--others', '--exclude-standard', 'test/*.test.ts').filter((f) => existsSync(join(ROOT, f))).map((f) => [f, readFileSync(join(ROOT, f), 'utf8')])));
  const review = given ? null : run(['tools/coach/ratchet.mts', '--types', '--no-layers']), ran: (Ran & { f: string })[] = [], queue = [...tests];
  await Promise.all(Array.from({ length: availableParallelism() }, async () => {
    for (let f = queue.shift(); f; f = queue.shift()) {
      const left = MOST_MS - (performance.now() - t0);
      ran.push({ f, ...(left > 0 ? await run(['--test', '--test-reporter=tap', f], Math.ceil(left)) : { bad: true, late: true, says: '' }) });
    }
  }));
  const built = await review;
  for (const r of ran) if (r.bad && !r.late) console.log(`STOP  ${r.f}\n${failed(r.says) || r.says.slice(-600)}`);
  if (built?.bad) console.log(built.says);
  const late = ran.filter((r) => r.late), bad = built?.bad || ran.some((r) => r.bad && !r.late);
  console.log(`quick: ${bad ? 'not yet' : given ? 'passes' : 'fit to commit'}, ${ran.length - late.length} test files, ${((performance.now() - t0) / 1000).toFixed(1)} s${late.length ? `; ${late.length} more left to GitHub` : ''}`);
  process.exitCode = bad ? 1 : 0;
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();
