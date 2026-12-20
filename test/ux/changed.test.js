/**
 * Screen-model diffing (tools/ux-eval/changed.mjs, virtual-DOM epic piece 2):
 * render every task at two commits, report which changed. The git test
 * builds its own temp repo with a tiny screens.mjs, so it never depends on
 * what real history holds (LESSONS: a test pinned to what history holds).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { hashText, diffHashes, sample, median, importsOf, unseen, changedTasks, SAMPLE } from '../../tools/ux-eval/changed.mjs';

const TOOL = new URL('../../tools/ux-eval/changed.mjs', import.meta.url).pathname;

test('hashText: the same screen and voice hash the same; a changed voice line changes it', () => {
  assert.equal(hashText('A', ['x']), hashText('A', ['x']));
  assert.notEqual(hashText('A', ['x']), hashText('A', ['y']));
  assert.notEqual(hashText('A\nB'), hashText('A', ['B']), 'screen and heard stay apart');
});

test('diffHashes: changed and unchanged in bank order; a missing side marks every task changed', () => {
  const ids = ['a', 'b', 'c'];
  assert.deepEqual(diffHashes(ids, { a: '1', b: '2', c: '3' }, { a: '1', b: '9', c: '3' }), { changed: ['b'], unchanged: ['a', 'c'], total: 3 });
  assert.deepEqual(diffHashes(ids, null, { a: '1' }).changed, ids);
  assert.deepEqual(diffHashes(ids, { a: '1' }, { a: '1' }).changed, ['b', 'c'], 'a task one side never drew counts as changed');
});

test('sample: fixed per round and bank, drawn only from unchanged tasks, independent of the rest', () => {
  const pool = Array.from({ length: 20 }, (_, i) => `t-${String(i).padStart(2, '0')}`);
  const s = sample(pool, 7, SAMPLE, 'tuned');
  assert.equal(s.length, 3);
  assert.deepEqual(s, sample([...pool].reverse(), 7, SAMPLE, 'tuned'), 'order of the pool does not matter');
  assert.deepEqual(s, [...s].sort());
  assert.notDeepEqual(s, sample(pool, 8, SAMPLE, 'tuned'), 'another round, another pick');
  const fewer = pool.filter((id) => id !== s[0]);
  assert.deepEqual(sample(fewer, 7, SAMPLE, 'tuned').slice(0, 2).filter((x) => s.includes(x)).length >= 1, true, 'dropping one task keeps the others picked');
  assert.deepEqual(sample(['a', 'b'], 1), ['a', 'b'], 'a small pool gives what it has');
});

test('median, importsOf and unseen', () => {
  assert.equal(median([0, 0.13, 0, 0.5]), 0.065);
  assert.equal(median([]), null);
  assert.deepEqual(importsOf("import { a } from '../../src/a.js';\nimport * as b from \"./b.mjs\";\nconst c = await import('../c.js');\nimport x from 'node:fs';"), ['../../src/a.js', './b.mjs', '../c.js']);
  assert.deepEqual(unseen(['src/a.js', 'src/b.js', 'styles.css', 'index.html', 'docs/x.md'], new Set(['src/a.js'])), ['src/b.js', 'styles.css', 'index.html']); // index.html too: the render never draws it (review of 167ad5e)
});

/** A temp repo with a tiny screens.mjs whose text comes from src/words.js. */
function repo() {
  const dir = mkdtempSync(join(tmpdir(), 'changed-test-'));
  const sh = (...a) => execFileSync('git', a, { cwd: dir, stdio: ['ignore', 'pipe', 'pipe'] }).toString().trim();
  sh('init', '-q');
  mkdirSync(join(dir, 'tools/ux-eval'), { recursive: true });
  mkdirSync(join(dir, 'src'));
  writeFileSync(join(dir, 'tools/ux-eval/screens.mjs'), "import { WORDS } from '../../src/words.js';\nexport const SCREENS = { plain: (s) => ({ screen: WORDS[s.k] ?? '?', heard: s.k === 'v' ? [WORDS.voice] : [] }) };\n");
  const words = (w) => writeFileSync(join(dir, 'src/words.js'), `export const WORDS = ${JSON.stringify(w)};\n`);
  words({ a: 'Alpha', b: 'Beta', v: 'Voice task', voice: 'Push now' });
  writeFileSync(join(dir, 'src/other.js'), 'export const X = 1;\n');
  writeFileSync(join(dir, 'styles.css'), 'a{}\n');
  const commit = (m) => { sh('add', '-A'); sh('-c', 'user.name=t', '-c', 'user.email=t@t', 'commit', '-q', '-m', m); return sh('rev-parse', '--short', 'HEAD'); };
  const c1 = commit('one');
  words({ a: 'Alpha', b: 'Beta two', v: 'Voice task', voice: 'Ease off' });
  writeFileSync(join(dir, 'src/other.js'), 'export const X = 2;\n');
  writeFileSync(join(dir, 'styles.css'), 'a{color:red}\n');
  const c2 = commit('two');
  const bank = join(dir, 'bank.json');
  writeFileSync(bank, JSON.stringify({ personas: { p: 'a rider' }, tasks: [{ id: 'fa', screen: 'plain', state: { k: 'a' } }, { id: 'fb', screen: 'plain', state: { k: 'b' } }, { id: 'fv', screen: 'plain', state: { k: 'v' } }, { id: 'fx', screen: 'gone' }] }));
  return { dir, c1, c2, bank, sh };
}

