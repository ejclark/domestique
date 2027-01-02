#!/usr/bin/env node
/**
 * A made-up lifter talks to real Chrome through a real microphone, as the machine sees it (ADR 0133). The practice workouts hand the page finished words, so
 * they can't tell a recogniser that crawls or has gone deaf. Here a computer voice plays into a sound card made of software, Chrome's own speech
 * service writes it down, and our listener (src/talk-listen.ts) makes lines of it. Made-up words only: they go to Google, as his own do in Chrome.
 *
 *   node tools/look/ask.mts run tools/mic/run.mts --out "{out}" --plan '[["ramble",60,0.6],["quiet",10],["test",3,4]]'
 *   ... --music 0.2       music of our own under it, that loud (1 is as loud as the voice)
 *   ... --gym 0.5         heavy breath, grunts and iron in every pause, that loud: sounds like speech, and no word in it
 *   ... --coach 0.3       a second voice counts aloud beside him, as the speakers do
 *   ... --net '[[60,90,"off"],[120,200,"24kbit"]]'   the line out is dead, or that narrow, from second to second
 *   ... --way local       Chrome writes it down on the machine itself (processLocally); --way track: from a sound track of the page's
 *   ... --voice slt --seed 2 --fresh 60 (a new session every so many seconds) --netlog (counts Chrome's calls to the service) --window (a real window, not headless)
 *
 *   ... --app              the whole lifting page, bundled as it goes out, in place of the listener alone; --tap '["No"]' presses those buttons first
 *   ... --plan workout --minutes 50     THE FITNESS TEST: half an hour of talk as he does it, judged by what he'd notice (MARKS, talk.mts). For a change
 *                         to the listener; it blocks nothing, since Google's service has bad days of its own. What blocks a release is the same talk on a measured copy (chrome.mts)
 *
 * events.jsonl has every event of the browser and of the listener with its second; said.json what was said when; summary.json how it went.
 *   ... --file            the sound goes in as a track of the page's own, with no sound card: the only way on a Mac (ask.mts ... --machine mac)
 *   ... --engine moonshine-small   a recogniser inside the page in place of Chrome's (moonshine-tiny|small|medium, src/page-ear.ts; none: nobody listens); --terms done,ready; --tune '{"vad_window_duration":"0.2"}' --every 0.1 --cut 3 (tenths of a second of quiet that end a line)
 *   ... --plan orders     short orders in four rooms, judged by what the app makes of them (orders.mts)
 *   ... --ear f.js        another listener of ours in place of src/talk-listen.ts: before and after with the same talk
 * Without --file it needs a sound card it can make up, so Linux: GitHub's machine, never somebody's own.
 */
import { spawn, spawnSync, execFileSync } from 'node:child_process';
import { served } from '../ts/js.mts';
import { copyFileSync, cpSync, existsSync, mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { Cdp, findChrome, serve } from '../e2e/run.mts';
import { ROOMS, obeyed, orders } from './orders.mts';
import { WORKOUT, dice, fared, fitness, lines, sum, unfit, written } from './talk.mts';

const a = process.argv.slice(2), opt = (f, d?) => (a.includes(f) ? a[a.indexOf(f) + 1] : d), has = (f) => a.includes(f);
const out = resolve(opt('--out', 'mic')), RATE = 16000, MAC = process.platform === 'darwin';
mkdirSync(out, { recursive: true });
const sh = (cmd, args, o = {}) => execFileSync(cmd, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], ...o }).trim();
const root = (...args) => sh('sudo', args);
const rest = (ms) => new Promise((ok) => { setTimeout(ok, ms); });

/* ---------- the voice ---------- */

