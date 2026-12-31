/**
 * Two microphones side by side (two-mics.html, ADR 0135): Chrome's own listening and one that works on the laptop hear the same twenty short lines at the
 * same time, ten in quiet and ten over his music. One thing on the screen at a time, one button. Nothing is kept and nothing of ours is sent; Chrome's own
 * goes to Google, as in every workout.
 */
import { Listener } from './talk-listen.js';
import { TUNED, pageEar } from './page-ear.js';
import { ALONE_SEC, LINES, PARTS, TERMS, WAIT_MS, outcome, understood } from './two-mics.js';

const SITE = new URL('../', import.meta.url).href, ENGINE = `${SITE}voice/moonshine/index.js`;
const main = document.getElementById('two'), Chrome = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const h1 = (textContent) => el('h1', { textContent }), p = (textContent, className = '') => el('p', { textContent, className });
const show = (...kids) => { main.replaceChildren(...kids); main.querySelector('button')?.focus({ preventScroll: true }); };
const pause = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
/** The one button, at the bottom; the space bar presses it too, since it has the focus. */
const press = (textContent, id = '') => new Promise((ok) => { const b = el('button', { type: 'button', id, className: 'last', textContent, onclick: ok }); main.append(b); b.focus({ preventScroll: true }); });
const is = (state) => { document.documentElement.dataset.ready = 'two-mics'; document.documentElement.dataset.state = state; };
const phoneTest = () => el('p', { className: 'small' }, 'The ', el('a', { href: 'hear.html', textContent: 'phone’s own hearing test' }), ' is still here.');

const worker = () => new Worker(`${SITE}two-mics-worker.js`, { type: 'module' });
/** The model's store is the worker's: is it there, or away with it. @param {'have'|'drop'} k @returns {Promise<boolean>} */
const store = (k) => new Promise((ok) => { const w = worker(), end = (is) => { w.terminate(); ok(is); }; w.onmessage = ({ data }) => { if (data.k === k) end(data.is); }; w.onerror = () => end(false); w.postMessage({ k }); });

/** Pictures a second since the last time it was asked. */
const drawn = (() => { let n = 0, from = performance.now(); const next = () => { n += 1; requestAnimationFrame(next); }; requestAnimationFrame(next); return () => { const now = performance.now(), a = (n * 1000) / Math.max(1, now - from); n = 0; from = now; return a; }; })();

let ears = null, listeners = [], busy = [];
/** What each microphone wrote since the last line showed, and what the page does with it. */
let heard = () => {}, lost = false;
const stop = () => { listeners.forEach((l) => l.stop()); listeners = []; ears?.close(); ears = null; };

/** Both microphones, open. The new one first: it brings its model, and asks for the microphone. */
async function open(bar, note) {
  busy = [];
  lost = false;
  ears = pageEar({ ...TUNED, engine: ENGINE, terms: TERMS, worker, tell: (k, d) => {
    if (k === 'loading' && d.all) { bar.value = d.got / d.all; note.textContent = d.got < d.all ? `${Math.round(d.got / 1e6)} of ${Math.round(d.all / 1e6)} MB` : 'All here. Waking it up.'; }
    if (k === 'pass') busy.push([d.sound, d.busy]);
  } });
  await ears.load();
  const ear = (who, Recognition, tends) => new Promise((ok, no) => {
    const l = new Listener({ Recognition, tends, onHeard: (text) => heard(who, text, true), onWords: (text) => heard(who, text, false), onState: (s) => {
      if (s === 'listening') ok();
      else if (s === 'offline' && who === 'chrome') { lost = true; ok(); } // its line to Google: that is a finding, not the end of the test
      else if (s !== 'off') no(new Error({ blocked: 'the microphone wasn’t allowed', 'no-mic': 'no microphone answered' }[s] ?? s));
    } });
    listeners.push(l);
    l.start();
  });
  await Promise.all([ear('own', ears.Recognition, false), ear('chrome', Chrome, true)]);
}

/** One line on the screen until both have understood it, or for five seconds. */
async function ask(part, line, n) {
  const row = { part, line, chrome: { ms: null, got: '' }, own: { ms: null, got: '' } }, mark = { own: el('i', { textContent: 'New' }), chrome: el('i', { textContent: 'Chrome' }) };
  show(p(`${n} of ${LINES.length}`, 'small'), el('div', { className: 'say' }, p('Say'), el('b', { textContent: line })), el('div', { className: 'both' }, mark.own, mark.chrome));
  const at = performance.now();
  await Promise.race([pause(WAIT_MS), new Promise((ok) => {
    heard = (who, text) => {
      if (row[who].ms !== null) return;
      row[who].got = text;
      if (!understood(line, text)) return;
      row[who].ms = Math.round(performance.now() - at);
      mark[who].className = 'ok';
      if (row.own.ms !== null && row.chrome.ms !== null) ok();
    };
  })]);
  heard = () => {};
  await pause(900); // the end of this one isn't the start of the next
  return row;
}

