/**
 * Panel riders counted honestly (review ab0f8b9 of ADR 0029): panel rows are
 * logged as method blind-panel, every reader treats them as blind for scope,
 * intervals use the effective sample (one observation per task per panel
 * agent), the independence check is pass/fail agreement against chance, the
 * separate rider wears one panel rider's habit (rotated), gaps pool across
 * rounds with an interval, and report --log refuses while a flag is open
 * unless --accept-flags gives a reason. Replies here are synthetic.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { PANEL_METHOD, isBlind, scopeOf, methodFor, effectiveSample } from '../../tools/ux-eval/method.mjs';
import { binomTail, pooledMean } from '../../tools/ux-eval/stats.mjs';
import { roundsFromCsv } from '../../tools/metrics/rounds.mjs';
import { roundsOf, measures } from '../../tools/loop/next.mjs';
import { latestBlind } from '../../tools/eyes-off/score.mjs';
import { agreement, pairedGaps, pooledGaps, independence, ALPHA, POOL_MIN } from '../../tools/ux-eval/round-report.mjs';
import { checkRider, agentsFor, riderPrompt, logRound, report, PANEL_STYLES } from '../../tools/ux-eval/round.mjs';

const FX = new URL('../fixtures/ux-round/', import.meta.url).pathname;
const TOOL = new URL('../../tools/ux-eval/round.mjs', import.meta.url).pathname;
const HEAD = 'date,commit,task,persona,pass,ease,method';

test('method: panel riders are blind-panel, a separate rider stays blind; both are blind in scope', () => {
  assert.equal(PANEL_METHOD, 'blind-panel');
  assert.deepEqual(['b1-p1-r2', 'b1-s1', 'b2-r3', 'b1', undefined].map(methodFor), ['blind-panel', 'blind', 'blind', 'blind', 'blind']);
  assert.deepEqual(['blind', 'blind-panel', 'screen', 'eyes-off'].map(isBlind), [true, true, false, false]);
  assert.deepEqual(['blind', 'blind-panel', 'screen'].map(scopeOf), ['blind', 'blind', 'screen']);
});

test('effectiveSample: a task\'s panel rows are one observation; separate rows each count', () => {
  const rows = [
    { task: 'a', pass: 1, method: 'blind-panel' }, { task: 'a', pass: 1, method: 'blind-panel' }, { task: 'a', pass: 0, method: 'blind-panel' },
    { task: 'b', pass: 0, method: 'blind-panel' }, { task: 'b', pass: 0, method: 'blind-panel' }, { task: 'b', pass: 0, method: 'blind-panel' },
    { task: 'a', pass: 1, method: 'blind' },
  ];
  const e = effectiveSample(rows);
  assert.deepEqual([e.n, Math.round(e.x * 1000) / 1000, e.panel, e.rows], [3, 1.667, 3, 7], '2/3 + 0 + 1 over 3 observations');
  const plain = effectiveSample([{ task: 'a', pass: '1', method: 'blind' }, { task: 'a', pass: '0', method: 'blind' }]);
  assert.deepEqual([plain.n, plain.x, plain.panel], [2, 1, 0], 'separate riders are independent observations');
});

test('stats: exact binomial tail and a pooled mean interval from sums', () => {
  assert.equal(binomTail(0, 5, 0.3), 1);
  assert.ok(Math.abs(binomTail(2, 2, 0.5) - 0.25) < 1e-12);
  assert.ok(Math.abs(binomTail(6, 15, 0.122) - 0.0066) < 0.001);
  const p = pooledMean([{ n: 4, sum: 2, sq: 2 }, { n: 4, sum: 2, sq: 2 }]);
  assert.equal(p.n, 8);
  assert.equal(p.mean, 0.5);
  assert.ok(p.lo < 0.5 && p.hi > 0.5 && p.lo > 0, JSON.stringify(p));
  assert.equal(pooledMean([{ n: 1, sum: 1, sq: 1 }]), null, 'one value has no interval');
});

test('rounds.mjs: blind-panel rows join their round as blind, with the interval on the effective sample', () => {
  const csv = [HEAD,
    ...['r1', 'r2', 'r3'].flatMap(() => ['d,c,t1,new,1,6,blind-panel', 'd,c,t2,new,1,6,blind-panel', 'd,c,t3,new,0,3,blind-panel']),
    'd,c,t1,new,1,5,blind'].join('\n');
  const [r] = roundsFromCsv(csv, { explicit: { tuned: { date: 'd', commit: 'c', slice: false, agents: 2, panel: 3 } } });
  assert.equal(r.round, 'd|c|blind', 'one round, the blind key round-cost and the bar already use');
  assert.equal(r.method, 'blind');
  assert.deepEqual([r.tasks, r.n_eff, r.panel, r.agents], [10, 4, 3, 2]);
  assert.equal(r.pass_rate, 0.7, 'the point estimate stays per answer');
  const naive = roundsFromCsv(csv.replace(/blind-panel/g, 'blind'))[0];
  assert.ok(r.pass_ci95[1] - r.pass_ci95[0] > naive.pass_ci95[1] - naive.pass_ci95[0], 'wider than ten independent riders');
});

test('next.mjs: the bar reads blind-panel as blind, one round, with the effective n', () => {
  const rows = [
    ...['r1', 'r2', 'r3'].flatMap(() => [{ date: 'd', commit: 'c', task: 't1', persona: 'new', pass: '1', ease: '6', method: 'blind-panel' }, { date: 'd', commit: 'c', task: 't2', persona: 'owner', pass: '1', ease: '6', method: 'blind-panel' }]),
    { date: 'd', commit: 'c', task: 't1', persona: 'new', pass: '0', ease: '4', method: 'blind' },
  ];
  const rs = roundsOf(rows, (r) => isBlind(r.method));
  assert.equal(rs.length, 1);
  assert.deepEqual([rs[0].key, rs[0].n, rs[0].ci.n], ['d|c|blind', 7, 3]);
  const m = measures({ scores: rows, eyesOff: [], strength: [], findings: [], signals: [], rounds: [], bankSizes: new Map([['tuned', 2]]) });
  assert.equal(m.rounds.tuned, 1);
  assert.equal(m.ci['tuned.pass'].n, 3);
  assert.ok(Math.abs(m.now['tuned.pass'] - 6 / 7) < 1e-9);
});

test('eyes-off latestBlind reads blind-panel rows too', () => {
  const b = latestBlind(`${HEAD}\nd,c,t1,new,1,6,blind-panel\nd,c,t2,new,0,3,screen\n`);
  assert.deepEqual([...b.keys()], ['t1']);
});

test('agreement: separate rider vs panel majority, flagged only past what chance allows at the sample size', () => {
  assert.equal(ALPHA, 0.05);
  const panel = (passes, n) => Array.from({ length: n }, (_, i) => ['r1', 'r2', 'r3'].map((r) => ({ task: `t${i}`, rider: `b1-p1-${r}`, pass: i < passes }))).flat();
  const sep = (fails, n) => Array.from({ length: n }, (_, i) => ({ task: `t${i}`, rider: 'b1-s1', pass: i >= fails }));
  const tame = agreement(panel(15, 15), sep(2, 15));
  assert.deepEqual([tame.n, tame.disagree, tame.flag], [15, 2, false], '2 of 15 is what independent riders do');
  const off = agreement(panel(15, 15), sep(6, 15));
  assert.deepEqual([off.disagree, off.flag], [6, true], JSON.stringify(off));
  assert.ok(off.p < ALPHA && off.expected > 0 && off.expected < 0.25);
  const two = agreement(panel(2, 2), sep(2, 2));
  assert.equal(two.flag, false, 'two tasks can never show it');
  const ties = agreement([{ task: 'a', rider: 'b1-p1-r1', pass: true }, { task: 'a', rider: 'b1-p1-r2', pass: false }], [{ task: 'a', rider: 'b1-s1', pass: true }]);
  assert.equal(ties.n, 0, 'a tied panel has no majority');
});

test('pairedGaps and pooledGaps: one round never flags alone; the pooled interval does', () => {
  assert.equal(POOL_MIN, 10);
  const mk = (n, sepPass, panelPass) => ({
    sep: Array.from({ length: n }, (_, i) => ({ task: `t${i}`, pass: sepPass(i), ease: 4 })),
    matched: Array.from({ length: n }, (_, i) => ({ task: `t${i}`, pass: panelPass(i), ease: 6 })),
  });
  const a = mk(5, (i) => i > 1, () => true);
  const g = pairedGaps(a.sep, a.matched);
  assert.deepEqual(g.success, { n: 5, sum: -2, sq: 2 });
  assert.deepEqual(g.ease, { n: 5, sum: -10, sq: 20 });
  const one = pooledGaps([], { matched: g, mean: g });
  assert.deepEqual(one.flags, [], 'five tasks are under the pooling floor');
  const hist = [{ independence: { gaps: { matched: g, mean: g } } }, { independence: { gaps: { matched: g, mean: g } } }];
  const pooled = pooledGaps(hist, { matched: g, mean: g });
  assert.equal(pooled.matched.success.n, 15);
  assert.ok(pooled.matched.success.hi < 0, JSON.stringify(pooled.matched.success));
  assert.equal(pooled.flags.length, 4, pooled.flags.join('\n'));
  assert.match(pooled.flags[0], /pooled over 3 rounds.*matched panel rider.*success/);
  const even = mk(12, (i) => i % 2 === 0, (i) => i % 3 === 0);
  const fine = pairedGaps(even.sep, even.matched);
  assert.deepEqual(pooledGaps([], { matched: { success: fine.success }, mean: { success: fine.success } }).flags, [], 'an interval across zero is noise');
});

test('independence: overlap is information only; flags come from agreement', () => {
  const panelRows = ['r1', 'r2', 'r3'].flatMap((r) => [{ task: 'a', rider: `b1-p1-${r}`, pass: true, ease: 6 }, { task: 'b', rider: `b1-p1-${r}`, pass: true, ease: 6 }]);
  const ind = independence({ panels: [{ name: 'p', part: 'tuned', overlap: 0.95 }], check: { name: 's', part: 'tuned', panel: 'p', matched: 'b1-p1-r2', panelRows, sepRows: [{ task: 'a', rider: 'b1-s1', pass: false, ease: 2 }, { task: 'b', rider: 'b1-s1', pass: false, ease: 2 }] } });
  assert.deepEqual(ind.flags, [], 'overlap 0.95 and two tasks: nothing chance rules out');
  assert.equal(ind.panels[0].overlap, 0.95);
  assert.equal(ind.check.gaps.matched.success.sum, -2);
  assert.equal(ind.check.gaps.mean.ease.sum, -8);
});

test('checkRider: the separate rider wears one panel rider\'s habit, rotated by round, and is compared with that rider', () => {
  const panels = agentsFor({ round: 1, part: 'tuned', dir: '/t', batches: ['batch-1.md', 'batch-2.md'], riders: 3, panel: 3 });
  const seen = [12, 14, 16].map((round) => checkRider({ round, panels }));
  assert.deepEqual(seen.map((c) => c.panel), ['r1-tuned-b1-panel', 'r1-tuned-b1-panel', 'r1-tuned-b1-panel']);
  assert.deepEqual(seen.map((c) => c.habit), [PANEL_STYLES[0], PANEL_STYLES[1], PANEL_STYLES[2]], 'habit turns over as the batch repeats');
  assert.deepEqual(seen.map((c) => c.matched), ['/t/b1-p1-r1.json', '/t/b1-p1-r2.json', '/t/b1-p1-r3.json']);
  assert.equal(seen[1].prompt, riderPrompt('/t/batch-1.md', '/t/b1-s1.json', PANEL_STYLES[1]));
  assert.match(seen[1].prompt, /^Read the file \/t\/batch-1\.md and do exactly what it says, as a rider who reads every word\. Read no other file/);
});

test('logRound: panel rows go in as blind-panel, the separate rider as blind; the fold learns agents and panel size', () => {
  const dir = mkdtempSync(join(tmpdir(), 'panel-log-'));
  let told = null;
  logRound({ date: 'd', commit: 'c', round: 3, blind: [{ part: 'tuned', agents: 2, panel: 3, rows: [{ task: 'fx-set-01', rider: 'b1-p1-r1', persona: 'new', pass: true, ease: 6 }, { task: 'fx-set-01', rider: 'b1-s1', persona: 'new', pass: false, ease: 3 }, { task: 'fx-set-01', persona: 'new', pass: true, ease: 5 }] }], cost: [], independence: { part: 'tuned', gaps: {} } }, { csv: join(dir, 's.csv'), costFile: join(dir, 'c.jsonl'), fold: (e) => { told = e; return 'folded'; } });
  const lines = readFileSync(join(dir, 's.csv'), 'utf8').trim().split('\n').slice(1);
  assert.deepEqual(lines.map((l) => l.split(',').at(-1)), ['blind-panel', 'blind', 'blind']);
  assert.deepEqual([told.tuned.agents, told.tuned.panel, !!told.tuned.independence], [2, 3, true]);
});

/** A fixture round prepped with the default panel (round 12: tuned b1 checked). */
function panelRound() {
  const out = mkdtempSync(join(tmpdir(), 'panel-stats-'));
  const ledger = join(out, 'rounds.jsonl');
  writeFileSync(ledger, `${JSON.stringify({ round: 'd|c|blind|heldout-v9', bank: 'heldout-v9', bank_size: 6, slice: false })}\n`);
  execFileSync('node', [TOOL, 'prep', '--round', '12', '--out', out, '--bank', join(FX, 'tuned.json'), '--heldout', join(FX, 'heldout.json'), '--rounds-file', ledger]);
  return { out, ledger, spawn: JSON.parse(readFileSync(join(out, 'spawn.json'), 'utf8')) };
}

