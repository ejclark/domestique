/**
 * Panel riders (ADR 0029): one agent answers a batch as several riders in
 * turn (tuned and held-out), plus one separate rider per round on a batch
 * rotated by round number as the independence check. report counts each
 * panel rider as a rider and adds an Independence check (word overlap within
 * each panel, separate-vs-panel gap), whose flags become candidate process
 * findings. Replies here are synthetic, written by the test.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync } from 'node:child_process';
import { plan, agentsFor, panelPrompt, checkRider, PANEL, report } from '../../tools/ux-eval/round.mjs';
import { wordOverlap, independence, processFindings, costFlags, CLONE_OVERLAP, GAP_SUCCESS, GAP_EASE } from '../../tools/ux-eval/round-report.mjs';

const FX = new URL('../fixtures/ux-round/', import.meta.url).pathname;
const TOOL = new URL('../../tools/ux-eval/round.mjs', import.meta.url).pathname;

test('panelPrompt: the exact text, three riders with three habits, one file each', () => {
  assert.equal(PANEL, 3);
  assert.equal(panelPrompt('/r/batch-1.md', ['/r/b1-p1-r1.json', '/r/b1-p1-r2.json', '/r/b1-p1-r3.json']),
    'Read the file /r/batch-1.md and do what it says 3 times, as 3 different riders in turn: rider A skims, rider B reads every word, rider C is impatient. '
    + 'Each rider answers every task on their own: vary the wording and the ease where a real person would, and never copy an earlier rider\'s answer. '
    + 'Read no other file, run no other command, and don\'t search the web. Do not call any mcp__hearthbot__ tools. '
    + 'With the Write tool, write each rider\'s JSON array as the file asks: rider A to /r/b1-p1-r1.json, rider B to /r/b1-p1-r2.json, rider C to /r/b1-p1-r3.json. '
    + 'Then make your final message only the word done.');
  assert.match(panelPrompt('/b.md', ['/1', '/2', '/3', '/4', '/5', '/6']), /rider F skims\. .*rider F to \/6\./, 'habits repeat past five riders');
});

test('plan: tuned and held-out ride as a panel of 3 by default; experts stay separate; --panel 0 is separate riders', () => {
  const p = plan({ round: 11, tuned: 't', heldout: 'h' });
  assert.deepEqual(p.map((x) => [x.part, x.panel, x.riders]), [['tuned', 3, 3], ['experts', 0, 1], ['heldout', 3, 3]]);
  assert.deepEqual(plan({ round: 11, tuned: 't', panel: 4 }).map((x) => x.panel), [4, 0]);
  assert.deepEqual(plan({ round: 11, tuned: 't', panel: 0, riders: 2 }).map((x) => [x.panel, x.riders]), [[0, 2], [0, 1]]);
});

test('agentsFor: one panel agent per batch writing N files; separate entries say so', () => {
  const a = agentsFor({ round: 11, part: 'tuned', dir: '/r', batches: ['batch-1.md', 'batch-2.md'], riders: 3, panel: 3 });
  assert.deepEqual(a.map((x) => [x.name, x.kind]), [['r11-tuned-b1-panel', 'panel'], ['r11-tuned-b2-panel', 'panel']]);
  assert.deepEqual(a[1].answers, ['/r/b2-p1-r1.json', '/r/b2-p1-r2.json', '/r/b2-p1-r3.json']);
  assert.equal(a[1].prompt, panelPrompt('/r/batch-2.md', a[1].answers));
  assert.equal(a[1].answer, undefined, 'a panel writes answers[], never one answer');
  const e = agentsFor({ round: 11, part: 'experts', dir: '/r', batches: ['batch-1.md'], riders: 1 });
  assert.deepEqual(e.map((x) => [x.name, x.kind]), [['r11-experts-b1', 'separate']]);
});

test('checkRider: one separate rider per round, on a panel batch rotated by round number', () => {
  const panels = agentsFor({ round: 11, part: 'tuned', dir: '/t', batches: ['batch-1.md', 'batch-2.md'], riders: 3, panel: 3 })
    .concat(agentsFor({ round: 11, part: 'heldout', dir: '/h', batches: ['batch-1.md'], riders: 3, panel: 3 }));
  const c = checkRider({ round: 11, panels });
  assert.deepEqual([c.name, c.part, c.batch, c.answer, c.kind, c.check, c.panel], ['r11-heldout-b1-sep', 'heldout', '/h/batch-1.md', '/h/b1-s1.json', 'separate', true, 'r11-heldout-b1-panel'], '11 mod 3 = 2: the third panel batch');
  assert.match(c.prompt, /^Read the file \/h\/batch-1\.md and do exactly what it says\./, 'the existing one-file prompt');
  assert.equal(checkRider({ round: 12, panels }).panel, 'r11-tuned-b1-panel');
  assert.equal(checkRider({ round: 13, panels }).panel, 'r11-tuned-b2-panel');
  assert.equal(checkRider({ round: 12, panels: [] }), null, 'no panel, no check');
});

test('wordOverlap: mean pairwise word overlap per task; identical answers are 1', () => {
  assert.equal(wordOverlap([{ id: 'a', answer: 'Hold the power', rider: 'p1' }, { id: 'a', answer: 'hold the power.', rider: 'p2' }]), 1);
  assert.equal(wordOverlap([{ id: 'a', answer: 'one two', rider: 'p1' }, { id: 'a', answer: 'three four', rider: 'p2' }]), 0);
  assert.equal(wordOverlap([{ id: 'a', answer: 'a b c', rider: 'p1' }, { id: 'a', answer: 'a b d', rider: 'p2' }, { id: 'b', answer: 'x', rider: 'p1' }, { id: 'b', answer: 'y', rider: 'p2' }]), 0.25, '(0.5 + 0) / 2');
  assert.equal(wordOverlap([{ id: 'a', answer: 'solo', rider: 'p1' }]), null, 'one rider has nothing to overlap');
});

test('independence: flags clone thinking over 0.7 and a separate-vs-panel gap over 15 points or 1.0 ease, not at the line', () => {
  assert.deepEqual([CLONE_OVERLAP, GAP_SUCCESS, GAP_EASE], [0.7, 15, 1]);
  const rows = (pass, ease, rider, n = 20) => Array.from({ length: n }, (_, i) => ({ task: `t${i}`, rider, pass: i < pass, ease }));
  const at = independence({ panels: [{ name: 'p', part: 'tuned', overlap: 0.7 }], check: { part: 'tuned', panel: 'p', panelRows: rows(17, 5, 'b1-p1-r1'), sepRows: rows(14, 6, 'b1-s1') } });
  assert.deepEqual([at.check.separate.successPct, at.check.panel.successPct, at.check.gap.success, at.check.gap.ease], [70, 85, 15, 1]);
  assert.deepEqual(at.flags, [], 'exactly at each line is fine');
  const over = independence({ panels: [{ name: 'p', part: 'tuned', overlap: 0.71 }], check: { part: 'tuned', panel: 'p', panelRows: rows(17, 5, 'b1-p1-r1'), sepRows: rows(13, 6.1, 'b1-s1') } });
  assert.equal(over.flags.length, 3);
  assert.match(over.flags[0], /p.*overlap 0\.71.*clone/);
  assert.match(over.flags[1], /success.*20 points/);
  assert.match(over.flags[2], /ease.*1\.1/);
  const none = independence({ panels: [], check: { part: 'tuned', panel: 'p', panelRows: rows(1, 5, 'x'), sepRows: [] } });
  assert.deepEqual([none.flags, none.check.missing], [[], true], 'a missing reply is a gap to rerun, not a finding');
});

test('processFindings: each flag becomes one candidate process finding row', () => {
  const d = processFindings({ flags: ['a', 'b'], round: 12, commit: 'abc', at: '2026-12-20', firstId: 7 });
  assert.deepEqual(d.map((r) => [r.id, r.source, r.status, r.severity, r.task, r.draft]), [['F-7', 'process', 'candidate', null, null, true], ['F-8', 'process', 'candidate', null, null, true]]);
  assert.match(d[0].evidence, /round 12: a/);
});

test('costFlags marks a panel part, so panel rounds stay apart from separate-rider rounds', () => {
  const f = costFlags({ date: 'd', commit: 'c', round: 12, tokens: 300, parts: [{ part: 'tuned', agents: 2, panel: 3 }, { part: 'experts', agents: 1 }] });
  assert.match(f[0].note, /panel riders, 3 per agent/);
  assert.doesNotMatch(f[1].note, /panel/);
});

/** Prep a fixture round with the default panel (round 12: full held-out set). */
function panelRound(round = 12) {
  const out = mkdtempSync(join(tmpdir(), 'panel-'));
  const ledger = join(out, 'rounds.jsonl');
  writeFileSync(ledger, `${JSON.stringify({ round: 'd|c|blind|heldout-v9', bank: 'heldout-v9', bank_size: 6, slice: false })}\n`);
  const log = execFileSync('node', [TOOL, 'prep', '--round', String(round), '--out', out, '--bank', join(FX, 'tuned.json'), '--heldout', join(FX, 'heldout.json'), '--rounds-file', ledger]).toString();
  return { out, log, spawn: JSON.parse(readFileSync(join(out, 'spawn.json'), 'utf8')) };
}

