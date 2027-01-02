import assert from 'node:assert/strict';
import { mkdtempSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { js, onDisk, plain, trouble } from '../../tools/ts/js.mts';
import { blind, spot, table, wrote } from '../../tools/types/blind.mts';
import { complaints, fresh, holesIn } from '../../tools/types/check.mts';

const at = (file: string, says: string, line = 1, code = 'TS2339') => ({ file, line, code, says });
const workflow = readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8');

test('Q: did my change bring a type mistake? Only what is new counts: a line that moved and a file with another name do not', () => {
  const was = [at('src/a.ts', 'no x', 4), at('src/a.ts', 'no x', 9), at('src/b.ts', 'no y')];
  assert.deepEqual(fresh([at('src/a.ts', 'no x', 40), at('src/b.ts', 'no y', 2)], was), []);
  const long = (name: string, type: string) => at('src/c.ts', `Property '${name}' does not exist on type '{ ${type} }'.`);
  assert.deepEqual(fresh([long('due', 'a: 1; b: 2')], [long('due', 'a: 1')]), []); assert.equal(fresh([long('late', 'a: 1')], [long('due', 'a: 1')]).length, 1);
  assert.deepEqual(fresh([...was, at('src/a.ts', 'no x', 50)], was).map((f) => f.line), [50], 'the same words a third time are a new mistake');
  assert.deepEqual(fresh([at('src/c.ts', 'no y')], was, new Map([['src/c.ts', 'src/b.ts']])), []);
  assert.equal(fresh([at('src/c.ts', 'no y')], was).length, 1);
});

test('Q: I mended one mistake and made another. Does the checker say today\'s, and not what it remembers from last time?', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'types-')), put = (f: string, t: string) => writeFileSync(join(dir, f), t), lines = async () => (await complaints(dir)).map((f) => `${f.file}:${f.line}`);
  put('tsconfig.json', '{"compilerOptions":{"noEmit":true,"strict":false,"allowImportingTsExtensions":true,"module":"nodenext","types":[]},"include":["*.ts"]}');
  put('shared.ts', 'export type Step = { sec: number };\n'); put('a.ts', "import type { Step } from './shared.ts';\nexport const a: Step = { sec: 1, name: 'x' };\n"); put('b.ts', "import type { Step } from './shared.ts';\nexport const b: Step = { sec: 1 };\n");
  assert.deepEqual(await lines(), ['a.ts:2']);
  put('shared.ts', 'export type Step = { sec: number, name: string };\n');
  assert.deepEqual(await lines(), ['b.ts:2']);
  assert.deepEqual(readdirSync(dir).sort(), ['a.ts', 'b.ts', 'shared.ts', 'tsconfig.json'], 'it leaves no notes of its own to read next time');
});

test('Q: is a mistake hidden behind any? Every way round is counted, in code and not in words', () => {
  assert.equal(holesIn("const a: any = 1; let b: Loose;\n// @ts-ignore\nc('any', `Loose`); // any way\n/* any */"), 3);
  assert.equal(holesIn('const many = company;'), 0);
});

test('Q: I wrote "it is there, trust me" to quiet a strict rule. Does that count as having looked? No, it is a hole like any', () => {
  assert.equal(holesIn('a!.b; f(c!); d[0]! + 1;\nconst e = g as unknown as H; let i: Function;\nj!'), 6);
  assert.equal(holesIn("if (!a) b(!c); d !== e; f!==g; say('No!'); return !h; // wow!"), 0);
});

/** A version of some files, and what strict says of it: every line with a `?` has a parameter nobody described, every one with a `0` a value that may be missing. */
const version = (files: Record<string, string[]>) => {
  const read = (f: string) => files[f] ?? [], finds = { '?': ['TS7006', "Parameter 'a' implicitly has an 'any' type."], 0: ['TS18048', "'b' is possibly 'undefined'."] };
  const found = Object.keys(files).flatMap((file) => read(file).flatMap((t, i) => Object.entries(finds).flatMap(([mark, [code = '', says = '']]) => (t.includes(mark) ? [{ file, line: i + 1, code, says }] : []))));
  return { read, found, spots: found.map((f) => spot(f, read)) };
};
/** What the change is told: the lines it wrote that are new blind spots, and those it only let the checker see. */
const told = (was: Record<string, string[]>, now: Record<string, string[]>, wroteLines: Record<string, number[]>, renamed: [string, string][] = []) => {
  const n = version(now), r = blind(n.found, version(was).spots, new Map(Object.entries(wroteLines).map(([f, l]) => [f, new Set(l)])), n.read, new Map(renamed)), at = (f: { file: string, line: number }) => `${f.file}:${f.line}`;
  return { mine: r.mine.map(at), seen: r.seen.map(at) };
};