test('changedTasks on a temp repo: screen text and voice lines changed, an unknown screen compares by its error, unseen files named', () => {
  const r = repo();
  try {
    const out = changedTasks({ from: r.c1, to: r.c2, banks: [r.bank], root: r.dir });
    assert.deepEqual(out.banks[0].changed, ['fb', 'fv']);
    assert.deepEqual(out.banks[0].unchanged, ['fa', 'fx'], 'the same error on both sides is no change');
    assert.deepEqual(out.unseen.sort(), ['src/other.js', 'styles.css']);
    assert.deepEqual(changedTasks({ from: r.c2, to: r.c2, banks: [r.bank], root: r.dir }).banks[0].changed, [], 'control: a commit against itself changes nothing');
    assert.equal(r.sh('worktree', 'list').split('\n').length, 1, 'no worktree left behind');
    const cli = execFileSync('node', [TOOL, '--from', r.c1, '--to', r.c2, '--root', r.dir, '--bank', r.bank]).toString();
    assert.match(cli, /changed 2 of 4 \(50%\): fb, fv/);
    assert.match(cli, /Not in the screen render.*src\/other\.js/);
    const hist = JSON.parse(execFileSync('node', [TOOL, '--history', '5', '--root', r.dir, '--bank', r.bank, '--json']).toString());
    assert.deepEqual(hist.commits.map((c) => c.sha), [r.c2], 'only commits with a parent that changed src/');
    assert.equal(hist.median_share, 0.5);
  } finally { rmSync(r.dir, { recursive: true, force: true }); }
});

test('changedTasks: a side with no screens.mjs marks every task changed (injected renderer)', () => {
  const bank = join(mkdtempSync(join(tmpdir(), 'changed-bank-')), 'b.json');
  writeFileSync(bank, JSON.stringify({ personas: {}, tasks: [{ id: 'a' }, { id: 'b' }] }));
  const io = { resolve: (_, ref) => ref.padEnd(40, '0'), render: (_, sha, banks) => ({ [banks[0]]: sha.startsWith('old') ? null : { a: '1', b: '2' } }), unseen: () => [] };
  assert.deepEqual(changedTasks({ from: 'old', to: 'new', banks: [bank] }, io).banks[0].changed, ['a', 'b']);
});

test('a task the bank did not have at the old commit counts as changed (review of 167ad5e)', async () => {
  const { changedTasks } = await import('../../tools/ux-eval/changed.mjs');
  const { DEFAULT_BANK, loadBank } = await import('../../tools/ux-eval/bank.mjs');
  const ids = loadBank(DEFAULT_BANK).tasks.map((t) => t.id);
  const same = Object.fromEntries(ids.map((id) => [id, 'h']));
  const io = { resolve: (_r, s) => s, render: (_r, _s, banks) => Object.fromEntries(banks.map((b) => [b, same])), unseen: () => [], idsAt: () => new Set(ids.slice(1)) };
  const r = changedTasks({ from: 'aaaaaaa', to: 'bbbbbbb' }, io);
  assert.deepEqual(r.banks[0].changed, [ids[0]]);
  assert.deepEqual(r.banks[0].added, [ids[0]]);
});