test('prep with the default panel: agents = batches + 1, kinds marked, the estimate counts agents', () => {
  const { log, spawn } = panelRound(12);
  assert.match(log, /4 rider agents \(tuned 2, experts 1, heldout 1; 2 panel, 2 separate\)/);
  assert.match(log, /Estimated cost: 4 agents x ~[\d,]+ tokens each/);
  assert.deepEqual(spawn.agents.map((a) => [a.name, a.kind, !!a.check]), [['r12-tuned-b1-panel', 'panel', false], ['r12-experts-b1', 'separate', false], ['r12-heldout-b1-panel', 'panel', false], ['r12-tuned-b1-sep', 'separate', true]]);
  assert.deepEqual(spawn.check, { name: 'r12-tuned-b1-sep', part: 'tuned', panel: 'r12-tuned-b1-panel' });
  assert.deepEqual(spawn.parts.map((p) => [p.part, p.panel, p.riders, p.agents]), [['tuned', 3, 4, 2], ['experts', 0, 1, 1], ['heldout', 3, 3, 1]]);
  assert.equal(spawn.estimate.agents, 4);
});

test('report with a panel: each panel rider counts; an independence section; a clone panel and a gap become process candidates', () => {
  const { out, spawn } = panelRound(12);
  const panel = spawn.agents.find((a) => a.name === 'r12-tuned-b1-panel');
  const same = [{ id: 'fx-start-01', answer: 'Tap Show me a ride to practice.', ease: 6 }, { id: 'fx-set-01', answer: 'Set my FTP in settings.', ease: 6 }];
  for (const f of panel.answers) writeFileSync(f, JSON.stringify(same)); // three identical riders: clone thinking
  writeFileSync(spawn.agents.find((a) => a.check).answer, JSON.stringify([{ id: 'fx-start-01', answer: 'No idea.', ease: 2 }, { id: 'fx-set-01', answer: 'Import from Garmin.', ease: 3 }]));
  const lines = report({ out, commit: 'abc1234' }, { findings: join(out, 'none.jsonl') });
  assert.ok(lines.some((l) => /^tuned: 75% \(6\/8\)/.test(l)), lines.join('\n'));
  assert.ok(lines.some((l) => /^independence: 3 flags/.test(l)), lines.join('\n'));
  const md = readFileSync(join(out, 'report.md'), 'utf8');
  assert.match(md, /\| tuned \| 4 \| 8 \|/, '3 panel riders + the separate rider');
  assert.match(md, /## Independence check/);
  assert.match(md, /r12-tuned-b1-panel \(tuned\): word overlap 1/);
  assert.match(md, /separate rider r12-tuned-b1-sep: success 0% \(0\/2\), ease 2\.5 · panel: success 100% \(6\/6\), ease 6 · gap 100 points, ease 3\.5/);
  const drafts = readFileSync(join(out, 'findings-draft.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  const proc = drafts.filter((d) => d.source === 'process');
  assert.equal(proc.length, 3);
  assert.ok(proc.every((d) => d.status === 'candidate'));
  assert.equal(new Set(drafts.map((d) => d.id)).size, drafts.length, 'ids stay unique across blind and process rows');
});
