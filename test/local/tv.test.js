/** The big screen's rules, with no screen: what may take it, what gets written down when he speaks, and how the critics are scored (docs/picks/README.md). */
import assert from 'node:assert/strict';
import { test } from 'node:test';
import { makeDeck, onAt, reaction, title, without, wrongCard } from '../../docs/picks/tv.js';
import { caught, fresh, MAX, pack, rateFor, steps, trend, wrongAsk, wrongLine } from '../../tools/local/tv.mjs';
import { cardsFrom, wrong } from '../../tools/local/pick.mjs';

test('nothing that comes by itself takes the screen while something is on it: it waits, in order', () => {
  const d = makeDeck();
  assert.equal(d.arrive('a'), true, 'an empty screen shows the first thing');
  assert.equal(d.arrive('b'), false);
  assert.equal(d.arrive('c'), false);
  assert.equal(d.arrive('b'), false, 'twice is once');
  assert.equal(d.on(), 'a');
  assert.deepEqual(d.coming(), ['b', 'c']);
  assert.equal(d.next(), 'b');
  assert.equal(d.next(), 'c');
  assert.equal(d.next(), null);
  assert.equal(d.on(), 'c', 'the last one stays up');
});

test('sent to be shown now, it goes up; held, not even that', () => {
  const d = makeDeck();
  d.arrive('a');
  assert.equal(d.arrive('b', true), true);
  d.hold();
  assert.equal(d.arrive('c', true), false);
  assert.equal(d.on(), 'b');
  assert.equal(d.show('d'), 'd', 'a hand still can');
  assert.equal(d.on(), 'd');
});

test('back goes to what was up before, and next returns before anything new', () => {
  const d = makeDeck();
  for (const x of ['a', 'b']) d.show(x);
  d.arrive('new');
  assert.equal(d.back(), 'a');
  assert.equal(d.back(), null);
  assert.deepEqual(d.coming(), ['b', 'new']);
  assert.equal(d.next(), 'b');
  assert.equal(d.next(), 'new');
});

test('shown out of turn, it leaves the line; and a page loaded again is where it was', () => {
  const d = makeDeck();
  for (const x of ['a', 'b', 'c']) d.arrive(x);
  d.show('c');
  d.hold();
  const e = makeDeck(JSON.parse(JSON.stringify(d.state())));
  assert.equal(e.on(), 'c');
  assert.deepEqual(e.coming(), ['b']);
  assert.equal(e.arrive('d', true), false, 'still held');
});

test('what could not be put up leaves the deck as it was; and what is gone is left out of a saved one', () => {
  const d = makeDeck({ up: ['a', 'b', 'c'], at: 1, line: ['x', 'y'] });
  const s = d.state();
  d.show('bad');
  d.restore(s);
  assert.deepEqual(d.state(), s);
  assert.deepEqual(without(s, (x) => x !== 'a' && x !== 'x'), { up: ['b', 'c'], at: 0, line: ['y'], held: false });
  assert.equal(makeDeck(without(s, (x) => x !== 'b')).on(), 'c', 'the one on is gone: the last that is left');
  assert.equal(makeDeck(without(s, () => false)).on(), null);
});

test('only what is handed over is shown, never an address', () => {
  assert.equal(wrongCard({ ask: 'x', html: '<p>hi</p>' }), null);
  assert.equal(wrongCard({ ask: 'x', pair: ['<svg/>', '/docs/picks/round-2/5.png'] }), null);
  assert.equal(wrongCard({ map: true }), null);
  assert.equal(wrongCard({ ask: 'Just a question' }), null);
  for (const p of ['https://example.com/a.png', '//example.com/a.png', ' http://example.com', 'data:text/html,x', 'javascript:alert(1)', 'blob:x', '\\\\example.com\\a.png', '']) {
    assert.ok(wrongCard({ ask: 'x', picture: p }), p);
    assert.ok(wrongCard({ ask: 'x', pair: ['a.png', p] }), p);
    assert.ok(wrongCard({ ask: 'x', html: p }), p);
  }
  for (const c of [null, 'x', [], {}, { ask: ' ' }, { ask: 'x', html: '<p>', picture: 'a.png' }, { ask: 'x', open: '//example.com' }, { ask: 'x', open: '/\\example.com' }, { ask: 'x', pair: ['a.png'] }]) assert.ok(wrongCard(c), JSON.stringify(c));
});

test('a long question is cut between words on the strip', () => {
  assert.equal(title({ ask: 'Short' }), 'Short');
  assert.equal(title({ ask: 'Which one of these would you rather have up?', name: 'Two rests' }), 'Two rests');
  assert.match(title({ ask: 'Which one of these would you rather have up?' }), /^Which one of these would you…$/);
});

const at = (s) => new Date(Date.UTC(2026, 0, 2, 3, 0, s)).toISOString();
const show = { id: 'h1', version: 'abc', ask: 'Which?', from: at(10) };

test('his words are kept as they are, with what was on and only what was said before he saw it', () => {
  const words = ' uh, so the,  um... it\'s like "too much"?  ';
  const r = reaction({ id: 'r1', at: at(40), words, show, before: { guess: { said: 'A', at: at(5) }, critics: { said: 'busy', at: at(20) } } });
  assert.equal(r.words, words);
  assert.deepEqual(r.on, { id: 'h1', version: 'abc', ask: 'Which?', since: at(10), seconds: 30 });
  assert.equal(r.guess.said, 'A');
  assert.equal(r.critics, null, 'said after he had seen it: that is no catch');
  assert.equal(wrongLine(r), null);
  assert.throws(() => reaction({ id: 'r', at: at(40), words: undefined, show }));
  assert.throws(() => reaction({ id: 'r', at: at(40), words: 'x', show: null }));
});

