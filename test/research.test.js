/**
 * UX research layer: small-sample stats (tools/ux-eval/stats.mjs), the
 * standard SEQ wording in rider prompts, the finding trace and reviewer
 * yield (tools/loop/research.mjs), and the expert-lens router
 * (tools/loop/reviewers.mjs). ADR 0017, docs/ux-research-audit.md.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { adjustedWald, successEstimate, meanCi, pct } from '../tools/ux-eval/stats.mjs';
import { SEQ_STEM, SEQ_ENDS } from '../tools/ux-eval/seq.mjs';
import { promptFor, batchHead, BATCH_HEAD, BATCH_HEAD_LEGACY } from '../tools/ux-eval/render.mjs';
import { scoreRound, headline } from '../tools/ux-eval/score.mjs';
import { roundsFromCsv } from '../tools/metrics/rounds.mjs';
import { trace, reviewerStats, secondReads, statusRow, text as researchText } from '../tools/loop/research.mjs';
import { callsFor, route, section, reviewRow, loadLenses, text as routeText } from '../tools/loop/reviewers.mjs';
import { board } from '../tools/loop/loops.mjs';

const close = (a, b, eps = 0.001) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('adjusted Wald adds z²/2 successes and z² trials (Lewis and Sauro 2006)', () => {
  // 9 of 10 by hand: p_adj = 10.9208 / 13.8416 = 0.78898; half = 1.96 * sqrt(p(1-p)/13.8416) = 0.21496
  const a = adjustedWald(9, 10);
  close(a.lo, 0.5740);
  assert.equal(a.hi, 1, 'clamped at 1');
  // 26 of 30: p_adj = 27.9208 / 33.8416 = 0.82504; half = 1.96 * sqrt(.82504 * .17496 / 33.8416) = 0.12808
  const b = adjustedWald(26, 30);
  close(b.lo, 0.6970);
  close(b.hi, 0.9531);
  assert.equal(adjustedWald(0, 5).lo, 0);
  assert.ok(adjustedWald(5, 5).lo < 1, 'all passed is still uncertain');
  assert.equal(adjustedWald(0, 0), null);
  assert.equal(pct(b), '70-95%');
});

test('point estimate follows the observed rate: Laplace high, plain middle, Wilson low', () => {
  assert.deepEqual(successEstimate(10, 10), { value: 11 / 12, method: 'laplace' });
  assert.deepEqual(successEstimate(9, 10), { value: 10 / 12, method: 'laplace' }, '0.9 is the edge, Laplace side');
  assert.equal(successEstimate(8, 10).method, 'mle');
  assert.equal(successEstimate(5, 10).method, 'wilson', '0.5 is the edge, Wilson side');
  assert.equal(successEstimate(6, 10).method, 'mle');
});

test('mean ease interval uses t for small samples', () => {
  const c = meanCi([5, 6, 7]); // mean 6, sd 1, t(2) 4.303: half 2.484
  close(c.mean, 6);
  close(c.lo, 6 - 4.303 / Math.sqrt(3));
  assert.equal(meanCi([6]), null);
});

test('rider prompts carry the standard SEQ by default; --seq legacy keeps old rounds reproducible', () => {
  assert.equal(SEQ_STEM, 'How easy or difficult was it to complete this task?');
  assert.match(SEQ_ENDS, /1 \(very difficult\) to 7 \(very easy\)/);
  const bank = JSON.parse(readFileSync(new URL('./ux/tasks.json', import.meta.url), 'utf8'));
  const t = bank.tasks[0];
  assert.ok(promptFor(t, bank.personas).includes(SEQ_STEM));
  assert.doesNotMatch(promptFor(t, bank.personas), /easy it was to find/);
  assert.match(promptFor(t, bank.personas, { seq: 'legacy' }), /how easy it was to find the answer, 1 \(very hard\) to 7 \(very easy\)/);
  assert.ok(BATCH_HEAD.includes(SEQ_STEM));
  assert.equal(batchHead({ seq: 'legacy' }), BATCH_HEAD_LEGACY);
  assert.match(batchHead({ riders: true, seq: 'legacy' }), /easy the answer was to find/);
  assert.ok(batchHead({ mode: 'expert' }).includes(SEQ_STEM));
});

test('a round reports task success with its 95% interval', () => {
  const tasks = [{ id: 't', must: [['yes']] }];
  const r = scoreRound(tasks, [...Array(10)].map((_, i) => ({ id: 't', answer: i < 9 ? 'yes' : 'no', ease: 6 })));
  assert.match(headline(r), /Task success 90% \(9\/10, 95% CI 57-100%\), ease 6 \/ 7/);
  const rounds = roundsFromCsv('date,commit,task,persona,pass,ease,method\nd,c,a,new,1,6,blind\nd,c,b,new,0,4,blind\n', { scaleOf: () => 'seq' });
  assert.equal(rounds[0].pass_ci95.length, 2);
  assert.ok(rounds[0].pass_ci95[0] < 0.5 && rounds[0].pass_ci95[1] > 0.5);
  assert.equal(rounds[0].scale, 'seq');
  assert.equal(roundsFromCsv('date,commit,task,persona,pass,ease,method\nd,c,a,new,1,,screen\n', { scaleOf: () => 'seq' })[0].scale, undefined, 'no ease asked, no scale');
});

const F = (o) => ({ at: '2026-12-19', where: 'x', stream: 'W2', source: 'blind', ...o });

test('trace: a fix awaits a re-test until a verified row closes it', () => {
  const rows = [
    F({ id: 'F-1', task: 'live-01', severity: 3, status: 'open' }),
    F({ id: 'F-1', status: 'fixed', sha: 'a' }),
    F({ id: 'F-2', task: 'ho-03', severity: 2, status: 'fixed' }),
    F({ id: 'F-3', task: null, severity: 2, status: 'fixed' }),
    F({ id: 'F-4', task: 'sum-01', severity: 2, status: 'verified' }),
    F({ id: 'F-5', task: 'sum-02', severity: 2, status: 'fixed' }),
    F({ id: 'F-5', status: 'open' }),
    { id: 'P-1', kind: 'opportunity', status: 'open', where: 'y' },
  ];
  const t = trace(rows);
  assert.equal(t.found, 5);
  assert.equal(t.fixed, 3);
  assert.equal(t.verified, 1);
  assert.equal(t.reopened, 1, 'a fix that did not hold');
  assert.equal(t.closure, 1 / 4);
  assert.deepEqual(t.retest.tuned, ['live-01']);
  assert.deepEqual(t.retest.heldout, ['ho-03']);
  assert.deepEqual(t.noTask, ['F-3']);
  assert.equal(trace([]).closure, null);
  assert.match(researchText(t, []), /re-test next round: node tools\/ux-eval\/render\.mjs --ids live-01/);
  const v = statusRow(rows, 'verified', { id: 'F-2', by: 'round 9: 3 of 3' });
  assert.equal(v.status, 'verified');
  assert.throws(() => statusRow(rows, 'verified', { id: 'F-4', by: 'r' }), /only a fixed finding/);
  assert.throws(() => statusRow(rows, 'verified', { id: 'F-2' }), /--by/);
  assert.equal(trace([...rows, v]).verified, 2);
});

test('reviewer yield: real when later fixed or confirmed, noise when dropped', () => {
  const findings = [
    F({ id: 'F-10', reviewer: 'architect', source: 'review', severity: 2, status: 'open' }),
    F({ id: 'F-10', status: 'fixed' }),
    F({ id: 'F-11', reviewer: 'architect', source: 'review', severity: 2, status: 'wontfix' }),
    F({ id: 'F-12', reviewer: 'security-privacy', source: 'review', severity: 3, status: 'candidate' }),
    F({ id: 'F-13', reviewer: 'security-privacy', source: 'review', severity: 3, status: 'open', confirmed_by: 'second reviewer' }),
  ];
  const reviews = [{ lens: 'architect', verdict: 'changes', raised: ['F-10', 'F-11'] }, { lens: 'architect', verdict: 'pass', raised: [] }, { lens: 'systems', verdict: 'pass', raised: [] }];
  const s = reviewerStats(findings, reviews);
  const arch = s.find((x) => x.lens === 'architect');
  assert.deepEqual([arch.reviews, arch.raised, arch.real, arch.noise, arch.passes], [2, 2, 1, 1, 1]);
  assert.equal(arch.precision, 0.5);
  assert.equal(arch.yield, 1);
  const sec = s.find((x) => x.lens === 'security-privacy');
  assert.deepEqual([sec.real, sec.pending], [1, 1]);
  assert.equal(s.find((x) => x.lens === 'systems').yield, 0, 'a lens that never finds anything shows it');
});

const registry = loadLenses();

test('every lens has a checklist, triggers that compile, and a name', () => {
  const md = readFileSync(new URL('../.claude/skills/review/lenses.md', import.meta.url), 'utf8');
  const ids = registry.lenses.map((l) => l.id);
  assert.equal(new Set(ids).size, ids.length, 'ids unique');
  for (const l of registry.lenses) {
    assert.ok(l.name && l.why, l.id);
    for (const re of [...l.paths, ...(l.content || []), ...l.independent]) new RegExp(re);
    const sec = section(md, l.id);
    assert.ok(sec.split('\n').filter((x) => x.startsWith('- ')).length >= 4, `${l.id}: a checklist of 4+ items`);
  }
  for (const want of ['ux-research', 'architect', 'systems', 'data', 'product', 'information-architecture', 'accessibility', 'security-privacy', 'performance', 'dual-audience'])
    assert.ok(ids.includes(want), want);
  assert.match(section(md, 'dual-audience'), /Structured data behind every view/);
});

test('router: files and added lines pull in the right lenses', () => {
  const ids = (files, added = []) => route(files, added, registry).map((r) => r.id);
  assert.deepEqual(ids(['docs/adr/0099-x.md']).sort(), ['architect', 'dual-audience']);
  assert.ok(ids(['.github/workflows/deploy.yml']).includes('systems'));
  assert.ok(ids(['.github/workflows/deploy.yml']).includes('security-privacy'));
  assert.ok(ids(['src/ride-state.js']).includes('data'));
  assert.ok(ids(['focus.css']).includes('accessibility'));
  assert.ok(ids(['metrics/bar.json']).includes('product'));
  assert.ok(ids(['test/ux/tasks.json']).includes('ux-research'));
  assert.ok(ids(['src/plan.js'], ['const k = apiKey; // api_key']).includes('security-privacy'), 'content trigger');
  assert.deepEqual(ids(['LESSONS.md']), [], 'a lessons entry needs no expert');
  assert.ok(ids(['src/plan.js', 'tools/replay/run.mjs', '.github/workflows/x.yml']).includes('architect'), 'spans three code areas');
  assert.ok(!ids(['src/focus.js', 'views.css', 'test/acceptance/w2.test.js']).includes('architect'), 'a screen change with its test is not cross-cutting (F-52)');
  assert.deepEqual(ids(['metrics/findings.jsonl']), ['security-privacy'], 'a spark or finding row: public text, nothing else (F-53)');
  assert.ok(ids(['test/acceptance/w2.test.js']).includes('ux-research'), 'answer keys in acceptance tests are measurement (F-54)');
  const edit = route(['strength.html'], [], registry).find((r) => r.id === 'architect');
  assert.equal(edit, undefined, 'editing a page is routine (F-51)');
  assert.ok(!ids(['strength.html']).includes('product'));
  const added = route(['fuel.html'], [], registry, ['fuel.html']);
  assert.deepEqual(added.find((r) => r.id === 'architect').independent, ['fuel.html'], 'a new page is structural');
  assert.ok(added.some((r) => r.id === 'product'), 'a new page is a product surface');
  const ux = route(['test/ux/tasks.json', 'tools/ux-eval/friction.mjs'], [], registry).find((r) => r.id === 'ux-research');
  assert.deepEqual(ux.independent, ['test/ux/tasks.json'], 'only the bank change needs a fresh reviewer');
  assert.match(routeText([]), /none needed/);
});

test('Q: Who reviews my change? Someone who did not build it, one reader for every lens, only where the files call for it', () => {
  const need = (files, added = [], created = []) => route(files, added, registry, created);
  const said = (...a) => routeText(need(...a));
  const wf = said(['.github/workflows/deploy.yml', 'src/focus.js']);
  assert.match(wf, /^One fresh reader needed/);
  for (const id of ['systems', 'security-privacy', 'accessibility']) assert.match(wf, new RegExp(`- ${id}\\b`), `${id}: the reader takes every lens that fired, not only the one that called for them`);
  assert.match(wf, /called for by \.github\/workflows\/deploy\.yml/);
  const css = said(['focus.css']);
  assert.match(css, /^No fresh reader needed by rule/);
  assert.match(css, /accessibility/, 'the checklist is still there for whoever wants it');
  assert.doesNotMatch(wf + css, /walk it yourself/i, '6 of 199 self-walks asked for a change (ADR 0017)');
});

test('router: a reader is called for where a fault costs most, and an old record touched up calls nobody', () => {
  const called = (files, created = []) => route(files, [], registry, created).filter((r) => r.independent.length).map((r) => r.id);
  for (const f of ['.github/workflows/deploy.yml', 'tools/ci/push.mjs', 'tools/rollback.sh', 'sw.js']) assert.ok(called([f]).includes('systems'), f);
  for (const f of ['src/home/sync.js', 'home/server.js', 'src/feedback.js', 'src/link.js', 'src/icu.js', 'src/talk-report-ui.js', 'src/strength/buddy-report.js']) assert.ok(called([f]).includes('security-privacy'), f);
  for (const f of ['src/saved.js', 'src/history.js', 'src/ride-state.js', 'src/ride-log.js', 'src/strength/store.js', 'src/strength/body-log.js']) assert.ok(called([f]).includes('data'), f);
  assert.deepEqual(called(['docs/adr/0099-x.md'], ['docs/adr/0099-x.md']), [], 'a new record: the files it decides about do the calling');
  assert.deepEqual(called(['docs/adr/0008-static-site-no-build.md']), [], 'a record brought up to date');
  const turned = route(['docs/adr/0008-static-site-no-build.md'], ['- Status: superseded by 0099'], registry);
  assert.deepEqual(callsFor(turned), ['a decision reversed'], 'a decision reversed or changed in place says so in its status');
  assert.ok(called(['tools/loop/reviewers.mjs']).includes('architect') && called(['.claude/skills/review/lenses.json']).includes('architect'), 'who reviews is itself reviewed');
  assert.deepEqual(called(['src/focus.js', 'focus.css', 'metrics/findings.jsonl', 'src/share-card-draw.js', 'src/link-sim.js']), []);
});

test('the review line counts changes sent back, not lenses: one reader logs every lens, clean ones too', () => {
  const s = secondReads([{ lens: 'a', sha: '1', independent: true, verdict: 'changes' }, { lens: 'b', sha: '1', independent: true, verdict: 'pass' }, { lens: 'c', sha: '1', independent: true, verdict: 'pass' }, { lens: 'a', sha: '2', independent: true, verdict: 'pass' }, { lens: 'a', sha: '3', independent: false, verdict: 'pass' }, { verdict: 'changes', independent: true }]);
  assert.deepEqual(s, { fresh: { n: 2, changes: 1 }, self: { n: 1, changes: 0 }, recent: { n: 2, changes: 1 } });
  assert.match(researchText(trace([]), reviewerStats([], [{ lens: 'a', verdict: 'pass' }]), s), /changes sent back: 1 of 2 by a fresh reader \(last 2: 1\), 0 of 1 by their own builder/);
  const long = [...Array(9).keys()].map((i) => ({ lens: 'a', sha: `old${i}`, independent: true, verdict: 'changes' })).concat([...Array(20).keys()].map((i) => ({ lens: 'a', sha: `new${i}`, independent: true, verdict: 'pass' })));
  assert.deepEqual(secondReads(long).recent, { n: 20, changes: 0 }, 'twenty clean reads show, whatever came before');
  assert.match(researchText(trace([]), reviewerStats([], long), secondReads(long)), /last 20: 0; under a third, so narrow/);
  assert.equal(secondReads([{ lens: 'a', sha: 'abc1234', independent: true, verdict: 'pass' }, { lens: 'b', sha: 'abc1234def', independent: true, verdict: 'pass' }]).fresh.n, 1, 'a short and a long sha are one read');
});

test('router: the four quiet lenses fire only on their own files (Dec 20 audit)', () => {
  const ids = (files, added = []) => route(files, added, registry).map((r) => r.id);
  const quiet = ['dual-audience', 'performance', 'systems', 'product'];
  const none = (files, added, why) => assert.deepEqual(ids(files, added).filter((id) => quiet.includes(id)), [], why);
  none(['tools/loop/spark.mjs', 'docs/loop.md', 'docs/ideas.md', 'CLAUDE.md'], [], 'kit and docs edits');
  none(['index.html', 'src/spotlight.js', 'tools/ux-eval/screens.mjs'], ['setInterval(tick, 1000)'], 'a copy change on the page');
  none(['tools/metrics/round-cost.mjs', 'tools/deploy-shots/shots.mjs', 'src/link-ui.js'], [], 'tools and devices outside the deploy path');
  assert.ok(ids(['src/coach.js']).includes('performance'), 'ride hot path');
  assert.ok(ids(['sw.js']).includes('performance') && ids(['sw.js']).includes('systems'), 'service worker');
  assert.ok(ids(['tools/ci/push.mjs']).includes('systems'), 'push gate');
  assert.ok(ids(['docs/vision.md']).includes('product'), 'vision');
  assert.ok(ids(['tools/info.mjs']).includes('dual-audience'), 'CLI card agents read first');
  assert.ok(ids(['metrics/README.md']).includes('dual-audience'), 'ledger schemas');
});

test('a review row names a known lens and a verdict', () => {
  const r = reviewRow({ log: 'architect', verdict: 'changes', raised: 'F-60, F-61', sha: 'abc1234' }, registry);
  assert.deepEqual(r.raised, ['F-60', 'F-61']);
  assert.equal(r.independent, false);
  assert.throws(() => reviewRow({ log: 'nobody', verdict: 'pass' }, registry), /unknown lens/);
  assert.throws(() => reviewRow({ log: 'architect', verdict: 'maybe' }, registry), /verdict/);
});

test('UX research has a loop on the board, moved by the trace', () => {
  const reg = JSON.parse(readFileSync(new URL('../metrics/loops.json', import.meta.url), 'utf8'));
  const row = board(reg, { 'research.closed': 0.1, prev: {} }, []).find((r) => r.id === 'research');
  assert.equal(row.measure, 'research.closed');
  assert.equal(row.value, 0.1);
  assert.equal(row.status, 'running');
});

test("router: an untracked new file's content reaches the lenses, not only its path (F-50)", async () => {
  const { diffOf } = await import('../tools/loop/reviewers.mjs');
  const { writeFileSync, rmSync } = await import('node:fs');
  const name = `untracked-f50-${process.pid}.txt`;
  const path = new URL(`../${name}`, import.meta.url);
  writeFileSync(path, 'const k = apiKey; // api_key\n');
  try {
    const d = diffOf();
    assert.ok(d.files.includes(name) && d.created.includes(name), 'the new file is listed as created');
    assert.ok(d.added.includes('const k = apiKey; // api_key'), 'its whole text counts as added lines');
  } finally {
    rmSync(path, { force: true });
  }
});

test('router: a new top-level folder calls a reader, an old one does not', async () => {
  const { newFolders } = await import('../tools/loop/reviewers.mjs');
  assert.deepEqual(newFolders(['zz-new/a.js', 'zz-new/b.js', 'src/zz.js', 'zz.md'], 'HEAD'), ['zz-new/']);
  assert.deepEqual(callsFor(route(['zz-new/a.js'], [], registry, ['zz-new/a.js', 'zz-new/'])), ['zz-new/']);
});

test('router: where his words and keys go calls a reader, and a new page says it gets a second one', () => {
  for (const f of ['src/note-filing.js', 'src/talk-log.js', 'src/key-kind.js', 'tools/feedback/gate.mjs', 'tools/rollback.sh']) assert.deepEqual(callsFor(route([f], [], registry)), [f]);
  assert.match(routeText(route(['fuel.html'], [], registry, ['fuel.html'])), /second reader who sees only its pictures/);
  assert.doesNotMatch(routeText(route(['sw.js'], [], registry)), /second reader/);
});

test('router: every file in src that sends a key or a sign-in along calls a reader', () => {
  const src = new URL('../src/', import.meta.url);
  const sends = readdirSync(src, { recursive: true }).map(String).filter((f) => f.endsWith('.js') && /authorization|x-api-key/i.test(readFileSync(new URL(f, src), 'utf8')));
  assert.ok(sends.length >= 5);
  for (const f of [...sends.map((f) => `src/${f}`), 'src/strength/open-lift.js', 'src/strength/watch-save.js', 'src/strength/buddy-claude.js']) assert.deepEqual(callsFor(route([f], [], registry)), [f]);
});

test('router: a decision reversed calls a reader in our records\' own words, a plain or template Status does not', () => {
  const calls = (line) => callsFor(route(['docs/adr/0001-x.md'], [line], registry)).length;
  for (const s of ['superseded by 0055', 'Superseded by 0099', 'accepted; Bars removed by 0068', 'accepted; its look is replaced by 0063', 'accepted; who reviews changed Dec 25']) assert.equal(calls(`- Status: ${s}`), 1, s);
  for (const s of ['accepted', 'proposed | accepted | superseded by NNNN', 'accepted; unchanged since']) assert.equal(calls(`- Status: ${s}`), 0, s);
});
