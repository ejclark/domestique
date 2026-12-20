/** LESSONS.md upkeep (tools/kit/lessons.mjs): a Rules index line per lesson, and old entries archived with their rules kept. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { parse, entriesOf, entryDate, check, archive, missingDeltas, LESSONS, ARCHIVE } from '../../tools/kit/lessons.mjs';

const FX = `# Lessons

Intro.

## Rules (read these first)
- Rule one.
- Rule two.
- Rule three.
- Rule four.

## Numbers
- **Old bullet (Dec 1):** body one. Rule: one.
- **New bullet (Dec 19):** body two. Rule: two.

## Undated prose entry
Body three. Rule: three.

## A prose entry (Dec 2, W1)
Body four. Rule: four.
`;
const NOW = new Date('2026-12-20T12:00:00Z');

test('parse: head, rule lines and entries, bullets and prose alike', () => {
  const p = parse(FX);
  assert.deepEqual(p.rules, ['Rule one.', 'Rule two.', 'Rule three.', 'Rule four.']);
  assert.deepEqual(entriesOf(p).map((e) => [e.title, e.bullet]), [['Old bullet (Dec 1)', true], ['New bullet (Dec 19)', true], ['Undated prose entry', false], ['A prose entry (Dec 2, W1)', false]]);
  assert.match(p.head, /^# Lessons/);
});

test('entryDate: title first, then text; a future date is last year; undated is null', () => {
  assert.equal(entryDate({ title: 'X (Dec 19)', text: '' }, NOW).toISOString().slice(0, 10), '2026-12-19');
  assert.equal(entryDate({ title: 'X', text: 'found Nov 3 in a run' }, NOW).toISOString().slice(0, 10), '2026-11-03');
  assert.equal(entryDate({ title: 'X (Dec 25)', text: '' }, NOW).getUTCFullYear(), 2025);
  assert.equal(entryDate({ title: 'X', text: 'no date' }, NOW), null);
});

test('check: one rule line per lesson across both files, with the fix in the message', () => {
  assert.equal(check(FX).ok, true);
  const more = `${FX}\n## Another (Dec 20)\nBody.\n`;
  const c = check(more);
  assert.equal(c.ok, false);
  assert.match(c.message, /4 rule lines for 5 lessons.*add the new lesson's rule/);
  assert.equal(check('# Lessons\n\n## A (Dec 1)\nx\n').ok, false, 'no index fails');
});

test('archive: entries older than 7 days move with their text; every rule stays; the check still holds', () => {
  const r = archive(FX, '', { days: 7, now: NOW });
  assert.deepEqual(r.moved, ['Old bullet (Dec 1)', 'A prose entry (Dec 2, W1)']);
  assert.equal(parse(r.lessons).rules.length, 4, 'every rule line kept');
  assert.match(r.lessons, /New bullet/);
  assert.match(r.lessons, /Undated prose entry/, 'undated stays');
  assert.doesNotMatch(r.lessons, /Old bullet|Body four/);
  assert.match(r.archive, /^# Lessons archive/);
  assert.match(r.archive, /## Old bullet \(Dec 1\)\nbody one\. Rule: one\./, 'a bullet becomes a section of its own');
  assert.match(r.archive, /## A prose entry \(Dec 2, W1\)\nBody four\./);
  assert.equal(check(r.lessons, r.archive).ok, true);
  const again = archive(r.lessons, r.archive, { days: 7, now: NOW });
  assert.deepEqual(again.moved, [], 'idempotent');
  assert.equal(again.archive, r.archive);
  const emptied = archive(FX, '', { days: 0, now: new Date('2026-12-30T00:00:00Z') });
  assert.doesNotMatch(emptied.lessons, /## Numbers/, 'a section left empty goes');
});

test('the real LESSONS.md has a rule line for every lesson', () => {
  const c = check(readFileSync(LESSONS, 'utf8'), existsSync(ARCHIVE) ? readFileSync(ARCHIVE, 'utf8') : '');
  assert.ok(c.ok, c.message);
});

test('a Performance lesson banks its measured delta (before → after, numbers both sides) or the check fails', () => {
  const head = '# Lessons\n\n## Rules\n- One.\n- Two.\n\n## Performance\n';
  const good = `${head}- **Cut a load (Dec 20):** pointed at the index. delta: 45,564 B → 6,690 B per spawn (-85%).\n- **Batched riders (Dec 20):** fewer agents. delta: 21 agents → 9 agents.\n`;
  assert.deepEqual(missingDeltas(parse(good)), []);
  assert.equal(check(good).ok, true);
  const bad = `${head}- **Cut a load (Dec 20):** pointed at the index. delta: 45,564 B → 6,690 B.\n- **Felt faster (Dec 20):** delta: much quicker now.\n`;
  assert.deepEqual(missingDeltas(parse(bad)), ['Felt faster (Dec 20)']);
  const c = check(bad);
  assert.equal(c.ok, false);
  assert.match(c.message, /delta:.*Felt faster/);
});
