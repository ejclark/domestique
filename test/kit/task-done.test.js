/** ADR 0097: a task isn't called done until its proof is found on main and every open end it admits has a home. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, rmSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { admits, audit, judge, repoEyes, tasksIn } from '../../tools/kit/task-done.mjs';

// Invented tasks. `eyes` stands in for git and the disk.
const eyes = { commit: (s) => (s === 'aaaaaaa' ? null : `${s} is only on claude/some-draft, not on main`), file: (f, has) => (f === 'src/bell.js' && (!has || has === 'ring') ? null : `${f} isn't on main`), kept: (f) => (f === 'notes/bell.md' ? null : `${f} isn't there`) };
const open = [{ id: 'u2', title: 'Fix the bell on old phones' }];
const good = { id: 'u1', title: 'Add a bell', done_note: 'The bell rings on the live page.', proof: [{ commit: 'aaaaaaa' }, { file: 'src/bell.js', has: 'ring' }] };
const state = (t) => judge(t, { eyes, open }).state;

test('Q: Everything is proved and nothing is left. Can I call it done? Yes, and only then', () => {
  assert.deepEqual(judge(good, { eyes, open }), { state: 'clear', why: [] });
  assert.equal(state({ ...good, proof: [] }), 'open');
  assert.match(judge({ ...good, proof: undefined }, { eyes, open }).why.join(), /no proof/);
});

test('Q: The pull request says merged. Is it live? Not when it went into another draft', () => {
  const r = judge({ ...good, proof: [{ commit: 'bbbbbbb' }] }, { eyes, open });
  assert.equal(r.state, 'open');
  assert.match(r.why[0], /only on claude\/some-draft, not on main/);
});

test('Q: A summary in the shared folder is its proof. Does that count? Yes, unless the note says it is live', () => {
  const paper = { ...good, done_note: 'The summary is written.', proof: [{ kept: 'notes/bell.md' }] };
  assert.equal(state(paper), 'clear');
  assert.match(judge({ ...paper, done_note: 'The bell is live.' }, { eyes, open }).why.join(), /says live.*main/);
  assert.equal(state({ ...paper, proof: [{ kept: 'notes/gone.md' }] }), 'open');
  assert.match(judge({ ...paper, proof: [{ says: 'I looked' }] }, { eyes, open }).why.join(), /names nothing/);
});

test('Q: A step is still open. Is it done? No; a finished one may stay on the list', () => {
  assert.match(judge({ ...good, steps: ['✱ Try it on two phones', '○ Write it up'] }, { eyes, open }).why.join('\n'), /Try it on two phones[^]*Write it up/);
  assert.equal(state({ ...good, steps: ['✓ Try it on two phones'] }), 'clear');
});

test('Q: The note admits something is left. Does it get through? Only with a row per admission, each with an open home or a reason to drop it', () => {
  const t = { ...good, done_note: 'The bell is live. None of the old phones ring yet.' };
  assert.match(judge(t, { eyes, open }).why.join(), /None of the old phones ring yet/);
  const with_ = (loose) => judge({ ...t, loose }, { eyes, open });
  assert.equal(with_([{ what: 'old phones', home: 'u2' }]).state, 'clear');
  assert.equal(with_([{ what: 'old phones', home: 'Fix the bell on old phones' }]).state, 'clear');
  assert.equal(with_([{ what: 'old phones', dropped: 'nobody has one any more' }]).state, 'clear');
  assert.match(with_([{ what: 'old phones', home: 'someday' }]).why.join(), /no open task/);
  assert.match(with_([{ what: 'old phones', home: 'u1' }]).why.join(), /itself/);
  assert.match(with_([{ what: 'old phones' }]).why.join(), /no home/);
  assert.match(with_([{ what: 'old phones', holder: 'us', until: { file: 'x' } }]).why.join(), /still open[^]*loose\.mjs --add/);
  assert.match(judge({ ...t, loose: [{ what: 'old phones', home: 'u2' }] }, { eyes, open: [{ ...open[0], proposed_done: true }] }).why.join(), /about to close/);
});

test('Q: It is live and only his phone can show it works. Is that done? No, it waits on him, and it says so', () => {
  const t = { ...good, done_note: "The bell is live. It hasn't been tried on a real phone." };
  assert.equal(state(t), 'his');
  assert.match(judge(t, { eyes, open }).why[0], /real phone/);
  assert.equal(state({ ...t, his: 'phone: ring it once' }), 'his');
  assert.equal(state({ ...t, his: 'seen: he rang it on Tuesday' }), 'clear');
});

test('Q: Does it cry wolf over ordinary words? These say nothing is left', () => {
  for (const s of ['Ride is the big button and it is live.', 'You approved the drawing.', 'The page still opens in a second.', 'Nothing needed from you.', 'It waits for your tap before it rings.', 'It asks once more if you are not sure.', 'The report ends with what is untried.']) {
    assert.deepEqual(admits(s), { open: [], his: [] }, s);
  }
  for (const s of ['The questions wait for a score.', 'It isn’t live.', 'The nightly run starts once it is merged.', 'The cap never ran.', 'It is a tested draft.', 'Repeats should be counted later.', 'It still misses five of eleven.', 'Not done: the long check.', 'Known gap: no question follows.']) {
    assert.equal(admits(s).open.length, 1, s);
  }
});

test('Q: Which tasks read ready with nobody having checked? The list says, by id', () => {
  const tasks = [{ id: 'u1', title: 'A', proposed_done: true }, { id: 'u2', title: 'B', proposed_done: true }, { id: 'u3', title: 'C', proposed_done: false }, { id: 'u4', title: 'D', proposed_done: true }];
  const rows = [{ id: 'u1', state: 'clear' }, { id: 'u4', state: 'clear' }, { id: 'u4', state: 'open' }];
  assert.deepEqual(audit(tasks, rows).map((t) => t.id), ['u2', 'u4']);
  assert.deepEqual(tasksIn({ tasks }), tasks);
  assert.deepEqual(tasksIn(tasks), tasks);
  assert.throws(() => tasksIn({}), /no tasks/);
});

test('Q: Does it really look? Against a made-up repo: a commit on a branch only, a missing word, an unknown sha', () => {
  const dir = mkdtempSync(join(tmpdir(), 'task-done-'));
  try {
    const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', ...a], { cwd: dir, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
    git('init', '-q', '-b', 'main');
    writeFileSync(join(dir, 'bell.js'), 'ring()'); git('add', '.'); git('commit', '-qm', 'one');
    const live = git('rev-parse', 'HEAD');
    git('commit', '-qm', 'later', '--allow-empty');
    git('update-ref', 'refs/remotes/origin/main', 'HEAD');
    git('checkout', '-qb', 'draft'); writeFileSync(join(dir, 'b.js'), 'x'); git('add', '.'); git('commit', '-qm', 'two');
    const draft = git('rev-parse', 'HEAD');
    git('update-ref', 'refs/remotes/origin/draft', draft);
    const e = repoEyes(dir, dir);
    assert.equal(e.commit(live), null);
    assert.match(e.commit(draft), /only on draft, not on main/);
    assert.match(e.commit('1234567'), /can't find/);
    assert.match(e.commit('--all'), /not a commit id/);
    assert.equal(e.file('bell.js', 'ring'), null);
    assert.match(e.file('bell.js', 'buzz'), /doesn't say "buzz"/);
    assert.match(e.file('b.js'), /isn't on main/);
    assert.equal(e.kept('bell.js', 'ring'), null);
    assert.match(e.kept('none.md'), /isn't there/);
    assert.match(e.kept('../../etc/passwd'), /outside/);

    // A cloud clone holds only the newest commits: an old live commit must not read as "not on main".
    writeFileSync(join(dir, '.git/shallow'), `${git('rev-parse', 'origin/main')}\n`);
    assert.match(e.commit(live), /can't tell.*--unshallow/);
    rmSync(join(dir, '.git/shallow'));

    // The command: refuses with exit 1, passes with exit 0, and leaves a line either way.
    const run = (t) => { writeFileSync(join(dir, 't.json'), JSON.stringify(t)); return spawnSync(process.execPath, [new URL('../../tools/kit/task-done.mjs', import.meta.url).pathname, '--task', join(dir, 't.json'), '--repo', dir, '--shared', dir, '--ledger', join(dir, 'l.jsonl')], { encoding: 'utf8' }); };
    const no = run({ id: 'u1', title: 'Bell', done_note: 'The bell is live.', proof: [{ commit: draft }] });
    assert.equal(no.status, 1); assert.match(no.stdout, /Not done/);
    const yes = run({ id: 'u1', title: 'Bell', done_note: 'The bell is live.', proof: [{ commit: live }] });
    assert.equal(yes.status, 0); assert.match(yes.stdout, /can be called done/);
    assert.deepEqual(readFileSync(join(dir, 'l.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l).state), ['open', 'clear']);
  } finally { rmSync(dir, { recursive: true, force: true }); }
});
