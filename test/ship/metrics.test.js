/** CI and UX-round rows for metrics/: settling, red minutes, rollbacks, rounds. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { runFacts, toRows } from '../../tools/metrics/pull.mjs';
import { roundsFromCsv } from '../../tools/metrics/rounds.mjs';
import { costRow, partOf, totals, PARTS } from '../../tools/metrics/round-cost.mjs';

const step = (name, a, b, conclusion = 'success') => ({ name, started_at: `2026-12-19T10:00:${a}Z`, completed_at: `2026-12-19T10:00:${b}Z`, conclusion });
const run = (id, t, conclusion, facts, over = {}) => ({ id, head_sha: `${id}abcdef0`, event: 'push', status: 'completed', conclusion, created_at: `2026-12-19T10:${t}:00Z`, updated_at: `2026-12-19T10:${t}:40Z`, facts, ...over });
const live = (t) => ({ kind: 'push', deployed_sha: 'x', live_at: `2026-12-19T10:${t}:30Z`, verified_at: null, smoke: 'pass', reverted: false, queue_s: 2, step_s: {} });
const dead = { kind: 'push', deployed_sha: 'x', live_at: null, verified_at: null, smoke: 'none', reverted: false, queue_s: 2, step_s: {} };

test('runFacts reads the one-job ship: live, smoke, revert, step seconds', () => {
  const jobs = [{ started_at: '2026-12-19T10:00:05Z', steps: [step('Gate', '10', '15'), step('Deploy', '15', '21'), step('Smoke', '21', '24', 'failure'), step('Revert', '30', '36'), step('Find last green', '24', '25', 'skipped')] }];
  const f = runFacts({ event: 'push', head_sha: 'abcdef0123', created_at: '2026-12-19T10:00:00Z', display_title: 'x' }, jobs);
  assert.equal(f.live_at, '2026-12-19T10:00:21Z');
  assert.equal(f.smoke, 'fail');
  assert.equal(f.reverted, true);
  assert.equal(f.queue_s, 5);
  assert.deepEqual(Object.keys(f.step_s), ['Gate', 'Deploy', 'Smoke', 'Revert']);
});

test('runFacts names a rollback by its run title', () => {
  const f = runFacts({ event: 'workflow_dispatch', head_sha: 'aaaaaaa', created_at: '2026-12-19T10:00:00Z', display_title: 'rollback to 1234567abc' }, []);
  assert.equal(f.kind, 'rollback');
  assert.equal(f.deployed_sha, '1234567');
});

test('a cancelled push goes live with the next green run; it waits until there is one', () => {
  const rows = toRows([run(1, '10', 'cancelled', dead), run(2, '11', 'success', live('11'))]);
  assert.equal(rows[0].batched, true);
  assert.equal(rows[0].push_to_live_s, 90);
  assert.equal(toRows([run(1, '10', 'cancelled', dead)]).length, 0);
});

test('the run that turns main red owns the red minutes until green', () => {
  const rows = toRows([run(1, '10', 'success', live('10')), run(2, '12', 'failure', dead), run(3, '13', 'failure', dead), run(4, '15', 'success', live('15'))]);
  assert.equal(rows[1].red_minutes, 3);
  assert.equal(rows[2].red_minutes, 0);
  assert.equal(toRows([run(1, '10', 'success', live('10')), run(2, '12', 'failure', dead)]).length, 1);
});

test('a docs-only push is a settled row with no push-to-live, not a batched one', () => {
  const f = runFacts({ event: 'push', head_sha: 'abcdef0123', created_at: '2026-12-19T10:00:00Z', display_title: 'x' }, [{ started_at: '2026-12-19T10:00:05Z', steps: [step('Docs only, skip deploy', '10', '11'), step('Gate', '11', '15'), step('Deploy', '15', '15', 'skipped')] }]);
  assert.equal(f.docs_only, true);
  assert.equal(f.live_at, null);
  const rows = toRows([run(1, '10', 'success', f)]);
  assert.equal(rows.length, 1);
  assert.equal(rows[0].batched, false);
  assert.equal(rows[0].push_to_live_s, null);
});

test('roundsFromCsv folds score rows into one round with pass rate per persona', () => {
  const r = roundsFromCsv('date,commit,task,persona,pass,ease,method\nd,c,a,new,1,6,blind\nd,c,b,new,0,4,blind\nd,c,c,owner,1,,blind\n');
  assert.equal(r.length, 1);
  assert.equal(r[0].pass_rate, 0.667);
  assert.equal(r[0].seq_mean, 5);
  assert.deepEqual(r[0].by_persona, { new: { n: 2, pass: 1 }, owner: { n: 1, pass: 1 } });
});

test('roundsFromCsv keeps held-out rows (ho-*) as their own round', () => {
  const r = roundsFromCsv('date,commit,task,persona,pass,ease,method\nd,c,live-01,new,1,7,blind\nd,c,ho-01,new,0,2,blind\n');
  assert.equal(r.length, 2);
  const tuned = r.find((x) => x.bank === 'tuned');
  const held = r.find((x) => x.bank === 'heldout');
  assert.equal(tuned.round, 'd|c|blind');
  assert.equal(held.round, 'd|c|blind|heldout');
  assert.equal(held.pass_rate, 0);
  assert.equal(tuned.seq_mean, 7);
  const v2 = roundsFromCsv('date,commit,task,persona,pass,ease,method\nd,c,hv2-live-01,new,1,5,blind\n');
  assert.equal(v2[0].bank, 'heldout-v2');
  assert.equal(v2[0].round, 'd|c|blind|heldout-v2');
  const v3 = roundsFromCsv('date,commit,task,persona,pass,ease,method\nd,c,hv3-sum-01,older,1,3,blind\n');
  assert.equal(v3[0].bank, 'heldout-v3');
});

test('roundsFromCsv marks a round with fewer distinct tasks than its bank as a slice', () => {
  const head = 'date,commit,task,persona,pass,ease,method\n';
  const full = ['hv3-live-01', 'hv3-sum-01', 'hv3-start-01'].map((t) => `d,a,${t},new,1,6,blind`).join('\n');
  const r = roundsFromCsv(`${head}${full}\nd,b,hv3-live-01,new,1,7,blind\nd,b,hv3-live-01,pro,1,7,blind\nd,a,live-01,new,1,6,blind\n`, { bankSize: (b) => (b === 'tuned' ? 30 : null) });
  const by = Object.fromEntries(r.map((x) => [x.round, x]));
  assert.equal(by['d|a|blind|heldout-v3'].slice, undefined, 'the full held-out set');
  assert.deepEqual([by['d|b|blind|heldout-v3'].slice, by['d|b|blind|heldout-v3'].slice_of], [true, 3], 'two riders on one task is still a 1-task slice');
  assert.deepEqual([by['d|a|blind'].slice, by['d|a|blind'].slice_of], [true, 30], 'tuned size from the bank file');
});

test('round-cost rows: a rounds key, whole agents and tokens, the part from the key', () => {
  const at = new Date('2026-12-20T01:00:00Z');
  const r = costRow({ round: '2026-12-19|9641149|blind|heldout-v3', agents: '9', tokens: '1472647' }, at);
  assert.deepEqual(r, { at: at.toISOString(), round: '2026-12-19|9641149|blind|heldout-v3', part: 'heldout', agents: 9, agent_tokens: 1472647, tokens_per_agent: 163627 });
  assert.equal(partOf('2026-12-19|9641149|blind'), 'tuned');
  assert.equal(partOf('2026-12-19|9641149|blind|experts'), 'experts');
  assert.equal(costRow({ round: '2026-12-21|c|blind|heldout-v3', agents: '1', tokens: '9', slice: true }).slice, true);
  assert.throws(() => costRow({ round: 'round 10', agents: '9', tokens: '1' }), /--round/);
  assert.throws(() => costRow({ round: '2026-12-19|x|blind', agents: '0', tokens: '1' }), /--agents/);
  assert.throws(() => costRow({ round: '2026-12-19|x|blind', agents: '2', tokens: 'lots' }), /--tokens/);
  const t = totals([r, costRow({ round: '2026-12-19|9641149|blind', agents: '9', tokens: '1503213' }, at), { round: 'projected|x', agents: 11, projected: true }]);
  assert.deepEqual(t, [{ round: '2026-12-19|9641149', agents: 18, agent_tokens: 2975860, parts: { heldout: 9, tuned: 9 } }], 'projections never count');
});

test('round-cost.jsonl: every line parses, measured rows carry agents and tokens', () => {
  const rows = readFileSync(new URL('../../metrics/round-cost.jsonl', import.meta.url), 'utf8').split('\n').filter(Boolean).map((l) => JSON.parse(l));
  assert.ok(rows.length > 0);
  for (const r of rows) {
    assert.ok(typeof r.round === 'string' && Number.isInteger(r.agents) && r.agents > 0, JSON.stringify(r).slice(0, 80));
    assert.ok(r.projected === true || (Number.isInteger(r.agent_tokens) && PARTS.includes(r.part)), JSON.stringify(r).slice(0, 80));
  }
  assert.equal(totals(rows).find((t) => t.round === '2026-12-19|9641149').agent_tokens, 3536383, 'round 10 seed');
});

test('every metrics line is one JSON object with its key fields', () => {
  for (const [file, key] of [['ci.jsonl', 'run_id'], ['rounds.jsonl', 'round'], ['round-cost.jsonl', 'round']]) {
    const lines = readFileSync(new URL(`../../metrics/${file}`, import.meta.url), 'utf8').split('\n').filter(Boolean);
    assert.ok(lines.length > 0, file);
    for (const l of lines) assert.ok(JSON.parse(l)[key] !== undefined, `${file}: ${l.slice(0, 60)}`);
  }
});
