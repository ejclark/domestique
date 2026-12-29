/**
 * UX research layer: small-sample stats (tools/ux-eval/stats.mjs), the
 * standard SEQ wording in rider prompts, and the expert-lens router
 * (tools/loop/reviewers.mjs). ADR 0017, docs/ux-research-audit.md.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { adjustedWald, successEstimate, meanCi, pct } from '../tools/ux-eval/stats.mjs';
import { SEQ_STEM, SEQ_ENDS } from '../tools/ux-eval/seq.mjs';
import { promptFor, batchHead, BATCH_HEAD, BATCH_HEAD_LEGACY } from '../tools/ux-eval/render.mjs';
import { scoreRound, headline } from '../tools/ux-eval/score.mjs';
import { roundsFromCsv } from '../tools/metrics/rounds.mjs';
import { route, section, loadLenses, text as routeText } from '../tools/loop/reviewers.mjs';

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
  assert.match(routeText(route(['docs/adr/0099-x.md'], [], registry)), /architect \(independent: docs\/adr\/0099-x\.md\)/);
  assert.match(routeText([]), /none needed/);
});

test('router: the four quiet lenses fire only on their own files (Dec 20 audit)', () => {
  const ids = (files, added = []) => route(files, added, registry).map((r) => r.id);
  const quiet = ['dual-audience', 'performance', 'systems', 'product'];
  const none = (files, added, why) => assert.deepEqual(ids(files, added).filter((id) => quiet.includes(id)), [], why);
  none(['tools/loop/doors.mjs', 'docs/evals.md', 'docs/ideas.md', 'CLAUDE.md'], [], 'kit and docs edits');
  none(['index.html', 'src/spotlight.js', 'tools/ux-eval/screens.mjs'], ['setInterval(tick, 1000)'], 'a copy change on the page');
  none(['tools/metrics/round-cost.mjs', 'tools/deploy-shots/shots.mjs', 'src/link-ui.js'], [], 'tools and devices outside the deploy path');
  assert.ok(ids(['src/coach.js']).includes('performance'), 'ride hot path');
  assert.ok(ids(['sw.js']).includes('performance') && ids(['sw.js']).includes('systems'), 'service worker');
  assert.ok(ids(['tools/ci/push.mjs']).includes('systems'), 'push gate');
  assert.ok(ids(['docs/vision.md']).includes('product'), 'vision');
  assert.ok(ids(['tools/info.mjs']).includes('dual-audience'), 'CLI card agents read first');
  assert.ok(ids(['metrics/README.md']).includes('dual-audience'), 'ledger schemas');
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