/** Without the quiet at either end. */
const trim = (x) => { const loud = (v) => Math.abs(v) > 180, a = x.findIndex(loud), b = x.findLastIndex(loud); return a < 0 ? x : x.slice(a, b + 1); };
/** One line read aloud, as numbers. */
function read(text, speaker, dir) {
  const f = join(dir, 'line.wav');
  if (MAC) {
    sh('say', ['-v', speaker === 'pico' ? 'Alex' : speaker, '-r', '175', '-o', join(dir, 'line.aiff'), text]);
    sh('afconvert', ['-f', 'WAVE', '-d', `LEI16@${RATE}`, '-c', '1', join(dir, 'line.aiff'), f]);
    const b = readFileSync(f), at = b.indexOf('data') + 8;
    return trim(new Int16Array(b.buffer.slice(b.byteOffset + at, b.byteOffset + b.length - ((b.length - at) % 2))));
  }
  if (speaker === 'pico') sh('pico2wave', ['-l', 'en-US', '-w', f, text]);
  else sh('espeak-ng', ['-v', speaker, '-s', '165', '-w', f, text]);
  const raw = execFileSync('ffmpeg', ['-v', 'error', '-i', f, '-ac', '1', '-ar', String(RATE), '-af', 'silenceremove=start_periods=1:start_threshold=-45dB,areverse,silenceremove=start_periods=1:start_threshold=-45dB,areverse', '-f', 's16le', '-'], { maxBuffer: 64e6 });
  return new Int16Array(raw.buffer.slice(raw.byteOffset, raw.byteOffset + raw.length - (raw.length % 2)));
}
/** Four chords and a beat, made here: no words, nobody's song. */
function band(n) {
  const x = new Float32Array(n), CH = [[220, 277, 330], [196, 247, 294], [175, 220, 262], [165, 208, 247]];
  let seed = 7;
  for (let i = 0; i < n; i += 1) {
    const t = i / RATE, beat = t % 0.5, c = CH[Math.floor(t / 2) % 4];
    seed = (seed * 16807) % 2147483647;
    x[i] = c.reduce((s, f) => s + Math.sin(2 * Math.PI * f * t) + 0.4 * Math.sin(4 * Math.PI * f * t), 0) / 6 + Math.sin(2 * Math.PI * 60 * t) * Math.exp(-beat * 14) * 0.9 + (seed / 2147483647 - 0.5) * Math.exp(-((t + 0.25) % 0.5) * 30) * 0.5;
  }
  return x;
}
/** What a lifter sounds like when he says nothing: a breath in and out, a grunt, iron on iron. Made here. */
function effort(what: 'breath'|'grunt'|'clank', rnd) {
  const long = { breath: 1.6, grunt: 0.6, clank: 0.9 }[what], n = Math.round(long * RATE), x = new Float32Array(n), pitch = 95 + rnd() * 30, tones = [523, 1187, 1911, 2743, 4021].map((f) => f * (0.95 + rnd() * 0.1));
  let low = 0, a1 = 0, a2 = 0, phase = 0;
  for (let i = 0; i < n; i += 1) {
    const t = i / RATE, u = t / long, hiss = rnd() * 2 - 1;
    if (what === 'breath') { low += 0.35 * (hiss - low); x[i] = low * 0.6 * (u < 0.4 ? Math.sin((Math.PI * u) / 0.4) * 0.6 : Math.sin((Math.PI * (u - 0.4)) / 0.6)); }
    else if (what === 'clank') x[i] = tones.reduce((s, f, k) => s + Math.sin(2 * Math.PI * f * t) * Math.exp(-t * (6 + k * 4)), 0) * 0.25 + hiss * Math.exp(-t * 90) * 0.5;
    else { // a buzz of the throat through an open mouth, about 600 Hz
      phase = (phase + (pitch * (1.15 - 0.3 * u)) / RATE) % 1;
      const y = (phase < 0.1 ? 1 : 0) + hiss * 0.08 + 1.93 * Math.cos((2 * Math.PI * 600) / RATE) * a1 - 0.93 * a2;
      [a2, a1] = [a1, y];
      x[i] = y * Math.sin(Math.PI * Math.min(1, u * 1.1) ** 0.6);
    }
  }
  const top = x.reduce((m, v) => Math.max(m, Math.abs(v)), 0), loud = { breath: 0.35, grunt: 0.6, clank: 0.8 }[what]; // a voice peaks at about 0.6
  return x.map((v) => (v / top) * loud);
}
/** Another pitch and pace of the same voice: another person, or the same one tired. */
const bend = (x, by) => { const n = Math.floor(x.length / by), y = new Int16Array(n); for (let i = 0; i < n; i += 1) { const p = i * by, k = Math.floor(p); y[i] = x[k] + ((x[k + 1] ?? x[k]) - x[k]) * (p - k); } return y; };
/** One word said by somebody real: Google's Speech Commands, test set (CC BY 4.0, storage.googleapis.com/download.tensorflow.org). */
function person(word, rnd, dir) {
  const box = join(dir, 'people'), one = ['yes', 'no', 'go'].includes(word);
  if (!existsSync(box)) { mkdirSync(box); sh('curl', ['-sSf', '-o', join(dir, 'p.tgz'), 'https://storage.googleapis.com/download.tensorflow.org/data/speech_commands_test_set_v0.02.tar.gz']); sh('tar', ['xzf', join(dir, 'p.tgz'), '-C', box]); }
  const at = join(box, one ? word : '_unknown_'), all = readdirSync(at).filter((f) => one || f.startsWith(`${word}_`)).sort(), b = readFileSync(join(at, all[Math.floor(rnd() * all.length)]));
  const x = new Int16Array(b.buffer.slice(b.byteOffset + 44, b.byteOffset + b.length)), top = x.reduce((m, v) => Math.max(m, Math.abs(v)), 1);
  return x.map((v) => (v / top) * 16000); // as loud as the computer voice
}
/** A song of our own with words in it, some of them his: a voice on four notes. */
function song(dir) {
  const WORDS = 'oh we are ready ready to go eight more miles on a road of snow and the night is long but the work is done hold on tight for another one'.split(' '), out = [];
  WORDS.forEach((w, i) => out.push(...bend(read(w, MAC ? 'Samantha' : 'en-us+f3', dir), 0.62 * [1, 1.12, 1.26, 1.12, 1.33, 1.26, 1, 0.94][i % 8]), ...new Int16Array(i % 8 === 7 ? 9600 : 800)));
  return Int16Array.from(out);
}
/** The whole of it as one wave file, and what is said when. */
function record(plan, dir) {
  const parts = [], said = [];
  let at = RATE * 3;
  const seed = Number(opt('--seed', '1')), luck = dice(seed + 50), rooms = [];
  for (const l of plan === 'orders' ? orders(seed, opt('--rooms')?.split(',')) : lines(plan, seed)) {
    const w = !l.text ? new Int16Array(0) : l.human ? person(l.text, luck, dir) : bend(read(l.text, opt('--voice', 'pico'), dir), l.pitch ?? 1);
    if (l.room && rooms.at(-1)?.room !== l.room) rooms.push({ room: l.room, from: at });
    if (l.text) said.push({ text: l.text, kind: l.kind, room: l.room, human: l.human, from: at / RATE, to: (at + w.length) / RATE });
    parts.push([at, w]);
    at += w.length + Math.round(l.gap * RATE);
  }
  const n = at + RATE * 8, mix = new Float32Array(n), gym = Number(opt('--gym', '0')), rnd = dice(5);
  if (gym) for (let k = 0, s = 2; s * RATE < n; s += 1.5 + rnd() * 3) {
    const what = (['breath', 'grunt', 'breath', 'clank'] as const)[(k += 1) % 4];
    if (said.some((l) => s < l.to + 0.2 && s + 1.6 > l.from - 0.2)) continue; // never over his words: then a line lost could be the noise's doing
    effort(what, rnd).forEach((v, i) => { if (s * RATE + i < n) mix[Math.round(s * RATE) + i] += v * gym; });
  }
  for (const [p, w] of parts) for (let i = 0; i < w.length; i += 1) mix[p + i] += w[i] / 32768;
  for (const [k, { room, from }] of rooms.entries()) { // each room has its own noise, from its first second to the next room's
    const to = rooms[k + 1]?.from ?? n, put = (f) => { for (let i = from; i < to; i += 1) mix[i] += f(i - from); };
    if (room === 'gym') for (let s = from + RATE, j = 0; s < to - 2 * RATE; s += Math.round((1.5 + rnd() * 3) * RATE), j += 1) effort((['breath', 'grunt', 'breath', 'clank'] as const)[j % 4], rnd).forEach((v, i) => { mix[s + i] += v * 0.6; });
    if (room === 'music') { const b = band(to - from); put((i) => b[i] * 0.18); }
    if (room === 'song') { const b = band(to - from), v = song(dir); put((i) => b[i] * 0.1 + (v[i % (v.length + RATE * 2)] ?? 0) / 32768 * 0.35); }
  }
  const music = Number(opt('--music', '0')), coach = Number(opt('--coach', '0'));
  if (music) { const b = band(n); for (let i = 0; i < n; i += 1) mix[i] += b[i] * music * 0.35; }
  if (coach) for (let s = 6, k = 1; s * RATE < n - RATE * 4; s += k % 8 ? 4 : 22, k += 1) {
    const w = read(k % 8 ? `${k % 8}.` : 'Eight. Weights to your chest. Rest now, ninety seconds.', 'en-us+f3', dir), p = s * RATE;
    for (let i = 0; i < w.length && p + i < n; i += 1) mix[p + i] += (w[i] / 32768) * coach;
  }
  const data = Buffer.alloc(44 + n * 2);
  data.write('RIFF', 0); data.writeUInt32LE(36 + n * 2, 4); data.write('WAVEfmt ', 8); data.writeUInt32LE(16, 16); data.writeUInt16LE(1, 20); data.writeUInt16LE(1, 22);
  data.writeUInt32LE(RATE, 24); data.writeUInt32LE(RATE * 2, 28); data.writeUInt16LE(2, 32); data.writeUInt16LE(16, 34); data.write('data', 36); data.writeUInt32LE(n * 2, 40);
  for (let i = 0; i < n; i += 1) data.writeInt16LE(Math.round(Math.max(-1, Math.min(1, mix[i] * 0.8)) * 32767), 44 + i * 2);
  const f = join(dir, 'said.wav');
  writeFileSync(f, data);
  return { f, said, seconds: n / RATE };
}

