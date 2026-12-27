/** ADR 0097: an open end closes by itself once its proof is there, and one that doesn't move comes up. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { badRow, finished, HIS_LIMIT, latest, look, missing, say, score } from '../../tools/kit/loose.mjs';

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

const shut = (what, more = {}) => ({ at: day(9), task: 'u1', what, closed: 'its proof is there', by: 'proof', ...more });
const ready = (rows) => finished(rows, Date.parse(day(3))).map((t) => t.title);

test('Q: When does a whole task come out as ready? When every end of it is closed, by whom ever, and it is said again on the next look', () => {
  assert.deepEqual(ready([end('a'), shut('a')]), ['Add a bell']);
  assert.deepEqual(ready([end('a'), shut('a'), end('real wind', { holder: 'ride', area: 'lift' })]), []);
  assert.deepEqual(ready([end('a'), shut('a'), end('b', { title: undefined })]), [], 'an end without a title still counts');
  assert.deepEqual(ready([end('a'), shut('a'), end('a', { task: 'u2' })]), ['Add a bell'], 'another task of the same name is another task');
  assert.deepEqual(ready([end('a'), shut('a', { at: day(1) })]), [], 'old news');
});

test('Q: It came back, or went to him. Does the old row still speak? No: the newest row counts whole', () => {
  const back = at([end('a'), shut('a'), end('a', { at: day(10), next: 'mend it again' })]);
  assert.deepEqual(names(back.moving), ['a']);
  const his = at([end('a', { until: { commit: 'aaaaaaa' } }), { ...end('a', { holder: 'him', next: 'he picks' }), until: undefined }]);
  assert.deepEqual([his.closed.length, names(his.his)], [0, ['a']]);
  assert.equal(latest([end('a'), shut('a')])[0].area, 'ride');
});

test('Q: What keeps an end from hanging for good, or closing at once? Rows that could do either are refused', () => {
  assert.match(badRow(end('x', { until: undefined })), /until/);
  for (const until of [{}, 'soon', { lacks: 'src/bell.js' }, { file: 'a', commit: 'b' }]) assert.match(badRow(end('x', { until })), /until names one/);
  assert.match(badRow(end('x', { until: { file: 'src/bell.js' } }), eyes), /true already/);
  assert.equal(badRow(end('x'), eyes), null);
  assert.match(badRow(end('x', { holder: 'someone' })), /holder/);
  assert.match(badRow(end('x', { next: '' })), /next/);
  assert.match(badRow(end('x', { title: undefined })), /title/);
  assert.match(badRow({ task: 'u1', what: 'x', closed: 'replaced by the horn' }), /needs by/);
  assert.equal(badRow({ task: 'u1', what: 'x', closed: 'replaced by the horn', by: 'us' }), null);
  assert.equal(badRow(end('x', { holder: 'him', until: undefined })), null);
  assert.deepEqual(names(at([end('x', { at: 'yesterday' })]).stuck), ['x'], 'a date nobody can read comes up');
});

test('Q: How many closed without him, and how many came back? Counted by who closed it', () => {
  const rows = [end('a'), shut('a'), shut('b', { by: 'him' })], since = Date.parse(day(3));
  assert.deepEqual(score(rows, since), { closed: 2, withoutHim: 1, reopened: 0 });
  assert.deepEqual(score([...rows, end('a', { at: day(10) })], since), { closed: 1, withoutHim: 0, reopened: 1 });
});

test('Q: Run for real. Does it close once, survive a bad line, and refuse to look at nothing?', () => {
  const dir = mkdtempSync(join(tmpdir(), 'loose-')), repo = join(dir, 'repo'), ledger = join(dir, 'loose.jsonl'), rows = join(dir, 'rows.json');
  const git = (...a) => execFileSync('git', a, { cwd: repo, stdio: ['ignore', 'pipe', 'ignore'] }).toString().trim();
  const commit = (text) => { writeFileSync(join(repo, 'bell.js'), text); git('add', '.'); git('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-qm', 'bell'); git('update-ref', 'refs/remotes/origin/main', 'HEAD'); };
  const run = (...a) => spawnSync(process.execPath, ['tools/kit/loose.mjs', '--ledger', ledger, '--repo', repo, '--shared', dir, ...a], { encoding: 'utf8' });
  const lines = () => readFileSync(ledger, 'utf8').trim().split('\n').length;
  const add = (list, ...a) => { writeFileSync(rows, JSON.stringify(list)); return run('--add', rows, ...a); };
  execFileSync('git', ['init', '-q', repo]);
  const bell = { ...end('bell'), until: { file: 'bell.js', has: 'ring' } };
  assert.match(add([bell]).stderr, /no origin\/main/);
  commit('silent');
  assert.match(run().stderr, /no ledger/);
  assert.match(add([bell], '--dry').stdout, /none written/);
  assert.match(add([bell]).stdout, /1 written/);
  writeFileSync(ledger, `${readFileSync(ledger, 'utf8')}{"task":"cut o`);
  commit('ring');
  assert.match(run('--area', 'ride').stdout, /1 closed/);
  assert.match(run('--dry').stdout, /as of[^]*line 2[^]*1 closed by themselves/);
  assert.equal(lines(), 2, 'neither of those writes');
  assert.match(run().stdout, /1 closed by themselves[^]*1 of 1 closed without him[^]*task-done\.mjs on: Add a bell/);
  assert.match(run().stdout, /\n0 closed[^]*task-done\.mjs on: Add a bell/, 'closed once, said again');
  assert.equal(lines(), 3);
  assert.match(add([{ ...bell, what: 'x', until: undefined }]).stderr, /nothing written/);
});
