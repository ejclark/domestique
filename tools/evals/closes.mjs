/**
 * Close-reason evals: when a sheet, dialog or voice line goes away, the
 * reason recorded (src/close-reasons.js) is the one the rider used, every
 * time, and recording changes nothing the rider sees or hears.
 *
 * The page's real wiring is driven through a fake DOM (fake-dom.mjs) and a
 * fake speech engine, so these run in node in well under a second:
 * - the Adjust sheet (coach-ui.js wireAdjustSheet), with its own log;
 * - the group ride and quick feedback dialogs (link-ui.js, feedback.js),
 *   which record on the page's log (cleared before each sample);
 * - the voice queue (voice.js createSpeaker), scripted and seeded.
 *
 * Known gaps are capability cases at 0% (docs/evals.md): the Adjust sheet
 * has no Escape and returns no focus. Written down, not fixed here.
 * Synthetic only (ADR 0003): no rider data, no spoken text recorded.
 */
import { makeLog, tracker, isReason, closes } from '../../src/close-reasons.js';
import { wireAdjustSheet } from '../../src/coach-ui.js';
import { createSpeaker, PRIORITY, WAIT_MS, RETRY_MS, AFTER_CANCEL_MS, STALL_MS } from '../../src/voice.js';
import { fakeDoc } from './fake-dom.mjs';
import { rng } from './core.mjs';

/** The rider taps an element: a tap focuses a button, then clicks it (Chrome on Android). */
const tap = (el) => {
  el.focus();
  el.click();
};

/**
 * The Adjust sheet wired as the page wires it, on a fake clock; animation
 * frames and the 280 ms hide run at once.
 */
export function mountAdjust() {
  const doc = fakeDoc();
  let t = 1000;
  const clock = { now: () => t, tick: (ms) => (t += ms) };
  const els = { sheet: doc.getElementById('adjust'), opener: doc.getElementById('effort-open'), done: doc.getElementById('adjust-done'), backdrop: doc.getElementById('adjust-backdrop') };
  els.sheet.hidden = true;
  const log = makeLog({ now: clock.now });
  wireAdjustSheet(els, { track: tracker('adjust', { log, now: clock.now }), frame: (fn) => fn(), later: (fn) => fn() });
  const inside = doc.getElementById('adj-narrow'); // a control inside the sheet
  return {
    doc, els, log, clock, inside,
    open: () => tap(els.opener),
    isClosed: () => els.sheet.dataset.open === 'false' && els.sheet.hidden === true,
  };
}

/** Run fn with globalThis.document (and friends) swapped for fakes, then put them back. */
export async function withPage(doc, fn, extra = {}) {
  const keep = { document: globalThis.document, MutationObserver: globalThis.MutationObserver, localStorage: globalThis.localStorage };
  globalThis.document = doc;
  globalThis.MutationObserver = class { observe() {} };
  globalThis.localStorage = { getItem: () => null, setItem() {}, removeItem() {} };
  Object.assign(globalThis, extra);
  try {
    return await fn();
  } finally {
    for (const [k, v] of Object.entries(keep)) {
      if (v === undefined) delete globalThis[k];
      else globalThis[k] = v;
    }
  }
}

/** The group ride sheet (link-ui.js) on a fake page; open as a guest (no network needed). */
export async function mountLink() {
  const doc = fakeDoc({ dialogs: ['link-sheet'] });
  const { setupLinkUi } = await import('../../src/link-ui.js');
  return withPage(doc, () => {
    setupLinkUi();
    closes().clear();
    return { doc, sheet: doc.getElementById('link-sheet'), open: () => tap(doc.getElementById('link-join')), closeBtn: doc.getElementById('ls-close') };
  });
}

let feedbackLoads = 0;
/** The quick feedback sheet (feedback.js sets itself up on import when a summary exists). */
export async function mountFeedback() {
  const doc = fakeDoc();
  doc.getElementById('summary');
  await withPage(doc, () => import(`../../src/feedback.js?page=${++feedbackLoads}`));
  const offer = doc.getElementById('summary').children[0];
  const dialog = doc.body.children.find((c) => c.id === 'feedback');
  closes().clear();
  return { doc, dialog, open: () => tap(offer), form: dialog.querySelector('.fb-form'), done: dialog.querySelector('.fb-close') };
}

