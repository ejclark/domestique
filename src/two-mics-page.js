/**
 * Two microphones side by side (two-mics.html, ADR 0140): Chrome's own listening and one that works on the laptop hear the same short lines at the same time,
 * ten in quiet and ten over his music. One thing on the screen at a time, one button. Nothing is kept but the model, and nothing of ours is sent; Chrome's own
 * goes to Google, as in every workout.
 */
import { actionNode } from './kit/press/button.js';
import { Listener } from './talk-listen.js';
import { TUNED, pageEar } from './page-ear.js';
import { ALONE_SEC, LINES, PARTS, TERMS, WAIT_MS, WALK_SEC, outcome, understood } from './two-mics.js';

const SITE = new URL('../', import.meta.url).href, ENGINE = `${SITE}two-mics/voice/index.js`;
/** Chrome says nothing for this long after it was asked to listen: something is wrong with it, ms. */
const OPEN_MS = 20000;
const main = document.getElementById('two'), Chrome = globalThis.SpeechRecognition ?? globalThis.webkitSpeechRecognition;
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const h1 = (textContent) => el('h1', { textContent }), p = (textContent, className = '') => el('p', { textContent, className });
const big = (small, word) => el('div', { className: 'say' }, p(small), el('b', { textContent: word }));
const show = (...kids) => { main.replaceChildren(...kids); main.querySelector('button')?.focus({ preventScroll: true }); };
/** Goes up when a try ends, however it ends: whatever still waited in it then waits for ever, and never writes over the next screen. */
let turn = 0;
const pause = (ms) => { const mine = turn; return new Promise((ok) => { setTimeout(() => { if (mine === turn) ok(); }, ms); }); };
/** The one button, at the bottom; the space bar presses it too, since it has the focus. One press counts. */
const press = (textContent, id) => new Promise((ok) => { const b = actionNode(textContent, { does: 'run', type: 'button', id, class: 'last' }, () => { b.disabled = true; ok(); }); main.append(b); b.focus({ preventScroll: true }); });
const is = (state) => { document.documentElement.dataset.ready = 'two-mics'; document.documentElement.dataset.state = state; };
const phoneTest = () => el('p', { className: 'small' }, 'The ', el('a', { href: 'hear.html', textContent: 'phone’s own hearing test' }), ' is still here.');

const worker = () => new Worker(`${SITE}two-mics-worker.js`, { type: 'module' });
/** The model's store is the worker's: is it there, or away with it. @param {'have'|'drop'} k @returns {Promise<boolean>} */
const store = (k) => new Promise((ok) => { const w = worker(), end = (yes) => { w.terminate(); ok(yes); }; w.onmessage = ({ data }) => { if (data.k === k) end(data.is); }; w.onerror = () => end(false); w.postMessage({ k }); });
const drop = () => { const b = actionNode('Delete the 165 MB', { does: 'delete', type: 'button', id: 'drop', class: 'quiet' }, async () => { b.disabled = true; await store('drop'); begin(); }); return b; };

/** Pictures drawn, counted only while a line stands on a screen he can see. */
const drawn = (() => {
  let on = false, n = 0, ms = 0, last = 0;
  const next = (t) => { if (on && last && !document.hidden) { n += 1; ms += t - last; } last = document.hidden ? 0 : t; requestAnimationFrame(next); };
  document.addEventListener('visibilitychange', () => { last = 0; });
  requestAnimationFrame(next);
  return { count: (yes) => { on = yes; last = 0; }, read: () => { const a = ms > 500 ? (n * 1000) / ms : null; n = ms = 0; return a; } };
})();

let ears = null, listeners = [], busy = null, whole = null, first = null, lost = false, track = null;
/** What to do with what a microphone wrote; and with one that dies on the way. */
let heard = () => {}, died = () => {};
const stop = () => { turn += 1; died = heard = () => {}; drawn.count(false); listeners.forEach((l) => l.stop()); listeners = []; ears?.close(); ears = null; track?.stop(); track = null; };
/** Every try so far, for as long as the page is open. */
const rows = [], alone = { chrome: [], own: [] };