/* ---------- the sound card and the line out ---------- */

function card() {
  root('apt-get', 'update', '-qq');
  root('apt-get', 'install', '-y', '-qq', 'pulseaudio', 'pulseaudio-utils', 'libttspico-utils', 'espeak-ng', 'ffmpeg', 'xvfb');
  try { sh('pulseaudio', ['--start', '--exit-idle-time=-1']); } catch { /* it runs already */ }
  sh('pactl', ['load-module', 'module-null-sink', 'sink_name=mouth', 'rate=48000']);
  sh('pactl', ['load-module', 'module-remap-source', 'master=mouth.monitor', 'source_name=mic', 'source_properties=device.description=Mic']);
  sh('pactl', ['load-module', 'module-null-sink', 'sink_name=ears']);
  sh('pactl', ['set-default-source', 'mic']);
  sh('pactl', ['set-default-sink', 'ears']); // what Chrome itself plays doesn't reach the microphone
}
/** The line out: "off" is dead, "24kbit" that narrow, null as it was. Only the web's own port, so the machine stays in reach. */
function line(how) {
  const dev = /dev (\S+)/.exec(sh('ip', ['route', 'show', 'default']))[1];
  for (const p of ['tcp', 'udp']) for (const c of ['OUTPUT', 'INPUT']) try { root('iptables', '-D', c, '-p', p, c === 'OUTPUT' ? '--dport' : '--sport', '443', '-j', 'DROP'); } catch { /* wasn't there */ }
  try { root('tc', 'qdisc', 'del', 'dev', dev, 'root'); } catch { /* wasn't there */ }
  if (how === 'off') for (const p of ['tcp', 'udp']) for (const c of ['OUTPUT', 'INPUT']) root('iptables', '-I', c, '-p', p, c === 'OUTPUT' ? '--dport' : '--sport', '443', '-j', 'DROP');
  else if (how) root('tc', 'qdisc', 'add', 'dev', dev, 'root', 'tbf', 'rate', how, 'burst', '4kb', 'latency', '4000ms');
}

