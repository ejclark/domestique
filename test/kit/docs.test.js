/** The Anthropic docs lookup: find a page, see its outline, read one section, see which relied-on sections changed. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { changed, hash, lean, pagesIn, readIndex, resolve, search, section, sections } from '../../tools/kit/docs.mjs';

const CODE = `# Claude Code Docs
- [How Claude remembers your project](https://code.claude.com/docs/en/memory.md): Give Claude instructions with CLAUDE.md files.
- [Hooks reference](https://code.claude.com/docs/en/hooks.md): Reference for hook events.
- [Hooks](https://code.claude.com/docs/en/agent-sdk/hooks.md): Hooks in the SDK.
- [French (238 pages)](https://code.claude.com/docs/_llms/fr.txt): not a page.`;
const PLATFORM = `- [Overview](https://platform.claude.com/docs/en/build-with-claude/effort.md) - Effort
- [Overview](https://platform.claude.com/docs/en/about/overview.md) - About
- [Overview](https://platform.claude.com/docs/en/tools/overview.md) - Tools`;
const index = [...readIndex(CODE), ...readIndex(PLATFORM)];
const PAGE = `---
title: x
---
# Memory
Intro.
## Rules
Load [on demand](https://code.claude.com/docs/en/hooks.md#x).
\`\`\`bash theme={null}
# not a heading
\`\`\`
### Path rules
Only when files match.
## Size
Under 200 lines.
`;

test('the index gives every page a short id, and skips links that are not pages', () => {
  assert.deepEqual(index.map((p) => p.id), ['memory', 'hooks', 'agent-sdk/hooks', 'build-with-claude/effort', 'about/overview', 'tools/overview']);
  assert.equal(index[3].about, 'Effort');
  assert.deepEqual(readIndex('- [A](https://platform.claude.com/docs/en/a.md)\n- [B](https://platform.claude.com/docs/en/b.md)').map((p) => p.about), ['', ''], 'a page with no description never takes the next line');
});

test('search ranks a page named for the word over one that only mentions it', () => {
  assert.equal(search(index, 'hooks')[0].id, 'hooks');
  assert.deepEqual(search(index, 'claude.md instructions').map((p) => p.id), ['memory']);
  assert.deepEqual(search(index, 'instructions zebra').map((p) => p.id), ['memory'], 'the page with the most of the words');
  assert.deepEqual(search(index, 'zebra'), []);
});

test('a page resolves by id, or by its last part when only one page has it', () => {
  assert.equal(resolve(index, 'hooks').id, 'hooks');
  assert.equal(resolve(index, 'effort').id, 'build-with-claude/effort');
  assert.equal(resolve(index, 'https://code.claude.com/docs/en/memory.md#rules').id, 'memory');
  assert.throws(() => resolve(index, 'overview'), /about\/overview, tools\/overview/);
  assert.throws(() => resolve(index, 'nope'), /No page/);
});

test('sections nest, ignore # lines in code, and one prints with what is under it', () => {
  assert.deepEqual(sections(PAGE).map((s) => [s.depth, s.title]), [[1, 'Memory'], [2, 'Rules'], [3, 'Path rules'], [2, 'Size']]);
  const rules = section(PAGE, 'rules');
  assert.match(rules, /on demand/);
  assert.match(rules, /Only when files match/);
  assert.doesNotMatch(rules, /200 lines/);
  assert.match(section(PAGE, 'path rules'), /^### Path rules/, 'an exact title wins over an earlier partial one');
  assert.throws(() => section(PAGE, 'costs'), /Memory; Rules; Path rules; Size/);
});

test('lean text drops link addresses and site markup, never words', () => {
  const t = lean(PAGE);
  assert.match(t, /Load on demand\./);
  assert.doesNotMatch(t, /https:|theme=/);
  assert.match(t, /```bash\n# not a heading/);
});

test('a relied-on section is reported when its words change or it is gone, not when a neighbour does', () => {
  const row = (title) => ({ page: 'memory', section: title, hash: hash(section(PAGE, title)), took: 't', where: 'w' });
  const rows = [row('Path rules'), row('Size')];
  assert.deepEqual(changed(rows, { memory: PAGE }), []);
  assert.deepEqual(changed(rows, { memory: PAGE.replace('Under 200', 'Under 100') }).map((r) => [r.section, r.state]), [['Size', 'changed']]);
  assert.deepEqual(changed(rows, { memory: PAGE.replace('## Size', '## Length') }).map((r) => [r.section, r.state]), [['Size', 'gone']]);
  assert.deepEqual(changed(rows, {}).map((r) => r.state), ['unread', 'unread'], 'a page that would not load is never "unchanged"');
});

test('the ledger names, for each section we rely on, what we took and where it lives', () => {
  const { checked, rows } = JSON.parse(readFileSync(new URL('../../docs/anthropic-docs.json', import.meta.url), 'utf8'));
  assert.match(checked, /^\d{4}-\d\d-\d\d$/);
  assert.ok(rows.length >= 5);
  for (const r of rows) for (const k of ['page', 'section', 'hash', 'took', 'where']) assert.ok(r[k], `${r.page}: ${k}`);
  assert.ok(pagesIn(rows).length <= rows.length);
});