/** Both microphones, open, the new one's model here. */
async function open(bar, note) {
  busy = whole = first = null;
  lost = false;
  ears = pageEar({ ...TUNED, engine: ENGINE, terms: TERMS, worker, sound: async () => track, tell: (k, d) => {
    if (k === 'loading' && d.all) { bar.value = d.got / d.all; note.textContent = d.got < d.all ? `${Math.round(d.got / 1e6)} of ${Math.round(d.all / 1e6)} MB` : 'All here. Waking it up.'; }
    if (k === 'pass') { const now = performance.now() / 1000; first ??= { at: now, sound: d.sound }; busy = d.busy / d.sound; whole = now - first.at > 20 ? Math.min(1, (d.sound - first.sound) / (now - first.at)) : null; }
    if (k === 'fail') died(new Error(d.why));
  } });
  await ears.load();
  const ear = (who, Recognition, tends) => new Promise((ok, no) => {
    const l = new Listener({ Recognition, tends, onHeard: (text) => heard(who, text, true), onWords: (text) => heard(who, text, false), onState: (s) => {
      if (s === 'listening') ok();
      else if (s === 'offline' && who === 'chrome') { lost = true; ok(); } // its connection to Google: that is a finding, not the end of the test
      else if (s !== 'off') { const e = new Error({ blocked: `${who === 'chrome' ? 'Chrome’s own listening' : 'the new one'} wasn’t allowed the microphone`, 'no-mic': 'the microphone went away' }[s] ?? s); no(e); died(e); }
    } });
    listeners.push(l);
    l.start();
    setTimeout(() => no(new Error(`${who === 'chrome' ? 'Chrome’s own listening' : 'the new one'} never started`)), OPEN_MS);
  });
  await Promise.all([ear('own', ears.Recognition, false), ear('chrome', Chrome, true)]);
}

/** One line on the screen until both have understood it, or for five seconds. */
async function ask(part, line, n) {
  const row = { part, line, chrome: { ms: null, got: '' }, own: { ms: null, got: '' } }, mark = { own: el('i', { textContent: 'New' }), chrome: el('i', { textContent: 'Chrome' }) };
  show(p(`${n} of ${LINES[part].length}`, 'small'), big('Say', line), el('div', { className: 'both' }, mark.own, mark.chrome));
  const at = performance.now();
  drawn.count(true);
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
  drawn.count(false);
  await pause(900); // the end of this one isn't the start of the next
  return row;
}
/** A number on the screen, down to one. */
async function count(small, sec) { for (let s = sec; s > 0; s -= 1) { show(big(small, String(s))); await pause(1000); } }

/** The twenty lines and the music alone. @param {Row[]} got */
async function play(got, song) {
  for (const part of PARTS) {
    const say = 'Ten short lines come up. Say each one once, even if only one microphone lights up. The next comes by itself.';
    if (part === 'quiet') show(h1('First in quiet'), p('Turn your music off.'), p(say)); else show(h1('Now with your playlist'), p('Start it where you always play it, as loud as in a workout.'), p(say));
    await press(part === 'quiet' ? 'It’s quiet, start' : 'It’s playing, start', 'next');
    await count('Walk to where you lift', WALK_SEC);
    for (const [i, line] of LINES[part].entries()) got.push(await ask(part, line, i + 1));
  }
  show(big('Say nothing, let it play', '…'));
  await pause(2500); // the last line may still be on its way
  heard = (who, text, whole) => { if (whole) song[who].push(text); };
  await count('Say nothing, let it play', ALONE_SEC);
  heard = () => {};
}

