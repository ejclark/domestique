/**
 * The scripted blind round (tools/ux-eval/round.mts, F-67): prep renders
 * every part and writes one spawn entry per rider; report joins replies,
 * grades with score.mts, ranks tasks, checks expert severity 3+ against the
 * blind riders and drafts finding rows, never appending them. Fixtures under
 * test/fixtures/ux-round are synthetic banks and replies.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync, readFileSync, existsSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import { plan, agentsFor, riderPrompt, perAgent, parseTokens, logRound, report, flags, checkOut, explicitBanks, narrow, prep, selectionText } from '../../tools/ux-eval/round.mts';
import { parseAnswers, joinReplies, gradePart, taskTable, hardTasks, draftStatus, draftFindings, heldoutKey, costFlags, nextFindingId, expertSev3, quote, reportMd } from '../../tools/ux-eval/round-report.mts';
import { madeUp } from '../../tools/types/made-up.mts';

const FX = new URL('../fixtures/ux-round/', import.meta.url).pathname;
const TOOL = new URL('../../tools/ux-eval/round.mts', import.meta.url).pathname;
const REPO_CSV = new URL('../../docs/ux-scores.csv', import.meta.url).pathname;
const replies = JSON.parse(readFileSync(join(FX, 'answers.json'), 'utf8'));

/** Prep a fixture round (separate riders, --panel 0, the layout answers.json was written for) into a fresh folder. */
function fixtureRound(round = 11) {
  const out = mkdtempSync(join(tmpdir(), 'round-'));
  const ledger = join(out, 'rounds.jsonl'); // the fixture held-out bank ran in full once, so an odd round may slice it
  writeFileSync(ledger, `${JSON.stringify({ round: 'd|c|blind|heldout-v9', bank: 'heldout-v9', bank_size: 6, slice: false })}\n`);
  const log = execFileSync('node', [TOOL, 'prep', '--round', String(round), '--out', out, '--bank', join(FX, 'tuned.json'), '--heldout', join(FX, 'heldout.json'), '--rounds-file', ledger, '--panel', '0']).toString();
  return { out, log, spawn: JSON.parse(readFileSync(join(out, 'spawn.json'), 'utf8')) };
}
const dropReplies = (out) => { for (const [k, v] of Object.entries(replies)) if (k !== 'note') writeFileSync(join(out, `${k}.json`), typeof v === 'string' ? v : JSON.stringify(v)); };

test('plan: held-out runs a slice on odd rounds, the full set on even ones, and --full or --slice overrides', () => {
  const has = (p) => p.find((x) => x.part === 'heldout').args.includes('--slice');
  assert.equal(has(plan({ round: 11, tuned: 't', heldout: 'h' })), true);
  assert.equal(has(plan({ round: 12, tuned: 't', heldout: 'h' })), false);
  assert.equal(has(plan({ round: 11, tuned: 't', heldout: 'h', full: true })), false);
  assert.equal(has(plan({ round: 12, tuned: 't', heldout: 'h', slice: true })), true);
  const p = plan({ round: 11, tuned: 't' });
  assert.deepEqual(p.map((x) => x.part), ['tuned', 'experts'], 'no held-out bank, no held-out part');
  assert.deepEqual(p[0].args, ['--batch', '15', '--bank-personas', '--ask']);
  assert.deepEqual(p[1].args, ['--mode', 'expert', '--ask', '--batch', '15']);
  assert.deepEqual(p.map((x) => x.riders), [3, 1]);
});

test('agentsFor: 3 named riders per batch with the exact one-file prompt; experts get one', () => {
  const a = agentsFor({ round: 11, part: 'tuned', dir: '/r', batches: ['batch-1.md', 'batch-2.md'], riders: 3 });
  assert.deepEqual(a.map((x) => x.name), ['r11-tuned-b1-r1', 'r11-tuned-b1-r2', 'r11-tuned-b1-r3', 'r11-tuned-b2-r1', 'r11-tuned-b2-r2', 'r11-tuned-b2-r3']);
  assert.equal(a[4].answer, '/r/b2-r2.json');
  assert.equal(a[4].prompt, 'Read the file /r/batch-2.md and do exactly what it says. Read no other file, run no other command, and don\'t search the web. Do not call any mcp__hearthbot__ tools. Write the JSON array your answer calls for to /r/b2-r2.json using the Write tool, then make your final message only the word done.');
  assert.equal(a[0].prompt, riderPrompt('/r/batch-1.md', '/r/b1-r1.json'));
  const e = agentsFor({ round: 11, part: 'experts', dir: '/r', batches: ['batch-1.md'], riders: 1 });
  assert.deepEqual(e.map((x) => [x.name, x.answer]), [['r11-experts-b1', '/r/b1.json']]);
});