test('report --log refuses while an independence flag is open, unless --accept-flags gives a reason', () => {
  const { out, ledger, spawn } = panelRound();
  for (const a of spawn.agents) for (const f of a.answers ?? [a.answer]) writeFileSync(f, JSON.stringify([{ id: 'fx-start-01', answer: 'Tap Show me a ride to practice.', ease: 6 }, { id: 'fx-set-01', answer: 'Set my FTP in settings.', ease: 6 }, { id: 'hv9-start-01', answer: 'x', ease: 5 }]));
  writeFileSync(spawn.agents.find((a) => a.check).answer, JSON.stringify([{ id: 'fx-start-01', answer: 'No idea.', ease: 2 }, { id: 'fx-set-01', answer: 'Import from Garmin.', ease: 2 }]));
  const gap = { success: { n: 20, sum: -10, sq: 10 }, ease: { n: 20, sum: -40, sq: 90 } };
  writeFileSync(ledger, `${readFileSync(ledger, 'utf8')}${JSON.stringify({ round: 'e|f|blind', independence: { gaps: { matched: gap, mean: gap } } })}\n`);
  const dir = mkdtempSync(join(tmpdir(), 'panel-ledgers-'));
  let told = null;
  const io = { csv: join(dir, 'ux-scores.csv'), costFile: join(dir, 'round-cost.jsonl'), findings: join(dir, 'findings.jsonl'), fold: (e) => { told = e; return 'folded'; } };
  const dry = report({ out, commit: 'abc1234', 'rounds-file': ledger }, io);
  assert.ok(dry.some((l) => /^independence: [1-9]\d* flags?: .*pooled over 2 rounds/.test(l)), dry.join('\n'));
  assert.match(readFileSync(join(out, 'report.md'), 'utf8'), /pooled over 2 rounds/);
  assert.throws(() => report({ out, commit: 'abc1234', date: '2026-12-20', log: true, partial: true, 'rounds-file': ledger }, io), /open independence flag.*--accept-flags/);
  assert.throws(() => report({ out, commit: 'abc1234', date: '2026-12-20', log: true, partial: true, 'accept-flags': true, 'rounds-file': ledger }, io), /--accept-flags/, 'a bare flag is no reason');
  const lines = report({ out, commit: 'abc1234', date: '2026-12-20', log: true, partial: true, 'accept-flags': 'synthetic fixture', 'rounds-file': ledger }, io);
  assert.ok(lines.some((l) => /accepted .*independence flag.*synthetic fixture/.test(l)), lines.join('\n'));
  assert.equal(told.tuned.independence.accepted, 'synthetic fixture');
  assert.equal(told.tuned.independence.gaps.matched.success.n, 2);
  assert.ok(readFileSync(io.csv, 'utf8').includes(',blind-panel'));
});
