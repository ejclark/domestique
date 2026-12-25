/** P-290: the brief generator holds the boilerplate rules; close-out writes well-formed rows. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { brief, setup } from '../../tools/kit/brief.mjs';
import { close, fixedRows, logLine } from '../../tools/kit/close.mjs';

const b = brief({ task: 'Make the summary say watts.', name: 'p999', findings: ['F-1', 'P-2'], files: 'tools/x/*', noSrc: true });

test('the brief carries every rule an orchestrator used to type', () => {
  for (const must of [
    'Task (F-1, P-2; name p999): Make the summary say watts.',
    setup('p999'),
    'git -c user.name=Claude -c user.email=noreply@anthropic.com commit',
    '`Co-Authored-By` trailer your session gives you',
    'node tools/ci/push.mjs', 'Rules index at the top of LESSONS.md',
    'node tools/loop/reviewers.mjs`',
    'node tools/kit/close.mjs --sha <sha> --findings F-1,P-2 --stream kit',
    'node tools/loop/spark.mjs', 'Edit only tools/x/*', 'never src/',
    'Never open rider answers', 'held-out banks', 'mcp__hearthbot__', 'Final message (under 200 words)',
  ]) assert.ok(b.includes(must), `missing: ${must}`);
  assert.ok(b.includes('ADR 0003'), 'public-repo rule by default');
  assert.doesNotMatch(b, /before \d|US Central|last entries/, 'no push cutoff unless asked; Rules index, not last entries');
});

test('the setup clones a checkout that exists, not one machine\'s mirror', () => {
  const from = setup('p999').match(/git clone -q (\S+)/)[1];
  assert.ok(existsSync(join(from, 'CLAUDE.md')), from);
});

test('the brief stays short, and its options change only their lines', () => {
  assert.ok(b.split(/\s+/).length < 330, `brief is ${b.split(/\s+/).length} words`);
  const p = brief({ task: 't', name: 'x', privateOk: true, pushBy: '10 PM' });
  assert.match(p, /may read the private project folder/);
  assert.doesNotMatch(p, /never src\//);
  assert.match(p, /before 10 PM/);
  assert.match(p, /Never open rider answers/, 'the blind rule is always on');
  assert.throws(() => brief({ task: '', name: 'x' }), /--task/);
  assert.throws(() => brief({ task: 't', name: 'Bad Name' }), /--name/);
});

test('close appends one fixed row per finding, rerun-safe, plus the stream line and walked reviews', () => {
  const dir = mkdtempSync(join(tmpdir(), 'close-'));
  try {
    const ledger = join(dir, 'findings.jsonl');
    const reviews = join(dir, 'reviews.jsonl');
    writeFileSync(ledger, '{"id":"F-1","kind":"problem","status":"open"}\n');
    const now = new Date('2026-12-20T03:04:05.678Z');
    const f = { sha: 'abc1234', findings: 'F-1,P-2', stream: 'kit', note: 'brief generator', read: 'architect:changes,systems:pass', raised: 'F-1', walked: 'data', ledger, reviews, 'log-dir': dir };
    const out = close(f, now);
    const rows = readFileSync(ledger, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.deepEqual(rows.slice(1), [
      { id: 'F-1', at: '2026-12-20', status: 'fixed', sha: 'abc1234', note: 'brief generator' },
      { id: 'P-2', at: '2026-12-20', status: 'fixed', sha: 'abc1234', note: 'brief generator' },
    ]);
    assert.equal(readFileSync(join(dir, 'kit.log'), 'utf8'), '2026-12-20T03:04:05Z abc1234 phase=exploit skills=none brief generator\n');
    const rv = readFileSync(reviews, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
    assert.deepEqual(rv.map((r) => [r.lens, r.sha, r.verdict, r.independent]), [['architect', 'abc1234', 'changes', true], ['systems', 'abc1234', 'pass', true], ['data', 'abc1234', 'pass', false]], 'a fresh read and an old brief\'s self-walk are told apart');
    assert.deepEqual(rv.map((r) => r.raised), [['F-1'], [], []]);
    assert.throws(() => close({ ...f, read: 'architect:pass', dry: true }, now), /F-1: no lens in --read asked/, 'an id is never dropped without a word');
    assert.throws(() => close({ ...f, read: 'architect' }, now), /architect:pass or architect:changes/, 'a reader who wanted changes is never logged as a pass by default');
    assert.ok(out.some((l) => /appended 2 fixed row/.test(l)));
    close({ ...f, walked: undefined }, now);
    assert.equal(readFileSync(f.reviews, 'utf8').trim().split('\n').length, 3, 'the same read closed out twice is one row');
    close({ ...f, read: undefined, raised: undefined, walked: undefined }, now);
    assert.equal(readFileSync(ledger, 'utf8').trim().split('\n').length, 3, 'a rerun adds no duplicate rows');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('close refuses bad input before writing anything', () => {
  assert.throws(() => fixedRows(['F-1'], 'not-a-sha', []), /--sha/);
  assert.throws(() => fixedRows(['fix it'], 'abc1234', []), /not a finding id/);
  assert.throws(() => logLine({ sha: 'abc1234', phase: 'maybe', what: 'x' }), /--phase/);
  assert.throws(() => close({ sha: 'abc1234', findings: 'F-1', read: 'nolens:pass', ledger: '/nonexistent/x', 'log-dir': '/nonexistent' }), /unknown lens/);
});

test('the CLI reads its flags, a dry run writes nothing, and the lens list follows the sha', async (t) => {
  const { execFileSync } = await import('node:child_process');
  const { fileURLToPath } = await import('node:url');
  const root = fileURLToPath(new URL('../../', import.meta.url));
  const dir = mkdtempSync(join(tmpdir(), 'close-cli-'));
  try {
    const ledger = join(dir, 'f.jsonl');
    writeFileSync(ledger, '');
    // A commit that touches tools/ci/push.mjs routes to the systems lens (P-294's own change in history).
    const sha = execFileSync('git', ['log', '-1', '--format=%h', '--', 'tools/ci/push.mjs'], { cwd: root }).toString().trim();
    // CI checks out one commit deep: there the newest commit holds every file and has no parent to diff against,
    // so the lens list can't be read (first site deploy after fe2a56c failed on it, Dec 20). Skip, don't fail.
    try { execFileSync('git', ['rev-parse', '--verify', '--quiet', `${sha}~1`], { cwd: root, stdio: 'ignore' }); } catch { t.skip('shallow checkout: no parent commit to route lenses from'); return; }
    const run = (...a) => execFileSync('node', ['tools/kit/close.mjs', '--sha', sha, '--findings', 'F-9', '--ledger', ledger, '--reviews', join(dir, 'r.jsonl'), '--log-dir', dir, ...a], { cwd: root }).toString();
    const dry = run('--dry');
    assert.match(dry, /would append 1 fixed row\(s\): F-9/);
    assert.match(dry, /stream log not written/);
    assert.match(dry, /One fresh reader needed/);
    assert.match(dry, /^- systems: .*tools\/ci\//m);
    assert.match(dry, /no fresh read logged here for: .*systems/);
    assert.equal(readFileSync(ledger, 'utf8'), '', 'dry run wrote no row');
    const wet = run('--read', 'systems:pass', '--phase', 'explore');
    assert.match(wet, /appended 1 fixed row/);
    assert.doesNotMatch(wet, /no fresh read logged here for: [^\n]*systems/, 'the lens just read is not');
    assert.doesNotMatch(run('--dry'), /no fresh read logged here for: [^\n]*systems/, 'nor is one the ledger already holds, however it got there');
    assert.match(readFileSync(join(dir, 'kit.log'), 'utf8'), / phase=explore skills=none F-9 fixed\n$/);
    assert.match(run(), /stream kit already has/, 'a rerun adds no second stream line');
  } finally { rmSync(dir, { recursive: true, force: true }); }
});

test('the brief CLI passes every flag through', async () => {
  const { execFileSync } = await import('node:child_process');
  const out = execFileSync('node', ['tools/kit/brief.mjs', '--task', 'Fix the chime.', '--name', 'chime', '--findings', 'F-7', '--files', 'tools/a/*', '--no-src', '--private-ok', '--stream', 'W7', '--push-by', '9 PM'], { cwd: new URL('../../', import.meta.url) }).toString();
  for (const must of ['Task (F-7; name chime): Fix the chime.', '/tmp/chime', 'Edit only tools/a/*', 'never src/', 'may read the private project folder', '--stream W7', 'before 9 PM']) assert.ok(out.includes(must), `missing: ${must}`);
  assert.throws(() => execFileSync('node', ['tools/kit/brief.mjs', '--name', 'x'], { cwd: new URL('../../', import.meta.url), stdio: 'pipe' }), /--task/);
});

test('the lessons picked for a job reach its brief right under the task, and a brief without any reads as before', async () => {
  const { execFileSync } = await import('node:child_process');
  const run = (...a) => execFileSync('node', ['tools/kit/brief.mjs', '--task', 'Draw the bars.', '--name', 'bars', ...a], { cwd: new URL('../../', import.meta.url), encoding: 'utf8', stdio: 'pipe' });
  const out = run('--lessons', '33,40');
  assert.ok(out.indexOf('Draw the bars.') < out.indexOf('Past misses closest to this job:') && out.indexOf('- LESSONS 33. ') < out.indexOf('Setup:'), out.slice(0, 600));
  assert.doesNotMatch(run(), /Past misses/);
  assert.throws(() => run('--lessons'), /--lessons <ids> is empty/);
  assert.throws(() => run('--lessons', '1,2,3,4'), /1 to 3/);
});