async function run() {
  is('running');
  const before = drawn.read(), bar = el('progress', { max: 1, value: 0 }), note = p('Starting', 'small'), got = [], song = { chrome: [], own: [] };
  let lock = null;
  bar.setAttribute('aria-label', 'How much has come');
  try {
    show(h1('Allow the microphone'), p('Chrome asks at the top left of the window.'));
    track = (await navigator.mediaDevices.getUserMedia({ audio: true })).getAudioTracks()[0];
    lock = await navigator.wakeLock?.request('screen').catch(() => null);
    show(h1('Getting the new microphone'), bar, note);
    await open(bar, note);
    await Promise.race([play(got, song), new Promise((_, no) => { died = no; })]); // a microphone that dies would read as one that hears badly
    rows.push(...got);
    for (const k of ['chrome', 'own']) alone[k].push(...song[k]);
    const o = outcome({ rows, alone, lost, drawn: { before, during: drawn.read() }, busy, whole });
    stop();
    finish(o);
  } catch (err) {
    stop();
    console.warn('two microphones', err);
    const refused = err?.name === 'NotAllowedError';
    show(h1(refused ? 'It needs your microphone' : 'The test stopped'), p(refused ? 'Click the icon left of the address, allow the microphone, then try again.' : `It stopped at: ${String(err?.message ?? err).slice(0, 120)}. Nothing else is changed by that.`), phoneTest());
    is('stopped');
    const again = press('Try again', 'start');
    if (await store('have')) main.append(drop());
    await again;
    run();
  } finally { lock?.release?.(); }
}

function finish(o) {
  const table = el('table', {}, ...o.table.map((r, i) => el('tr', {}, ...r.map((c, j) => el(i && j ? 'td' : 'th', { textContent: c })))));
  show(...o.title.map(h1), table, p(o.notes.join(' ')), p('Copy it, or take a screenshot, and send it to Claude.', 'small'));
  const copy = actionNode('Copy the result', { does: 'send', type: 'button', id: 'copy', class: 'last' }, async () => { copy.textContent = await navigator.clipboard.writeText(o.text).then(() => 'Copied', () => 'Take a screenshot instead'); });
  const again = actionNode('Once more', { does: 'run', type: 'button', id: 'again', class: 'no' }, () => { again.disabled = true; run(); });
  main.append(copy, again, drop());
  copy.focus({ preventScroll: true });
  main.dataset.text = o.text;
  is('done');
}

/** Loaded for the second time, with its helper in place. */
const AGAIN = '?again';
/** The two headers the new microphone needs come from a small worker for this page and what it starts, all under one beginning of an address, from the second load on. @returns {Promise<boolean>} false: it is about to load again */
async function ready() {
  if (globalThis.crossOriginIsolated) { history.replaceState(null, '', location.pathname); return true; }
  if (!('serviceWorker' in navigator) || location.search === AGAIN) { history.replaceState(null, '', location.pathname); return true; } // it was tried, and the headers didn't come
  const reg = await navigator.serviceWorker.register('two-mics-sw.js', { scope: 'two-mics' }), w = reg.installing ?? reg.waiting;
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
  if (!Chrome || !globalThis.MediaStreamTrackProcessor) {
    show(h1('This browser can’t run it'), p('Open this page in Chrome on your laptop. Nothing was downloaded.'), phoneTest());
    return is('unable');
  }
  if (!(await ready().catch(() => true))) return;
  if (!globalThis.crossOriginIsolated) {
    show(h1('The page couldn’t set itself up'), p('Nothing was downloaded.'), phoneTest());
    is('unable');
    await press('Load it again', 'start');
    return location.reload();
  }
  const have = await store('have');
  show(h1('Which microphone hears you better?'), p('About three minutes on your laptop. You say twenty short lines from where you lift, and Chrome’s microphone and a new one listen side by side.'),
    p(`${have ? 'The new one is already here.' : 'The new one downloads 165 MB once, from its makers, Moonshine.'} It needs about 1 GB of memory while this page is open. It works on this laptop, so its sound goes nowhere. Chrome’s sends sound to Google, as in every workout. Nothing is recorded.`, 'small'));
  drawn.read();
  drawn.count(true);
  is('start');
  const start = press(have ? 'Start' : 'Download 165 MB and start', 'start');
  if (have) main.append(drop());
  await start;
  drawn.count(false);
  run();
}
begin();
