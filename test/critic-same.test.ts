/** Readings kept a file each, and the release check that walks a page nobody read (docs/adr/0129). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import { mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { check, fingerprint, load, openStops, receipts, together } from '../tools/critic/gate.mts';
import { alikeIn, idFor, standsOn, unlike } from '../tools/critic/critic.mts';
import { same } from '../tools/critic/same.mts';
import { joinedOnly } from '../tools/ci/push.mts';

const sha = (s) => createHash('sha256').update(s).digest('hex').slice(0, 16);
const quiet = () => {};
/** Three files make this page. a and b each say one line; hidden is code nobody sees, unless a and b are both long: then the second line falls off the screen. */
const START = { 'lift.html': '<script type="module" src="a.js"></script><section id="live"></section>', 'a.js': "import './b.js'; import './hidden.js'; // SAYS: Rest 90.", 'b.js': '// SAYS: Bench press next.', 'hidden.js': '// tidy' };
const words = (root) => ['a.js', 'b.js'].map((f) => /SAYS: (.*)/.exec(readFileSync(join(root, f), 'utf8'))[1]);
/** What a walk of it gives: every word that is on the screen. The real walk is a browser's; what counts as the same is the critics' own. */
const walkOf = async ({ root, page }) => {
  const [a, b] = words(root);
  if (/BOOM/.test(a + b)) throw Object.assign(new Error('the page threw during the walk'), { page: true });
  const text = `0:01  ON SCREEN NOW: ${a} | ${a.length + b.length > 60 ? '(cut off)' : b}`;
  const kept = (id) => { try { return readFileSync(join(root, `metrics/critic/${id}.txt`), 'utf8'); } catch { return null; } };
  return { now: fingerprint(root, page), sections: ['live'], sig: { walk: sha(text), looks: sha(`box ${text.length}`), unseen: sha('') }, text, kept };
};

