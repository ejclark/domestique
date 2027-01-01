import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { test } from 'node:test';
import { js, onDisk, plain, trouble } from '../../tools/ts/js.mts';
import { fresh, holesIn } from '../../tools/types/check.mts';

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

test('Q: is a mistake hidden behind any? Every way round is counted, in code and not in words', () => {
  assert.equal(holesIn("const a: any = 1; let b: Loose;\n// @ts-ignore\nc('any', `Loose`); // any way\n/* any */"), 3);
  assert.equal(holesIn('const many = company;'), 0);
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