/**
 * What Chrome sent to the speech service and what came back, second by second: tells a line out that is too narrow from a service that is slow. The
 * address holds Chrome's own key, so only sizes and seconds leave here. @param raw Chrome's net log
 */
function calls(raw: string) {
  let j;
  try { j = JSON.parse(raw); } catch { j = JSON.parse(`${raw.trim().replace(/,$/, '')}]}`); } // cut off as Chrome closed
  const T = Object.fromEntries(Object.entries(j.constants.logEventTypes).map(([k, v]) => [v, k])), of = new Map(), rows = [];
  for (const e of j.events) {
    const url = e.params?.url ?? '', k = T[e.type], way = /full-duplex\/v1\/(up|down)/.exec(url)?.[1];
    if (way && !of.has(e.source.id)) { of.set(e.source.id, { way, n: of.size }); rows.push([Number(e.time), of.size - 1, way, 'asked', 0]); }
    const s = of.get(e.source.id);
    if (!s) continue;
    const size = e.params?.byte_count ?? e.params?.result ?? e.params?.net_error ?? null;
    if (/BYTES_READ|UPLOAD_DATA_STREAM_READ|BYTES_SENT|DATA_SENT|FAILED|CANCELLED/.test(k) && size !== null) rows.push([Number(e.time), s.n, s.way, k, size]);
  }
  const t0 = rows[0]?.[0] ?? 0, sums: Loose = {};
  for (const [t, n, way, k, size] of rows) { const at = `${n} ${way} ${k}`; (sums[at] ??= {})[Math.floor((t - t0) / 1000)] = (sums[at][Math.floor((t - t0) / 1000)] ?? 0) + size; }
  return sums;
}

