/**
 * The ears of the pages that hear how something is said (how-said.html, ADR 0144; how-said-talk.html, 0151): the microphone, the two listeners, and what shows at
 * every moment that he is heard. What is made of the words is each page's own.
 */
import { pageEar } from './page-ear.js';
import { features, pieces as spelled } from './hear.js';
import { ENGINE, ready, second, worker } from './page-store.js';
import { AT, FILES } from './reader-files.js';

const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const h1 = (textContent) => el('h1', { textContent }), p = (textContent, className = '') => el('p', { textContent, className });
/** What a microphone that is on never gives for long: even a quiet room hums. Below this for a few seconds it is muted, or gone. */
const NOTHING = 1e-4, DEAF_SEC = 4;
/** Long enough to have said something, s. */
const NO_VOICE_SEC = 8;

/** Two low tones, for eyes that are elsewhere. */
function alarm() {
  const c = new AudioContext();
  for (const at of [0, 0.35]) { const o = new OscillatorNode(c, { frequency: 330, type: 'triangle' }), g = new GainNode(c, { gain: 0.3 }); o.connect(g).connect(c.destination); o.start(at); o.stop(at + 0.22); }
  setTimeout(() => c.close(), 1000);
}
/** Is he heard, at every moment: a bar that moves with his voice, the name of the microphone, and a shout when no sound comes. @param {MediaStreamTrack} track @param {() => boolean} voice some words came */
function hearing(track, voice, title) {
  const bar = el('i'), says = el('b', { textContent: 'Listening' }), shout = el('div', { className: 'shout', hidden: true }), node = el('div', { className: 'ear' }, el('span', {}, bar), says, el('small', { textContent: track.label }));
  const from = performance.now();
  let last = from, level = 0, deaf = false, lost = 0, quiet = false;
  shout.setAttribute('role', 'alert');
  node.ariaLive = 'off';
  const look = () => {
    const now = performance.now(), gone = (now - last) / 1000, was = deaf;
    if (quiet) last = now; // while the page itself talks, the browser takes that voice out, and may take out everything
    deaf = track.muted || gone > DEAF_SEC;
    const unsure = !deaf && !voice() && now - from > NO_VOICE_SEC * 1000;
    says.textContent = deaf ? 'No sound' : level > 0.12 ? 'I hear you' : lost ? `I hear you again. ${lost} s were lost.` : 'Listening';
    node.classList.toggle('deaf', deaf);
    if (deaf) lost = Math.round(gone);
    if (deaf && !was) { alarm(); shout.replaceChildren(el('strong', { textContent: 'I can’t hear you' }), 'No sound comes from the microphone. Is it muted, or off for this page? What you say now is lost.'); }
    else if (unsure && shout.hidden) shout.replaceChildren(el('strong', { textContent: 'No words yet' }), `I listen through “${track.label}”. Is that the right one? Click the icon left of the address to pick another.`);
    shout.hidden = !deaf && !unsure;
    document.title = deaf ? `No sound! ${title}` : title;
  };
  const clock = setInterval(look, 200);
  return { node, shout, close: () => { clearInterval(clock); document.title = title; }, still: (is) => { quiet = is; last = performance.now(); }, give: (x) => {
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
export const kept = (k) => new Promise((ok) => { const w = second(), end = (is) => { w.terminate(); ok(is); }; w.onmessage = ({ data: d }) => end(d.is); w.onerror = () => end(false); w.postMessage({ k, files: FILES }); });

/**
 * The microphone and both listeners, ready to hear. @param {{show: (...kids: Node[]) => void, heard: (x: Float32Array) => void, line: (d: {text: string, done: boolean, at: string, from: number, sec: number}) => void, voice: () => boolean, title: string}} o
 *   heard: each piece of sound; line: words of a line, growing or whole, its times counted from start(); voice: some words came; title: the page's
 * @returns {Promise<object>} ear: what shows that he is heard; read and of: for timer() in word-times.js; died: fails when a listener does; start, end, close
 */
export async function listen({ show, heard, line, voice, title }) {
  const bar = el('progress', { max: 1, value: 0 }), note = p('Starting', 'small');
  bar.setAttribute('aria-label', 'How much has come');
  let track = null, ears = null, lock = null, ear = null, small = null;
  const close = () => { ear?.close(); ears?.close(); small?.close(); track?.stop(); lock?.release?.(); };
  try {
    show(h1('Allow the microphone'), p('Chrome asks at the top left of the window.'));
    track = (await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: false, autoGainControl: false } })).getAudioTracks()[0]; // with its gain evened out, a loud word is no louder than the rest
    lock = await navigator.wakeLock?.request('screen').catch(() => null);
    show(h1('Getting ready to listen'), bar, note);
    const died = new Promise((_, no) => {
      const loads = {}, share = (who, d) => { loads[who] = d; const all = Object.values(loads), got = all.reduce((s, q) => s + q.got, 0), whole = all.reduce((s, q) => s + q.all, 0); bar.value = got / whole; note.textContent = got < whole ? `${Math.round(got / 1e6)} of ${Math.round(whole / 1e6)} MB` : 'All here. Waking it up.'; };
      small = reader((d) => share('reader', d), no);
      ears = pageEar({ engine: ENGINE, worker, sound: async () => track, every: 0.3, heard: (x) => { ear?.give(x); heard(x); }, tell: (k, d) => {
        if (k === 'loading' && d.all) share('listener', d);
        if (k === 'line') line(d);
        if (k === 'fail') no(new Error(d.why));
      } });
    });
    died.catch(() => {}); // whoever waits for it hears it
    const of = await Promise.race([Promise.all([small.loaded, ears.load()]).then(([map]) => map), died]);
    ear = hearing(track, voice, title);
    return { ear, of, died, close, read: small.read, start: () => new ears.Recognition().start(), end: () => ears.end() };
  } catch (err) { close(); throw err; }
}

/** What stands in the way before anything is downloaded, shown with its way out. @param {(...kids: Node[]) => void} show @returns {Promise<'phone'|'unable'|'stuck'|'again'|null>} again: it is loading once more by itself; stuck: a press that loads it again may help; null: nothing */
export async function begins(show) {
  const phone = matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 900;
  if (phone || !globalThis.MediaStreamTrackProcessor) {
    show(h1(phone ? 'This one needs your laptop' : 'Open this in Chrome on your laptop'), p('The listener in this page takes about 1 GB of memory. Nothing was downloaded.'));
    return phone ? 'phone' : 'unable';
  }
  if (!(await ready('how-said').catch(() => true))) return 'again';
  if (globalThis.crossOriginIsolated) return null;
  show(h1('The page couldn’t set itself up'), p('Nothing was downloaded.'));
  return 'stuck';
}
