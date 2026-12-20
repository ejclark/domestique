/** LESSONS.md upkeep (tools/kit/lessons.mjs): a themed Rules index whose lines cite numbered entries, every entry cited, and old entries archived with their rules kept. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { parse, entriesOf, entryDate, entryId, citations, nextId, check, archive, missingDeltas, INDEX_MAX, LESSONS, ARCHIVE } from '../../tools/kit/lessons.mjs';

const FX = `# Lessons

Intro.

## Rules (read these first)
### Numbers
- Rule one and two, merged [1, 2]
### Other
- Rule three [3]
- Rule four, also about one [4, 1]

## Numbers
- **1. Old bullet (Dec 1):** body one. Rule: one.
- **2. New bullet (Dec 19):** body two. Rule: two.

## 3. Undated prose entry
Body three. Rule: three.

## 4. A prose entry (Dec 2, W1)
Body four. Rule: four.
`;
const NOW = new Date('2026-12-20T12:00:00Z');

test('parse: head, rule lines and entries, bullets and prose alike', () => {
  const p = parse(FX);
  assert.deepEqual(p.rules, ['Rule one and two, merged [1, 2]', 'Rule three [3]', 'Rule four, also about one [4, 1]'], 'theme headings are not rules');
  assert.deepEqual(entriesOf(p).map((e) => [e.title, e.bullet, entryId(e)]), [['1. Old bullet (Dec 1)', true, 1], ['2. New bullet (Dec 19)', true, 2], ['3. Undated prose entry', false, 3], ['4. A prose entry (Dec 2, W1)', false, 4]]);
  assert.match(p.head, /^# Lessons/);
});

test('entryDate: title first, then text; a future date is last year; undated is null', () => {
  assert.equal(entryDate({ title: 'X (Dec 19)', text: '' }, NOW).toISOString().slice(0, 10), '2026-12-19');
  assert.equal(entryDate({ title: 'X', text: 'found Nov 3 in a run' }, NOW).toISOString().slice(0, 10), '2026-11-03');
  assert.equal(entryDate({ title: 'X (Dec 25)', text: '' }, NOW).getUTCFullYear(), 2025);
  assert.equal(entryDate({ title: 'X', text: 'no date' }, NOW), null);
});

test('citations: the trailing [n, m] of a rule line; none is []', () => {
  assert.deepEqual(citations('Test the shortest real case and both modes [4, 10]'), [4, 10]);
  assert.deepEqual(citations('One [7]'), [7]);
  assert.deepEqual(citations('No cite here'), []);
  assert.deepEqual(citations('Bracket [not, ids] mid-line'), []);
});

test('check: every entry cited by a rule line, every cite names an entry, across both files', () => {
  const ok = check(FX);
  assert.equal(ok.ok, true, ok.message);
  assert.match(ok.message, /4 lessons, all cited by 3 rule lines; next id 5/);
  const uncited = check(`${FX}\n## 5. Another (Dec 20)\nBody.\n`);
  assert.equal(uncited.ok, false);
  assert.match(uncited.message, /not cited by any rule line: 5\b.*matching theme/);
  const dangling = check(FX.replace('- Rule three [3]', '- Rule three [3, 9]'));
  assert.equal(dangling.ok, false);
  assert.match(dangling.message, /cite no entry: 9\b/);
  const bare = check(FX.replace('- Rule three [3]', '- Rule three\n- Rule three again [3]'));
  assert.equal(bare.ok, false);
  assert.match(bare.message, /cite no entries: "Rule three"/);
  const noid = check(FX.replace('## 3. Undated prose entry', '## Undated prose entry'));
  assert.equal(noid.ok, false);
  assert.match(noid.message, /no id.*Undated prose entry.*next id 5/);
  const dup = check(FX.replace('## 4. A prose', '## 3. A prose'));
  assert.equal(dup.ok, false);
  assert.match(dup.message, /used twice: 3\b/);
  assert.equal(check('# Lessons\n\n## 1. A (Dec 1)\nx\n').ok, false, 'no index fails');
});

test('check: the Rules index stays bounded; past INDEX_MAX bytes it asks for merged lines', () => {
  const long = FX.replace('- Rule three [3]', `- ${'x'.repeat(INDEX_MAX)} [3]`);
  const c = check(long);
  assert.equal(c.ok, false);
  assert.match(c.message, /Rules index is \d[\d,]* bytes, over 5,000: merge lines/);
});

test('nextId: one past the highest id in LESSONS.md and the archive', () => {
  assert.equal(nextId(FX), 5);
  assert.equal(nextId(FX, '# Lessons archive\n\n## 12. Gone (Nov 1)\nx\n'), 13);
  assert.equal(nextId('# Lessons\n\n## Rules\n'), 1);
});

test('archive: entries older than 7 days move with their text; every rule stays; the check still holds', () => {
  const r = archive(FX, '', { days: 7, now: NOW });
  assert.deepEqual(r.moved, ['1. Old bullet (Dec 1)', '4. A prose entry (Dec 2, W1)']);
  assert.equal(parse(r.lessons).rules.length, 3, 'every rule line kept');
  assert.match(r.lessons, /New bullet/);
  assert.match(r.lessons, /Undated prose entry/, 'undated stays');
  assert.doesNotMatch(r.lessons, /Old bullet|Body four/);
  assert.match(r.archive, /^# Lessons archive/);
  assert.match(r.archive, /## 1\. Old bullet \(Dec 1\)\nbody one\. Rule: one\./, 'a bullet becomes a section of its own, id kept');
  assert.match(r.archive, /## 4\. A prose entry \(Dec 2, W1\)\nBody four\./);
  assert.equal(nextId(r.lessons, r.archive), 5, 'archived ids still count');
  assert.equal(check(r.lessons, r.archive).ok, true);
  const again = archive(r.lessons, r.archive, { days: 7, now: NOW });
  assert.deepEqual(again.moved, [], 'idempotent');
  assert.equal(again.archive, r.archive);
  const emptied = archive(FX, '', { days: 0, now: new Date('2026-12-30T00:00:00Z') });
  assert.doesNotMatch(emptied.lessons, /^## Numbers/m, 'a section left empty goes');
});

test('the real LESSONS.md cites every lesson from its themed Rules index', () => {
  const c = check(readFileSync(LESSONS, 'utf8'), existsSync(ARCHIVE) ? readFileSync(ARCHIVE, 'utf8') : '');
  assert.ok(c.ok, c.message);
});

test('a Performance lesson banks its measured delta (before → after, numbers both sides) or the check fails', () => {
  const head = '# Lessons\n\n## Rules\n### Performance\n- One [1]\n- Two [2]\n\n## Performance\n';
  const good = `${head}- **1. Cut a load (Dec 20):** pointed at the index. delta: 45,564 B → 6,690 B per spawn (-85%).\n- **2. Batched riders (Dec 20):** fewer agents. delta: 21 agents → 9 agents.\n`;
  assert.deepEqual(missingDeltas(parse(good)), []);
  assert.equal(check(good).ok, true);
  const bad = `${head}- **1. Cut a load (Dec 20):** pointed at the index. delta: 45,564 B → 6,690 B.\n- **2. Felt faster (Dec 20):** delta: much quicker now.\n`;
  assert.deepEqual(missingDeltas(parse(bad)), ['2. Felt faster (Dec 20)']);
  const c = check(bad);
  assert.equal(c.ok, false);
  assert.match(c.message, /delta:.*Felt faster/);
});