test('seen again later, a guess has to be older than the first time he saw it', () => {
  const again = { ...show, from: at(50), first: at(10) };
  assert.equal(reaction({ id: 'r', at: at(55), words: 'x', show: again, before: { guess: { said: 'A', at: at(30) } } }).guess, null);
});

test('a word said a moment ago belongs to what was on then', () => {
  const shows = [show, { id: 'h2', from: at(30) }];
  assert.equal(onAt(shows, at(29)).id, 'h1');
  assert.equal(onAt(shows, at(30)).id, 'h2');
  assert.equal(onAt(shows, at(1)), null);
});

const r1 = reaction({ id: 'r1', at: at(40), words: 'The number is too big. I like the red.', show, before: { critics: { said: 'The number is larger than the body', at: at(5) } } });
const r2 = reaction({ id: 'r2', at: at(41), words: 'What is that mark?', show });

test('lines go in once, and a bad one stops the lot', () => {
  assert.deepEqual(fresh([r1], [r1, r2, r2]).add, [r2]);
  assert.throws(() => fresh([], [{ ...r2, words: '' }]), /no words/);
  assert.throws(() => fresh([], [{ ...r1, critics: { said: 'x', at: at(45) } }]), /after he saw it/);
});

test('a catch is his own words, and "first" needs the critics\' own words from before he looked', () => {
  const all = [r1, r2];
  assert.equal(caught({ all, of: 'r1', words: 'The number is too big.', critics: 'first', proof: 'larger than the body' }).critics, 'first');
  assert.throws(() => caught({ all, of: 'r1', words: 'The number is huge', critics: 'missed' }), /exactly/);
  assert.throws(() => caught({ all, of: 'r1', words: 'The number is too big.', critics: 'first' }), /proof/);
  assert.throws(() => caught({ all, of: 'r1', words: 'The number is too big.', critics: 'first', proof: 'far too big' }), /proof/);
  assert.equal(caught({ all, of: 'r2', words: 'What is that mark?' }).critics, 'not asked');
  assert.throws(() => caught({ all, of: 'r2', words: 'What is that mark?', critics: 'missed' }), /looked at it/);
  const read = () => 'the mark says nothing';
  assert.equal(caught({ all, of: 'r2', words: 'What is that mark?', critics: 'first', proof: 'says nothing', from: 'x.md', at: at(1), read }).from, 'x.md');
  assert.throws(() => caught({ all, of: 'r2', words: 'What is that mark?', critics: 'first', proof: 'says nothing', from: 'x.md', at: at(41), read }), /before he first spoke/, 'he had already spoken of that screen, in another line');
});

test('the share counts only what a critic had looked at, and says when it is too few to call', () => {
  const c = (n, critics) => ({ type: 'catch', id: `c${n}`, of: 'r', at: at(n), words: 'x', critics });
  assert.deepEqual([trend([]).share, trend([]).direction], [null, 'too few to say']);
  const t = trend([c(1, 'missed'), c(2, 'first'), c(3, 'not asked')]);
  assert.deepEqual([t.first, t.of, t.share, t.notAsked, t.direction], [1, 2, 0.5, 1, 'too few to say']);
  const up = trend([...Array.from({ length: 20 }, (_, i) => c(i, i < 4 ? 'first' : 'missed')), ...Array.from({ length: 20 }, (_, i) => c(20 + i, i < 9 ? 'first' : 'missed'))].reverse());
  assert.deepEqual([up.before.share, up.latest.share, up.direction], [0.2, 0.45, 'up']);
});

test('packed for handing over: the card, its files inside, and too much is refused', () => {
  const p = JSON.parse(pack({ ask: 'Which?', files: ['/x/A one.PNG', '/y/b.html'], opts: { now: true, id: 'rest', guess: 'A' } }, (f) => `file ${f}`));
  assert.deepEqual([p.now, p.id, p.card], [true, 'rest', { ask: 'Which?', pair: ['1-a-one.png', '2-b.html'], guess: 'A' }]);
  assert.equal(Buffer.from(p.files['2-b.html'], 'base64').toString(), 'file /y/b.html');
  assert.throws(() => pack({ ask: 'x', files: ['a.exe'] }, () => ''));
  assert.throws(() => pack({ ask: 'x', files: ['a.png'] }, () => Buffer.alloc(3_000_000)), /too much/);
});

test('by the slow road it waits in line unless told, and a guess about him never goes that way', () => {
  assert.deepEqual(cardsFrom(['Which?', '/x/a.png', '--now']), [{ ask: 'Which?', picture: '/x/a.png', now: true }]);
  assert.equal(wrong({ map: true, now: true }), null);
  assert.match(wrong({ ask: 'x', guess: 'A' }), /public/);
  assert.match(wrong({ ask: 'x', critics: 'A' }), /public/);
});

test('a scene for the line: one short question, a clip squeezed to fit, and nothing that swaps by itself', () => {
  assert.equal(wrongAsk('What would you do next?'), null);
  assert.match(wrongAsk('Would you say that this one is any better than before?'), /eight/);
  assert.match(wrongAsk('Better? Or worse?'), /one question/);
  assert.match(wrongAsk(' '), /question/);
  for (const seconds of [5, 17, 44]) assert.ok((rateFor(seconds) * 1000 * seconds) / 8 / 0.75 < MAX, `${seconds} s fits once it is text`);
  const told = steps({ file: '/x/rest.tv.json', id: 'rest' });
  assert.match(told, /tv\.show\('rest'\); tv\.hold\(true\)/);
  assert.ok(told.indexOf('tv.said') > told.indexOf('tv.show'), 'his words are written down after it shows');
});