test('perAgent averages measured round-cost rows and skips projections', () => {
  assert.equal(perAgent([{ agents: 2, agent_tokens: 300 }, { agents: 1, agent_tokens: 600 }, { agents: 11, projected: true }]), 300);
  assert.equal(perAgent([]), null);
});

test('parseAnswers reads a reply wrapped in prose or a code fence, and joinReplies tags riders and reports gaps', () => {
  assert.deepEqual(parseAnswers('Sure:\n```json\n[{"id":"a","answer":"x","ease":5}]\n```').map((a) => a.id), ['a']);
  assert.throws(() => parseAnswers('no array here'), /no JSON array/);
  const j = joinReplies([{ rider: 'b1-r1', text: '[{"id":"a","answer":"x"}]' }, { rider: 'b1-r2', text: null }, { rider: 'b1-r3', text: '[oops' }]);
  assert.deepEqual(j.answers, [{ id: 'a', answer: 'x', rider: 'b1-r1' }]);
  assert.deepEqual(j.missing, ['b1-r2']);
  assert.equal(j.broken[0].rider, 'b1-r3');
});

test('taskTable puts the lowest ease first and gradePart keeps each row\'s rider', () => {
  const tasks = [{ id: 'a', persona: 'p', must: [['yes']] }, { id: 'b', persona: 'p', must: [['yes']] }];
  const g = gradePart(tasks, [{ id: 'a', answer: 'yes', ease: 7, rider: 'r1' }, { id: 'b', answer: 'no', ease: 2, rider: 'r1' }, { id: 'b', answer: 'yes', ease: 6, rider: 'r2' }]);
  assert.deepEqual(g.rows.map((r) => [r.task, r.rider, r.pass]), [['a', 'r1', true], ['b', 'r1', false], ['b', 'r2', true]]);
  assert.deepEqual(taskTable(g.rows).map((t) => [t.task, t.ease, t.pass]), [['b', 4, 1], ['a', 7, 1]]);
});

test('draftStatus follows the severity rule: one rider stays a candidate; two riders, a held-out miss or severity 4 open it', () => {
  assert.equal(draftStatus({ riders: 1, severity: 3 }), 'candidate');
  assert.equal(draftStatus({ riders: 2, severity: 3 }), 'open');
  const agreed = { riders: 1, corroborated: true, severity: 3 };
  assert.equal(draftStatus(agreed), 'candidate', 'blind corroboration alone does not confirm (ADR 0015, review 8104a0e)');
  assert.equal(draftStatus({ riders: 1, heldoutMiss: true }), 'open');
  assert.equal(draftStatus({ riders: 1, severity: 4 }), 'open');
});

test('draftFindings: an uncorroborated single expert sev3 and a single tuned miss stay candidates; ids follow the ledger', () => {
  const expertAnswers = [{ id: 'x', rider: 'b1', friction: [{ heuristic: 'H4', severity: 3, where: 'Row A', note: 'n' }] }];
  const hard = new Map([['y', { n: 3, fails: 1, low: 0, ease: 5, part: 'tuned' }]]);
  const expert = expertSev3(expertAnswers, hard);
  assert.deepEqual(expert[0].corroborated, []);
  const d = draftFindings({ expert, hard, round: 11, commit: 'abc', at: '2026-12-20', firstId: nextFindingId([{ id: 'F-9' }, { id: 'P-50' }, { id: 'F-12' }]) });
  assert.deepEqual(d.map((r) => [r.id, r.task, r.status, r.source, r.severity]), [['F-13', 'x', 'candidate', 'expert', 3], ['F-14', 'y', 'candidate', 'blind', null]]);
  assert.ok(d.every((r) => r.draft === true));
});

