/** A release that takes other drafts in says so, and GitHub closes them with it (ADR 0124). 32 finished drafts stood open on Dec 29 because nothing did. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { delimiter, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inside, said, unsaid } from '../../tools/ci/inside.mts';

/** Ten lines nobody else writes. */
const ten = (who) => Array.from({ length: 10 }, (_, i) => `export const ${who}${i} = 'the work of ${who}, line ${i}';`);

/** A small history: main, a release about to go out, and the drafts beside it. */
function history(t) {
  const cwd = mkdtempSync(join(tmpdir(), 'inside-'));
  t.after(() => rmSync(cwd, { recursive: true, force: true }));
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@t', '-c', 'commit.gpgsign=false', ...a], { cwd, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  const put = (file, lines) => { writeFileSync(join(cwd, file), `${lines.join('\n')}\n`); git('add', '-A'); git('commit', '-qm', file); return git('rev-parse', 'HEAD'); };
  const from = (at, name) => git('checkout', '-qb', name, at);
  git('init', '-qb', 'main');
  const start = put('app.js', ten('app'));
  const heads: Loose = {};
  for (const who of ['copied', 'merged', 'half', 'other', 'landed', 'dropped']) { from(start, who); heads[who] = put(`${who}.js`, ten(who)); }
  from(start, 'moved'); heads.moved = put('moved.js', [...ten('app').map((l) => `  ${l}`), ...ten('moved').slice(0, 2)]); // mostly lines from elsewhere, indented
  git('checkout', '-q', 'main');
  const base = put('landed.js', ten('landed')); // its work went out with an earlier release
  from(base, 'release');
  put('new.js', [...ten('copied'), ...ten('half').slice(0, 5), ten('moved')[0]]); // typed over, in another file
  git('merge', '-q', '--no-edit', 'merged');
  git('merge', '-q', '-s', 'ours', '--no-edit', 'dropped'); // joined, and its work left behind
  const head = put('own.js', ten('own'));
  from(head, 'stacked'); heads.stacked = put('more.js', ten('stacked').slice(0, 1)); // the next step, built on this very release
  return { cwd, base, head, drafts: Object.entries(heads).map(([number, sha]) => ({ number, sha })) };
}

test('Q: Which drafts go live with this release? Those whose new lines it brings, copied or merged; not a half, not one that mostly moved old lines, not the next step built on it, not what was live before. And one a join dropped is named as lost', (t) => {
  assert.deepEqual(inside(history(t)).map(({ number, share, joined }) => [number, share, joined]), [['copied', 1, false], ['merged', 1, true], ['dropped', 0, true]]);
});

test('what the pull request says: each draft it closes under a word GitHub closes by, or why it stays', () => {
  const s = said('Closes #12, fixes #13\nCloses #14, #15\nStays open: #52, the ride inbox\nStays open: #60\nSee #70\nLeft out: #80, he took it back');
  assert.deepEqual([...s.closes], [12, 13, 14], 'GitHub wants its word before every number');
  assert.deepEqual([...s.stays], [52], 'a number without a reason says nothing');
  assert.deepEqual([...s.left], [80]);
  for (const code of ['`Closes #12`', '``Closes `#12` ``', '```\nCloses #12\n```', '~~~md\nCloses #12\n~~~', '```\nCloses #12', '<!-- Closes #12 -->', '<!-- Closes #12']) assert.deepEqual([...said(code).closes], [], `GitHub reads no order in ${JSON.stringify(code)}`);
  assert.deepEqual([...said('`one` Closes #12 `two`\n```\nCloses #13\n```\nCloses #14').closes], [12, 14]);
  const drafts = [12, 15, 52, 60, 70].map((number) => ({ number }));
  assert.deepEqual(unsaid(drafts, 'Closes #12\nStays open: #52, the ride inbox').map((d) => d.number), [15, 60, 70]);
  assert.deepEqual(unsaid(drafts, null).length, 5, 'a pull request with nothing written in it');
});

test('one that was merged in needs no word, GitHub marks it so; one whose work the join dropped is no "closes"', () => {
  const [whole, most, lost] = [{ number: 1, joined: true, share: 1 }, { number: 2, joined: true, share: 0.6 }, { number: 3, joined: true, share: 0.2 }];
  assert.deepEqual(unsaid([whole, most, lost], 'Closes #3'), [lost]);
  assert.deepEqual(unsaid([whole, most, lost], 'Left out: #3, he took it back'), []);
});

