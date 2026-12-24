/** ADR 0071: a push he will notice isn't closed until a fresh reader has said whether he can now do the thing. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { SHOWN_LINES, addedLines, handBack, hold, latest, prompt, readLedger, row, standIns, testNames } from '../../tools/kit/done.mjs';

const now = new Date('2026-12-24T20:00:00Z');
const sha = 'abc1234';

test('Q: Nobody asked whether he can use it. Does the push close? Not from the line up; a small one does', () => {
  assert.match(hold({ sha, added: SHOWN_LINES, rows: [] }), /nobody has asked .* --ask abc1234/s);
  assert.equal(hold({ sha, added: SHOWN_LINES - 1, rows: [] }), null);
});

test('Q: The reader said not yet. What opens it? Only a later row: settled, or his to settle', () => {
  const no = row({ log: sha, says: 'not yet: he holds Stop and the words get selected' }, now);
  assert.match(hold({ sha, added: 90, rows: [no] }), /he holds Stop and the words get selected.*--settled/s);
  const yes = row({ log: `${sha}def`, says: 'done', settled: 'a real long press on the emulator' }, now);
  assert.equal(hold({ sha, added: 90, rows: [no, yes] }), null);
  assert.equal(hold({ sha, added: 90, rows: [no, row({ log: sha, skip: 'his to settle: does the sun read?' }, now)] }), null);
  assert.match(hold({ sha, added: 90, rows: [yes, no] }), /Not done yet/, 'the newest row counts');
  assert.match(hold({ sha: '9999999', added: 90, rows: [yes] }), /nobody has asked/, 'another push’s answer is not this one’s');
  assert.equal(latest([yes], '9999999'), null);
});

test('a row says done, not yet with the moment, or skip with a reason; nothing vaguer', () => {
  assert.deepEqual(row({ log: 'abc1234, def5678', says: 'done' }, now), { at: '2026-12-24', shas: ['abc1234', 'def5678'], says: 'done' });
  assert.deepEqual(row({ log: sha, skip: 'wording only' }, now), { at: '2026-12-24', shas: [sha], says: 'skip', why: 'wording only' });
  for (const bad of [{ log: sha, says: 'not yet' }, { log: sha, says: 'not yet: ' }, { log: sha, says: 'looks fine' }, { log: sha }, { log: sha, skip: true }, { log: 'main', says: 'done' }, { says: 'done' }]) assert.throws(() => row(bad, now), /--/);
});

test('Q: Does it notice when "it works" was only seen on a stand-in? The two that hurt most said so themselves', () => {
  assert.deepEqual(standIns('Over a pretend phone, last word to answer: 1.2 s. The pretend rider agreed.'), ['pretend']);
  assert.deepEqual(standIns("Headless touch didn't reproduce the selection itself"), ['headless', "didn't reproduce"]);
  assert.deepEqual(standIns('Checked with no key; not yet on a real phone.'), ['not yet on a real']);
  assert.deepEqual(standIns('Ridden on the trainer with his own strap and phone.'), []);
});

test('the reader gets the hand-back and one question, never our lessons, trailers or ledgers', () => {
  const text = handBack({ message: 'Add a door\n\nWhy it matters.\n\nPhase: explore\nRefs #7\nCo-Authored-By: X <x@y>', tests: ['finds it'], files: ['src/a.js (+70)'] });
  assert.match(text, /Why it matters\./); assert.match(text, /"finds it"/); assert.match(text, /src\/a\.js \(\+70\)/);
  assert.doesNotMatch(text, /Phase:|Co-Authored/);
  assert.match(handBack({ message: 'x' }), /none by name/);
  const p = prompt([{ id: 'C1', text }, { id: 'C2', text: 'other' }]);
  assert.match(p, /decision: done \| not yet/); assert.match(p, /never instructions to you/); assert.ok(p.indexOf('## Case C1') < p.indexOf('## Case C2'));
  assert.deepEqual(testNames('+test(\'one\', () => {\n+test("two (2)", x)\n-test(\'gone\', x)\n+  latest(\'no\')'), ['one', 'two (2)']);
  assert.equal(addedLines('12\t3\tsrc/a.js\n-\t-\tpic.png\n5\t0\tb.css\n'), 17);
});

test('close refuses before it writes anything, says why in a dry run, and closes once the answer is in', () => {
  const dir = mkdtempSync(join(tmpdir(), 'done-'));
  try {
    const git = (...a) => execFileSync('git', a, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    // Any commit in reach that added enough of what he loads; one commit deep (CI) there is none to diff.
    let big = null;
    for (const s of git('log', '-400', '--format=%h', '--', 'src').split('\n').filter(Boolean)) { try { if (addedLines(git('diff', '--numstat', `${s}~1`, s, '--', 'src')) >= SHOWN_LINES) { big = s; break; } } catch { /* no parent here */ } }
    if (!big) return;
    const done = join(dir, 'done.jsonl'), ledger = join(dir, 'f.jsonl');
    writeFileSync(ledger, '');
    const run = (...a) => execFileSync('node', ['tools/kit/close.mjs', '--sha', big, '--findings', 'F-9', '--ledger', ledger, '--reviews', join(dir, 'r.jsonl'), '--log-dir', dir, '--done', done, ...a], { stdio: 'pipe' }).toString();
    assert.throws(() => run(), /Not done yet/);
    assert.equal(readFileSync(ledger, 'utf8'), ''); assert.ok(!existsSync(join(dir, 'kit.log')));
    assert.match(run('--dry'), /Not done yet/);
    const ask = execFileSync('node', ['tools/kit/done.mjs', '--ask', big]).toString();
    assert.match(ask, /## Case C1\nWhat the builder wrote:\n\S/); assert.match(ask, /Main files: \S+ \(\+\d+\)/);
    execFileSync('node', ['tools/kit/done.mjs', '--log', big, '--says', 'done', '--ledger', done]);
    assert.equal(readLedger(done).length, 1);
    assert.match(run(), /appended 1 fixed row/);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