test('Q: did my change write a spot the checker cannot see into? Each file answers for itself', () => {
  assert.deepEqual(told({ a: ['f ?'], b: ['g ?', 'h ?'] }, { a: ['f ?', 'new ?'], b: ['g', 'h'] }, { a: [2], b: [1, 2] }), { mine: ['a:2'], seen: [] }, 'what b won does not pay for a');
  assert.deepEqual(told({}, { a: ['f ?'] }, { a: [1] }).mine, ['a:1'], 'a new file starts at none');
  assert.deepEqual(told({ a: ['f ?'] }, { a: ['', 'f ?'] }, { a: [1] }), { mine: [], seen: [] }, 'a line that moved down');
  assert.deepEqual(told({ a: ['f ?'] }, { c: ['f ?'] }, {}, [['c', 'a']]), { mine: [], seen: [] }, 'another name');
  assert.deepEqual(told({ a: ['f(x) ?'], b: [] }, { a: [], b: ['export f(x) ?'] }, { b: [1] }), { mine: [], seen: [] }, 'moved to another file as it was');
  assert.deepEqual(told({ a: ['f(x) ?'], b: [] }, { a: [], b: ['g(x) ?'] }, { b: [1] }).mine, ['b:1'], 'another function with the same name for a parameter is no move');
});

test('Q: I described one thing, and the checker now finds missing values where I never was. Is that my fault? No, it is told apart; what I trade on my own line stays level', () => {
  assert.deepEqual(told({ a: ['f ?'], b: ['use'] }, { a: ['f'], b: ['use 0'] }, { a: [1] }), { mine: [], seen: ['b:1'] });
  assert.deepEqual(told({ a: ['f ?'] }, { a: ['f 0'] }, { a: [1] }), { mine: [], seen: [] });
});

test('the lines a change wrote are read out of git, and every area of the repository has its row', () => {
  assert.deepEqual([...wrote('+++ b/src/a.ts\n@@ -3 +3,2 @@ f\n@@ -9,2 +10,0 @@\n@@ -20 +19 @@\n+++ b/b.mts\n@@ -0,0 +1 @@').entries()].map(([f, l]) => [f, [...l]]), [['src/a.ts', [3, 4, 19]], ['b.mts', [1]]]);
  const f = (file: string, code: string) => ({ file, line: 1, code, says: '' });
  const rows = table([f('src/strength/main.ts', 'TS7006'), f('src/lift-loop.ts', 'TS18047'), f('src/lifter3d/body.ts', 'TS7006'), f('home/server.ts', 'TS2322'), f('src/home/sync.ts', 'TS2532'), f('sw.ts', 'TS7006'), f('test/a.test.ts', 'TS7006')]).split('\n').map((l) => l.trim().split(/\s{2,}/));
  assert.deepEqual(rows.find(([n]) => n === 'lifting'), ['lifting', '1', '1', '0', '2']); assert.deepEqual(rows.find(([n]) => n === '3D lifter'), ['3D lifter', '1', '0', '0', '1']);
  assert.deepEqual(rows.find(([n]) => n === 'home'), ['home', '0', '1', '1', '2']); assert.deepEqual(rows.at(-1), ['all', '4', '2', '1', '7']);
});

test('Q: does the browser get plain JavaScript? No types, the names it asks for, every line where it was', () => {
  const t = "import { a } from './a.ts';\ntype X = { b: number };\nexport const c = (x: X): number =>\n  (x as any).b;\nconst w = () => import(`./d/${a}.ts`);\n", out = js(t);
  assert.doesNotMatch(out, /number|as any|\.ts/); assert.match(out, /'\.\/a\.js'/); assert.match(out, /\/\$\{a\}\.js`/);
  assert.equal(out.split('\n').length, t.split('\n').length); assert.equal(out.split('\n')[3]?.indexOf('.b'), t.split('\n')[3]?.indexOf('.b'));
  assert.match(plain(t), /'\.\/a\.ts'/);
  assert.match(onDisk(new URL('../../src/app.js', import.meta.url).pathname) ?? '', /app\.ts$/);
});

test('Q: I saved half a line. Does it reach the gym screen? No: a typing mistake is told, in TypeScript too, where node --check alone says nothing', () => {
  const f = join(mkdtempSync(join(tmpdir(), 'types-')), 'a.ts'), says = (t: string) => { writeFileSync(f, t); return trouble(f); };
  assert.equal(says("import { x } from './b.ts';\nexport const a: number = x;\n"), null);
  assert.match(says('export const a: number = ;') ?? '', /SyntaxError.*Expression expected/);
  assert.match(says('const a = 1; const a: number = 2;') ?? '', /already been declared/);
});

test('a type mistake stops a release: the check runs on every pull request and before every push', () => {
  const job = workflow.slice(workflow.indexOf('\n  inside:'), workflow.indexOf('\n  test:'));
  assert.match(job, /run: node tools\/types\/check\.mts/); assert.match(workflow, /needs: \[unit, reading, e2e, questions, faults, home, inside\]/);
  assert.match(readFileSync(new URL('../../tools/ci/push.mts', import.meta.url), 'utf8'), /tools\/types\/check\.mts/);
});
