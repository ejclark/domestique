/** Energy and tape: kept on this phone, read back, and never on the way to the copy online. Invented numbers only. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readBody, rateEnergy, saveTape, tapeFault } from '../../src/strength/body-log.ts';
import { SAVED, K, mayTravel } from '../../src/saved-keys.ts';
import { memoryRows, records } from '../../src/saved.ts';
import { StrengthStore, memoryStorage } from '../../src/strength/store.ts';
import { keepLift } from '../../src/strength/lift-rows.ts';
import { sync, unpack } from '../../src/home/sync.ts';
import { madeUp } from '../../tools/types/made-up.mts';

test('an energy rating is there once, the last tap wins, and a second tap takes it off', () => {
  const s = memoryStorage();
  assert.equal(rateEnergy(s, 2000, 3), true);
  rateEnergy(s, 1000, 2);
  rateEnergy(s, 2000, 5);
  assert.deepEqual(readBody(s).energy, [{ at: 1000, n: 2 }, { at: 2000, n: 5 }]);
  rateEnergy(s, 2000, null);
  assert.deepEqual(readBody(s).energy, [{ at: 1000, n: 2 }]);
});

test('a day has one tape reading: a part typed again replaces that part and leaves the other', () => {
  const s = memoryStorage();
  rateEnergy(s, 1000, 4);
  saveTape(s, { day: '2030-02-02', arm: 11, chest: 33 });
  saveTape(s, { day: '2030-01-01', chest: 32 });
  saveTape(s, { day: '2030-02-02', arm: 11.25 });
  assert.deepEqual(readBody(s).tape, [{ day: '2030-01-01', chest: 32 }, { day: '2030-02-02', arm: 11.25, chest: 33 }]);
  assert.equal(readBody(s).energy.length, 1, 'the ratings beside it stay');
});

test('a slip of the thumb is caught before it is kept, in words', () => {
  const today = '2030-01-10';
  assert.equal(tapeFault({ day: today, arm: 11 }, today), null);
  assert.match(tapeFault({ day: today }, today), /arm, your chest, or both/);
  assert.match(tapeFault({ day: '2030-01-11', arm: 11 }, today), /hasn’t come/);
  assert.match(tapeFault({ day: '', arm: 11 }, today), /Pick the day/);
  assert.match(tapeFault({ day: today, arm: 110 }, today), /Check the arm: 7 to 30/);
  assert.match(tapeFault({ day: today, arm: 11, chest: NaN }, today), /Check the chest/);
});

test('a full phone says no, and what can’t be read shows as nothing yet', () => {
  assert.equal(rateEnergy({ getItem: () => null, setItem: () => { throw new Error('full'); } }, 1, 3), false);
  assert.equal(saveTape({ getItem: () => null, setItem: () => {} }, { day: '2030-01-01', arm: 11 }), false, 'it didn’t read back');
  for (const bad of ['{', 'null', '[]', '{"energy":7,"tape":[{"day":"x"}]}', '{"energy":[{"at":1,"n":9}]}']) {
    const s = memoryStorage();
    s.setItem(K.liftBody, bad);
    assert.deepEqual([readBody(s).energy, readBody(s).tape], [[], []], bad);
  }
});

test('nothing of it goes online: the name may not travel, and a whole copy round sends none of it', async () => {
  assert.equal(mayTravel(K.liftBody), false);
  assert.equal(SAVED.find((x) => x.id === 'liftBody').kind, 'device');
  const s = memoryStorage();
  const store = new StrengthStore(s, 1);
  const rows = records('lift', { rows: memoryRows() });
  const lift = { dayId: 'f3a', name: 'Day A', at: 777, coached: true, setsDone: 3, lifts: [] };
  store.addSession(lift);
  rateEnergy(s, 777, 4);
  saveTape(s, { day: '2030-01-01', arm: 11.125, chest: 33.625 });
  await keepLift(store, rows, lift);
  const sent = [];
  const holds = []; // it lists what it was given: a round that sent something looks whether it is there
  const ask = async (path, o) => {
    if (o?.body) holds.push({ kind: 'lift', id: path.split('/').at(-1), changed: Number(o.headers['x-changed']), seq: sent.push(await unpack(o.body)) });
    return { json: async () => holds.filter((r) => r.seq > Number(path.split('/').at(-1))) };
  };
  const r = await sync(madeUp({ ask, storage: s, person: 1, rows: { ride: null, lift: rows }, busy: () => false }));
  assert.deepEqual([r.did, r.sent], ['all', 1], 'the lift itself went');
  assert.doesNotMatch(JSON.stringify(sent), /energy|tape|arm|chest|11\.125|33\.625/);
});
