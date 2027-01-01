/**
 * How you say it (how-said.html, ADR 0144): he talks for a minute or two, then sees the same words twice, plain and with what was heard beside them. A press on a
 * mark says that it isn't true. The sound stays in this page's memory and goes with it; words leave only by his own copy.
 */
import { actionNode } from './kit/press/button.js';
import { asText, asPlain, marks, measure } from './how-said.js';
import { pageEar } from './page-ear.js';
import { features, pieces as spelled } from './hear.js';
import { ENGINE, ready, second, store, worker } from './page-store.js';
import { AT, FILES } from './reader-files.js';
import { timer } from './word-times.js';

const main = document.getElementById('said');
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const h1 = (textContent) => el('h1', { textContent }), p = (textContent, className = '') => el('p', { textContent, className });
const button = (words, id, onPress, look, does = 'run') => actionNode(words, { does, type: 'button', id, class: look }, onPress);
const show = (...kids) => main.replaceChildren(...kids);
const is = (state) => { document.documentElement.dataset.ready = 'how-said'; document.documentElement.dataset.state = state; };
/** Longer than this and it ends by itself: the sound is held in memory, 4 MB a minute. Half an hour takes a few seconds to measure. */
const MOST_SEC = 1800;
/** What a microphone that is on never gives for long: even a quiet room hums. Below this for a few seconds it is muted, or gone. */
const NOTHING = 1e-4, DEAF_SEC = 4;
/** Long enough to have said something, s. */
const NO_VOICE_SEC = 8;
/** After his press the last words may still be on their way, ms. */
const LATE_MS = 6000;

/** Two low tones, for eyes that are elsewhere. */
function alarm() {
  const c = new AudioContext();
  for (const at of [0, 0.35]) { const o = new OscillatorNode(c, { frequency: 330, type: 'triangle' }), g = new GainNode(c, { gain: 0.3 }); o.connect(g).connect(c.destination); o.start(at); o.stop(at + 0.22); }
  setTimeout(() => c.close(), 1000);
}
/** Is he heard, at every moment: a bar that moves with his voice, the name of the microphone, and a shout when no sound comes. @param {MediaStreamTrack} track @param {() => boolean} voice some words came */
function hearing(track, voice) {
  const bar = el('i'), says = el('b', { textContent: 'Listening' }), shout = el('div', { className: 'shout', hidden: true }), node = el('div', { className: 'ear' }, el('span', {}, bar), says, el('small', { textContent: track.label }));
  const from = performance.now();
  let last = from, level = 0, deaf = false, lost = 0;
  shout.setAttribute('role', 'alert');
  node.ariaLive = 'off';
  const look = () => {
    const now = performance.now(), gone = (now - last) / 1000, was = deaf;
    deaf = track.muted || gone > DEAF_SEC;
    const unsure = !deaf && !voice() && now - from > NO_VOICE_SEC * 1000;
    says.textContent = deaf ? 'No sound' : level > 0.12 ? 'I hear you' : lost ? `I hear you again. ${lost} s were lost.` : 'Listening';
    node.classList.toggle('deaf', deaf);
    if (deaf) lost = Math.round(gone);
    if (deaf && !was) { alarm(); shout.replaceChildren(el('strong', { textContent: 'I can’t hear you' }), 'No sound comes from the microphone. Is it muted, or off for this page? What you say now is lost.'); }
    else if (unsure && shout.hidden) shout.replaceChildren(el('strong', { textContent: 'No words yet' }), `I listen through “${track.label}”. Is that the right one? Click the icon left of the address to pick another.`);
    shout.hidden = !deaf && !unsure;
    document.title = deaf ? 'No sound! How you say it' : 'How you say it';
  };
  const clock = setInterval(look, 200);
  return { node, shout, close: () => { clearInterval(clock); document.title = 'How you say it'; }, give: (x) => {
    const loud = Math.hypot(...x) / Math.sqrt(x.length);
    if (x.some((v) => Math.abs(v) > NOTHING)) last = performance.now();
    level = Math.max(level * 0.8, Math.min(1, Math.max(0, 1 + Math.log10(loud + 1e-6) / 2.2)) ** 2); // 0 at about 1/160 of full, 1 at full
    bar.style.scale = `${level.toFixed(2)} 1`;
  } };
}

