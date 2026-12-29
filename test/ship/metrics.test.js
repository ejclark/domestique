/** UX-round rows for metrics/, and the union-merge check on every ledger there. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { roundsFromCsv } from '../../tools/metrics/rounds.mjs';
import { costRow, partOf, totals, PARTS } from '../../tools/metrics/round-cost.mjs';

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

// Union-merged ledgers (ADR 0024, independent review at 8104a0e): the push checks them after each rebase.
import { check, readLedgers, firstRowClashes, GRANDFATHERED } from '../../tools/ci/ledgers.mjs';
import { fileURLToPath } from 'node:url';

test('the repo ledgers pass the union-merge check: rows parse, files end with a newline, one first row per id, unique round keys', () => {
  const { problems } = check(readLedgers(fileURLToPath(new URL('../../', import.meta.url))));
  assert.deepEqual(problems, []);
});

test('ledger check: two budget ratchets from the same budget (parallel runs union-merged) are caught; a chain is not', () => {
  const r = (metric, from, to) => JSON.stringify({ at: '2026-12-20', metric, from, to, by: 'efficiency.mjs' });
  const { problems } = check({ 'budget-ratchets.jsonl': [r('red_mains', 3, 2), r('red_mains', 2, 1), r('gate_median_s', 20, 18), r('gate_median_s', 20, 17)].join('\n') + '\n' }, []);
  assert.deepEqual(problems, ['metrics/budget-ratchets.jsonl: key gate_median_s|20 logged twice'], problems.join('\n'));
});

test('ledger check: a second first row for a new id, a round logged twice, a broken row and a missing newline are each caught', () => {
  const sp = (id, where) => JSON.stringify({ id, kind: 'opportunity', where, status: 'open' });
  const files = {
    'findings.jsonl': [sp('P-500', 'ours'), sp('P-500', 'theirs'), JSON.stringify({ id: 'P-500', status: 'queued' }), JSON.stringify({ id: 'P-501', where: 'fixed text', correction: true }), sp('P-501', 'x')].join('\n') + '\n',
    'rounds.jsonl': [JSON.stringify({ round: 'r1' }), JSON.stringify({ round: 'r1' })].join('\n') + '\n',
    'round-cost.jsonl': [JSON.stringify({ round: 'r1', part: 'tuned' }), JSON.stringify({ round: 'r1', part: 'experts' })].join('\n') + '\n',
    'ci.jsonl': '{"a":1}\n{"b":',
  };
  const { problems, clashes } = check(files, []);
  assert.deepEqual(clashes, [{ id: 'P-500', count: 2 }], 'a status row and a correction row are not first rows');
  assert.ok(problems.some((p) => /rounds\.jsonl: key r1 logged twice/.test(p)));
  assert.ok(!problems.some((p) => /round-cost/.test(p)), 'one round, two parts is fine');
  assert.ok(problems.some((p) => /ci\.jsonl:2 row does not parse/.test(p)));
  assert.ok(problems.some((p) => /ci\.jsonl: no newline/.test(p)));
});

test('ledger check: history with several first rows is grandfathered, not rewritten', () => {
  const rows = [{ id: 'F-1', where: 'a' }, { id: 'F-1', where: 'a', status: 'fixed' }];
  assert.deepEqual(firstRowClashes(rows, ['F-1']), []);
  assert.deepEqual(firstRowClashes(rows, []), [{ id: 'F-1', count: 2 }]);
  assert.ok(GRANDFATHERED.includes('F-1') && GRANDFATHERED.length === 35);
});

// Recorded bank sizes (review 8104a0e): a new bank's first-round slice is never read as the full set.
import { sizes, ranFull, sizeOf, bankOf } from '../../tools/ux-eval/bank-size.mjs';

test('roundsFromCsv: a new bank whose first round is a slice is marked a slice from the recorded size, not guessed full', () => {
  const head = 'date,commit,task,persona,pass,ease,method\n';
  const slice5 = [1, 2, 3, 4, 5].map((i) => `d,a,hv4-live-0${i},new,1,7,blind`).join('\n');
  const guessed = roundsFromCsv(head + slice5);
  assert.equal(guessed[0].slice, undefined, 'the old guess: 5 of 5 seen reads as full');
  const told = roundsFromCsv(head + slice5, { explicit: { 'heldout-v4': { size: 15, slice: true, date: 'd', commit: 'a' } } });
  assert.deepEqual([told[0].bank, told[0].bank_size, told[0].slice, told[0].slice_of], ['heldout-v4', 15, true, 15]);
  const full = roundsFromCsv(head + slice5, { bankSize: (b) => (b === 'heldout-v4' ? 5 : null) });
  assert.deepEqual([full[0].bank_size, full[0].slice], [5, false], 'recorded rows say slice false explicitly');
});

test('bank-size: recorded sizes win, legacy banks fall back, and a bank never run in full is known', () => {
  const rounds = [{ bank: 'heldout-v3', tasks: 45 }, { bank: 'heldout-v4', bank_size: 15, slice: true }, { bank: 'tuned', bank_size: 99, slice: false }];
  const known = sizes(rounds, 30);
  assert.equal(known.get('tuned'), 30, 'tuned size comes from tasks.json, never a row');
  assert.equal(sizeOf('heldout-v4', known, 5), 15);
  assert.equal(sizeOf('heldout-v3', known, 15), 15, 'legacy guess only when nothing is recorded');
  assert.equal(sizeOf('heldout-v9', known), null);
  assert.equal(ranFull('heldout-v3', rounds), true, 'legacy bank: any row counts');
  assert.equal(ranFull('heldout-v4', rounds), false, 'recorded slices only');
  assert.equal(ranFull('heldout-v4', [...rounds, { bank: 'heldout-v4', bank_size: 15, slice: false }]), true);
  assert.equal(ranFull('heldout-v9', rounds), false, 'never run');
  assert.deepEqual(['hv4-a-01', 'ho-01', 'live-01'].map(bankOf), ['heldout-v4', 'heldout', 'tuned']);
});