/** Records for one surface on the page's log. */
const pageRecords = (what) => closes().recent().filter((r) => r.what === what);

/** One sheet or dialog close path: what was recorded, and whether it closed. */
async function closeSample(surface, path) {
  if (surface === 'adjust') {
    const a = mountAdjust();
    a.open();
    a.clock.tick(4200);
    if (path === 'close-button') tap(a.els.done);
    if (path === 'backdrop') tap(a.els.backdrop);
    return { label: `adjust/${path}`, expect: path, closed: a.isClosed(), records: a.log.recent(), openMs: 4200 };
  }
  if (surface === 'link-sheet') {
    const l = await mountLink();
    return withPage(l.doc, () => {
      l.open();
      if (path === 'close-button') tap(l.closeBtn);
      if (path === 'escape') l.sheet.pressEscape();
      return { label: `link-sheet/${path}`, expect: path, closed: !l.sheet.open, records: pageRecords('link-sheet') };
    });
  }
  const f = await mountFeedback();
  return withPage(f.doc, () => {
    f.open();
    if (path === 'close-button') tap(f.done);
    if (path === 'back') {
      // "Back to the summary": a submit with method="dialog", which closes the dialog
      f.form.dispatchEvent({ type: 'submit', submitter: { value: 'back' } });
      f.dialog.close();
    }
    if (path === 'escape') f.dialog.pressEscape();
    return { label: `feedback/${path}`, expect: path === 'back' ? 'close-button' : path, closed: !f.dialog.open, records: pageRecords('feedback') };
  });
}

/** Every wired sheet and dialog close path, recorded. */
export async function closeSamples() {
  const paths = [['adjust', 'close-button'], ['adjust', 'backdrop'], ['link-sheet', 'close-button'], ['link-sheet', 'escape'], ['feedback', 'close-button'], ['feedback', 'back'], ['feedback', 'escape']];
  const out = [];
  for (const [s, p] of paths) out.push(await closeSample(s, p));
  return out;
}

/** A fake speech engine: one utterance plays at a time, as browsers do. */
export function fakeSynth() {
  const s = {
    log: [],
    queue: [],
    speak(u) { s.log.push(u.text); s.queue.push(u); },
    cancel() { for (const u of s.queue.splice(0)) u.onerror?.({ error: 'interrupted' }); },
    resume() {},
    get speaking() { return s.queue.length > 0; },
    get pending() { return s.queue.length > 1; },
    start() { const u = s.queue[0]; if (u && !u.started) { u.started = true; u.onstart?.(); } },
    finish() { const u = s.queue.shift(); u?.onend?.(); },
    fail(error) { const u = s.queue.shift(); u?.onerror?.({ error }); },
  };
  return s;
}

/** A speaker on a fake clock and synth, its timers run by hand. @param {Function} onGone */
export function speakerRig(onGone) {
  const synth = fakeSynth();
  let t = 0;
  const timers = [];
  const events = [];
  const speaker = createSpeaker({
    synth,
    Utterance: function Utterance(text) { this.text = text; },
    report: (type, d) => events.push(`${type}:${d?.text ?? d?.error ?? ''}`),
    now: () => t,
    setTimer: (fn, ms) => { const h = { fn, at: t + ms }; timers.push(h); return h; },
    clearTimer: (h) => { const i = timers.indexOf(h); if (i >= 0) timers.splice(i, 1); },
    onGone,
  });
  const advance = (ms) => {
    const end = t + ms;
    for (;;) {
      const due = timers.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
      if (!due) break;
      t = Math.max(t, due.at);
      timers.splice(timers.indexOf(due), 1);
      due.fn();
    }
    t = end;
  };
  return { synth, speaker, events, advance };
}

