import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createPartner, stepPartner, partnerPacket, PARTNER } from '../src/partner.js';
import { readPacket } from '../src/duo.js';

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

test('Partner pedals near your cadence and stops when you stop', () => {
  const s = createPartner(seeded());
  for (let i = 0; i < 60; i++) stepPartner(s, 0.9, 1, 90);
  assert.ok(s.rpm >= 76 && s.rpm <= 92, `rpm ${s.rpm}`);
  stepPartner(s, null, 1, 0);
  assert.equal(s.rpm, 0);
});

test("Partner's packet passes the same check a friend's phone would", () => {
  const raw = partnerPacket({ watts: 220, hr: 150, rpm: 90 }, { anchors: { power: 200, hr: 185 } }, 1000);
  const p = readPacket(raw);
  assert.equal(p.id, 'alex');
  assert.equal(p.n, 'Alex');
  assert.ok(p.p > 0.9 && p.p < 1.3, `p ${p.p}`);
  assert.ok(Math.abs(p.w - p.p * PARTNER.ftp) <= 2, `w ${p.w}`);
});
