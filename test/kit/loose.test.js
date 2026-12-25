/** ADR 0097: an open end closes by itself once its proof is there, and one that doesn't move comes up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { badRow, HIS_LIMIT, latest, look, missing, say, score } from '../../tools/kit/loose.mjs';

const day = (n) => `2030-01-${String(n).padStart(2, '0')}T12:00:00.000Z`, now = Date.parse(day(10));
const pages = { 'src/bell.js': 'ring loudly' };
const eyes = {
  commit: (s) => (s === 'aaaaaaa' ? null : `${s} is only on a draft`),
  file: (f, has) => (!(f in pages) ? `${f} isn't on main` : has && !pages[f].includes(has) ? `${f} doesn't say it` : null),
  kept: () => 'gone',
};
const end = (what, more = {}) => ({ at: day(9), task: 'u1', title: 'Add a bell', area: 'ride', what, holder: 'us', next: 'finish it', until: { commit: 'bbbbbbb' }, ...more });
const at = (rows) => look(rows, { eyes, now });
const names = (list) => list.map((r) => r.what);

test('Q: Later work fixed it and nobody said so. Does it close by itself? Yes, once its proof is on main, and not before', () => {
  assert.deepEqual(names(at([end('old phones', { until: { commit: 'aaaaaaa' } }), end('new phones')]).closed), ['old phones']);
  assert.deepEqual(names(at([end('loud', { until: { file: 'src/bell.js', has: 'loudly' } })]).closed), ['loud']);
  assert.equal(at([end('old phones')]).closed.length, 0);
});

test('Q: The fix is that some words are gone. Can it see that? Yes; a file that is missing altogether proves nothing', () => {
  assert.equal(missing({ lacks: 'src/bell.js', has: 'softly' }, eyes), null);
  assert.match(missing({ lacks: 'src/bell.js', has: 'loudly' }, eyes), /still says/);
  assert.match(missing({ lacks: 'src/typo.js', has: 'softly' }, eyes), /isn't on main/);
  assert.match(missing({ lacks: 'src/bell.js' }, eyes), /needs has/);
});

test('Q: Nobody has touched it for two days. Does it come up? Yes with its next step; one that moved yesterday stays quiet', () => {
  const r = at([end('stuck one', { at: day(8) }), end('busy one')]);
  assert.deepEqual([names(r.stuck), names(r.moving)], [['stuck one'], ['busy one']]);
  assert.match(say(r, score([], 0)), /stuck one\. Next: finish it/);
  const moved = at([end('stuck one', { at: day(5) }), end('stuck one', { at: day(10), next: 'send it' })]);
  assert.deepEqual([names(moved.stuck), moved.moving[0].next], [[], 'send it']);
});

test('Q: How many reach him? Three, the oldest first, and how many wait behind them', () => {
  const r = at([5, 3, 1, 4, 2].map((n) => end(`ask ${n}`, { holder: 'him', at: day(n), until: undefined })));
  assert.deepEqual([names(r.his), r.more], [['ask 1', 'ask 2', 'ask 3'], 5 - HIS_LIMIT]);
});

test('Q: Only a ride can tell. Can code close it? Never', () => {
  const r = at([end('real wind', { holder: 'ride', until: { commit: 'aaaaaaa' } })]);
  assert.deepEqual([r.closed.length, names(r.real)], [0, ['real wind']]);
});

test('Q: When does a whole task come out as ready? When its last open end closes, not while a ride is still owed', () => {
  const closing = end('old phones', { until: { commit: 'aaaaaaa' } });
  assert.deepEqual(at([closing]).done, ['Add a bell']);
  assert.deepEqual(at([closing, end('real wind', { holder: 'ride' })]).done, []);
});

test('Q: What keeps an end from hanging for good? One of ours with nothing that could close it is refused', () => {
  assert.match(badRow(end('x', { until: undefined })), /until/);
  assert.match(badRow(end('x', { holder: 'someone' })), /holder/);
  assert.match(badRow(end('x', { next: '' })), /next/);
  assert.equal(badRow({ task: 'u1', what: 'x', closed: 'replaced by the horn' }), null);
  assert.equal(badRow(end('x', { holder: 'him', until: undefined })), null);
});

test('Q: How many closed without him? Counted by who closed it, and one opened again counts no more', () => {
  const rows = [end('a'), { at: day(9), task: 'u1', what: 'a', closed: 'proof', by: 'proof' }, { at: day(9), task: 'u1', what: 'b', closed: 'he said so', by: 'him' }];
  assert.deepEqual(score(rows, Date.parse(day(3))), { closed: 2, withoutHim: 1 });
  assert.equal(latest([...rows, end('a', { at: day(10), closed: null })]).find((r) => r.what === 'a').closed, null);
  assert.equal(score([...rows, end('a', { at: day(10), closed: null })], 0).closed, 1);
});

test('Q: Run for real, twice. Does it write a closing once, and nothing on a dry run or a bad row?', () => {
  const dir = mkdtempSync(join(tmpdir(), 'loose-')), repo = join(dir, 'repo'), ledger = join(dir, 'loose.jsonl'), rows = join(dir, 'rows.json');
  const git = (...a) => execFileSync('git', a, { cwd: repo, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  execFileSync('git', ['init', '-q', repo]);
  writeFileSync(join(repo, 'bell.js'), 'ring');
  git('add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'bell'); git('update-ref', 'refs/remotes/origin/main', 'HEAD');
  const run = (...a) => spawnSync(process.execPath, ['tools/kit/loose.mjs', '--ledger', ledger, '--repo', repo, '--shared', dir, ...a], { encoding: 'utf8' });
  const lines = () => readFileSync(ledger, 'utf8').trim().split('\n').length;
  writeFileSync(rows, JSON.stringify([{ ...end('bell'), at: undefined, until: { file: 'bell.js', has: 'ring' } }]));
  assert.match(run('--add', rows).stdout, /1 written/);
  assert.match(run('--dry').stdout, /1 closed by themselves/);
  assert.equal(lines(), 1);
  assert.match(run().stdout, /1 closed by themselves on this look; 1 of 1 closed without him[^]*show as ready: Add a bell/);
  assert.match(run().stdout, /^0 closed/);
  assert.equal(lines(), 2);
  assert.match(run('--area', 'lift').stdout, /Moving: 0/);
  writeFileSync(rows, JSON.stringify([{ task: 'u1', what: 'x', holder: 'us', next: 'y' }]));
  const bad = run('--add', rows);
  assert.deepEqual([bad.status, lines()], [1, 2]);
  assert.match(bad.stderr, /nothing written/);
});
