/** kit-check flags structural commits that write no ADR (docs/adr/README.md). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { isStructural, hasAdr, parseShow } from '../.claude/kit-check.mjs';

const top = new Set(['src', 'docs', 'test', 'tools', '.github', 'index.html', 'package.json']);
const c = (paths, body = 'Subject\n', status = 'M') => ({ body, parentTop: top, files: paths.map((path) => ({ status, path })) });

test('workflows, the ride state and package.json are structural; a screen tweak is not', () => {
  assert.ok(isStructural(c(['.github/workflows/deploy.yml'])));
  assert.ok(isStructural(c(['src/ride-state.js'])));
  assert.ok(isStructural(c(['src/state.js'])));
  assert.ok(isStructural(c(['package.json'])));
  assert.ok(!isStructural(c(['src/hero.js', 'styles.css', 'docs/ux-eval.md'])));
  assert.ok(!isStructural(c(['src/strength/plan.js'])), 'a file in a folder that exists');
});

test('a new top-level folder or page is structural; a new top-level sheet is not', () => {
  assert.ok(isStructural(c(['fuel/menu.js'], '', 'A')));
  assert.ok(isStructural(c(['recovery.html'], '', 'A')));
  assert.ok(!isStructural(c(['fuel.css'], '', 'A')));
  assert.ok(!isStructural(c(['src/new.js'], '', 'A')));
});

test('a Structural trailer decides either way', () => {
  assert.ok(isStructural(c(['src/hero.js'], 'Move clock\n\nStructural: yes\n')));
  assert.ok(!isStructural(c(['.github/workflows/nightly-ux.yml'], 'Fix typo\n\nStructural: no\n')));
});

test('an ADR file in the commit or an ADR trailer satisfies the rule', () => {
  assert.ok(hasAdr(c(['.github/workflows/deploy.yml', 'docs/adr/0009-docs-only-pushes-skip-deploy.md'])));
  assert.ok(hasAdr(c(['src/ride-state.js'], 'x\n\nADR: 0006\n')));
  assert.ok(!hasAdr(c(['src/ride-state.js'], 'Mentions ADR 0006 in prose\n')));
});

test('parseShow reads body and name-status lines, renames by new path', () => {
  const p = parseShow('Subject\n\nBody\n\0\nM\t.github/workflows/deploy.yml\nR087\tsrc/old.js\tsrc/ride-state.js\nA\tfuel/a.js\n');
  assert.equal(p.body.split('\n')[0], 'Subject');
  assert.deepEqual(p.files.map((f) => f.path), ['.github/workflows/deploy.yml', 'src/ride-state.js', 'fuel/a.js']);
  assert.equal(p.files[2].status, 'A');
});