/** The small reader that knows when each word was said. @param {(d: object) => void} tell @param {(why: Error) => void} fail */
function reader(tell, fail) {
  const w = second(), due = new Map();
  let id = 0, up = null;
  const loaded = new Promise((ok) => { up = ok; });
  w.onerror = (e) => fail(new Error(e.message ?? 'its second worker never started'));
  w.onmessage = ({ data: d }) => { if (d.k === 'ready') up(spelled(d.pieces)); else if (d.k === 'read') { due.get(d.id)(d); due.delete(d.id); } else if (d.k === 'fail') fail(new Error(d.why)); else tell(d); };
  w.postMessage({ k: 'load', files: FILES, at: AT.href });
  return { loaded, close: () => w.terminate(), read: (x) => new Promise((ok) => { const { data, frames } = features(x); id += 1; due.set(id, ok); w.postMessage({ k: 'read', id, data, frames }, [data.buffer]); }) };
}
/** Is the reader here, or away with it. @param {'have'|'drop'} k */
const kept = (k) => new Promise((ok) => { const w = second(), end = (is) => { w.terminate(); ok(is); }; w.onmessage = ({ data: d }) => end(d.is); w.onerror = () => end(false); w.postMessage({ k, files: FILES }); });

/** One talk, from the press to the words. */
async function talk() {
  is('opening');
  const bar = el('progress', { max: 1, value: 0 }), note = p('Starting', 'small'), pieces = [], lines = new Map();
  bar.setAttribute('aria-label', 'How much has come');
  let track = null, ears = null, lock = null, ear = null, small = null, when = null, of = null, n = 0, drawn = () => {}, over = () => {};
  const close = () => { ear?.close(); ears?.close(); small?.close(); track?.stop(); lock?.release?.(); };
  try {
    show(h1('Allow the microphone'), p('Chrome asks at the top left of the window.'));
    track = (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } })).getAudioTracks()[0]; // with its gain evened out, a loud word is no louder than the rest
    lock = await navigator.wakeLock?.request('screen').catch(() => null);
    show(h1('Getting ready to listen'), bar, note);
    const died = new Promise((_, no) => {
      const loads = {}, share = (who, d) => { loads[who] = d; const all = Object.values(loads), got = all.reduce((s, q) => s + q.got, 0), whole = all.reduce((s, q) => s + q.all, 0); bar.value = got / whole; note.textContent = got < whole ? `${Math.round(got / 1e6)} of ${Math.round(whole / 1e6)} MB` : 'All here. Waking it up.'; };
      small = reader((d) => share('reader', d), no);
      ears = pageEar({ engine: ENGINE, worker, sound: async () => track, every: 0.3, heard: (x) => { pieces.push(x); n += x.length; ear?.give(x); when?.give(x); drawn(); if (n > MOST_SEC * 16000) over(); }, tell: (k, d) => {
        if (k === 'loading' && d.all) share('listener', d);
        if (k === 'line') { lines.set(d.at, d); drawn(); }
        if (k === 'fail') no(new Error(d.why));
      } });
    });
    of = await Promise.race([Promise.all([small.loaded, ears.load()]).then(([map]) => map), died]);
    when = timer(small.read);
    const live = el('div', { className: 'live' }, 'Go ahead, talk.'), clock = p('', 'small'), end = button('I’m done', 'end', () => over(), 'last');
    drawn = () => { const said = [...lines.values()].map((l) => l.text).join(' ').split(' '); if (lines.size) live.textContent = said.slice(-26).join(' '); clock.textContent = `${Math.floor(n / 16000 / 60)}:${String(Math.floor(n / 16000) % 60).padStart(2, '0')}`; };
    ear = hearing(track, () => lines.size > 0);
    show(el('div', { className: 'top' }, ear.node, clock), ear.shout, live, p('Not sure where to start? What bothered you in the app today, and what should it have done?', 'small'), end);
    end.focus({ preventScroll: true });
    new ears.Recognition().start();
    is('talking');
    await Promise.race([new Promise((ok) => { over = ok; }), died]);
    end.disabled = true;
    end.textContent = 'One moment';
    await Promise.race([ears.end(), new Promise((ok) => { setTimeout(ok, LATE_MS); }), died]);
    const words = await Promise.race([when.words([...lines.values()], of), died]);
    close();
    const x = new Float32Array(n);
    pieces.reduce((at, q) => { x.set(q, at); return at + q.length; }, 0);
    finish(x, words);
  } catch (err) {
    close();
    console.warn('how you say it', err);
    const no = err?.name === 'NotAllowedError';
    show(h1(no ? 'It needs your microphone' : 'It stopped'), p(no ? 'Click the icon left of the address, allow the microphone, then try again.' : `It stopped at: ${String(err?.message ?? err).slice(0, 120)}.`), button('Try again', 'start', talk, 'last'));
    is('stopped');
  }
}

