/** The big screen (docs/picks/README.md): every round on it can be shown, and the tool that queues one can't queue a broken one. */
import assert from 'node:assert/strict';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { test } from 'node:test';
import { fileURLToPath } from 'node:url';
import { cardsFrom, clipPage, pack, pictures, wrong, wrongMap } from '../../tools/local/pick.mts';
import { appPath } from '../../tools/local/serve.mts';

const dir = fileURLToPath(new URL('../../docs/picks/', import.meta.url));
const root = fileURLToPath(new URL('../../', import.meta.url));

test('every round queued is whole: numbered with none missing, each card sound, each picture there and served', () => {
  const rounds = readdirSync(dir).map(Number).filter(Boolean).sort((a, b) => a - b);
  assert.deepEqual(rounds, rounds.map((_, i) => i + 1), 'the page asks for the next number, so a gap would stop it');
  for (const n of rounds) {
    for (const c of [JSON.parse(readFileSync(join(dir, `${n}/card.json`), 'utf8'))].flat()) {
      assert.equal(wrong(c), null, `round ${n}: ${c.ask}`);
      for (const p of pictures(c)) {
        const path = resolve(dir, String(n), p);
        assert.ok(existsSync(path), `round ${n} has no ${p}`);
        assert.ok(appPath(`/${path.slice(root.length)}`), `the laptop won't serve ${p}`);
      }
    }
  }
});

test('a question and its pictures from the command line make a card', () => {
  assert.deepEqual(cardsFrom(['More or less?', '/x/a.png', '/y/a.png']), [{ ask: 'More or less?', pair: ['/x/a.png', '/y/a.png'] }]);
  assert.deepEqual(cardsFrom(['What was it for?', '/x/a.png', '--seconds', '5', '--dry']), [{ ask: 'What was it for?', picture: '/x/a.png', seconds: 5 }]);
  assert.deepEqual(cardsFrom(['Start an easy day', '--open', '/strength.html?look=easy']), [{ ask: 'Start an easy day', open: '/strength.html?look=easy' }]);
  assert.deepEqual(cardsFrom(['Later?', '/x/a.png', '--quiet']), [{ ask: 'Later?', picture: '/x/a.png' }], 'waiting in line is the rule, so --quiet is only a word');
  assert.deepEqual(cardsFrom(['See it?', '/x/a.png', '--now']), [{ ask: 'See it?', picture: '/x/a.png', now: true }]);
  assert.deepEqual(cardsFrom(['--round', '/r/c.json'], () => [{ ask: 'x', both: 'p.png' }]), [{ ask: 'x', both: '/r/p.png' }]);
});

test('two pictures with one name keep both', () => {
  const { cards, files } = pack([{ ask: 'x', pair: ['/x/a.png', '/y/a.png'] }]);
  assert.deepEqual(cards[0].pair, ['1a-a.png', '1b-a.png']);
  assert.deepEqual([...files.values()], ['/x/a.png', '/y/a.png']);
});

test('a card that could not be shown is refused', () => {
  for (const c of [{}, { ask: 'x', pair: ['a.png'] }, { ask: 'x', picture: 'a.webm' }, { ask: 'x', picture: 'a.png', both: 'b.png' }, { ask: 'x', open: '//elsewhere.example' }, { ask: 'x', pair: ['a.png', 'b.png'], seconds: 5 }]) assert.ok(wrong(c), JSON.stringify(c));
  assert.equal(wrong({ ask: 'Just a question' }), null);
});

test('the map can be drawn from what is there, and data it could not draw is refused', () => {
  const map = JSON.parse(readFileSync(join(dir, 'map/map.json'), 'utf8'));
  assert.equal(wrongMap(map), null);
  assert.equal(wrong({ map: true }), null);
  for (const bad of [{ ...map, asOf: '' }, { ...map, goals: ['x'] }, { ...map, night: { ...map.night, you: [] } }, { ...map, stops: ['Tonight', 'Mon 4', 'Later'] }, { ...map, lanes: [{ name: 'x', items: [{ at: 9, text: 'x', state: 'live' }] }] }, { ...map, lanes: [{ name: 'x', items: [{ at: 0, text: 'x', state: 'nearly' }] }] }]) assert.ok(wrongMap(bad));
});

test('no page here puts another inside it by its address: the laptop would leave that blank', () => {
  const pages = (readdirSync(dir, { recursive: true }) as string[]).filter((f) => f.endsWith('.html'));
  for (const f of pages) assert.doesNotMatch(readFileSync(join(dir, f), 'utf8'), /<iframe[^>]*\ssrc=/, `${f}: fetch the page and set srcdoc, as round-3/index.html does`);
});

test('a clip becomes a page the laptop can serve', () => {
  const { cards } = pack([{ ask: 'x', picture: '/x/bench press.mp4' }]);
  assert.equal(cards[0].picture, '1a-bench-press.html');
  assert.match(clipPage('a <b>', Buffer.from('xyz')), /<title>a b><\/title>.*data:video\/mp4;base64,eHl6"/s);
});
