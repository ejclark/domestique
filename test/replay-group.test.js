/**
 * Group ride replay (tools/replay/group.mjs): several personas ride one
 * workout together, each scored on its own ride and on whether the group
 * panel (duo.js) told it clearly where its partners were.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { groupRide, riderSpec } from '../tools/replay/group.mjs';
import { replay } from '../tools/replay/replay.mjs';

test('each rider is scored as its own replay, with its persona\'s FTP and habit', () => {
  const g = groupRide({ riders: ['beginner', 'pro', 'tech-averse'], quick: true });
  assert.equal(g.riders.length, 3);
  const solo = replay({ persona: 'eager', quick: true, ftp: 340, maxHr: 186, seed: 7 + 101 }).score;
  const pro = g.riders[1];
  assert.equal(pro.ftp, 340);
  assert.equal(pro.inBandPct, solo.inBandPct);
  assert.equal(pro.cuesHeard, solo.spoken);
  for (const r of g.riders) {
    for (const k of ['clearPct', 'shownPct', 'hiddenPct', 'stalePct', 'wrongPct']) assert.ok(r.partner[k] >= 0 && r.partner[k] <= 100, `${r.name} ${k}`);
    assert.equal(r.partner.wrongPct, 0, 'with every packet on time the line is never stale');
    assert.equal(r.contradictions, 0);
  }
  assert.deepEqual(groupRide({ riders: ['beginner', 'pro', 'tech-averse'], quick: true }), g, 'repeatable');
});

test('more riders hide names behind "+N more"; two never do', () => {
  const two = groupRide({ riders: ['owner', 'returning'], quick: true });
  assert.ok(two.riders.every((r) => r.partner.hiddenPct === 0));
  const four = groupRide({ riders: ['beginner', 'pro', 'tech-averse', 'older'], quick: true });
  assert.ok(four.riders.some((r) => r.partner.hiddenPct > 0));
});

test('lost packets show up as signal lost or a stale line, never silently', () => {
  const g = groupRide({ riders: ['owner', 'pro'], quick: true, loss: 0.7 });
  assert.ok(g.riders.some((r) => r.partner.stalePct > 0 || r.partner.wrongPct > 0));
  assert.ok(g.riders.every((r) => r.partner.clearPct < 100));
});

test('riders: library personas or replay habits, 2 to 6 of them', () => {
  assert.equal(riderSpec('older', 0).maxHr, 152);
  assert.equal(riderSpec('fader', 1).habit, 'fader');
  assert.throws(() => riderSpec('nobody', 0), /Unknown rider/);
  assert.throws(() => groupRide({ riders: ['owner'] }), /2 to 6/);
});