test('draftFindings: an expert sev3 corroborated only by a blind fail stays a candidate with the corroboration noted; low-ease passes are not riders', () => {
  const expertAnswers = [{ id: 'x', rider: 'b1', friction: [{ heuristic: 'H4', severity: 3, where: 'Row A', note: 'n' }] }];
  const hard = new Map([['x', { n: 3, fails: 1, low: 0, ease: 5, part: 'tuned' }], ['z', { n: 3, fails: 1, low: 2, ease: 4, part: 'tuned' }]]);
  const d = draftFindings({ expert: expertSev3(expertAnswers, hard), hard, round: 11, commit: 'abc', at: '2026-12-20', firstId: 1 });
  assert.deepEqual(d.map((r) => [r.task, r.status]), [['x', 'candidate'], ['z', 'candidate']]);
  assert.match(d[0].corroboration, /x: blind 1\/3 fail/);
  assert.match(d[0].evidence, /corroborated/);
});

test('heldoutKey and costFlags give the rounds.jsonl keys round-cost.mjs expects', () => {
  assert.equal(heldoutKey(['hv3-live-01']), 'heldout-v3');
  assert.equal(heldoutKey(['ho-02']), 'heldout');
  const f = costFlags({ date: '2026-12-20', commit: 'abc', round: 11, tokens: 700, parts: [{ part: 'tuned', agents: 6 }, { part: 'experts', agents: 1 }, { part: 'heldout', agents: 0, key: 'heldout-v3' }] });
  assert.deepEqual(f.map((x) => [x.round, x.part, x.tokens]), [['2026-12-20|abc|blind', 'tuned', '600'], ['2026-12-20|abc|blind|experts', 'experts', '100']]);
  assert.deepEqual(parseTokens('tuned=5,experts=2'), { tuned: 5, experts: 2 });
  assert.throws(() => parseTokens('riders=5'), /--tokens/);
  assert.deepEqual(flags(['--log', '--tokens', '9', '--partial']), { log: true, tokens: '9', partial: true });
});

test('prep on the fixture banks: renders three parts and one spawn entry per rider', () => {
  const { out, log, spawn } = fixtureRound(11);
  assert.match(log, /7 rider agents \(tuned 3, experts 1, heldout 3 \(slice\); 0 panel, 7 separate\)/);
  assert.match(log, /Estimated cost: 7 agents x ~[\d,]+ tokens each/);
  assert.deepEqual(spawn.parts.map((p) => [p.part, p.tasks.length, p.agents]), [['tuned', 2, 3], ['experts', 2, 1], ['heldout', 3, 3]]);
  assert.deepEqual(spawn.parts[2].tasks, ['hv9-set-02', 'hv9-start-01', 'hv9-start-03'], 'round 11 slice of the 6-task fixture bank');
  for (const a of spawn.agents) assert.ok(existsSync(a.batch), a.batch);
  const batch = readFileSync(spawn.agents[0].batch, 'utf8');
  assert.doesNotMatch(batch, /"must"|Yes: Show me a ride\./, 'no key in a prompt');
  assert.match(readFileSync(join(out, 'experts', 'batch-1.md'), 'utf8'), /friction/);
  const even = fixtureRound(12).spawn;
  assert.equal(even.parts[2].tasks.length, 6, 'even round: full held-out set');
  dropReplies(out);
  const r = spawnSync('node', [TOOL, 'prep', '--round', '11', '--out', out, '--bank', join(FX, 'tuned.json')]);
  assert.equal(r.status, 1);
  assert.match(r.stderr.toString(), /already holds replies/);
});

