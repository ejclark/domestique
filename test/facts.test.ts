/** Lab: sourced zone facts on easy stretches (facts.ts). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { factFor, FACTS, SOURCE } from '../src/facts.ts';
import { SOURCES } from '../src/sources.ts';

const base = { on: true, kind: 'rest', inStepMs: 10000, nextWorkZone: 4, freeZone: null, freeZoneMs: 0, said: new Set<number>() };

test('in a rest, the next interval zone is explained once', () => {
  assert.match(factFor(base).text, /^Coming up, zone 5: VO2 max/);
  assert.equal(factFor({ ...base, said: new Set([4]) }), null);
  assert.equal(factFor({ ...base, inStepMs: 2000 }), null); // the step's own call first
  assert.equal(factFor({ ...base, leftMs: 540000 }), null); // nine minutes ahead it is about nothing the rider does now
  assert.equal(factFor({ ...base, leftMs: 15000 }), null); // and the heads-up goes first
  assert.equal(factFor({ ...base, kind: 'work' }), null); // never mid-effort
  assert.equal(factFor({ ...base, on: false }), null);
});

test('on a free ride, a zone held two minutes is explained', () => {
  const free = { ...base, kind: null, nextWorkZone: null, freeZone: 3, freeZoneMs: 120000 };
  assert.match(factFor(free).text, /^Zone 4: threshold/);
  assert.equal(factFor({ ...free, freeZoneMs: 60000 }), null);
});

test('every fact rests on a named source and says only what it says', () => {
  assert.ok(SOURCES[SOURCE]);
  assert.equal(FACTS.length, 7);
  for (const f of FACTS) assert.ok(f.split(/\s+/).length <= 14, `one breath: ${f}`);
  assert.match(FACTS[3], /10 to 30 minutes/);
  assert.match(FACTS[4], /3 to 8 minutes/);
  assert.match(FACTS[5], /30 seconds to 3 minutes/);
});