/** A repository with that page on main, read once. */
async function repo() {
  const root = mkdtempSync(join(tmpdir(), 'same-test-'));
  const put = (files) => { for (const [f, t] of Object.entries<string>(files)) { mkdirSync(dirname(join(root, f)), { recursive: true }); writeFileSync(join(root, f), t); } };
  const git = (...a) => execFileSync('git', ['-c', 'user.name=t', '-c', 'user.email=t@example.com', ...a], { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  const commit = (m) => { git('add', '-A'); git('commit', '-qm', m); };
  /** The critics read the page as it stands: what `record` writes. */
  const readIt = async (extra = {}) => {
    const { sig, now, sections, text } = await walkOf({ root, page: 'lift.html' });
    const id = idFor(load(root).rows, now);
    put({ [`metrics/critic/rows/${id}.json`]: JSON.stringify({ id, page: 'lift.html', kind: 'full', fingerprint: now, ...sig, sections, stops: [], made: new Date().toISOString(), ...extra }), [`metrics/critic/${id}.txt`]: text, 'metrics/critic/newest/lift.txt': `${id}\n` });
    return id;
  };
  git('init', '-qb', 'main');
  put({ ...START, 'tools/critic/screens.json': JSON.stringify({ pages: { 'lift.html': { judged: 'every push', walk: 'lift' } } }) });
  const first = await readIt();
  commit('start');
  /** Join a branch into main the way GitHub does: no attribute helps, a clash is a no. @returns what clashed */
  const join2 = (branch): string[] => {
    git('checkout', '-q', 'main');
    try { git('merge', '-q', '--no-edit', branch); return []; } catch { const l = git('diff', '--name-only', '--diff-filter=U').split('\n').filter(Boolean); git('merge', '--abort'); return l; }
  };
  return { root, put, git, commit, readIt, first, join2, branch: (b) => git('checkout', '-qb', b, 'main'), done: () => rmSync(root, { recursive: true, force: true }) };
}

test('two finished changes that nobody can see go in one after the other: no clash, no reading, no new push', async () => {
  const r = await repo();
  for (const [b, f, t] of [['tidy-a', 'a.js', `${START['a.js']}\n// a comment`], ['tidy-b', 'hidden.js', '// tidier']]) {
    r.branch(b); r.put({ [f]: t });
    assert.equal(check(r.root).length, 1, 'nobody has read this version');
    assert.deepEqual(await same({ root: r.root, walkOf, say: quiet }), { owes: [], bad: [] }, 'and it shows what the read one did');
    r.commit(b);
  }
  assert.deepEqual([r.join2('tidy-a'), r.join2('tidy-b')], [[], []]);
  assert.deepEqual((await same({ root: r.root, walkOf, say: quiet })).owes, [], 'the joined page is walked on main and stands on the same reading');
  r.done();
});

test('one that alters the page and was read, and one nobody can see: they join, and the joined page is the read one', async () => {
  const r = await repo();
  r.branch('tidy'); r.put({ 'hidden.js': '// tidier' }); r.commit('tidy');
  r.branch('new-line'); r.put({ 'a.js': START['a.js'].replace('Rest 90', 'Rest 120') }); await r.readIt(); r.commit('new line');
  assert.deepEqual([r.join2('new-line'), r.join2('tidy')], [[], []]);
  assert.deepEqual(await same({ root: r.root, walkOf, say: quiet }), { owes: [], bad: [] });
  r.done();
});

test('planted: each half is fine and was read, and together they cut a line off. They clash on the newest reading; joined all the same, the walk owes a reading', async () => {
  const r = await repo();
  r.branch('long-a'); r.put({ 'a.js': START['a.js'].replace('Rest 90.', 'Rest 90, then ten more pounds.') }); await r.readIt(); assert.deepEqual(check(r.root), []); r.commit('a');
  r.branch('long-b'); r.put({ 'b.js': '// SAYS: Bench press next, flat, both feet down.' }); await r.readIt(); assert.deepEqual(check(r.root), []); r.commit('b');
  assert.deepEqual(r.join2('long-a'), []);
  assert.deepEqual(r.join2('long-b'), ['metrics/critic/newest/lift.txt'], 'GitHub refuses the second: its owner meets the joined page before it merges');
  r.git('checkout', '-q', 'long-b');
  r.put({ '.git/info/attributes': 'metrics/critic/newest/*.txt merge=union\n' });
  r.git('merge', '-q', '--no-edit', 'main');
  assert.match(words(r.root).join(' '), /ten more pounds.*both feet/);
  const { owes, bad } = await same({ root: r.root, walkOf, say: quiet });
  assert.deepEqual([owes, bad.length], [['lift.html'], 1], 'joined, it is like neither');
  r.done();
});

test('planted, one at a time: other words, a page that throws, a walk that never ends. Each is owed, and nothing clears it', async () => {
  const r = await repo();
  for (const [what, t] of [['one word', START['a.js'].replace('90', '60')], ['it throws', START['a.js'].replace('Rest 90', 'BOOM')]]) {
    r.put({ 'a.js': t });
    const tries = [];
    assert.deepEqual((await same({ root: r.root, walkOf, say: (l) => tries.push(l) })).owes, ['lift.html'], what);
    assert.equal(tries.length, what === 'it throws' ? 1 : 3, 'asked a few times, no more');
  }
  r.put({ 'a.js': `${START['a.js']}\n// a comment` });
  assert.deepEqual((await same({ root: r.root, walkOf: async () => { throw new Error('no Chrome found'); }, say: quiet })).owes, ['lift.html'], 'nobody looked is a no');
  let n = 0;
  let k = 0;
  assert.deepEqual((await same({ root: r.root, walkOf: async (o: Parameters<typeof walkOf>[0]) => { k += 1; if (k === 1) throw Object.assign(new Error('the page threw'), { page: true }); return walkOf(o); }, say: quiet })).owes, ['lift.html'], 'a page that throws now and then is broken: the next walk clears nothing');
  assert.deepEqual((await same({ root: r.root, walkOf: async (o: Parameters<typeof walkOf>[0]) => { n += 1; if (n === 1) throw new Error('slow machine'); return walkOf(o); }, say: quiet })).owes, [], 'one odd walk is asked again');
  r.done();
});

test('the same as a read page is as good as that page, no better: its open points and an unwalked screen still stop it', async () => {
  const r = await repo();
  r.put({ 'metrics/critic/newest/lift.txt': '' });
  const row = JSON.parse(readFileSync(join(r.root, `metrics/critic/rows/${r.first}.json`), 'utf8'));
  r.put({ [`metrics/critic/rows/${r.first}.json`]: JSON.stringify({ ...row, stops: [{ n: 1, moment: '1:00', what: 'Nothing says how heavy.' }] }), 'hidden.js': '// tidier' });
  const one = await same({ root: r.root, walkOf, say: quiet });
  assert.deepEqual([one.owes, one.bad.map((b) => /Nothing says how heavy/.test(b.why))], [[], [true]]);
  r.put({ [`metrics/critic/rows/${r.first}.1.json`]: JSON.stringify({ id: r.first, stop: 1, answer: 'The plate count beside it does.', made: '2026-12-30T00:00:00Z' }) });
  assert.deepEqual((await same({ root: r.root, walkOf, say: quiet })).bad, []);
  r.put({ 'lift.html': START['lift.html'].replace('</section>', '</section><section id="new-screen"></section>') });
  assert.match((await same({ root: r.root, walkOf, say: quiet })).bad[0].why, /never opens "new-screen"/);
  r.done();
});

test('a reading is named after what was read, so two branches never share a number, and the old list still counts', () => {
  assert.equal(idFor([], 'ab12cd34ef567890'), 'K-ab12cd34');
  assert.equal(idFor([{ id: 'K-ab12cd34' }], 'ab12cd34ef567890'), 'K-ab12cd34-2');
  const got = together('{"id":"K-7","page":"p"}\n', ['{"id":"K-b","stop":1,"answer":"x","made":"2"}', '{"id":"K-b","page":"p","made":"3"}', '{"id":"K-a","page":"p","made":"4"}']).split('\n').map((l) => JSON.parse(l).id);
  assert.deepEqual(got, ['K-7', 'K-b', 'K-a', 'K-b'], 'oldest first, an answer after all it could answer');
  // a page or none, in every pair: the order is what JavaScript made of `!a - !b` by itself
  for (const a of ['p', '', undefined, null]) for (const b of ['p', '', undefined, null]) {
    const order = together('', [{ id: 'K-1', page: a }, { id: 'K-2', page: b }].map((x) => JSON.stringify(x))).trim().split('\n').map((l) => JSON.parse(l).id).join();
    assert.equal(order, !a && b ? 'K-2,K-1' : 'K-1,K-2', `${a} beside ${b}`);
  }
});

test('a ready pull request takes main in with no reading only where main alone changed the page', () => {
  const page = ['lift.html', 'a.js', 'b.js'];
  assert.equal(joinedOnly({ page, since: ['b.js', 'docs/x.md'], main: ['b.js'] }), true);
  assert.equal(joinedOnly({ page, since: ['a.js', 'b.js'], main: ['b.js'] }), false, 'a change of its own goes up as a draft');
});

test('several walks of one version, held together: what comes and goes between them is no change, what is in all of them is', () => {
  const walk = (...l) => l.map((x, i) => `0:0${i}  ON SCREEN NOW: ${x}`).join('\n');
  const was = walk('Bench press | 8 reps', 'Rest 90');
  const odd = walk('Bench press | 8 reps', 'Rest 90 | Now loading'), short = walk('Bench press | 8 reps');
  assert.equal(alikeIn(was, [odd], false), false);
  assert.equal(alikeIn(was, [odd, short], false), true, 'one showed a line too many, one missed one');
  for (const n of [1, 2, 5]) {
    assert.equal(alikeIn(was, Array(n).fill(walk('Bench press | 10 reps', 'Rest 90')), false), false, `${n}: a number`);
    assert.equal(alikeIn(was, Array(n).fill(walk('Bench press | 8 reps')), false), false, `${n}: a line that is gone`);
    assert.equal(alikeIn(was, Array(n).fill(walk('Bench press | 8 reps', 'Rest 90 | Lift now')), false), false, `${n}: a line too many`);
    assert.equal(alikeIn(was, Array(n).fill(`${was}\n0:09  THE COACH SAYS: Go.`), false), false, `${n}: something said`);
  }
  assert.equal(alikeIn(walk('Your progress | Reading your workouts'), [walk('Your progress')], false), true, 'a line that only says wait');
  assert.equal(alikeIn(walk('Your progress'), [walk('Your progress | Reading your workouts')], false), false, 'unless it is new');
  assert.deepEqual(unlike(was, [odd, short], false).odd, ['Now loading'], 'what only some showed is named, not swallowed');
});

test('the line that only says wait is the page\'s own, word for word', async () => {
  const { WAITING } = await import('../tools/critic/critic.mts');
  const html = readFileSync(new URL('../strength.html', import.meta.url), 'utf8');
  for (const line of WAITING) assert.ok(html.includes(`>${line}<`), `"${line}" isn't on the page any more: change WAITING in tools/critic/critic.mts`);
});

test('one walk has to be right by itself in its pictures and its spoken lines: halves of two walks don\'t make a good one', () => {
  const text = '0:01  ON SCREEN NOW: Bench press\n0:02  THE COACH SAYS: Go.', walk = (looks, t = text) => ({ sig: { looks, walk: sha(t) }, text: t });
  const rows = [{ id: 'K-1', page: 'p', kind: 'full', looks: 'good', walk: 'w' }], on = (...w) => standsOn(rows, 'p', w, () => text)?.id ?? null;
  assert.equal(on(walk('good')), 'K-1');
  assert.equal(on(walk('good', text.replace('Go.', 'Stop.')), walk('bad')), null, 'pictures from one, the voice from the other');
  assert.equal(standsOn([...rows, { ...rows[0], page: 'q' }], 'p', [walk('good')], () => text), null, 'a number two readings share: nobody can say whose answers they are');
});

test('a line half a second longer or shorter on the same page is the walk\'s clock; one that a change really holds or cuts short is seen', () => {
  const walk = (s) => { const text = `0:01  ON SCREEN NOW: Bench press | 2 left.\n0:05  GONE AGAIN: "2 left." after ${s} s`; return { sig: { looks: 'l', walk: sha(text) }, text }; };
  const was = walk('3.8'), on = (...w) => standsOn([{ id: 'K-1', page: 'p', kind: 'full', ...was.sig }], 'p', w, () => was.text)?.id ?? null;
  assert.deepEqual([on(walk('3.3')), on(walk('4.3'))], ['K-1', 'K-1']);
  for (const s of ['1.2', '7.0']) assert.equal(on(walk(s), walk(s), walk(s)), null, `${s} s in every walk`);
});

test('before a reader is called for, the walk is asked for again, by itself: a walk is free', async () => {
  const ask = readFileSync(new URL('../tools/look/ask.mts', import.meta.url), 'utf8');
  assert.match(ask, /said\.startsWith\(AGAIN\)\) \{[^\n]*return main\(argv, nth \+ 1\)/);
  const { WALKS } = await import('../tools/critic/critic.mts');
  const { pages } = JSON.parse(readFileSync(new URL('../tools/critic/screens.json', import.meta.url), 'utf8'));
  for (const [page, s] of Object.entries<{ judged: string, walk: string }>(pages)) if (s.judged === 'every push') assert.ok(WALKS[s.walk] >= 2, page);
});

test('a reading and a free row of another page or version share an old number: the points and answers are the reading\'s, and it can be stood on', () => {
  const free = { id: 'K-225', page: 'p', kind: 'same', of: 'K-184', fingerprint: 'a' }, real = { id: 'K-225', page: 'p', kind: 'recheck', fingerprint: 'b', looks: 'l', walk: sha('t'), stops: [{ n: 1, what: 'Too small.' }] };
  const on = (...more) => { const rows = receipts([free, real, ...more].map((r) => JSON.stringify(r)).join('\n')); return [standsOn(rows, 'p', [{ sig: { looks: 'l', walk: sha('t') }, text: 't' }], () => 't')?.id, openStops({ kind: 'same', of: 'K-225', answers: {} }, rows).length]; };
  assert.deepEqual(on(), ['K-225', 1], 'an open point still stops it, though the free row has none');
  assert.deepEqual(on({ id: 'K-225', stop: 1, answer: 'It is as big as the rest of them.' }), ['K-225', 0]);
});