/** A word as it was said, or a gap between two; one press says it isn't true. */
function markOf(kind, label, word, sec) {
  const b = el('button', { type: 'button', className: kind === 'silence' ? 'mark gap' : 'mark', title: 'Not true? Press it.', onclick: () => { b.ariaPressed = String(b.ariaPressed !== 'true'); tally(); } }, ...(kind === 'silence' ? [el('i')] : [el('b', { textContent: word })]), el('small', { textContent: label }));
  b.ariaPressed = 'false';
  b.dataset.kind = kind;
  if (sec) b.style.setProperty('--sec', sec);
  return b;
}
const all = () => [...main.querySelectorAll('.mark')], wrong = () => all().filter((b) => b.ariaPressed === 'true');
const tally = () => { const n = all().length, w = wrong().length; main.querySelector('#tally').textContent = `${n} ${n === 1 ? 'mark' : 'marks'}${w ? `, ${w} not true` : ''}. Press a mark that isn’t true.`; };

function finish(x, words) {
  const said = marks(measure(x, words));
  if (words.length < 5) { show(h1('It heard almost nothing'), p('Is the right microphone picked? Click the icon left of the address to see.'), button('Talk again', 'again', talk, 'last')); return is('empty'); }
  const heard = el('div', { className: 'talk heard' });
  for (const w of said.words) {
    if (w.pace) heard.append(markOf(w.pace, w.pace, w.word)); else heard.append(w.lean ? markOf('leaned on', w.lean, w.word) : w.again ? markOf('said twice', 'said twice', w.word) : w.word);
    heard.append(' ');
    if (w.after) heard.append(markOf('silence', `${w.after} s`, '', w.after), ' ');
  }
  const copy = button('Copy it for Claude', 'copy', async () => {
    const text = [`How I said it (Domestique, ${Math.round(x.length / 16000)} s)`, '', asText(said), '', `${all().length} marks, ${wrong().length} not true${wrong().length ? `: ${wrong().map((b) => `${b.dataset.kind} ${b.querySelector('b')?.textContent ?? b.innerText}`.trim()).join('; ')}` : ''}`].join('\n');
    copy.textContent = await navigator.clipboard.writeText(text).then(() => 'Copied. Paste it in the chat.', () => 'The copy was refused');
  }, undefined, 'send');
  show(el('div', { className: 'pair' }, el('section', {}, el('h2', { textContent: 'What Claude gets today' }), el('div', { className: 'talk', textContent: asPlain(said) })), el('section', {}, el('h2', { textContent: 'With how you said it' }), heard)),
    p('', 'small'), el('div', { className: 'row' }, copy, button('Talk again', 'again', talk, 'no')));
  main.querySelector('.small:not(small)').id = 'tally';
  tally();
  copy.focus({ preventScroll: true });
  main.dataset.text = asText(said);
  is('done');
}

async function begin() {
  const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
  if (phone || !globalThis.MediaStreamTrackProcessor) {
    show(h1(phone ? 'This one needs your laptop' : 'Open this in Chrome on your laptop'), p('The listener in this page takes about 1 GB of memory. Nothing was downloaded.'));
    return is(phone ? 'phone' : 'unable');
  }
  if (!(await ready('how-said').catch(() => true))) return;
  if (!globalThis.crossOriginIsolated) { show(h1('The page couldn’t set itself up'), p('Nothing was downloaded.'), button('Load it again', 'start', () => location.reload(), 'last')); return is('unable'); }
  const ear = await store('have'), have = ear && await kept('have'), mb = ear ? 61 : 226;
  show(h1('How you say it, beside what you say'), p('Talk for a minute or two, about anything. Then you see your words twice: as Claude gets them today, and with the silences, the words you lean on and the changes of pace.'),
    p(`Your voice stays in this page and is gone when you close it. Nothing is sent, and your words leave only if you copy them. ${have ? 'The listener is already here.' : `${ear ? 'The listener is here. A small second one, for when each word was said,' : 'It'} downloads once, ${mb} MB.`}`, 'small'),
    button(have ? 'Start talking' : `Download ${mb} MB and start`, 'start', talk, 'last'));
  if (have) main.append(button('Delete the 226 MB', 'drop', async () => { await Promise.all([store('drop'), kept('drop')]); begin(); }, 'quiet', 'delete'));
  main.querySelector('#start').focus({ preventScroll: true });
  is('start');
}
begin();