test('report on the fixture replies: banks, lowest ease first, misses, corroborated expert sev3, ideas, drafts; nothing logged', () => {
  const { out } = fixtureRound(11);
  dropReplies(out);
  const csvBefore = statSync(REPO_CSV).mtimeMs;
  const text = execFileSync('node', [TOOL, 'report', '--out', out, '--commit', 'abc1234']).toString();
  assert.match(text, /tuned: 67% \(4\/6\), ease 4\.5/);
  assert.match(text, /heldout \(slice\): 83% \(5\/6\)/);
  assert.match(text, /missing or unreadable replies: heldout\/b1-r3/);
  assert.match(text, /Dry run: nothing logged/);
  assert.equal(statSync(REPO_CSV).mtimeMs, csvBefore, 'a dry report never touches docs/ux-scores.csv');
  const md = readFileSync(join(out, 'report.md'), 'utf8');
  assert.match(md, /\| tuned \| 3 \| 6 \| Task success 67% \(4\/6, 95% CI 30-91%\)/);
  assert.ok(md.indexOf('| fx-set-01 |') < md.indexOf('| fx-start-01 |'), 'lowest ease first');
  assert.match(md, /tuned fx-set-01 \(b1-r2, owner\) ease 3 · missing ftp · said garmin: "Import it from Garmin\."/);
  assert.match(md, /sev 3 H2 .* Start: practice ride buttons · fx-start-01 · 1 expert rider\(s\) · corroborated: fx-start-01: blind 1\/3 fail/);
  assert.doesNotMatch(md, /Settings: units/, 'severity 1 friction stays out of the sev3 list');
  assert.match(md, /fx-start-01: "Say how long the practice ride takes\." \(tuned\/b1-r1\); "One practice button\." \(experts\/b1, beginner\)/);
  const all = JSON.parse(readFileSync(join(out, 'tuned', 'all.json'), 'utf8'));
  assert.equal(all.length, 6);
  const drafts = readFileSync(join(out, 'findings-draft.jsonl'), 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(drafts.map((d) => [d.task, d.status, d.source]), [['fx-start-01', 'candidate', 'expert'], ['fx-set-01', 'candidate', 'expert'], ['hv9-start-01', 'open', 'heldout']], 'one expert rider corroborated by blind riders stays a candidate (ADR 0015)');
  assert.ok(drafts[0].corroboration, 'the corroboration is noted on the draft');
});

test('report --log refuses a partial round, then logs scores, folds and cost once, into injected ledgers', () => {
  const { out } = fixtureRound(11);
  dropReplies(out);
  const dir = mkdtempSync(join(tmpdir(), 'ledgers-'));
  const io = { csv: join(dir, 'ux-scores.csv'), costFile: join(dir, 'round-cost.jsonl'), findings: join(dir, 'findings.jsonl'), fold: () => 'rounds.jsonl: +2' };
  assert.throws(() => report({ out, commit: 'abc1234', log: true }, io), /not logging a partial round \(heldout\/b1-r3\)/);
  assert.equal(existsSync(io.csv), false);
  const lines = report({ out, commit: 'abc1234', date: '2026-12-20', log: true, partial: true, tokens: '700' }, io);
  assert.ok(lines.includes('Logged 12 rows to docs/ux-scores.csv'));
  assert.ok(lines.includes('rounds.jsonl: +2'));
  const csv = readFileSync(io.csv, 'utf8').trim().split('\n');
  assert.equal(csv[0], 'date,commit,task,persona,pass,ease,method');
  assert.equal(csv.length, 13);
  assert.ok(csv.slice(1).every((l) => l.startsWith('2026-12-20,abc1234,') && l.endsWith(',blind')));
  const cost = readFileSync(io.costFile, 'utf8').trim().split('\n').map((l) => JSON.parse(l));
  assert.deepEqual(cost.map((c) => [c.round, c.part, c.agents, c.agent_tokens, !!c.slice]), [
    ['2026-12-20|abc1234|blind', 'tuned', 3, 300, false],
    ['2026-12-20|abc1234|blind|experts', 'experts', 1, 100, false],
    ['2026-12-20|abc1234|blind|heldout-v9', 'heldout', 3, 300, true],
  ]);
  assert.throws(() => report({ out, commit: 'abc1234', date: '2026-12-20', log: true, partial: true }, io), /already has 12 rows/);
  assert.throws(() => logRound({ date: '2026-12-20', commit: 'abc1234', round: 11, blind: [{ part: 'tuned', rows: [{ task: 'fx-set-01' }] }], cost: [] }, io), /not logging twice/);
});

test('hardTasks counts a fail or a low-ease pass as hard, across tuned and held-out', () => {
  const rows = [{ task: 'a', pass: true, ease: 6 }, { task: 'b', pass: true, ease: 4 }, { task: 'c', pass: false, ease: 6 }];
  const h = hardTasks([{ part: 'tuned', rows }]);
  assert.deepEqual([...h.keys()].sort(), ['b', 'c']);
  assert.equal(h.get('b').low, 1);
  assert.equal(h.get('c').fails, 1);
});

test('the details a reader acts on: lowest ease, tie-breaks, hard counts, expert rider counts, unknown heuristics, quotes, cost rounding', () => {
  const t = taskTable([
    { task: 'a', pass: true, ease: 5 }, { task: 'a', pass: false, ease: 3 },
    { task: 'b', pass: true, ease: 4 }, { task: 'b', pass: true, ease: 4 },
    { task: 'c', pass: true, ease: 4 }, { task: 'c', pass: true, ease: 4 }, { task: 'c', pass: true, ease: 7 }, { task: 'c', pass: false, ease: 1 },
  ]);
  assert.deepEqual(t.map((x) => [x.task, x.ease, x.minEase, x.hard]), [['a', 4, 3, 1], ['c', 4, 1, 3], ['b', 4, 4, 2]], 'same mean ease: lower pass rate first');
  assert.equal(taskTable([{ task: 'z', pass: true, ease: 4 }, { task: 'z', pass: true, ease: 5 }, { task: 'z', pass: true, ease: 5 }])[0].ease, 4.7, 'rounded, not floored');
  const answers = [
    { id: 'x', rider: 'b1', friction: [{ heuristic: 'not one', severity: 3, where: 'Row A' }] },
    { id: 'x', rider: 'b2', friction: [{ heuristic: 'not one', severity: 3, where: 'Row A' }] },
    { id: 'y', rider: 'b3', friction: [{ heuristic: 'H1', severity: 3, where: 'Row B' }] },
    { id: 'x', rider: 'b4', friction: [{ heuristic: 'H1', severity: 1, where: 'Row C' }] },
  ];
  const e = expertSev3(answers, new Map());
  assert.deepEqual(e.map((g) => [g.where, g.riders]), [['Row A', 2], ['Row B', 1]], 'a sev1 note on the same task is not a second rider');
  const d = draftFindings({ expert: e, hard: new Map(), round: 1, commit: 'c', at: 'd', firstId: 1 });
  assert.deepEqual(d.map((r) => [r.heuristic, r.status]), [[null, 'open'], ['H1', 'candidate']]);
  assert.equal(quote('x'.repeat(140)).length, 140);
  assert.equal(quote('x'.repeat(141)).length, 140);
  assert.ok(quote('x'.repeat(141)).endsWith('…'));
  const f = costFlags({ date: 'd', commit: 'c', round: 1, tokens: 1000, parts: [{ part: 'tuned', agents: 2 }, { part: 'heldout', agents: 1, key: 'heldout', slice: true }] });
  assert.deepEqual(f.map((x) => [x.tokens, !!x.slice]), [['667', false], ['333', true]]);
  assert.match(f[0].note, /split by agents/);
  assert.doesNotMatch(costFlags({ date: 'd', commit: 'c', round: 1, tokens: { tuned: 5 }, parts: [{ part: 'tuned', agents: 2 }] })[0].note, /split/);
});

test('the report counts open and candidate drafts and shows personas only for a mixed panel', () => {
  const graded = gradePart([{ id: 'a', persona: 'p', must: [['yes']] }], [{ id: 'a', answer: 'yes', ease: 6, rider: 'r1' }]);
  const md = reportMd(madeUp({ round: 1, commit: 'c', parts: [{ part: 'tuned', graded, missing: [], broken: [], riders: 1 }], expert: [], ideas: new Map(), drafts: [{ status: 'open' }, { status: 'candidate' }, { status: 'candidate' }] }));
  assert.match(md, /3 rows in findings-draft\.jsonl \(1 open, 2 candidate\)/);
  assert.doesNotMatch(md, /by persona/);
});

test('a held-out task one rider passed at low ease stays a candidate (only a held-out miss opens it), and replies without an id are dropped', () => {
  const d = draftFindings({ expert: [], hard: new Map([['hv1-a', { n: 3, fails: 0, low: 1, ease: 5, part: 'heldout' }], ['hv1-b', { n: 3, fails: 1, low: 0, ease: 5, part: 'heldout' }]]), round: 1, commit: 'c', at: 'd', firstId: 1 });
  assert.deepEqual(d.map((r) => r.status), ['candidate', 'open']);
  assert.deepEqual(parseAnswers('[{"answer":"no id"}, null, 3, {"id":"a"}]'), [{ id: 'a' }]);
});

test('a task nobody answered is a gap to rerun, not a miss or a finding', () => {
  const { out } = fixtureRound(11);
  dropReplies(out);
  writeFileSync(join(out, 'heldout', 'b1-r1.json'), JSON.stringify(replies['heldout/b1-r1'].filter((a) => a.id !== 'hv9-start-03')));
  writeFileSync(join(out, 'heldout', 'b1-r2.json'), JSON.stringify(replies['heldout/b1-r2'].filter((a) => a.id !== 'hv9-start-03')));
  const lines = report({ out, commit: 'abc1234' }, { findings: join(out, 'none.jsonl') });
  assert.ok(lines.some((l) => /heldout\/no answer for hv9-start-03/.test(l)));
  assert.match(lines[1], /heldout \(slice\): 75% \(3\/4\)/);
  const drafts = readFileSync(join(out, 'findings-draft.jsonl'), 'utf8');
  assert.doesNotMatch(drafts, /hv9-start-03/);
  assert.match(drafts, /"id":"F-1"/, 'ids follow the findings ledger it read (empty here)');
});

test('prep --out: outside the repo or gitignored is fine; anywhere else in the repo is refused (review 8104a0e)', () => {
  const root = '/repo';
  assert.equal(checkOut('/tmp/r11', root, () => false), '/tmp/r11');
  assert.equal(checkOut('/repo/tools/ux-eval/out/r11', root, () => true), '/repo/tools/ux-eval/out/r11');
  assert.throws(() => checkOut('/repo/docs/r11', root, () => false), /inside the repo and not gitignored/);
  assert.throws(() => checkOut('/repo', root, () => true), /inside the repo/);
  assert.equal(checkOut('/repository/x', root, () => false), '/repository/x', 'a sibling folder with a longer name is outside');
  const r = spawnSync('node', [TOOL, 'prep', '--round', '11', '--out', new URL('../../docs/round-x', import.meta.url).pathname, '--bank', join(FX, 'tuned.json')]);
  assert.notEqual(r.status, 0);
  assert.match(String(r.stderr), /not gitignored/);
});

test('prep refuses a slice of a held-out bank never run in full; --full runs it (review 8104a0e)', () => {
  const out = mkdtempSync(join(tmpdir(), 'round-'));
  const empty = join(out, 'none.jsonl');
  writeFileSync(empty, '');
  const r = spawnSync('node', [TOOL, 'prep', '--round', '11', '--out', join(out, 'r'), '--bank', join(FX, 'tuned.json'), '--heldout', join(FX, 'heldout.json'), '--rounds-file', empty]);
  assert.notEqual(r.status, 0);
  assert.match(String(r.stderr), /heldout-v9 has never run in full/);
  const ok = spawnSync('node', [TOOL, 'prep', '--round', '11', '--full', '--out', join(out, 'f'), '--bank', join(FX, 'tuned.json'), '--heldout', join(FX, 'heldout.json'), '--rounds-file', empty]);
  assert.equal(ok.status, 0, String(ok.stderr));
  const spawn = JSON.parse(readFileSync(join(out, 'f', 'spawn.json'), 'utf8'));
  assert.deepEqual(spawn.parts.map((p) => [p.part, p.bank_size]), [['tuned', JSON.parse(readFileSync(join(FX, 'tuned.json'), 'utf8')).tasks.length], ['experts', JSON.parse(readFileSync(join(FX, 'tuned.json'), 'utf8')).tasks.length], ['heldout', 6]]);
});

test('report --log tells the rounds fold each bank\'s size and whether it was a slice', () => {
  const ex = explicitBanks({ date: 'd', commit: 'c', blind: [{ part: 'tuned', rows: [{ task: 'fx-set-01' }], slice: false, bank_size: 4 }, { part: 'heldout', rows: [{ task: 'hv9-set-01' }], slice: true, bank_size: 6 }] });
  assert.deepEqual(ex, { tuned: { size: 4, slice: false, date: 'd', commit: 'c' }, 'heldout-v9': { size: 6, slice: true, date: 'd', commit: 'c' } });
  let told = null;
  const dir = mkdtempSync(join(tmpdir(), 'log-'));
  logRound({ date: 'd2', commit: 'c2', round: 1, blind: [{ part: 'heldout', rows: [{ task: 'hv9-set-01', persona: 'new', pass: true, ease: 6 }], slice: true, bank_size: 6 }], cost: [] }, { csv: join(dir, 's.csv'), costFile: join(dir, 'c.jsonl'), fold: (e) => { told = e; return 'folded'; } });
  assert.deepEqual(told, { 'heldout-v9': { size: 6, slice: true, date: 'd2', commit: 'c2' } });
});

/** A changed.mts result for the fixture banks: no tuned task changed, one held-out task did. */
const fixtureChanges = () => ({
  from: 'abc1234', to: 'def5678', unseen: ['entry.css'],
  banks: [
    { bank: join(FX, 'tuned.json'), changed: [], unchanged: ['fx-set-01', 'fx-start-01'], total: 2 },
    { bank: join(FX, 'heldout.json'), changed: ['hv9-start-01'], unchanged: ['hv9-set-01', 'hv9-set-02', 'hv9-set-03', 'hv9-start-02', 'hv9-start-03'], total: 6 },
  ],
});

test('narrow: tuned and held-out ride changed tasks plus 3 fixed unchanged ones; the slice goes; experts stay', () => {
  const parts = plan({ round: 11, tuned: join(FX, 'tuned.json'), heldout: join(FX, 'heldout.json') });
  const n = narrow(parts, fixtureChanges(), 11);
  const h = n.find((p) => p.part === 'heldout');
  assert.equal(h.args.includes('--slice'), false, 'the slice is replaced');
  assert.equal(h.args.includes('--round'), false);
  const ids = h.args[h.args.indexOf('--ids') + 1].split(',');
  assert.equal(ids[0], 'hv9-start-01', 'the changed task first');
  assert.equal(ids.length, 4);
  assert.deepEqual(h.selection, { since: 'abc1234', changed: 1, sample: ids.slice(1), skipped: 2 });
  assert.equal(h.slice, true, 'a narrowed part is a drift check, never a full run');
  assert.deepEqual(narrow(parts, fixtureChanges(), 11), n, 'deterministic by round');
  const t = n.find((p) => p.part === 'tuned');
  assert.equal(t.slice, false, 'a bank this small is ridden whole');
  assert.deepEqual(n.find((p) => p.part === 'experts'), parts.find((p) => p.part === 'experts'));
  assert.throws(() => narrow(parts, { ...fixtureChanges(), banks: [] }, 11), /no screen diff/);
  assert.equal(selectionText(h.selection), 'changed 1, sample 3, skipped 2 since abc1234');
});

test('prep --changed-since: spawn.json records changed, sample and skipped; the cost note carries them', () => {
  const out = mkdtempSync(join(tmpdir(), 'round-changed-'));
  const ledger = join(out, 'rounds.jsonl');
  writeFileSync(ledger, `${JSON.stringify({ round: 'd|c|blind|heldout-v9', bank: 'heldout-v9', bank_size: 6, slice: false })}\n`);
  let asked = null;
  const { spawn } = prep({ round: 11, out, bank: join(FX, 'tuned.json'), heldout: join(FX, 'heldout.json'), 'rounds-file': ledger, 'changed-since': 'abc1234' }, { changes: (o) => { asked = o; return fixtureChanges(); } });
  assert.equal(asked.from, 'abc1234');
  assert.deepEqual(asked.banks, [join(FX, 'tuned.json'), join(FX, 'heldout.json')]);
  assert.deepEqual(spawn.changed_since, { from: 'abc1234', to: 'def5678', unseen: ['entry.css'] });
  const h = spawn.parts.find((p) => p.part === 'heldout');
  assert.equal(h.tasks.length, 4);
  assert.ok(h.tasks.includes('hv9-start-01'));
  assert.deepEqual([h.selection.changed, h.selection.sample.length, h.selection.skipped, h.slice], [1, 3, 2, true]);
  assert.equal(spawn.parts.find((p) => p.part === 'experts').selection, undefined);
  const note = costFlags({ date: 'd', commit: 'c', round: 11, tokens: 600, parts: [{ part: 'heldout', agents: 3, key: 'heldout-v9', slice: true, selection: h.selection }] })[0].note;
  assert.match(note, /changed-since abc1234: changed 1, sample 3, skipped 2/);
});

test('--changed-since leaves a full held-out round full (review of 167ad5e)', async () => {
  const { narrow } = await import('../../tools/ux-eval/round.mts');
  const parts = [{ part: 'heldout', bank: 'h.json', args: ['--bank', 'h.json'], riders: 3, slice: false }, { part: 'heldout', bank: 'h.json', args: ['--slice', '5', '--round', '11'], riders: 3, slice: true }];
  const changes = { from: 'aaaaaaa', banks: [{ bank: 'h.json', changed: ['hv3-a'], unchanged: ['hv3-b', 'hv3-c', 'hv3-d', 'hv3-e'], total: 5 }] };
  const [full, sliced] = narrow(parts, changes, 12);
  assert.equal(full, parts[0], 'full round untouched');
  assert.ok(sliced.args.includes('--ids'));
});