test('from the pull request to the answer: it stops until each is spoken for, and only tells a draft', (t) => {
  const { cwd, base, drafts } = history(t);
  const git = (...a) => execFileSync('git', a, { cwd, stdio: 'ignore' });
  git('checkout', '-q', 'release');
  git('remote', 'add', 'origin', cwd);
  git('update-ref', 'refs/remotes/origin/main', base);
  const repo = 'someone/app', sha = (who) => drafts.find((d) => d.number === who).sha;
  const pull = (number, who, more = {}) => { git('update-ref', `refs/pull/${number}/head`, sha(who)); return { number, title: who, draft: true, body: '', head: { sha: sha(who), repo: { full_name: repo } }, ...more }; };
  const [copied, dropped] = [pull(201, 'copied'), pull(202, 'dropped')];
  const others = [pull(206, 'merged'), pull(203, 'other'), pull(204, 'copied', { draft: false }), pull(205, 'copied', { head: { sha: sha('copied'), repo: { full_name: 'a/stranger' } } })];
  const mine = pull(300, 'copied');
  const first = Array.from({ length: 100 }, (_, i) => ({ number: i + 1, draft: false, head: { sha: base, repo: { full_name: repo } } })); // GitHub hands out a hundred at a time
  /** @param body what the release's own text says */
  const run = (body: string, ...flags) => {
    const said = { [`repos/${repo}/pulls?state=open&per_page=100&page=1`]: first, [`repos/${repo}/pulls?state=open&per_page=100&page=2`]: [copied, dropped, ...others, mine], [`repos/${repo}/pulls/300`]: { body } };
    writeFileSync(join(cwd, 'gh'), `#!${process.execPath}\nconst said = ${JSON.stringify(said)}; require('node:fs').appendFileSync('asked', 'x'); if (require('node:fs').readFileSync('asked', 'utf8') === 'x') process.exit(1); process.stdout.write(JSON.stringify(said[process.argv[3]]));\n`, { mode: 0o755 });
    writeFileSync(join(cwd, 'asked'), ''); // the first answer never comes: it asks again
    writeFileSync(join(cwd, 'out'), '');
    const { GITHUB_ACTIONS, ...env } = process.env;
    const r = spawnSync(process.execPath, [fileURLToPath(new URL('../../tools/ci/inside.mts', import.meta.url)), ...(flags.includes('--none') ? [] : ['300']), ...flags], { cwd, encoding: 'utf8', env: { ...env, GITHUB_REPOSITORY: repo, GITHUB_OUTPUT: join(cwd, 'out'), PATH: `${cwd}${delimiter}${process.env.PATH}` } });
    return [r.status, r.stdout, readFileSync(join(cwd, 'out'), 'utf8')] as const;
  };
  const [stops, says] = run('Nothing about them.');
  assert.equal(stops, 1);
  assert.match(says, /^::error title=[^:]+::#201 copied: 100% /m);
  assert.deepEqual(says.match(/^Closes #\d+$/gm), ['Closes #201'], 'the line to put in; not itself, not one that is ready, not a stranger\'s');
  assert.deepEqual(says.match(/^Left out: #\d+, why$/gm), ['Left out: #202, why']);
  const [passes, told, word] = run('', '--tell');
  assert.equal(passes, 0);
  assert.match(told, /^::notice .*#202 dropped/m);
  assert.doesNotMatch(told, /::error/);
  assert.equal(word, 'unsaid=yes\n', 'and says so to the check, whose green then has another name');
  assert.deepEqual(run('Closes #201\nLeft out: #202, he took it back', '--tell')[2], '');
  assert.equal(run('Stays open: #201, the second half comes on Friday\nLeft out: #202, he took it back')[0], 0);
  assert.equal(run('Closes #201')[0], 1);
  assert.equal(run('', '--none')[0], 2, 'no number: it says so, and is no pass');
});

test('the release check asks it of every pull request, and a draft is only told', () => {
  const yml = readFileSync(new URL('../../.github/workflows/deploy.yml', import.meta.url), 'utf8');
  const job = yml.match(/^  inside:\n([^]*?)^  \w+:\n/m)[1];
  assert.match(job, /node tools\/ci\/inside\.m[jt]s/);
  assert.match(job, /draft && '--tell'/);
  assert.doesNotMatch(job, /write/, 'it reads; GitHub closes');
  const last = yml.match(/^  test:\n([^]*?)^  ship:\n/m)[1];
  assert.match(last, /needs: \[.*\binside\b.*\]/);
  assert.match(last, /\[ "\$\{\{ needs\.inside\.result \}\}" = success \]/);
  assert.match(last, /needs\.inside\.result != 'success'/, 'a red one is called test, not held');
});
