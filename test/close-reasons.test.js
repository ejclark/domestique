/**
 * Why things go away (src/close-reasons.js): the vocabulary holds, the log
 * keeps the last 200 with no text, and every wired close path records the
 * reason the rider used, driven through the fake DOM (tools/evals/fake-dom.mjs)
 * without changing what the rider sees or hears.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { REASONS, MAX, KEY, isReason, makeLog, summarize, tracker, watchDialog, closes } from '../src/close-reasons.js';
import { diagnostics } from '../src/diag.js';
import { simPeer } from '../src/link-sim.js';
import { wireAdjustSheet } from '../src/coach-ui.js';
import { mountAdjust, mountLink, mountFeedback, withPage, voicePaths, closeCases } from '../tools/evals/closes.mjs';
import { fakeDoc } from '../tools/evals/fake-dom.mjs';
import { runCase } from '../tools/evals/core.mjs';
import { SUITES } from '../tools/evals/run.mjs';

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

test('a watched dialog: cancel means escape, because() names a code close, else programmatic', () => {
  const doc = fakeDoc({ dialogs: ['d'] });
  const d = doc.getElementById('d');
  const log = makeLog({ now: () => 1 });
  const w = watchDialog(d, 'd', { log, now: () => 1 });
  d.showModal(); w.opened();
  d.pressEscape();
  d.showModal(); w.opened();
  w.because('close-button'); d.close();
  d.showModal(); w.opened();
  d.close();
  w.because('completed'); d.close(); // closing a closed dialog sends no close event: nothing
  d.showModal(); w.opened(); // a stale because() from before doesn't carry into the next opening
  d.close();
  assert.deepEqual(log.recent().map((r) => r.reason), ['escape', 'close-button', 'programmatic', 'programmatic']);
});

test('Adjust sheet: Done and the backdrop record why, and the sheet moves exactly as before', () => {
  const a = mountAdjust();
  assert.equal(a.els.sheet.hidden, true);
  a.open();
  assert.equal(a.els.sheet.hidden, false);
  assert.equal(a.els.sheet.dataset.open, 'true');
  a.clock.tick(1500);
  a.els.done.click();
  assert.ok(a.isClosed());
  a.open();
  a.clock.tick(250);
  a.els.backdrop.click();
  assert.ok(a.isClosed());
  assert.deepEqual(a.log.recent().map(({ what, reason, ms }) => [what, reason, ms]), [['adjust', 'close-button', 1500], ['adjust', 'backdrop', 250]]);
});

test('Adjust sheet keeps its timings: shown on the next frame, hidden 280 ms after closing', () => {
  const doc = fakeDoc();
  const frames = [];
  const laters = [];
  const els = { sheet: doc.getElementById('adjust'), opener: doc.getElementById('o'), done: doc.getElementById('d'), backdrop: doc.getElementById('b') };
  let taught = 0;
  wireAdjustSheet(els, { onOpen: () => taught++, track: tracker('adjust', { log: makeLog() }), frame: (fn) => frames.push(fn), later: (fn, ms) => laters.push([fn, ms]) });
  els.opener.click();
  assert.equal(els.sheet.dataset.open, undefined);
  frames.shift()();
  assert.equal(els.sheet.dataset.open, 'true');
  assert.equal(taught, 1); // the band's drag hint, as before
  els.done.click();
  assert.equal(els.sheet.dataset.open, 'false');
  assert.equal(els.sheet.hidden, false);
  assert.equal(laters[0][1], 280);
  laters[0][0]();
  assert.equal(els.sheet.hidden, true);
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
  assert.equal(diagnostics(base).closes, null);
  const log = makeLog({ now: () => 9 });
  for (let i = 0; i < 25; i++) log.record('adjust', i % 2 ? 'backdrop' : 'close-button', 4);
  const blob = diagnostics({ ...base, closes: log });
  assert.deepEqual(blob.closes.summary, { adjust: { 'close-button': 13, backdrop: 12 } });
  assert.equal(blob.closes.last.length, 20);
  assert.deepEqual(blob.closes.last[0], { what: 'adjust', reason: 'backdrop', at: 9, ms: 5 });
});

test('the close evals: wired paths are regression cases at 100%; the known gaps are capability cases', async () => {
  assert.ok(SUITES.closes);
  const results = (await closeCases()).map(runCase);
  const by = Object.fromEntries(results.map((r) => [r.id, r]));
  for (const id of ['C-1', 'C-4', 'C-5']) assert.ok(by[id].kind === 'regression' && by[id].ok, `${id}: ${by[id].failures.join(' | ')}`);
  assert.equal(by['C-1'].n, 7);
  assert.equal(by['C-5'].n, 200);
  for (const id of ['C-2', 'C-3']) assert.equal(by[id].kind, 'capability');
});