async function run() {
  is('running');
  const before = drawn(), bar = el('progress', { max: 1, value: 0 }), note = p('Starting', 'small'), rows = [], alone = { chrome: [], own: [] };
  let lock = null;
  bar.setAttribute('aria-label', 'How much has come');
  try {
    lock = await navigator.wakeLock?.request('screen').catch(() => null);
    show(h1('Getting the new microphone'), p('Allow the microphone when Chrome asks.'), bar, note);
    await open(bar, note);
    drawn();
    for (const part of PARTS) {
      if (part === 'quiet') show(h1('First in quiet'), p('Turn your music off and stand where you lift. Ten short lines come up. Say each one once.'));
      else show(h1('Now with your playlist'), p('Start it, as loud as in a workout. The same ten lines.'));
      await press(part === 'quiet' ? 'I’m ready' : 'It’s playing', 'next');
      for (const [i, line] of LINES.entries()) rows.push(await ask(part, line, i + 1));
    }
    show(p('Fifteen seconds', 'small'), el('div', { className: 'say' }, p('Say nothing, let it play'), el('b', { textContent: 'Shh' })));
    await pause(2500); // the last line may still be on its way
    heard = (who, text, whole) => { if (whole) alone[who].push(text); };
    await pause(ALONE_SEC * 1000);
    heard = () => {};
    const [sound, work] = busy.at(-1) ?? [0, 0], o = outcome({ rows, alone, lost, drawn: { before, during: drawn() }, busy: sound ? work / sound : null });
    stop();
    finish(o);
  } catch (err) {
    stop();
    console.warn('two microphones', err);
    show(h1('The test stopped'), p(`It stopped at: ${String(err?.message ?? err).slice(0, 120)}. Nothing else is changed by that.`), phoneTest());
    is('stopped');
    await press('Try again', 'start');
    run();
  } finally { lock?.release?.(); }
}

function finish(o) {
  const table = el('table', {}, ...o.table.map((r, i) => el('tr', {}, ...r.map((c, j) => el(i && j ? 'td' : 'th', { textContent: c })))));
  show(h1(o.title), table, p(o.notes.join(' ')), p('Copy it, or take a screenshot, and send it to Claude.', 'small'));
  const copy = el('button', { type: 'button', id: 'copy', className: 'last', textContent: 'Copy the result', onclick: async () => { copy.textContent = await navigator.clipboard.writeText(o.text).then(() => 'Copied', () => 'Take a screenshot instead'); } });
  const again = el('button', { type: 'button', className: 'no', textContent: 'Once more', onclick: run });
  const drop = el('button', { type: 'button', className: 'quiet', textContent: 'Delete the 165 MB', onclick: async () => { drop.textContent = await store('drop') ? 'Deleted' : 'Nothing to delete'; } });
  main.append(copy, again, drop);
  copy.focus({ preventScroll: true });
  main.dataset.text = o.text;
  is('done');
}

/** Loaded for the second time, with its helper in place. */
const AGAIN = '?again';
/** The two headers the new microphone needs come from a small worker for this page alone, from the second load on. @returns {Promise<boolean>} false: it is about to load again */
async function ready() {
  if (globalThis.crossOriginIsolated) { history.replaceState(null, '', location.pathname); return true; }
  if (!('serviceWorker' in navigator) || location.search === AGAIN) { history.replaceState(null, '', location.pathname); return true; } // it was tried, and the headers didn't come
  const reg = await navigator.serviceWorker.register('two-mics-sw.js', { scope: 'two-mics.html' }), w = reg.installing ?? reg.waiting;
  if (!reg.active) await new Promise((ok, no) => { w.addEventListener('statechange', () => { if (w.state === 'activated') ok(); if (w.state === 'redundant') no(new Error('its helper was refused')); }); });
  location.replace(`${location.pathname}${AGAIN}`);
  return false;
}

async function begin() {
  const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
  if (phone) {
    show(h1('This one needs your laptop'), p('The new microphone takes about 1 GB of memory, more than a phone can spare. Nothing was downloaded.'), phoneTest());
    return is('phone');
  }
  if (!(await ready().catch(() => true))) return;
  if (!globalThis.crossOriginIsolated || !Chrome || !globalThis.MediaStreamTrackProcessor) {
    show(h1('This browser can’t run it'), p('Open this page in Chrome on your laptop. Nothing was downloaded.'), phoneTest());
    return is('unable');
  }
  const have = await store('have');
  show(h1('Which microphone hears you better?'), p('Three minutes on your laptop. You say twenty short lines, and Chrome’s microphone and a new one listen side by side.'),
    p(`${have ? 'The new one is already here.' : 'The new one downloads 165 MB, once.'} It needs about 1 GB of memory while this page is open. It works on this laptop, so its sound goes nowhere. Chrome’s sends sound to Google, as in every workout. Nothing is recorded.`, 'small'));
  is('start');
  await press(have ? 'Start' : 'Download 165 MB and start', 'start');
  run();
}
begin();