/** One seeded voice script: lines said at random priorities and gaps; the engine starts, finishes, stalls or fails them. */
export function voiceScript(seed, onGone) {
  const r = rng(seed);
  const rig = speakerRig(onGone);
  const ps = [PRIORITY.info, PRIORITY.nudge, PRIORITY.step];
  let said = 0;
  for (let i = 0; i < 30; i++) {
    const x = r();
    if (x < 0.45) {
      rig.speaker.say(`line ${i}`, ps[Math.floor(r() * 3)]);
      said++;
    } else if (x < 0.65) rig.synth.start();
    else if (x < 0.85) { rig.synth.start(); rig.synth.finish(); }
    else if (x < 0.9) rig.synth.fail('synthesis-failed');
    rig.advance(Math.floor(r() * (r() < 0.1 ? 9000 : 2500)));
  }
  // drain: let everything play out, wait out every queue limit
  for (let k = 0; k < 400; k++) {
    rig.synth.start();
    rig.synth.finish();
    rig.advance(250);
  }
  rig.advance(WAIT_MS[3] + STALL_MS + AFTER_CANCEL_MS);
  return { ...rig, said };
}

/** A seeded voice sample: the script with recording on, off, and with a note that throws. */
function voiceSample(seed) {
  const gone = [];
  const on = voiceScript(seed, (what, reason, askedAt, at) => gone.push({ what, reason, askedAt, at }));
  const off = voiceScript(seed, () => {});
  const bad = voiceScript(seed, () => { throw new Error('bad note'); });
  return { label: `seed ${seed}`, said: on.said, gone, spoken: [on.synth.log, off.synth.log, bad.synth.log], events: [on.events, off.events, bad.events] };
}

/** Scripted voice paths, each with the reason it must record. */
export function voicePaths() {
  const run = (label, expect, script) => {
    const gone = [];
    const rig = speakerRig((what, reason) => gone.push({ what, reason }));
    script(rig);
    return { label, expect, gone };
  };
  const { step, nudge, info } = PRIORITY;
  return [
    run('a line spoken to its end', ['voice.p1:finished'], ({ speaker, synth }) => { speaker.say('a', info); synth.start(); synth.finish(); }),
    run('a step cuts in on a status line', ['voice.p1:replaced'], ({ speaker, synth }) => { speaker.say('a', info); synth.start(); speaker.say('b', step); }),
    run('a nudge waits past 6 s behind a step', ['voice.p3:finished', 'voice.p2:stale'], ({ speaker, synth, advance }) => { speaker.say('a', step); synth.start(); speaker.say('b', nudge); advance(WAIT_MS[2] + 1); synth.finish(); }),
    run('a status line arrives while a step plays', ['voice.p1:skipped'], ({ speaker, synth }) => { speaker.say('a', step); synth.start(); speaker.say('b', info); }),
    run('a line never starts', ['voice.p3:timeout'], ({ speaker, advance }) => { speaker.say('a', step); advance(STALL_MS + 1); }),
    run('a line loses its end event', ['voice.p2:timeout'], ({ speaker, synth, advance }) => { speaker.say('a', nudge); synth.start(); advance(60000); speaker.say('b', nudge); }),
    run('the engine fails a line, and each new try', ['voice.p2:error'], ({ speaker, synth, advance }) => { speaker.say('a', nudge); synth.start(); synth.fail('synthesis-failed'); for (const ms of RETRY_MS) { advance(ms); synth.fail('synthesis-failed'); } }),
    run('the engine fails a line once, then says it', ['voice.p2:finished'], ({ speaker, synth, advance }) => { speaker.say('a', nudge); synth.fail('synthesis-failed'); advance(RETRY_MS[0]); synth.start(); synth.finish(); }),
    run('the Voice check tap clears the queue', ['voice.p2:cleared', 'voice.p3:cleared'], ({ speaker, synth }) => { speaker.say('a', step); synth.start(); speaker.say('b', nudge); speaker.retry('Voice check.'); }),
  ];
}

const same = (xs) => xs.every((x) => JSON.stringify(x) === JSON.stringify(xs[0]));

