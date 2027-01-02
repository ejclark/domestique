/**
 * Answer key for the after-ride story: the verdict edges, what counts as time
 * in the band, the free-ride ten-minute blocks, the engine line and the step
 * detail, each pinned on both sides so a planted bug fails a test.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { stepVerdict, StepLog, storyHead, freeRows, engineLine, barPct, stepDetail, BLOCK_MS, feed } from '../src/story.ts';

test('story key: on target inside the band; within 3% of a band (5% over a rest ceiling) is just under/over', () => {
  assert.equal(stepVerdict('work', 100, [100, 200]), 'ok');
  assert.equal(stepVerdict('work', 99.9, [100, 200]), 'low');
  assert.equal(stepVerdict('work', 97, [100, 200]), 'low');
  assert.equal(stepVerdict('work', 96.9, [100, 200]), 'under');
  assert.equal(stepVerdict('work', 200, [100, 200]), 'ok');
  assert.equal(stepVerdict('work', 200.1, [100, 200]), 'high');
  assert.equal(stepVerdict('work', 206, [100, 200]), 'high');
  assert.equal(stepVerdict('work', 206.1, [100, 200]), 'over');
  assert.equal(stepVerdict('rest', 100, [50, 100]), 'ok');
  assert.equal(stepVerdict('rest', 105, [50, 100]), 'high');
  assert.equal(stepVerdict('rest', 105.1, [50, 100]), 'hot');
  assert.equal(stepVerdict('rest', 0, [50, 100]), 'ok'); // a rest has no floor
  assert.equal(stepVerdict('work', NaN, [100, 200]), null);
  assert.equal(stepVerdict('work', Infinity, [100, 200]), null);
});

test('story key: time in band counts both edges for work and only the ceiling for a rest', () => {
  const log = new StepLog();
  for (const w of [100, 200, 99, 201]) log.add(0, { watts: w, hr: null }, [100, 200], 'work', 0);
  assert.equal(log.avg(0).inPct, 0.5);
  for (const w of [0, 200, 201]) log.add(1, { watts: w }, [100, 200], 'rest');
  assert.equal(log.avg(1).inPct, 2 / 3);
});

test('story key: a dropout second is kept as a gap, not averaged in as zero', () => {
  const log = new StepLog();
  log.add(0, { watts: 200, hr: 150 }, [100, 300], 'work', 0);
  log.add(0, { watts: null, hr: undefined }, [100, 300], 'work', 1000);
  log.add(0, { watts: 100, hr: 130 }, [100, 300], 'work', 2000);
  assert.deepEqual(log.avg(0), { watts: 150, hr: 140, inPct: 1 });
  assert.deepEqual(log.points(0), [[0, 200, 150], [1000, null, null], [2000, 100, 130]]);
  log.add(0, { watts: 120 }, [100, 300], 'work'); // no time given: no point kept
  assert.equal(log.points(0).length, 3);
  assert.deepEqual(log.avg(9), { watts: null, hr: null, inPct: null });
  assert.deepEqual(log.points(9), []);
  const hrOnly = new StepLog();
  hrOnly.add(0, { hr: 150 }, [100, 300], 'work');
  assert.deepEqual(hrOnly.avg(0), { watts: null, hr: 150, inPct: null });
});

test('story key: the head counts plurals and what is left', () => {
  const work = (state, verdict?) => ({ kind: 'work', state, verdict });
  assert.equal(storyHead([work('next')]), '1 interval planned');
  assert.equal(storyHead([work('now'), work('next')]), '2 intervals planned');
  assert.equal(storyHead([work('done', 'ok'), work('done', 'under')]), 'Interval 1 on target, interval 2 under target');
  assert.equal(storyHead([work('done', 'over'), work('next')]), 'Interval 1 over target; 1 to go');
  assert.equal(storyHead([{ kind: 'free', t0: 600000, ms: BLOCK_MS, left: 300000 }]), '15:00 so far');
});

test('story key: a free ride starts a new block at exactly each ten minutes', () => {
  const log = new StepLog();
  assert.equal(freeRows(log, 0).length, 1);
  assert.equal(freeRows(log, BLOCK_MS - 1).length, 1);
  const rows = freeRows(log, BLOCK_MS, { watts: 180, hr: NaN });
  assert.equal(rows.length, 2);
  assert.deepEqual(rows.map((r) => [r.name, r.state, r.t0]), [['0 to 10 min', 'done', 0], ['10 to 20 min', 'now', BLOCK_MS]]);
  assert.equal(rows[0].left, 0);
  assert.equal(rows[1].left, BLOCK_MS);
  assert.deepEqual(rows[1].now, { watts: 180, hr: null });
  assert.equal(rows[0].now, null);
  assert.equal(freeRows(log, 25 * 60000)[2].left, 5 * 60000);
});

test('story key: the engine line names the zone with most heart-rate time, ignoring dropouts', () => {
  // max 190: Z4 is 80 to 90% (152 to 171)
  assert.equal(engineLine([160, 160, 160, 120, null], 190), 'heart rate mostly in Z4 (75%): hard, lactate likely building');
  assert.equal(engineLine([], 190), '');
  assert.equal(engineLine([160], 0), '');
});

test('story key: the power scale runs from 40% to 140% of FTP and clamps', () => {
  assert.equal(barPct(80, 200), 0);
  assert.equal(barPct(280, 200), 100);
  assert.ok(Math.abs(barPct(180, 200) - 50) < 1e-9);
  assert.equal(barPct(10, 200), 0);
  assert.equal(barPct(900, 200), 100);
});

const pts = (watts, hrs) => watts.map((w, i) => [i * 1000, w, hrs[i] ?? null]);

test('story key: step detail needs 10 heart-rate seconds and averages 5 at each end', () => {
  const nine = pts(Array(9).fill(null), [140, 140, 140, 140, 140, 120, 120, 120, 120]);
  assert.equal(stepDetail({ kind: 'rest', pts: nine }), '');
  const ten = pts(Array(10).fill(null), [150, 150, 150, 150, 155, 130, 130, 130, 130, 125]);
  assert.equal(stepDetail({ kind: 'rest', pts: ten }), 'heart rate fell 22 bpm, 151 to 129');
  const flat = pts(Array(10).fill(null), Array(10).fill(140));
  assert.equal(stepDetail({ kind: 'rest', pts: flat }), 'heart rate 140 to 140, still climbing');
});

test('story key: best 5 s power needs five unbroken seconds', () => {
  assert.equal(stepDetail({ kind: 'work', pts: pts([200, 200, 200, 200], []) }), '');
  assert.equal(stepDetail({ kind: 'work', pts: pts([100, 200, 200, 200, 200, 200], []) }), 'best 5 s 200 W');
  assert.equal(stepDetail({ kind: 'work', pts: pts([300, 300, null, 300, 300, 300, 100], []) }), '');
  const hrs = [150, 150, 150, 150, 150, 160, 160, 160, 160, 160];
  assert.equal(stepDetail({ kind: 'work', pts: pts(Array(10).fill(250), hrs) }), 'best 5 s 250 W \u00b7 heart rate 150 to 160');
});

test('story key: with nothing still to come there is no divider', () => {
  const rows = [{ state: 'done', id: 1 }, { state: 'done', id: 2 }, { state: 'now', id: 3 }];
  assert.deepEqual(feed(rows).map((r) => (r as typeof rows[number]).id), [3, 2, 1]);
});

test('story key: edges of the step detail: the first window, a 1 bpm fall, rounding', () => {
  assert.equal(stepDetail({ kind: 'work', pts: pts([301, 301, 301, 301, 302, 100], []) }), 'best 5 s 301 W');
  assert.equal(stepDetail({ kind: 'work', pts: pts([200, 200, 200, 201, 202], []) }), 'best 5 s 201 W'); // 200.6 rounds up
  const fell1 = pts(Array(10).fill(null), [141, 141, 141, 141, 141, 140, 140, 140, 140, 140]);
  assert.equal(stepDetail({ kind: 'rest', pts: fell1 }), 'heart rate fell 1 bpm, 141 to 140');
  const half = pts(Array(10).fill(null), [140, 140, 140, 141, 141, 130, 130, 130, 130, 130]);
  assert.equal(stepDetail({ kind: 'rest', pts: half }), 'heart rate fell 10 bpm, 140 to 130'); // 140.4 rounds down
  const up = pts(Array(10).fill(null), [140, 140, 141, 141, 141, 130, 130, 130, 130, 130]);
  assert.equal(stepDetail({ kind: 'rest', pts: up }), 'heart rate fell 11 bpm, 141 to 130'); // 140.6 rounds up
  // engine share rounds to the nearest percent: 2 of 3 is 67%
  assert.equal(engineLine([160, 160, 120], 190), 'heart rate mostly in Z4 (67%): hard, lactate likely building');
});

test('story key: rows know what is left of the step under way, and skip a heart-rate verdict with no guide', async () => {
  const { storyRows } = await import('../src/story.ts');
  const { Plan } = await import('../src/plan.ts');
  const plan = new Plan([{ kind: 'work', sec: 60, rep: 1 }, { kind: 'rest', sec: 60, rep: 1 }]);
  const log = new StepLog();
  log.add(0, { watts: 230, hr: 160 }, [212, 240], 'work', 0);
  const rows = storyRows(plan, log, 200);
  assert.equal(rows[0].left, plan.left());
  assert.ok(rows[0].left > 0);
  assert.equal(rows[1].left, 0);
  assert.equal(rows[0].hrBand, null);
  assert.equal(rows[0].hrVerdict, null);
  assert.deepEqual(rows.map((r) => r.t0), [0, 60000]);
});

test('story key: a cool-down ridden easier than asked is fine, as a rest is; over it still is not', () => {
  assert.equal(stepVerdict('cooldown', 40, [90, 120]), 'ok');
  assert.equal(stepVerdict('cooldown', 130, [90, 120]), 'over');
  assert.equal(stepVerdict('warmup', 40, [90, 120]), 'under');
});
