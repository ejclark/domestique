/**
 * Checks the measuring stick itself (Eric's principle: test the measuring
 * stick against known cases before trusting its readings). A tiny module
 * with a strong test must catch every planted bug; the same module with a
 * weak test must let the edge bugs through; quoted text is never mutated.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const TOOL = new URL('../tools/mutate/run.mts', import.meta.url).pathname;
const SRC = "export const big = (x) => x > 10; // since 1989\nexport const say = (n) => `over ${n > 1 ? 'two' : 'one'} <b>`;\nexport const card = (n) => `<p>\n<b>${n}</b> <i>\n</p>`;\nexport const note = 'a ride\\'s load: under 150 low';\n";

const check = (testBody) => {
  const dir = mkdtempSync(join(tmpdir(), 'mut-'));
  writeFileSync(join(dir, 'm.js'), SRC);
  writeFileSync(join(dir, 'm.test.js'), `import { test } from 'node:test';\nimport assert from 'node:assert/strict';\nimport { big, say } from './m.js';\ntest('t', () => { ${testBody} });\n`);
  const env = { ...process.env };
  delete env.NODE_TEST_CONTEXT; // run the tool as from a shell, not as a child of this test runner
  const r = spawnSync(process.execPath, [TOOL, join(dir, 'm.js'), join(dir, 'm.test.js')], { encoding: 'utf8', env });
  return { out: r.stdout, after: readFileSync(join(dir, 'm.js'), 'utf8') };
};

test('mutation tool: a test that pins both sides of every edge catches every planted bug', () => {
  const { out, after } = check("assert.equal(big(11), true); assert.equal(big(10), false); assert.equal(say(2), 'over two <b>'); assert.equal(say(1), 'over one <b>');");
  assert.match(out, /caught 4 of 4 planted bugs \(100%\)/); // > to >=, 10 to 11, and the same two inside ${}
  assert.equal(after, SRC); // the file is restored
});

test('mutation tool: a test that checks one easy value lets the edge bugs through', () => {
  const { out } = check("assert.equal(big(20), true); assert.equal(say(5), 'over two <b>');");
  assert.match(out, /caught 0 of 4 planted bugs \(0%\)/);
  assert.match(out, /survived .*m\.[jt]s:1  > → >=/);
  assert.doesNotMatch(out, /<b> →|'two' →/); // markup and quoted words are not mutants
});

test('mutation tool: markup in a template that spans lines is not a mutant', () => {
  const { out } = check("assert.equal(big(11), true); assert.equal(big(10), false); assert.equal(say(2), 'over two <b>'); assert.equal(say(1), 'over one <b>');");
  assert.match(out, /of 4 planted bugs/); // the card's <b>, </b>, <i> and </p> add none
  assert.doesNotMatch(out, /m\.[jt]s:[345] /);
});