/** The close-reason cases (docs/evals.md); async because the dialogs' modules load on a fake page. */
export async function closeCases() {
  const sheets = await closeSamples();
  const adjustGap = () => {
    const out = [];
    for (const path of ['escape', 'close-button', 'backdrop']) {
      const a = mountAdjust();
      a.open();
      if (path === 'escape') {
        a.inside.focus();
        a.doc.pressEscape();
      } else tap(path === 'close-button' ? a.els.done : a.els.backdrop);
      out.push({ label: `adjust/${path}`, path, closed: a.isClosed(), records: a.log.recent(), focusOnOpener: a.doc.activeElement === a.els.opener });
    }
    return out;
  };
  return [
      {
        id: 'C-1', area: 'ui', kind: 'regression',
        given: 'a sheet or dialog is open (Adjust, group ride, quick feedback)',
        when: 'the rider closes it by Done or Close, the backdrop, Escape, or Back to the summary',
        then: [
          { it: 'it closes', check: (s) => s.closed || 'still open' },
          { it: 'one close is recorded', check: (s) => s.records.length === 1 || `${s.records.length} records` },
          { it: 'it names the way the rider closed it', check: (s) => s.records[0]?.reason === s.expect || `got ${s.records[0]?.reason}` },
          { it: 'it says how long it was open, in whole ms', check: (s) => (Number.isInteger(s.records[0]?.ms) && s.records[0].ms >= 0 && (s.openMs === undefined || s.records[0].ms === s.openMs)) || `ms ${s.records[0]?.ms}` },
        ],
        samples: () => sheets,
      },
      {
        id: 'C-2', area: 'ui', kind: 'capability',
        given: 'the Adjust sheet is open from the effort bar',
        when: 'the rider presses Escape (known gap: the sheet has no Escape yet)',
        then: [
          { it: 'it closes', check: (s) => s.closed || 'still open' },
          { it: 'it records reason escape', check: (s) => s.records[0]?.reason === 'escape' || `got ${s.records[0]?.reason ?? 'nothing'}` },
          { it: 'focus returns to the effort bar', check: (s) => s.focusOnOpener || 'focus stays inside the sheet' },
        ],
        samples: () => adjustGap().filter((s) => s.path === 'escape'),
      },
      {
        id: 'C-3', area: 'ui', kind: 'capability',
        given: 'the Adjust sheet is open from the effort bar',
        when: 'the rider closes it with Done or the backdrop (known gap: focus is not returned)',
        then: [{ it: 'focus returns to the effort bar that opened it', check: (s) => s.focusOnOpener || 'focus left on the hidden control' }],
        samples: () => adjustGap().filter((s) => s.path !== 'escape'),
      },
      {
        id: 'C-4', area: 'voice', kind: 'regression',
        given: 'the voice coach is speaking a line',
        when: 'it finishes, is cut in on, waits too long, is skipped, stalls, loses its end, fails, or the rider taps Voice check',
        then: [{ it: 'the line records exactly that reason, once', check: (s) => same([s.gone.map((g) => `${g.what}:${g.reason}`), s.expect]) || `got ${s.gone.map((g) => `${g.what}:${g.reason}`).join(', ')}` }],
        samples: voicePaths,
      },
      {
        id: 'C-5', area: 'voice', kind: 'regression',
        given: 'lines said at random priorities and gaps, and an engine that starts, finishes, stalls or fails them',
        when: 'the ride plays out',
        then: [
          { it: 'every line said leaves exactly once', check: (s) => s.gone.length === s.said || `${s.said} said, ${s.gone.length} left` },
          { it: 'each reason is from the vocabulary', check: (s) => s.gone.every((g) => isReason(g.reason) && /^voice\.p[123]$/.test(g.what)) || 'bad record' },
          { it: 'no line leaves before it was asked for', check: (s) => s.gone.every((g) => g.at >= g.askedAt) || 'left before it was asked' },
          { it: 'the spoken lines are the same with recording on, off, or broken', check: (s) => (same(s.spoken) && same(s.events)) || 'spoken lines differ' },
        ],
        samples: () => Array.from({ length: 200 }, (_, i) => voiceSample(7000 + i)),
      },
  ];
}
