/** ADR 0071: a push he will notice isn't closed until a fresh reader has said whether he can now do the thing. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { SHOWN_LINES, baseOf, cameBack, canLog, handBack, hold, latest, note, prompt, pushed, readLedger, row, shownLines, standIns, testNames, trend, trendText } from '../../tools/kit/done.mjs';

const now = new Date('2026-12-24T20:00:00Z');
const sha = 'abc1234';

test('Q: Nobody asked whether he can use it. Does the push close? Not from the line up; a small one does', () => {
  assert.match(hold({ sha, lines: SHOWN_LINES, rows: [] }), /nobody has asked .* --ask abc1234/s);
  assert.equal(hold({ sha, lines: SHOWN_LINES - 1, rows: [] }), null);
});

test('Q: The page is broken and I need the fix out now. Does this stop it? Never the push; one word closes it; one switch turns it off', () => {
  assert.equal(hold({ sha, lines: 900, rows: [row({ log: sha, skip: 'urgent: the ride page did not start' }, now)] }), null);
  assert.equal(hold({ sha, lines: 900, rows: [], on: false }), null);
  for (const f of ['tools/ci/push.mjs', '.github/workflows']) assert.doesNotMatch(execFileSync('grep', ['-rhoE', 'done\\.mjs|done\\.jsonl|$', f]).toString(), /done\.(mjs|jsonl)/, `${f} must not wait for the question`);
});

test('Q: The reader said not yet. What opens it? Saying how it was settled, or that it is his to settle; never a bare done', () => {
  const no = row({ log: sha, says: 'not yet: he holds Stop and the words get selected' }, now);
  assert.match(hold({ sha, lines: 90, rows: [no] }), /he holds Stop and the words get selected.*--settled/s);
  assert.match(hold({ sha, lines: 2, rows: [no] }), /Not done yet/, 'a small push that was read and held stays held');
  assert.throws(() => row({ log: sha, says: 'done' }, now, no), /Say how it was settled/);
  assert.throws(() => row({ log: sha, says: 'done', settled: true }, now, no), /--settled needs/);
  const yes = row({ log: `${sha}def`, says: 'done', settled: 'a real long press on the emulator', fix: 'def5678' }, now, no);
  assert.equal(yes.fix, 'def5678');
  assert.equal(hold({ sha, lines: 90, rows: [no, yes] }), null);
  assert.equal(hold({ sha, lines: 90, rows: [no, row({ log: sha, skip: 'his to settle: does the sun read?' }, now)] }), null);
  assert.match(hold({ sha, lines: 90, rows: [yes, no] }), /Not done yet/, 'the newest answer counts');
  assert.match(hold({ sha: '9999999', lines: 90, rows: [yes] }), /nobody has asked/, 'another push’s answer is not this one’s');
  assert.equal(latest([no, { shas: [sha], says: 'held' }], sha), no, 'what code wrote is no answer');
});

test('a row says done, not yet with the moment, or skip with a reason; nothing vaguer', () => {
  assert.deepEqual(row({ log: 'abc1234, def5678', says: 'done' }, now), { at: now.toISOString(), shas: ['abc1234', 'def5678'], says: 'done' });
  assert.deepEqual(row({ log: sha, skip: 'wording only' }, now), { at: now.toISOString(), shas: [sha], says: 'skip', why: 'wording only' });
  for (const bad of [{ log: sha, says: 'not yet' }, { log: sha, says: 'not yet: ' }, { log: sha, says: 'looks fine' }, { log: sha }, { log: sha, skip: true }, { log: 'main', says: 'done' }, { says: 'done' }, { log: sha, says: 'done', settled: 'x', fix: 'main' }]) assert.throws(() => row(bad, now), /--/);
});

test('Q: Is it getting better? Each week: asked, held, fixed because of it, and what he came back about after we said done', () => {
  const dir = mkdtempSync(join(tmpdir(), 'trend-'));
  try {
    const f = join(dir, 'done.jsonl'), on = (d) => new Date(`2026-12-${d}T10:00:00Z`);
    assert.ok(canLog(f)); assert.ok(!canLog('/nonexistent/done.jsonl'));
    assert.equal(note('/nonexistent/done.jsonl', [], sha, 'held', 'w', now), null, 'no folder: nothing written, nothing thrown');
    assert.ok(note(f, readLedger(f), 'aaaaaaa', 'held', 'nobody asked', on(22)));
    assert.equal(note(f, readLedger(f), 'aaaaaaa', 'held', 'nobody asked', on(22)), null, 'a rerun is one line');
    const rows = () => readLedger(f), add = (r) => writeFileSync(f, readFileSync(f, 'utf8') + JSON.stringify(r) + '\n');
    add(row({ log: 'aaaaaaa', says: 'not yet: he sees no door' }, on(22)));
    add(row({ log: 'aaaaaaa', says: 'done', settled: 'walked it', fix: 'ccccccc' }, on(23), latest(rows(), 'aaaaaaa')));
    add(row({ log: 'bbbbbbb', says: 'done' }, on(23)));
    add(row({ log: 'eeeeeee', skip: 'urgent: blank page' }, on(23)));
    writeFileSync(f, `${readFileSync(f, 'utf8')}{broken\n`);
    assert.equal(cameBack('bbbbbbb', 'better', 'liked it', f, on(29)), null);
    assert.equal(cameBack('the dial', 'worse', 'x', f, on(29)), null);
    assert.equal(cameBack('7777777', 'worse', 'never asked about', f, on(29)), null);
    assert.ok(cameBack('bbbbbbbd', 'worse', 'slow', f, on(29)));
    assert.deepEqual(trend(rows()), [
      { week: '2026-12-21', asked: 2, notYet: 1, fixed: 1, skipped: 1, back: 0, backAfterDone: 0 },
      { week: '2026-12-28', asked: 0, notYet: 0, fixed: 0, skipped: 0, back: 1, backAfterDone: 1 },
    ]);
    assert.match(trendText(trend(rows())), /week of 2026-12-21: asked about 2, held 1.*\n.*came back about 1 \(1 we had called done\)/);
    assert.equal(trendText([]), 'Nothing asked yet.');
  } finally { rmSync(dir, { recursive: true, force: true }); }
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
  assert.equal(shownLines('12\t3\tsrc/a.js\n-\t-\tpic.png\n5\t0\tb.css\n'), 17);
  assert.equal(shownLines('2\t300\tsrc/a.js\n'), 300, 'taking a control away is a change he notices');
});

test('close refuses before it writes anything, says why in a dry run, and closes once the answer is in', () => {
  const dir = mkdtempSync(join(tmpdir(), 'done-'));
  try {
    const git = (...a) => execFileSync('git', a, { stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    // Any commit in reach, no merge (what it brought in is not what it changed), that added enough of what he loads; one commit deep (CI) there is none to diff.
    let big = null;
    for (const s of git('log', '-400', '--no-merges', '--format=%h', '--', 'src').split('\n').filter(Boolean)) { try { if (shownLines(git('diff', '--numstat', `${s}~1`, s, '--', 'src')) >= SHOWN_LINES) { big = s; break; } } catch { /* no parent here */ } }
    if (!big) return;
    const done = join(dir, 'done.jsonl'), ledger = join(dir, 'f.jsonl');
    writeFileSync(ledger, '');
    const run = (...a) => execFileSync('node', ['tools/kit/close.mjs', '--sha', big, '--findings', 'F-9', '--ledger', ledger, '--reviews', join(dir, 'r.jsonl'), '--log-dir', dir, '--done', done, ...a], { stdio: 'pipe' }).toString();
    let said = '';
    try { run('--base', `${big}~1`); } catch (e) { said = e.stderr.toString(); }
    assert.match(said, /Not done yet/); assert.match(said, new RegExp(`--log ${big} --skip "urgent`));
    assert.match(said, /Then: node tools\/kit\/close\.mjs .*--findings "F-9".*--base/, 'the whole command to close it later');
    assert.equal(readLedger(done).at(-1).says, 'held');
    assert.equal(readFileSync(ledger, 'utf8'), ''); assert.ok(!existsSync(join(dir, 'kit.log')));
    assert.match(run('--dry'), /Not done yet/);
    const ask = execFileSync('node', ['tools/kit/done.mjs', '--ask', big]).toString();
    assert.match(ask, /## Case C1\nWhat the builder wrote:\n\S/); assert.match(ask, /Main files: \S+ \(\+\d+\)/);
    execFileSync('node', ['tools/kit/done.mjs', '--log', big, '--says', 'done', '--ledger', done]);
    assert.match(run(), /appended 1 fixed row/);
    assert.deepEqual(readLedger(done).map((r) => r.says), ['held', 'done', 'closed']);
    writeFileSync(done, `{broken\n`);
    assert.throws(() => run(), /Not done yet/, 'a broken line stops nobody and answers nothing');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('Q: Three commits in one push: is the first one asked about too? The question covers all of it', () => {
  const dir = mkdtempSync(join(tmpdir(), 'base-'));
  try {
    const g = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    const commit = (n) => { writeFileSync(join(dir, 'a.html'), 'x\n'.repeat(n)); g('add', '-A'); g('commit', '-qm', `to ${n}`); return g('rev-parse', 'HEAD'); };
    g('init', '-q'); const start = commit(1); g('update-ref', '--create-reflog', 'refs/remotes/origin/main', start);
    commit(200); const tip = commit(203); g('update-ref', '--create-reflog', '-m', 'update by push', 'refs/remotes/origin/main', tip);
    assert.equal(baseOf(tip.slice(0, 7), dir), start);
    assert.equal(pushed(tip, undefined, dir) ? pushed(tip, baseOf(tip, dir), dir).lines : null, 202);
    assert.equal(baseOf('1234567', dir), '1234567~1', 'a push this clone did not make: the commit before');
    // a branch that took main in (ADR 0048): its own two lines, never the 97 main brought
    const own = (n) => { writeFileSync(join(dir, 'b.html'), 'y\n'.repeat(n)); g('add', '-A'); g('commit', '-qm', `own ${n}`); };
    g('checkout', '-qb', 'work'); own(2);
    g('checkout', '-q', '--detach', tip); const main = commit(300); g('update-ref', 'refs/remotes/origin/main', main);
    g('checkout', '-q', 'work'); g('merge', '-q', '--no-edit', main); const head = g('rev-parse', 'HEAD');
    assert.equal(pushed(head, baseOf(head, dir), dir).lines, 2);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