/** What Chrome says of itself may hold its own key: nothing public does. */
const clean = (x) => x.replace(/key=[^&\s"]+/gi, 'key=').replace(/AIza[\w-]+/g, 'AIza');

/* ---------- the page ---------- */

/** The browser's recogniser as we wear it. r: the real one, of which Chrome also takes a track to hear, and whether to work on the machine itself. */
export type Worn = { r: EventTarget & { interimResults: boolean; start(track?: MediaStreamTrack): void }; processLocally?: boolean };

/** Page code, before any of the page's own: the browser's recogniser, every event of it written down. on: the page's own code gets it too, not knowing. */
function wear({ on }) {
  const log = (window.micLog = []), Real = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  const add = (window.micAdd = (k, d = {}) => log.push({ t: Math.round(performance.now()) / 1000, k, ...d }));
  window.micMark = (k) => add(k);
  let n = 0;
  class Ears {
    declare r: Worn['r'];
    constructor() {
      const r = new Real(), id = (n += 1);
      this.r = r;
      for (const e of ['start', 'audiostart', 'soundstart', 'speechstart', 'speechend', 'soundend', 'audioend', 'end', 'nomatch', 'error']) r.addEventListener(e, (x) => { add(e, { id, ...(x.error ? { error: x.error, message: x.message } : {}) }); });
      r.addEventListener('result', (e) => add('result', { id, i: e.resultIndex, n: e.results.length, got: [...e.results].slice(e.resultIndex).map((x) => [x.isFinal ? 1 : 0, Math.round(x[0].confidence * 100) / 100, x[0].transcript]) }));
      for (const e of ['start', 'result', 'soundstart', 'speechstart', 'error', 'end']) r.addEventListener(e, (x) => this[`on${e}`]?.(x));
      return new Proxy(this, { set: (o, k: string, v) => { if (`${k}`.startsWith('on')) o[k] = v; else r[k] = v; return true; }, get: (o, k) => (String(k).startsWith('on') ? o[k] : typeof r[k] === 'function' ? r[k].bind(r) : r[k] ?? o[k]) });
    }
  }
  window.micEars = Ears;
  if (on) window.SpeechRecognition = window.webkitSpeechRecognition = Ears;
}

/** Page code: our listener over the browser's own recogniser, every event of both written down. */
async function listen({ way, fresh, file, ear, interim, props }) {
  const add = window.micAdd, t = () => performance.now() / 1000, Real = window.SpeechRecognition ?? window.webkitSpeechRecognition;
  if (way === 'local') {
    const o = { langs: ['en-US'], processLocally: true };
    add('local', { before: await Real.available?.(o) });
    const at = t();
    add('local', { installed: await Real.install?.(o), took: t() - at, after: await Real.available?.(o) });
  }
  let track = null;
  if (way === 'track') {
    const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    [track] = stream.getAudioTracks();
    const ac = new AudioContext(), an = ac.createAnalyser(), buf = new Float32Array(2048);
    ac.createMediaStreamSource(stream).connect(an);
    setInterval(() => { an.getFloatTimeDomainData(buf); add('level', { rms: Math.round(Math.hypot(...buf) / Math.sqrt(buf.length) * 1e4) / 1e4 }); }, 1000);
  }
  if (file) { // read whole now, played when the clock starts
    const ac = new AudioContext(), out = ac.createMediaStreamDestination(), src = ac.createBufferSource();
    src.buffer = await ac.decodeAudioData(await (await fetch('/tools/mic/said.wav')).arrayBuffer());
    src.connect(out);
    [track] = out.stream.getAudioTracks();
    window.micPlay = () => { src.start(); };
  }
  const Ears = window.micEars;
  const Recognition = class extends Ears {
    constructor() {
      const p: unknown = super(); // Ears hands back its proxy
      if (way === 'local') (p as Worn).processLocally = true;
      for (const [k, v] of Object.entries(props)) Object.defineProperty((p as Worn).r, k, { set() {}, get: () => v }), Reflect.set(Object.getPrototypeOf((p as Worn).r), k, v, (p as Worn).r);
      if (!interim) Object.defineProperty((p as Worn).r, 'interimResults', { set() {}, get: () => false });
      if (track) { const start = (p as Worn).r.start.bind((p as Worn).r); (p as Worn).r.start = () => start(track); }
      return p as Worn;
    }
  };
  const { Listener } = await import(ear);
  const make = () => new Listener({ Recognition, tends: !window.micEngine, onHeard: (text, conf, over, w) => add('heard', { text, conf, open: Math.round(w.openMs) / 1000, early: w.early, late: w.late }), onWords: (text) => add('words', { text }), onState: (state) => add('state', { state }), onSame: () => add('same') });
  window.ears = make();
  window.ears.start();
  if (fresh) setInterval(() => { window.ears.stop(); window.ears = make(); window.ears.start(); }, fresh * 1000);
  return navigator.userAgent;
}

/** The app as it goes out, built and bundled by the release's own script. */
function build(from, dir) {
  const site = join(dir, 'site'), r = spawnSync('bash', [join(from, '.github/workflows/build-site.sh'), from, site, 'a5'.repeat(20)], { encoding: 'utf8' });
  if (r.status || /NOT bundled/.test(r.stderr)) throw new Error(`the app wasn't built: ${r.stderr.slice(-400)}`);
  return site;
}
/** The lifting page itself, a workout begun, its own microphone open. */
async function lift(p, base) {
  await p.send('Emulation.setDeviceMetricsOverride', { width: 1512, height: 860, deviceScaleFactor: 1, mobile: false });
  await p.go(`${base}strength.html`);
  await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page', 60000);
  if (await p.evaluate(`/off/i.test(document.getElementById('buddy-title')?.textContent ?? '')`)) await p.tap('#buddy-row');
  await p.tap('#start');
  for (const word of JSON.parse(opt('--tap', '[]'))) { // on past the first questions, without a word: the button that begins with this
    await rest(2500);
    console.log(word, await p.evaluate(`(() => { const all = [...document.querySelectorAll('button')].filter((b) => b.checkVisibility()), b = all.find((x) => x.textContent.trim().startsWith(${JSON.stringify(word)})); b?.click(); return b ? 'tapped' : all.map((x) => x.textContent.trim().slice(0, 20)).join(' | '); })()`));
  }
}
/** What the page itself wrote down, on the same clock: each line it heard and what it said of the microphone; and where the workout stands at the end. */
async function told(p) {
  const { K } = await import('../../src/saved-keys.ts');
  const r = await p.evaluate(`({ origin: performance.timeOrigin, kept: JSON.parse(localStorage.getItem(${JSON.stringify(K.buddyLog)}) ?? '[]'), end: { screen: document.getElementById('live').dataset.screen, over: !document.getElementById('summary').hidden, mic: document.getElementById('buddy-mic').dataset.state } })`);
  console.log(`the page at the end: ${JSON.stringify(r.end)}`);
  return r.kept.flatMap((w) => w.lines.filter(([, k]) => k === 'heard' || k === 'mic').map(([ms, k, d]) => ({ t: Math.round(w.at + ms - r.origin) / 1000, k: k === 'mic' ? 'state' : k, ...(k === 'mic' ? { state: d.state } : { text: d.mine ?? d.text ?? '', act: d.act }) })));
}

/** The recogniser inside the page takes the browser's place before any code of the page's runs. "none": no recogniser at all, to see what the page costs without. */
const inPage = (name) => `window.micEngine = ${JSON.stringify(name)};${name === 'none' ? 'delete window.SpeechRecognition; delete window.webkitSpeechRecognition; window.SpeechRecognition = class extends EventTarget { start() { this.dispatchEvent(new Event("start")); this.dispatchEvent(new Event("audiostart")); } stop() {} abort() {} };' : `(() => { ${String(served(join(import.meta.dirname, '../../src/page-ear.ts'))).replace(/^export /gm, '')}
const tell = (k, d = {}) => window.micAdd(k === 'ready' || k === 'fail' ? 'engine' : k, k === 'ready' ? { name: ${JSON.stringify(name)}, took: d.took } : k === 'pass' ? { busy: Math.round(d.busy * 1000) / 1000, sound: d.sound } : d); window.SpeechRecognition = pageEar({ tell, ...${JSON.stringify({ engine: '/tools/mic/engine/index.js', size: name.split('-')[1], terms: opt('--terms')?.split(','), tune: JSON.parse(opt('--tune', '{}')), every: Number(opt('--every', '0.3')), cut: Number(opt('--cut', '0')) })}, worker: () => new Worker('/tools/mic/page-ear-worker.js', { type: 'module' }) }).Recognition; })()`}`;
/** The engine as its makers give it out, and our worker around it, beside the page. */
function fit(home, dir) {
  const to = join(home, 'tools/mic'), box = join(dir, 'box');
  mkdirSync(join(to, 'engine'), { recursive: true });
  mkdirSync(box);
  writeFileSync(join(to, 'page-ear-worker.js'), served(join(import.meta.dirname, '../../two-mics-worker.ts')));
  sh('npm', ['pack', '@moonshine-ai/moonshine-wasm@0.1.6', '--pack-destination', dir, '--silent']);
  sh('tar', ['xzf', join(dir, 'moonshine-ai-moonshine-wasm-0.1.6.tgz'), '-C', box]);
  cpSync(join(box, 'package/dist'), join(to, 'engine'), { recursive: true });
}
/** Page code, for the whole page on a machine whose sound card can't be made up: whoever asks for the microphone gets the talk. Chrome's own recogniser never asks, so it hears nothing here. */
function given() {
  let ac = null, src = null, box = null;
  navigator.mediaDevices.getUserMedia = async () => {
    if (!ac) {
      ac = new AudioContext();
      box = ac.createMediaStreamDestination();
      src = ac.createBufferSource();
      src.buffer = await ac.decodeAudioData(await (await fetch('/tools/mic/said.wav')).arrayBuffer());
      src.connect(box);
    }
    return new MediaStream(box.stream.getAudioTracks().map((t) => t.clone()));
  };
  window.micPlay = () => { src?.start(); };
}
/** Page code: when each picture was drawn, as gaps between them. */
function pictures() {
  const gaps = (window.micGaps = []);
  let at = 0;
  requestAnimationFrame(function next(t) { if (at) gaps.push(Math.round((t - at) * 10) / 10); at = t; requestAnimationFrame(next); });
}
/** Page code: what draws in 3D here, and the 3D pictures on the page now, by their size. */
const drawnBy = `(() => { const g = document.createElement('canvas').getContext('webgl2'), x = g?.getExtension('WEBGL_debug_renderer_info'); return { card: g ? g.getParameter(x ? x.UNMASKED_RENDERER_WEBGL : g.RENDERER) : null, canvases: [...document.querySelectorAll('canvas')].map((c) => [c.width, c.height, c.id || c.className]) }; })()`;
/** How evenly it was drawn: gaps in ms, half of them shorter, and so on. */
function even(gaps) {
  const g = [...gaps].sort((a, b) => a - b), at = (q) => g[Math.floor(g.length * q)] ?? null, all = g.reduce((s, x) => s + x, 0);
  return { pictures: g.length, aSecond: Math.round((g.length / all) * 10000) / 10, half: at(0.5), nineteen: at(0.95), ninetyNine: at(0.99), worst: g.at(-1) ?? null, stuckMs: Math.round(g.filter((x) => x > 100).reduce((s, x) => s + x, 0)) };
}
/** What the browser has used so far: seconds of processor, and memory now, by its parts. */
async function used(cdp) {
  const { processInfo } = await cdp.send('SystemInfo.getProcessInfo'), rows = Object.fromEntries(sh('ps', ['-axo', 'pid=,rss=']).split('\n').map((l) => l.trim().split(/\s+/).map(Number)));
  const by: Loose = {};
  for (const { type, id, cpuTime } of processInfo) { const b = (by[type] ??= { cpu: 0, mb: 0 }); b.cpu += cpuTime; b.mb += Math.round((rows[id] ?? 0) / 1024); }
  return by;
}

async function main() {
  if (!process.env.GITHUB_ACTIONS) throw new Error('only on GitHub\'s machine (tools/look/ask.mts): it installs things, takes over the sound and can cut the line out');
  const engine = opt('--engine'), plan = opt('--plan') === 'orders' ? 'orders' : opt('--plan') === 'workout' ? WORKOUT : JSON.parse(opt('--plan', '[["ramble",40,0.6],["quiet",6],["test",3,4]]')), net = JSON.parse(opt('--net', '[]')), way = opt('--way', 'service');
  const file = has('--file') || MAC;
  if (!file) card(); else if (!MAC) { root('apt-get', 'update', '-qq'); root('apt-get', 'install', '-y', '-qq', 'libttspico-utils', 'espeak-ng', 'ffmpeg', 'xvfb'); }
  const dir = mkdtempSync(join(tmpdir(), 'mic-')), { f, said, seconds } = record(plan, dir);
  const chrome = findChrome() ?? (MAC ? '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome' : null);
  if (!chrome) throw new Error('no Chrome here');
  console.log(sh(chrome, ['--version']), `| ${Math.round(seconds)} s of talk, ${said.length} lines`);
  const netlog = join(dir, 'net.json');
  const proc = spawn(has('--window') ? 'xvfb-run' : chrome, [...(has('--window') ? ['-a', chrome] : ['--headless=new']), '--no-sandbox', '--no-first-run', '--no-default-browser-check', '--use-fake-ui-for-media-stream', '--autoplay-policy=no-user-gesture-required', ...(has('--netlog') ? [`--log-net-log=${netlog}`] : []), ...(has('--say') ? ['--enable-logging=stderr', '--vmodule=*speech*=2,*soda*=2'] : []), '--remote-debugging-port=0', `--user-data-dir=${join(dir, 'profile')}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const ws = await new Promise<string>((ok, no) => { let err = ''; proc.stderr.on('data', (d) => { err += d; if (has('--say') && err.length < 400000) writeFileSync(join(out, 'chrome.txt'), clean(err)); const m = /DevTools listening on (ws:\/\/\S+)/.exec(err); if (m) ok(m[1]); }); setTimeout(() => no(new Error(clean(err).slice(-400))), 30000).unref(); });
  const from = has('--root') ? resolve(opt('--root')) : resolve(import.meta.dirname, '../..'), app = has('--app'), home = app && !MAC ? build(from, dir) : from; // a Mac's own sed can't bundle it: there it is the same page, file by file
  if (file) copyFileSync(f, join(home, 'tools/mic/said.wav'));
  if (engine && engine !== 'none') fit(home, dir);
  const site = await serve(home, engine ? { 'Cross-Origin-Opener-Policy': 'same-origin', 'Cross-Origin-Embedder-Policy': 'require-corp' } : {}), cdp = await Cdp.open(ws), p = await cdp.page(null, { kept: true });
  let log = [], before = null, load = null;
  process.once('SIGTERM', () => { if (net.length) line(null); process.exit(124); }); // cut off, out of time: the machine still has to send home what there is
  try {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${engine ? inPage(engine) : ''};(${wear})({ on: ${app} });(${pictures})();${app && file ? `(${given})();` : ''}` });
    if (app) await lift(p, site.url);
    else {
      await p.go(`${site.url}src/talk-listen.js`);
      await p.waitFor(`document.readyState === 'complete' && location.pathname.endsWith('.js')`, 'the page');
      console.log(await p.evaluate(`(${listen})(${JSON.stringify({ way, fresh: Number(opt('--fresh', '0')), file, ear: `/${opt('--ear', 'src/talk-listen.js')}`, interim: !has('--whole'), props: JSON.parse(opt('--rec', '{}')) })})`, { userGesture: true }));
    }
    await p.waitFor(`window.micLog.some((x) => x.k === 'audiostart')`, 'the microphone', engine ? 240000 : 60000).catch((e) => console.log(e.message));
    await p.evaluate(`micMark('play'); micGaps.length = 0`);
    before = await used(cdp);
    const t0 = Date.now(), ended = file ? (await p.evaluate('micPlay()'), rest(seconds * 1000)) : new Promise((ok) => { spawn('paplay', ['--device=mouth', '--latency-msec=100', f], { stdio: 'ignore' }).once('exit', ok); });
    const jobs = net.map(async ([from, to, how]) => { await rest(from * 1000 - (Date.now() - t0)); await p.evaluate(`micMark('net ${how}')`); line(how); await rest(to * 1000 - (Date.now() - t0)); line(null); await p.evaluate(`micMark('net back')`); });
    await Promise.all([ended, ...jobs]);
    await rest(6000);
    const shot = await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 60 }).catch(() => null);
    if (shot) writeFileSync(join(out, 'end.jpg'), Buffer.from(shot.data, 'base64'));
    const after = await used(cdp), gaps = await p.evaluate('micGaps');
    load = { seconds, drawnBy: await p.evaluate(drawnBy), pictures: even(gaps), cpu: Object.fromEntries(Object.entries(after).map(([k, v]) => [k, { aSecond: Math.round(((v.cpu - (before[k]?.cpu ?? 0)) / (seconds + 6)) * 1000) / 1000, mb: v.mb }])) };
  } finally {
    if (net.length) line(null);
    log = await p.evaluate('window.micLog').catch(() => []);
    if (app) log = [...log, ...await told(p)].sort((x, y) => x.t - y.t);
    await cdp.send('Browser.close').catch(() => {});
    await rest(1500);
    site.close();
  }
  const zero = log.find((x) => x.k === 'play')?.t ?? 0, ev = log.map((x) => ({ ...x, t: Math.round((x.t - zero) * 1000) / 1000 }));
  writeFileSync(join(out, 'events.jsonl'), `${ev.map((x) => JSON.stringify(x)).join('\n')}\n`);
  writeFileSync(join(out, 'said.json'), `${JSON.stringify(said)}\n`);
  if (has('--netlog')) try {
    writeFileSync(join(out, 'calls.json'), JSON.stringify(calls(readFileSync(netlog, 'utf8')), null, 1));
  } catch { console.log('no net log'); }
  const raw = ev.filter((x) => x.k === 'result').length, counts: Loose = {};
  for (const x of ev) counts[x.k] = (counts[x.k] ?? 0) + 1;
  const heard = ev.filter((x) => x.k === 'heard');
  const how = fitness(said, ev), no = unfit(how), summary = { how, no, engine: engine ?? 'chrome', load, orders: plan === 'orders' ? obeyed(said, ev) : undefined, made: ev.find((x) => x.k === 'engine'), passes: ev.findLast((x) => x.k === 'pass'), plan, net, way, music: opt('--music', '0'), gym: opt('--gym', '0'), coach: opt('--coach', '0'), browser: sum(fared(said, written(ev))), listener: sum(fared(said, written(ev, 'heard'))), results: raw, counts, scraps: heard.filter((x) => x.text.split(' ').length < 3).length, heard: heard.length, errors: ev.filter((x) => x.k === 'error') };
  writeFileSync(join(out, 'summary.json'), `${JSON.stringify(summary, null, 1)}\n`);
  console.log(JSON.stringify(summary));
  if (engine !== 'none' && (!counts.audiostart || !raw)) { console.log('nothing was tried: the microphone never opened, or the service wrote no word'); return 2; }
  console.log(no.length ? `NOT FIT: ${no.join('; ')}` : `fit: ${JSON.stringify(how)}`);
  return no.length ? 1 : 0;
}

main().then((c) => { process.exit(c); }, (e) => { console.error(e.stack); process.exit(2); });
