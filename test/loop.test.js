/** The learning loop's decide step (tools/loop/next.mjs) and owner-signal ledger (signal.mjs). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { csv, roundsOf, parseIdeas, measures, barStatus, criteriaOf, queue, calibration, width, latestById, ownerSignals, lap, text, isCandidate } from '../tools/loop/next.mjs';
import { row, outsideRepo } from '../tools/loop/signal.mjs';
import { spark, nextId } from '../tools/loop/spark.mjs';
import { backlog } from '../tools/loop/next.mjs';

const bar = JSON.parse(readFileSync(new URL('../metrics/bar.json', import.meta.url), 'utf8'));
const scores = (rounds) => csv(['date,commit,task,persona,pass,ease,method',
  ...rounds.flatMap(([commit, task, pass, ease]) => [`2026-12-19,${commit},${task},new,${pass},${ease},blind`])].join('\n'));
const state = (o = {}) => ({ scores: [], eyesOff: [], bar, findings: [], incidents: [], variants: [], ideas: '', signals: [], hasPrivate: true, ...o });

test('rounds split tuned from held-out tasks and keep file order', () => {
  const rows = scores([['a1', 'live-01', 1, 6], ['a1', 'ho-01', 0, 3], ['b2', 'live-01', 1, 7]]);
  const tuned = roundsOf(rows, (r) => !/^ho-/.test(r.task));
  assert.deepEqual(tuned.map((r) => r.commit), ['a1', 'b2']);
  const m = measures(state({ scores: rows }));
  assert.equal(m.now['tuned.seq'], 7);
  assert.equal(m.prev['tuned.seq'], 6);
  assert.equal(m.now['heldout.pass'], 0);
});

test('the bar reads full rounds: slices and other bank versions never stand in for the held-out set', () => {
  const full = [1, 2, 3].map((i) => ['a1', `hv3-live-0${i}`, 0, 4]);
  const slice = [['b2', 'hv3-live-01', 1, 7]];
  const tunedFull = [['a1', 'live-01', 1, 6], ['a1', 'live-02', 1, 6]];
  const m = measures(state({ scores: scores([...tunedFull, ...full, ...slice, ['b2', 'live-01', 1, 7]]) }));
  assert.equal(m.now['heldout.pass'], 0, 'the 1-task slice after the full v3 round is skipped');
  assert.equal(m.now['tuned.seq'], 6, 'hv3 rows are held-out, not tuned; the 1-task tuned check is a slice too');
  assert.equal(m.rounds.heldout, 1);
});

test('rungs are cumulative and a later rung overrides a measure', () => {
  const r4 = criteriaOf(bar, 3);
  assert.ok(r4.some((c) => c.measure === 'sev34.open'), 'rung 1 check carried up');
  assert.equal(r4.find((c) => c.measure === 'heldout.seq').target, 6.5);
});

test('a rung is earned only when every check holds now and at the previous round', () => {
  const good = scores([['a1', 'live-01', 1, 6], ['a1', 'ho-01', 1, 6], ['b2', 'live-01', 1, 6], ['b2', 'ho-01', 1, 6]]);
  const once = scores([['a1', 'live-01', 1, 6], ['a1', 'ho-01', 0, 3], ['b2', 'live-01', 1, 6], ['b2', 'ho-01', 1, 6]]);
  const tunedOnly = scores([['a1', 'live-01', 1, 7], ['b2', 'live-01', 1, 7]]);
  const floorBroken = scores([['a1', 'live-01', 1, 6], ['a1', 'ho-01', 1, 6], ['b2', 'live-01', 0, 2], ['b2', 'ho-01', 1, 6]]);
  const ok = { findings: [{ id: 'F-1', severity: 3, status: 'fixed' }] };
  assert.equal(barStatus(bar, measures(state({ scores: good, ...ok }))).earned, true);
  assert.equal(barStatus(bar, measures(state({ scores: once, ...ok }))).earned, false);
  assert.equal(barStatus(bar, measures(state({ scores: good }))).earned, false, 'empty findings ledger is unknown, not zero');
  assert.equal(barStatus(bar, measures(state({ scores: tunedOnly, ...ok }))).earned, false, 'tuned tasks alone never climb');
  assert.equal(barStatus(bar, measures(state({ scores: floorBroken, ...ok }))).earned, false, 'tuned bank is a floor');
});

test('reached rungs move the bar up; past the top it asks for a harder rung', () => {
  const up = { ...bar, reached: [{ rung: 'r1' }] };
  assert.equal(barStatus(up, measures(state())).rung.id, 'r2');
  const top = { ...bar, reached: bar.rungs.map((r) => ({ rung: r.id })) };
  assert.equal(barStatus(top, measures(state())).top, true);
});

test('ledgers update by appending: latest row per id wins', () => {
  const f = latestById([{ id: 'F-1', severity: 3, status: 'open' }, { id: 'F-1', status: 'fixed' }]);
  assert.deepEqual(f, [{ id: 'F-1', severity: 3, status: 'fixed' }]);
  const g = ownerSignals([{ id: 's-1', kind: 'rating', verdict: 'worse' }, { id: 's-2', kind: 'resolve', ref: 's-1', by: 'abc1234' }]);
  assert.equal(g.length, 1);
  assert.equal(g[0].resolvedBy, 'abc1234');
});

test('queue order: severity 3-4, unanswered owner reactions, bar gaps, then ideas by rank', () => {
  const ideas = '### O-1: Low  (2026-12-19, shaped, explore, W3, -)\n- Score: rank 1.0\n\n### I-1: High  (2026-12-19, new, explore, W2, -)\n- Score: rank 4\n\n### O-2: Done  (2026-12-19, kept, exploit, W2, -)\n- Score: rank 9\n';
  const s = state({ ideas, findings: [{ id: 'F-1', where: 'x', severity: 3, status: 'open' }, { id: 'F-2', where: 'y', severity: 2, status: 'open' }],
    signals: [{ id: 's-1', kind: 'rating', verdict: 'worse', basis: 'tried', note: 'n' }] });
  const m = measures(s);
  const q = queue(s, m, barStatus(bar, m));
  assert.deepEqual(q.fix.map((x) => x.kind).slice(0, 3), ['finding', 'owner', 'bar']);
  assert.deepEqual(q.grow.filter((x) => x.kind === 'idea').map((x) => x.what), ['I-1 High', 'O-1 Low'], 'kept ideas leave the queue');
});

test('parseIdeas reads id, status, rank and whose idea it is', () => {
  const [i] = parseIdeas('### I-7: Lap button  (2026-12-20, queued, explore, W2, #12)\n- Score: moves live-01 by ~5; confidence 0.5; cost S; rank 2.5\n');
  assert.deepEqual(i, { id: 'I-7', name: 'Lap button', status: 'queued', rank: 2.5, owner: true });
});

test('owner verdicts are compared with what the panel shipped', () => {
  const c = calibration([{ id: 's-1', kind: 'rating', change: '6b4c3e7', verdict: 'worse' }, { id: 's-2', kind: 'rating', change: 'f7ed6ea9', verdict: 'better' }],
    [{ sha: '6b4c3e7', status: 'shipped' }, { sha: 'f7ed6ea', status: 'shipped' }, { sha: 'zzz', status: 'dropped' }]);
  assert.equal(c.compared, 2);
  assert.equal(c.agree, 1);
  assert.equal(c.disagree[0].change, '6b4c3e7');
});

test('fan-out width scales with usage headroom', () => {
  assert.equal(width(0.8), 5);
  assert.equal(width(0.3), 3);
  assert.equal(width(0.1), 1);
  assert.equal(width(null), null);
});

test('signal rows validate kind, verdict and basis; a ride defaults to basis ride', () => {
  const now = new Date('2026-12-20T15:00:00Z');
  assert.equal(row({ kind: 'ride', verdict: 'mixed' }, 2, now).basis, 'ride');
  assert.equal(row({ kind: 'ride', verdict: 'mixed' }, 2, now).id, 's-3');
  assert.throws(() => row({ kind: 'rating' }, 0), /verdict/);
  assert.throws(() => row({ kind: 'vibe' }, 0), /kind/);
  assert.equal(row({ resolve: 's-1', by: 'abc' }, 4, now).kind, 'resolve');
});

test('the owner ledger is refused inside the repo', () => {
  assert.equal(outsideRepo(new URL('../metrics', import.meta.url).pathname), false);
  assert.equal(outsideRepo('/tmp/loop-private'), true);
});

test('the repo state produces a lap without throwing', () => {
  const l = lap(state({ scores: scores([['a1', 'live-01', 1, 6]]) }), 0.6);
  assert.equal(l.width, 5);
  assert.ok(Array.isArray(l.queue.fix) && Array.isArray(l.queue.grow));
});

test('opportunities rank with ideas in the grow lane and never count as severity', () => {
  const ideas = '### O-1: Mid  (2026-12-19, shaped, explore, W3, -)\n- Score: rank 2\n';
  const findings = [
    { id: 'F-1', where: 'bug', severity: 3, status: 'fixed' },
    { id: 'P-1', kind: 'opportunity', where: 'riders asked to see last week', source: 'rider', moves: 10, confidence: 0.6, cost: 'S', status: 'open' },
    { id: 'P-2', kind: 'opportunity', where: 'small', source: 'expert', rank: 0.5, status: 'open' },
  ];
  const s = state({ ideas, findings, signals: [{ id: 's-1', kind: 'rating', verdict: 'better', basis: 'tried', change: 'zone label' }] });
  const m = measures(s);
  assert.equal(m.now['sev34.open'], 0);
  const q = queue(s, m, barStatus(bar, m));
  assert.deepEqual(q.grow.map((x) => x.kind), ['bright', 'opportunity', 'idea', 'opportunity']);
  assert.equal(q.fix.some((x) => x.kind === 'opportunity'), false);
});

test('sparks become P-n opportunity rows with the next free id', () => {
  const rows = [{ id: 'F-9' }, { id: 'P-2' }, { id: 'P-10' }];
  assert.equal(nextId(rows), 'P-11');
  const r = spark('What if the coach went quiet on target?', { type: 'provocation', from: 'abc1234' }, rows, new Date('2026-12-19T12:00:00Z'));
  assert.deepEqual([r.id, r.kind, r.type, r.source, r.status, r.at], ['P-11', 'opportunity', 'provocation', 'byproduct', 'open', '2026-12-19']);
  assert.throws(() => spark('', {}, rows), /surfaced/);
  assert.throws(() => spark('x', { type: 'vibe' }, rows), /type/);
});

test('backlog flags work that stops queueing up work and surfaces a provocation', () => {
  const now = new Date('2026-12-19T12:00:00Z');
  const f = [
    { id: 'P-1', kind: 'opportunity', type: 'feature', at: '2026-12-18', where: 'a' },
    { id: 'P-2', kind: 'opportunity', type: 'provocation', at: '2026-12-01', where: 'old what-if' },
    { id: 'F-1', severity: 3, at: '2026-12-19', where: 'bug' },
  ];
  const k = backlog(f, 10, [1, 2], now);
  assert.equal(k.sparks7d, 1);
  assert.equal(k.dry, true);
  assert.equal(k.provocation.id, 'P-2');
  assert.equal(backlog(f, 2, [], now).dry, false);
  assert.equal(backlog(f, null, [], now).yield, null);
  assert.equal(backlog([f[0]], 10, [], now).dry, false, 'a habit under a week old is warming up, not dry');
});

test('severity rule: one rider\'s severity 3 is a candidate; it counts only once confirmed', () => {
  const cand = { id: 'F-7', where: 'zone word too small', severity: 3, status: 'candidate', source: 'expert', stream: 'W2' };
  const s = state({ findings: [{ id: 'F-1', where: 'confirmed bug', severity: 3, status: 'open' }, cand, { id: 'F-8', where: 'minor', severity: 2, status: 'candidate' }] });
  const m = measures(s);
  assert.equal(m.now['sev34.open'], 1, 'the candidate does not count toward the bar');
  assert.equal(m.now['sev34.candidates'], 1, 'severity 2 candidates are not listed with the 3-4s');
  const q = queue(s, m, barStatus(bar, m));
  assert.deepEqual(q.fix.filter((x) => x.kind === 'finding').map((x) => x.what), ['F-1 confirmed bug']);
  assert.deepEqual(q.candidates.map((x) => x.what), ['F-7 zone word too small']);
  const card = text(lap(s));
  assert.match(card, /No severity 3-4 open: 1 \(<= 0\) confirmed; 1 more as candidates/);
  assert.match(card, /Candidates \(1, not counted toward the bar[^\n]*\n {2}1\. F-7 zone word too small, W2/);

  const confirmed = [...s.findings, { id: 'F-7', status: 'open', confirmed_by: 'second rider, round 9' }];
  const m2 = measures(state({ findings: confirmed }));
  assert.equal(m2.now['sev34.open'], 2, 'a second rider or a reviewer confirms it: now it blocks');
  assert.equal(m2.now['sev34.candidates'], 0);
  assert.equal(isCandidate({ kind: 'opportunity', status: 'candidate' }), false, 'opportunities are never severity');
});

test('a fixed or dropped candidate leaves the card; no candidates means no section', () => {
  const s = state({ findings: [{ id: 'F-7', where: 'x', severity: 3, status: 'candidate' }, { id: 'F-7', status: 'wontfix' }] });
  const m = measures(s);
  assert.equal(m.now['sev34.candidates'], 0);
  assert.equal(queue(s, m, barStatus(bar, m)).candidates.length, 0);
  assert.doesNotMatch(text(lap(s)), /Candidates/);
});

test('npm run loop is read-only by default: the writing efficiency audit runs only on --write, never in CI', async () => {
  const { shouldAudit } = await import('../tools/loop/next.mjs');
  assert.equal(shouldAudit([], {}), false);
  assert.equal(shouldAudit(['--json'], {}), false);
  assert.equal(shouldAudit(['--write'], {}), true);
  assert.equal(shouldAudit(['--write'], { CI: 'true' }), false);
  assert.equal(shouldAudit(['--write'], { LOOP_NO_EFFICIENCY: '1' }), false);
});

test('the bar reads recorded bank sizes: a new bank whose first round is a slice is skipped, not read as the full set (review 8104a0e)', async () => {
  const { fullRounds } = await import('../tools/loop/next.mjs');
  const slice = [1, 2, 3, 4, 5].map((i) => ['a1', `hv4-live-0${i}`, 1, 7]);
  const rows = scores(slice);
  const rounds = roundsOf(rows, () => true, (t) => (/^hv4-/.test(t) ? 'heldout-v4' : ''));
  assert.equal(fullRounds(rounds).length, 1, 'the old guess reads 5 of 5 as full');
  assert.equal(fullRounds(rounds, { sizes: new Map([['heldout-v4', 15]]) }).length, 0, 'recorded size 15: a slice');
  assert.equal(fullRounds(rounds, { recorded: [{ round: '2026-12-19|a1|blind|heldout-v4', bank_size: 15, slice: true }] }).length, 0, 'the recorded slice flag decides');
  const m = measures(state({ scores: rows, rounds: [{ round: '2026-12-19|a1|blind|heldout-v4', bank: 'heldout-v4', bank_size: 15, slice: true }], bankSizes: new Map([['heldout-v4', 15]]) }));
  assert.equal(m.now['heldout.pass'], null, 'no full held-out round yet: no data, not 1.00');
});

test('P-305: the owner persona gets its own slice of the latest full held-out round, shown but not gated', () => {
  const rows = csv(['date,commit,task,persona,pass,ease,method',
    '2026-12-19,a1,hv3-live-01,owner,1,6,blind', '2026-12-19,a1,hv3-live-01,new,0,2,blind',
    '2026-12-19,a1,hv3-live-02,owner,0,3,blind', '2026-12-19,a1,hv3-live-02,new,1,5,blind',
    '2026-12-19,a1,live-01,owner,0,1,blind'].join('\n'));
  const m = measures(state({ scores: rows }));
  assert.equal(m.now['heldout.owner.n'], 2, 'only the owner rows of the held-out round, not the tuned one');
  assert.equal(m.now['heldout.owner.pass'], 0.5);
  assert.equal(m.now['heldout.owner.seq'], 4.5);
  assert.equal(m.now['heldout.pass'], 0.5, 'the whole round is unchanged');
  assert.ok(!bar.rungs.some((r) => r.criteria.some((c) => c.measure.startsWith('heldout.owner'))), 'a watch line, not a gate');
  assert.match(text(lap(state({ scores: rows }))), /Owner slice, held-out \(watch, not gated\): pass 0\.50, ease 4\.50, n 2 \(too few to read alone\)/);
});
