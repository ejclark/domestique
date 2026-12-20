/** Spark ranking and expiry (tools/loop/sparks.mjs): only the top 10 are read; untouched sparks expire after 7 days. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { rank, top, expire, everTop, overlap, score, TOP } from '../tools/loop/sparks.mjs';
import { latestById } from '../tools/loop/next.mjs';

const WORDS = ['cadence', 'sleep', 'protein', 'bench', 'ghost', 'cooldown', 'warmup', 'hydrate', 'sprint', 'recovery', 'curl', 'tempo', 'climb', 'interval', 'fasted', 'stretch', 'squat', 'pedal', 'strap', 'garmin', 'voice', 'chime', 'night', 'demo'];
// distinct text per spark, so nothing folds unless a test means it to
const P = (n, o = {}) => ({ id: `P-${n}`, kind: 'opportunity', type: 'opportunity', at: '2026-12-19', where: `${WORDS[n % WORDS.length]} ${WORDS[(n * 7 + 3) % WORDS.length]}xx${n}`, source: 'byproduct', status: 'open', ...o });

test('source, value and recency order the sparks', () => {
  const r = rank([P(1), P(2, { source: 'rider' }), P(3, { moves: 10, confidence: 0.6, cost: 'S' }), P(4, { at: '2026-12-01' })], '2026-12-19');
  assert.deepEqual(r.map((x) => x.id), ['P-3', 'P-2', 'P-1', 'P-4']);
  assert.ok(score(P(5, { source: 'owner' }), '2026-12-19') > score(P(6), '2026-12-19'), 'owner beats byproduct');
  assert.ok(score(P(7, { source: 'expert' }), '2026-12-19') > score(P(8), '2026-12-19'), 'expert beats byproduct');
  assert.ok(score(P(9, { source: 'data' }), '2026-12-19') > score(P(10), '2026-12-19'), 'data beats byproduct');
});

test('near-identical sparks fold into the best one and lift it', () => {
  const a = P(1, { where: 'What if the coach stayed silent while you are on target and spoke only to correct' });
  const b = P(2, { where: "What if the coach stayed quiet while you're on target and spoke only to correct", source: 'rider' });
  assert.ok(overlap(a.where, b.where) >= 0.6);
  const r = rank([a, b, P(3)], '2026-12-19');
  assert.equal(r.length, 2);
  assert.deepEqual([r[0].id, r[0].dupes], ['P-2', ['P-1']]);
  assert.equal(r[0].score, 4.5, 'rider 3 x 1.5 for one duplicate');
});

test('only open sparks rank, and the top list stops at 10', () => {
  const rows = [...Array.from({ length: 14 }, (_, i) => P(i + 1)), { id: 'P-1', status: 'taken' }, { id: 'P-2', status: 'expired', expired_at: '2026-12-27' }];
  const t = top(rows, '2026-12-19');
  assert.equal(t.length, TOP);
  assert.ok(!t.some((x) => ['P-1', 'P-2'].includes(x.id)));
});

test('a spark expires after 7 days only if it never reached the top 10 and nobody acted on it', () => {
  // 10 rider sparks hold the top 10 from day one; byproduct sparks never get in.
  const strong = Array.from({ length: 10 }, (_, i) => P(i + 1, { source: 'rider', moves: 10, confidence: 0.9, cost: 'S' }));
  const weak = [P(20), P(21), P(22, { at: '2026-12-25' })];
  const acted = [P(23), { id: 'P-23', status: 'queued' }];
  const rows = [...strong, ...weak, ...acted];
  assert.deepEqual(expire(rows, '2026-12-25'), [], 'six days old: too young');
  const out = expire(rows, '2026-12-26');
  assert.deepEqual(out.map((r) => r.id), ['P-20', 'P-21']);
  assert.ok(!out.some((r) => r.id === 'P-22'), 'logged later: still young');
  assert.ok(!out.some((r) => r.id === 'P-23'), 'acted on: kept');
  for (const id of ['P-1', 'P-10']) assert.ok(!out.some((r) => r.id === id), `${id} sat in the top 10`);
  assert.deepEqual(Object.keys(out[0]).sort(), ['by', 'expired_at', 'id', 'note', 'status']);
  assert.equal(out[0].status, 'expired');
  // append-only: the expired row keeps the spark's own logging date and drops it from ranking
  const after = [...rows, ...out];
  assert.equal(latestById(after).find((r) => r.id === 'P-20').at, '2026-12-19');
  assert.deepEqual(expire(after, '2026-12-27').filter((r) => out.some((o) => o.id === r.id)), [], 'never expired twice');
});

test('a spark that once sat in the top 10 is spared even after it slips out', () => {
  const early = P(1, { source: 'rider', at: '2026-12-10' });
  const later = Array.from({ length: 10 }, (_, i) => P(i + 2, { source: 'rider', moves: 10, confidence: 0.9, cost: 'S', at: '2026-12-15' }));
  const rows = [early, ...later];
  assert.ok(!top(rows, '2026-12-20').some((x) => x.id === 'P-1'), 'out of the top now');
  assert.ok(everTop(rows, '2026-12-20').has('P-1'));
  assert.deepEqual(expire(rows, '2026-12-20'), []);
});
