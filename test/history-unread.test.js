/** "One of my rides went bad. Where are the others?" (ADR 0085) The browser fails the whole list for one ride it can't read. Made-up rides. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { GONE_MS, History, unreadLine } from '../src/history.js';
import { memoryRows, records } from '../src/saved.js';

const NOW = Date.parse('2026-12-25T15:00:00Z');
const DAY = 86400_000;
const failed = () => { throw new DOMException('Failed to read large IndexedDB value', 'DataError'); };

/** Four rides, one thrown away long ago, and the one at `bad` can't be read. */
async function rides(bad) {
  const raw = memoryRows();
  for (const i of [1, 2, 3]) await raw.put({ id: NOW - i * DAY, sum: { moving: `${i}0:00` }, samples: [] });
  await raw.put({ id: NOW - 30 * DAY, sum: { moving: '5:00' }, samples: [], discarded: NOW - GONE_MS - DAY });
  const { all, get } = raw;
  raw.all = async () => (bad.id ? failed() : all());
  raw.get = async (id) => (id === bad.id ? failed() : get(id));
  return { raw, history: new History(records('ride', { rows: raw })) };
}

test('the other rides are listed, newest first, and it says that one can’t be read and isn’t deleted', async () => {
  const bad = { id: NOW - 2 * DAY };
  const { history } = await rides(bad);
  const { kept, gone, unread } = await history.both();
  assert.deepEqual(kept.map((r) => r.id), [NOW - DAY, NOW - 3 * DAY]);
  assert.equal(gone.length, 1);
  assert.equal(unreadLine(unread), '1 ride can’t be read on this device just now. It isn’t deleted.');
  assert.deepEqual((await history.list()).length, 2, 'the day page too');
  bad.id = null;
  assert.equal((await history.both()).kept.length, 3, 'and it is back once it reads');
  assert.equal(unreadLine((await history.both()).unread), '');
  assert.match(unreadLine(2), /^2 rides .* They aren’t deleted\.$/);
});

test('what was thrown away long ago still goes, and the one that can’t be read never does', async () => {
  const bad = { id: NOW - 2 * DAY };
  const { raw, history } = await rides(bad);
  await history.purge(NOW);
  assert.deepEqual((await raw.ids()).sort(), [NOW - 3 * DAY, NOW - 2 * DAY, NOW - DAY]);
});

test('no list at all still fails: nobody is told that there are no rides', async () => {
  const { history } = await rides({ id: NOW });
  history.db.ids = async () => failed();
  await assert.rejects(history.both());
});
