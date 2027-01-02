/**
 * Why things go away (src/close-reasons.ts): the vocabulary holds, the log
 * keeps the last 200 with no text, and every wired close path records the
 * reason the rider used, driven through the fake DOM (tools/evals/fake-dom.mts)
 * without changing what the rider sees or hears.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REASONS, MAX, KEY, isReason, makeLog, summarize, tracker, closes } from '../src/close-reasons.ts';
import { diagnostics } from '../src/diag.ts';
import { simPeer } from '../src/link-sim.ts';
import { mountAdjust, mountLink, mountFeedback, withPage, voicePaths, closeCases } from '../tools/evals/closes.mts';
import { tapBeside } from '../tools/evals/fake-dom.mts';
import { runCase } from '../tools/evals/core.mts';
import { SUITES } from '../tools/evals/run.mts';
import { madeUp } from '../tools/types/made-up.mts';

const memStore = (o = {}) => ({ data: o, getItem: (k) => (k in o ? o[k] : null), setItem: (k, v) => (o[k] = v) });

test('every reason says in one line what it means', () => {
  for (const [k, v] of Object.entries(REASONS)) {
    assert.match(k, /^[a-z][a-z-]*$/, k);
    assert.ok(typeof v === 'string' && v.length > 10 && !v.includes('\n'), k);
  }
  for (const k of ['escape', 'back', 'swipe', 'backdrop', 'close-button', 'voice', 'programmatic', 'replaced', 'finished', 'stale', 'skipped', 'timeout', 'error', 'cleared', 'completed']) assert.ok(isReason(k), k);
  assert.ok(Object.isFrozen(REASONS));
});

test('record refuses a word outside the vocabulary, so callers cannot drift', () => {
  const log = makeLog({ now: () => 5 });
  assert.throws(() => log.record('adjust', 'swiped'), RangeError);
  assert.throws(() => log.record('adjust', 'toString'), RangeError); // not an inherited key either
  assert.throws(() => log.record('', 'escape'), TypeError);
  assert.deepEqual(log.recent(), []);
});

test('a record is what, reason, when and how long open; nothing else', () => {
  const log = makeLog({ now: () => 10_000 });
  assert.deepEqual(log.record('adjust', 'backdrop', 7_499.4), { what: 'adjust', reason: 'backdrop', at: 10_000, ms: 2_501 }); // 2500.6 ms rounds up
  assert.equal(log.record('adjust', 'backdrop', 0, 10_000.6).at, 10_001); // whole ms, rounded
  assert.deepEqual(log.record('feedback', 'escape'), { what: 'feedback', reason: 'escape', at: 10_000, ms: 0 }); // no open time: 0
  assert.equal(log.record('x', 'escape', 20_000).ms, 0); // a clock that went back never gives a negative
  assert.deepEqual(Object.keys(log.recent()[0]), ['what', 'reason', 'at', 'ms']);
});

test('the log keeps the last 200, saves them, and reads them back', () => {
  const store = memStore();
  const log = makeLog({ storage: store, now: () => 1 });
  for (let i = 0; i < MAX + 5; i++) log.record(`s${i}`, 'programmatic');
  assert.equal(MAX, 200);
  assert.equal(log.recent().length, MAX);
  assert.equal(log.recent()[0].what, 's5');
  assert.equal(JSON.parse(store.data[KEY]).length, MAX);
  const again = makeLog({ storage: store });
  assert.equal(again.recent().length, MAX);
  assert.equal(again.recent().at(-1).what, `s${MAX + 4}`);
  again.clear();
  assert.equal(JSON.parse(store.data[KEY]).length, 0);
});

test('saved rows with an unknown reason, bad JSON or a full storage never break the page', () => {
  const store = memStore({ [KEY]: JSON.stringify([{ what: 'a', reason: 'escape', at: 1, ms: 0 }, { what: 'b', reason: 'zapped' }, null]) });
  assert.deepEqual(makeLog({ storage: store }).recent().map((r) => r.what), ['a']);
  assert.deepEqual(makeLog({ storage: memStore({ [KEY]: '{oops' }) }).recent(), []);
  const full = { getItem: () => null, setItem: () => { throw new Error('QuotaExceededError'); } };
  const log = makeLog({ storage: full, now: () => 1 });
  log.record('a', 'escape');
  assert.equal(log.recent().length, 1); // memory still has it
});

test('summary counts by surface and reason', () => {
  const log = makeLog({ now: () => 1 });
  log.record('adjust', 'backdrop');
  log.record('adjust', 'backdrop');
  log.record('adjust', 'close-button');
  log.record('voice.p1', 'skipped');
  assert.deepEqual(log.summary(), { adjust: { backdrop: 2, 'close-button': 1 }, 'voice.p1': { skipped: 1 } });
  assert.deepEqual(summarize([]), {});
});

test('a tracker records once, only while open, and never throws into a close path', () => {
  let t = 100;
  const log = makeLog({ now: () => t });
  const tr = tracker('adjust', { log, now: () => t });
  assert.equal(tr.close('backdrop'), null); // never opened: nothing
  assert.equal(tr.isOpen, false);
  tr.open();
  assert.equal(tr.isOpen, true);
  t = 400;
  assert.deepEqual(tr.close('backdrop'), { what: 'adjust', reason: 'backdrop', at: 400, ms: 300 });
  assert.equal(tr.close('backdrop'), null); // a second close of the same opening: nothing
  tr.open();
  assert.equal(tr.close('not-a-reason'), null); // swallowed; the log shows nothing, which tests read
  assert.equal(log.recent().length, 1);
});

test('Adjust sheet: Done, a tap beside it and Escape each shut it and record why', () => {
  const a = mountAdjust(), { sheet, done } = a.els;
  assert.equal(sheet.open, false);
  for (const [ms, shut] of [[1500, () => done.click()], [250, () => tapBeside(sheet)], [40, () => sheet.pressEscape()]] as const) {
    a.open();
    assert.equal(sheet.open, true);
    a.clock.tick(ms);
    shut();
    assert.ok(a.isClosed());
  }
  assert.deepEqual(a.log.recent().map(({ what, reason, ms }) => [what, reason, ms]), [['adjust', 'close-button', 1500], ['adjust', 'backdrop', 250], ['adjust', 'escape', 40]]);
});

test('group ride sheet: Close, Escape and a finished link each record their reason', async (t) => {
  const l = await mountLink();
  await withPage(l.doc, () => {
    l.open();
    assert.equal(l.sheet.open, true);
    l.closeBtn.click();
    l.open();
    l.sheet.pressEscape();
    t.mock.timers.enable({ apis: ['setTimeout'] });
    l.open();
    simPeer.onState('open'); // linked: the sheet says so, then closes itself
    assert.equal(l.sheet.open, true);
    t.mock.timers.tick(1500);
    assert.equal(l.sheet.open, false);
  });
  assert.deepEqual(closes().recent().filter((r) => r.what === 'link-sheet').map((r) => r.reason), ['close-button', 'escape', 'completed']);
});

test('quick feedback sheet: Done, Back to the summary and Escape each record their reason', async () => {
  const f = await mountFeedback();
  await withPage(f.doc, () => {
    f.open();
    f.done.click();
    f.open();
    f.form.dispatchEvent({ type: 'submit', submitter: { value: 'back' } });
    f.dialog.close(); // method="dialog" closes it
    f.open();
    f.dialog.pressEscape();
    f.open();
    let saved = false;
    f.form.dispatchEvent({ type: 'submit', submitter: { value: 'save' }, preventDefault: () => (saved = true) });
    assert.ok(saved && f.dialog.open); // saving keeps the sheet open, nothing recorded
  });
  assert.deepEqual(closes().recent().filter((r) => r.what === 'feedback').map((r) => r.reason), ['close-button', 'close-button', 'escape']);
});

test('voice: each way a line leaves records its reason, and never its words', () => {
  for (const p of voicePaths()) {
    assert.deepEqual(p.gone.map((g) => `${g.what}:${g.reason}`), p.expect, p.label);
  }
  const all = JSON.stringify(voicePaths());
  assert.doesNotMatch(all.replace(/"label":"[^"]*"/g, ''), /Voice check/);
});

test('Copy diagnostics carries the close summary and the last records, and null without a log', () => {
  const store = { getItem: () => null };
  const base = { nav: { userAgent: 'x' }, win: {}, storage: store, version: 'v', log: [], now: 0 };
  assert.equal(diagnostics(madeUp(base)).closes, null);
  const log = makeLog({ now: () => 9 });
  for (let i = 0; i < 25; i++) log.record('adjust', i % 2 ? 'backdrop' : 'close-button', 4);
  const blob = diagnostics(madeUp({ ...base, closes: log }));
  assert.deepEqual(blob.closes.summary, { adjust: { 'close-button': 13, backdrop: 12 } });
  assert.equal(blob.closes.last.length, 20);
  assert.deepEqual(blob.closes.last[0], { what: 'adjust', reason: 'backdrop', at: 9, ms: 5 });
});

test('the close evals: every way out of every sheet is a regression case at 100%', async () => {
  assert.ok(SUITES.closes);
  const results = (await closeCases()).map(runCase);
  const by = Object.fromEntries(results.map((r) => [r.id, r]));
  for (const id of ['C-1', 'C-4', 'C-5']) assert.ok(by[id].kind === 'regression' && by[id].ok, `${id}: ${by[id].failures.join(' | ')}`);
  assert.equal(by['C-1'].n, 8);
  assert.equal(by['C-5'].n, 200);
});
