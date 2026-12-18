import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPartner, stepPartner, compare, PARTNER } from '../src/partner.js';

/** A repeatable random source. */
const seeded = (seed = 7) => () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

test('Partner rides your share of FTP in its own watts, and rests when you stop', () => {
  const s = createPartner(seeded());
  for (let i = 0; i < 120; i++) stepPartner(s, 0.9, 1);
  assert.ok(Math.abs(s.pct - 0.9) < 0.15, `pct ${s.pct}`);
  assert.equal(s.watts, Math.round(s.pct * PARTNER.ftp));
  assert.ok(s.hr > PARTNER.restHr + 60 && s.hr <= PARTNER.maxHr, `hr ${s.hr}`);
  stepPartner(s, null, 1);
  assert.equal(s.watts, 0);
});

test('Partner heart rate lags, rising over tens of seconds', () => {
  const s = createPartner(seeded());
  stepPartner(s, 1.1, 1);
  const early = s.hr;
  for (let i = 0; i < 90; i++) stepPartner(s, 1.1, 1);
  assert.ok(early < PARTNER.restHr + 10, `early ${early}`);
  assert.ok(s.hr - early > 60, `rose ${s.hr - early}`);
});

test('Compare says together by zone even when raw watts differ', () => {
  const c = compare({ pct: 1.1, watts: 220 }, { pct: 1.12, watts: 291, hr: 160 });
  assert.equal(c.together, true);
  assert.equal(c.text, 'Alex 112% · 291 W · HR 88%');
  assert.equal(c.note, 'Together in Z5 · 71 W apart');
  assert.equal(compare({ pct: 1.1, watts: 226.67 }, { pct: 1.12, watts: 291, hr: 160 }).note, 'Together in Z5 · 64 W apart');
  const d = compare({ pct: 1.1, watts: 220 }, { pct: 0.8, watts: 208, hr: 140 });
  assert.equal(d.together, false);
  assert.equal(d.note, '2 zones easier than you');
});
