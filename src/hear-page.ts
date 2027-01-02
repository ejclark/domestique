/**
 * The phone test (hear.html, ADR 0158): one button, then it leads. Can one fast listener serve phone and laptop alike, beside the 3D lifter and the coach's voice?
 * It brings the reader, the finder of speech and the program that runs them (about 62 MB) from this site, checks each file, starts the lifter, has fourteen orders said,
 * four of them while the coach talks, and one sentence, and ends on one verdict and a report to copy. The sound is worked on in hear-worker.ts and thrown away: nothing is kept and nothing is sent.
 */
import { actionNode } from './kit/press/button.ts';
import { LOOK, RATE, verdict } from './hear.ts';
import { COACH, OVER_COACH, SAY, SENTENCE } from './hear-lines.ts';
import { AT, EAR as FILES } from './reader-files.ts';
import { paint, prepare, state } from './strength/in3d.ts';
import { parseHeard } from './strength/heard.ts';

/** So long he has for a line, ms; then it is missed. */
const WAIT_MS = 5000;

const main = document.getElementById('hear');
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const show = (...kids) => { main.replaceChildren(...kids); main.querySelector('button')?.focus({ preventScroll: true }); };
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const press = (...labels) => new Promise((ok) => {
  main.append(el('div', { className: 'two' }, ...labels.map((textContent, i) => actionNode(textContent, { does: 'run', type: 'button', class: i ? 'no' : 'all' }, () => ok(i)))));
  main.querySelector<HTMLElement>('.two button').focus({ preventScroll: true });
});

/** No answer for this long and it says so, instead of a bar that stands still. */
const STALL_MS = 30000;
const soon = (what, name) => { let t; return Promise.race([what, new Promise((_, no) => { t = setTimeout(() => no(new Error(`${name}: no answer`)), STALL_MS); })]).finally(() => clearTimeout(t)); };
/** Are they on the site? Asked before the phone is asked for its microphone. */
const there = () => Promise.all(Object.keys(FILES).map(async (name) => { const r = await soon(fetch(new URL(name, AT), { method: 'HEAD', cache: 'no-store' }), name); if (!r.ok) throw new Error(`${name}: ${r.status}`); }));

async function bring(onShare: (share: number) => void): Promise<Record<string, ArrayBuffer>> {
  const all = Object.values(FILES).reduce((a, [size]) => a + size, 0), got: Loose = {};
  let n = 0;
  for (const [name, [size, sha]] of Object.entries(FILES)) {
    const r = await soon(fetch(new URL(name, AT), { cache: 'no-store' }), name); // or the browser keeps 60 MB of its own accord
    if (!r.ok) throw new Error(`${name}: ${r.status}`);
    const b = new Uint8Array(size);
    let i = 0;
    for (const reader = r.body.getReader(); ;) {
      const { done, value } = await soon(reader.read(), name);
      if (done) break;
      if (i + value.length > size) throw new Error(`${name}: too long`);
      b.set(value, i);
      i += value.length;
      n += value.length;
      onShare(n / all);
    }
    const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', b))].map((x) => x.toString(16).padStart(2, '0')).join('');
    if (i !== size || hash !== sha) throw new Error(`${name}: not the file that was tested`);
    got[name] = b.buffer;
  }
  return got;
}

/** The ear, loaded; each line it makes out goes to whoever listens now. */
/** A line from hear-worker.ts: what it is taken for, what was written, how long after the last loud moment, how long the reading took, ms. */
type Line = { k: string, text: string, order: boolean, wrote: string, after: number, took: number, sec: number, why?: string };
const ear: {w: Worker|null, line: (d: Line) => void, fail: (e: Error) => void} = { w: null, line: () => {}, fail: () => {} };
const open = (files) => new Promise<void>((ok, no) => {
  ear.w = new Worker(new URL('../hear-worker.js', AT), { type: 'module' });
  ear.fail = no;
  ear.w.onerror = (e) => ear.fail(new Error(e.message || 'the ear never started'));
  ear.w.onmessage = ({ data: d }: MessageEvent<Line>) => { if (d.k === 'ready') ok(); else if (d.k === 'fail') ear.fail(new Error(d.why)); else ear.line(d); };
  ear.w.postMessage({ k: 'load', files });
});

/** From the microphone's own thread straight to the ear's: the page, busy with the lifter, isn't asked. */
const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor {
  constructor() { super(); this.x = new Float32Array(${LOOK}); this.n = 0; this.port.onmessage = ({ data }) => { this.to = data; }; }
  process([[x]]) { if (x && this.to) for (const v of x) { this.x[this.n++] = v; if (this.n === ${LOOK}) { this.to.postMessage(this.x, [this.x.buffer]); this.x = new Float32Array(${LOOK}); this.n = 0; } } return true; } });`;
/** The microphone, open, its sound on the way to the ear. */
async function mic(audio: MediaTrackConstraints) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, ...audio } }), sound = new AudioContext({ sampleRate: RATE });
  const close = () => { stream.getTracks().forEach((t) => t.stop()); return sound.close().catch(() => {}); };
  try {
    await sound.resume();
    await sound.audioWorklet.addModule(URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })));
    const tap = new AudioWorkletNode(sound, 'tap', { numberOfOutputs: 0 }), way = new MessageChannel();
    tap.port.postMessage(way.port1, [way.port1]);
    ear.w.postMessage({ k: 'sound', port: way.port2 }, [way.port2]);
    sound.createMediaStreamSource(stream).connect(tap);
  } catch (err) { await close(); throw err; }
  return { name: stream.getAudioTracks()[0]?.label ?? '', close };
}

const RAW = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, CALL = { echoCancellation: true };
const inputs = async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default');
/** Opened as a call and closed at once: only then does Chrome tell Android to let go of the microphone it picked, and with it of the headset's call sound (media/audio/android in Chromium). */
const letGo = async (id?) => (await navigator.mediaDevices.getUserMedia({ audio: { ...CALL, ...(id && { deviceId: { exact: id } }) } })).getTracks().forEach((t) => t.stop());

/**
 * The ways to listen, likeliest first: the phone's own microphone by its two names, with nothing done to the sound, and the headset's last. The default one is never opened if it can be helped:
 * with a headset on, Chrome takes the headset's, and that is call sound.
 */
async function ways() {
  let list = await inputs();
  if (!list.some((d) => d.label)) { await letGo(); list = await inputs(); } // names show only after a yes
  const of = (d, name, how, audio) => d && { name, how, id: d.deviceId, audio: { ...audio, deviceId: { exact: d.deviceId } } };
  const speaker = list.find((d) => /speakerphone|built-?in|internal/i.test(d.label)), ear = list.find((d) => /earpiece/i.test(d.label)), headset = list.find((d) => /bluetooth|headset|headphone/i.test(d.label) && d !== ear);
  const found = [of(speaker, 'own', 'speaker', RAW), of(ear, 'own', 'earpiece', RAW), of(headset, 'headset', 'headset', CALL)].filter(Boolean);
  if (speaker) await letGo(speaker.deviceId); // another page, or an earlier run, may have left the headset in call sound
  return found.length ? found : [{ name: 'own', how: 'default', id: null, audio: RAW }];
}

const big = (small, word) => show(stage, el('div', { className: 'say' }, el('p', { textContent: small }), el('b', { textContent: word })));
/** The microphone that is open, so that whatever happens it is closed. */
let now = null;
/** Kept in memory while the page is open, so that starting again doesn't bring them twice. */
let files = null;

/* ---------- the lifter ---------- */
const stage = el('div', { className: 'stage' });
let gaps: number[] = [], drawing = false;
/** He curls until the test is over, and every picture's distance from the last is written down. */
function lift() {
  drawing = true;
  let was = 0;
  requestAnimationFrame(function next(t) {
    if (!drawing) return;
    if (was) gaps.push(t - was);
    paint(stage, { ex: 'curl', lb: 20, k: (1 - Math.cos(t / 900)) / 2 }, was ? t - was : 16);
    was = t;
    requestAnimationFrame(next);
  });
}
const pictures = () => { const g = gaps; gaps = []; return { fps: g.length ? (1000 * g.length) / g.reduce((a, x) => a + x, 0) : 0, worst: g.length ? Math.max(...g) : 0 }; };

/* ---------- what was said ---------- */
const plain = (t) => t.toLowerCase().replace(/[^a-z0-9' ]/g, '');
const means = (t) => { const p = parseHeard(t); return p ? JSON.stringify(p) : plain(t); };
/** One line, until it comes or the time is over. @returns what came; hit: the one that was asked for */
const listen = (want: string|null, ms: number) => new Promise<{got: Line[], hit: Line|null}>((ok) => {
  const from = performance.now(), got = [], end = (hit) => { clearTimeout(t); ear.line = () => {}; ok({ got, hit }); }, t = setTimeout(() => end(null), ms);
  ear.line = (d) => { if (!d.text || d.after > performance.now() - from) return; /* said before it was asked for */ got.push(d); if (want === null) return; if (want === SENTENCE ? d.sec > 1.5 : means(d.text) === means(want)) end(d); };
});
let coach: Promise<void> = Promise.resolve();
const speak = (text) => { coach = new Promise((ok) => { const u = new SpeechSynthesisUtterance(text), done = () => ok(); u.lang = 'en-US'; u.onend = done; u.onerror = done; setTimeout(done, 9000); speechSynthesis.speak(u); }); return coach; };
/** Of a sentence's words, how many came. */
const words = (text) => { const has = plain(text).split(/\s+/); return plain(SENTENCE).split(' ').filter((w) => has.includes(w)).length; };

/** Where the test is, kept with the page's place in the browser's list: if the phone closes the page for want of memory and opens it again, this is how it knows. */
const mark = (at: string|null) => history.replaceState(at ? { at } : null, '');

const whyNot = (err) => (err?.name === 'NotAllowedError' ? 'The phone needs your yes to use the microphone. Press the icon beside the address, allow the microphone, then start again.' : `Take a screenshot and send it to Claude. It stopped at: ${String(err?.message ?? err).slice(0, 120)}`);
/** The fourteen lines, one at a time. @param or the same promise, or the end of the test if the ear breaks */
async function lines(or: <T>(x: Promise<T>) => Promise<T>) {
  const rows: {line: string, over: boolean, hit: Line|null, got: string[]}[] = [];
  for (const [i, line] of SAY.entries()) {
    const over = i >= SAY.length - OVER_COACH;
    mark(`line ${i + 1} of ${SAY.length}`);
    if (over) { speak(COACH[i % 2]); await pause(700); }
    big(over ? 'Say it while the coach talks' : `Say, ${i + 1} of ${SAY.length}`, line);
    const { got, hit } = await or(listen(line, WAIT_MS));
    rows.push({ line, over, hit, got: got.map((d) => d.text) });
    big(hit ? `Heard, ${i + 1} of ${SAY.length}` : `Missed, ${i + 1} of ${SAY.length}`, hit ? `✓ ${hit.text}` : got.at(-1)?.text ? `It heard “${got.at(-1).text}”` : 'It heard nothing');
    if (over) await coach;
    await pause(600);
  }
  return rows;
}

async function run() {
  let lock = null, found = [], result = '';
  const awake = async () => { if (document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen').catch(() => null); };
  document.addEventListener('visibilitychange', awake);
  try {
    await awake();
    if (!files) await there();
    found = await ways();
    const bar = el('progress', { max: 1, value: 0 }), t0 = performance.now();
    bar.setAttribute('aria-label', 'How much has come');
    show(el('h1', { textContent: 'Getting ready' }), el('p', { textContent: 'It brings 62 MB, once. Put the phone where it stands when you lift.' }), bar);
    mark('getting ready');
    files ??= await bring((share) => { bar.value = share; });
    const brought = performance.now() - t0;
    show(el('h1', { textContent: 'The lifter is coming' }), el('p', { textContent: 'A few seconds more.' }));
    mark('starting the lifter');
    await Promise.race([prepare(['curl']), pause(25000)]);
    show(stage, el('h1', { textContent: 'Watch him for a moment' }), el('p', { textContent: 'This is how smoothly he moves with nobody listening.' }));
    lift();
    await pause(1500);
    pictures();
    await pause(5000);
    const before = pictures(), t1 = performance.now();
    mark('starting the listener');
    await open(files);
    const loaded = performance.now() - t1;
    const broke = new Promise<never>((_, no) => { ear.fail = no; }), or = <T>(x: Promise<T>): Promise<T> => Promise.race([x, broke]);
    broke.catch(() => {});
    now = await mic(found[0].audio);
    show(stage, el('h1', { textContent: 'Say each line you see' }), el('p', { textContent: 'Fourteen short ones, in your normal voice. For the last four the coach’s voice talks at the same time: just keep going. One longer sentence comes at the end.' }));
    await press('Ready');
    pictures();
    const rows = await lines(or);
    big('Say nothing, let the coach talk', 'Shh');
    const alone = listen(null, 9000);
    speak(COACH.join(' '));
    const own = (await or(alone)).got;
    mark('the sentence');
    show(stage, el('div', { className: 'say' }, el('p', { textContent: 'Now read this out loud' }), el('b', { className: 'long', textContent: SENTENCE })));
    const talk = await or(listen(SENTENCE, 12000)), during = pictures();
    await now.close();
    drawing = false;
    const hits = rows.filter((r) => r.hit), three = state();
    const v = verdict({ heard: hits.length, of: SAY.length, secs: hits.map((r) => r.hit.after / 1000), before: before.fps, during: three.ready ? during.fps : 0, why: three.ready ? null : three.why || 'not ready in time', worst: during.worst, coach: own.filter((d) => d.order).length });
    const wrote = talk.hit?.text ?? talk.got.map((d) => d.text).join(' ');
    const report = JSON.stringify({ test: 'phone-ear 1', ok: v.ok, heard: `${hits.length}/${SAY.length}`, lines: rows.map((r) => [r.line, r.over ? 'over coach' : '', r.hit ? Math.round(r.hit.after) : null, r.got.join(' | ')]), readMs: rows.flatMap((r) => (r.hit ? [Math.round(r.hit.took)] : [])), coachAlone: own.map((d) => [d.text, d.order]), sentence: [wrote, `${words(wrote)}/${plain(SENTENCE).split(' ').length}`], before, during, lifter: { ready: three.ready, man: three.man, why: three.why, frameMs: three.frameMs, loadMs: three.loadMs, fps: three.fps }, mic: now.name, broughtSec: Math.round(brought / 1000), loadedMs: Math.round(loaded), cores: navigator.hardwareConcurrency, agent: navigator.userAgent });
    const say = el('p', { className: 'small' });
    show(el('h1', { textContent: v.title }),
      el('ul', {}, ...v.rows.map((r) => { const li = el('li', {}, el('b', { textContent: `${r.name}: ` }), r.text); li.dataset.ok = r.ok ? 'yes' : 'no'; return li; })),
      el('p', { textContent: `Your sentence came out as “${wrote || 'nothing'}”.` }),
      el('p', { textContent: 'Copy the report and paste it in your chat with Claude: it decides whether the coach gets this listener.' }),
      actionNode('Copy the report', { does: 'run', type: 'button', class: 'last' }, async () => { const ok = await navigator.clipboard.writeText(report).then(() => true, () => false); say.textContent = ok ? 'Copied. Now paste it in your chat with Claude.' : 'It couldn’t be copied. Take a screenshot instead.'; }), say,
      el('p', { className: 'small', textContent: 'Listener: NVIDIA Conformer-CTC Small, CC BY 4.0, packed by sherpa-onnx, and Silero, MIT. No sound was kept or sent.' }));
    document.documentElement.dataset.report = report;
    result = v.ok ? 'yes' : 'no';
    mark(null);
  } catch (err) {
    console.warn('phone test', err);
    result = 'stopped';
    mark(null);
    show(el('h1', { textContent: 'The test stopped' }),
      el('p', { textContent: whyNot(err) }),
      actionNode('Start again', { does: 'run', type: 'button', class: 'last' }, run));
  } finally {
    document.removeEventListener('visibilitychange', awake);
    lock?.release?.();
    drawing = false;
    globalThis.speechSynthesis?.cancel();
    await now?.close();
    now = null;
    ear.w?.terminate();
    if (found[0]) await letGo(found[0].id).catch(() => {}); // the music goes back to how it was
    document.documentElement.dataset.result = result;
  }
}

const fell = history.state?.at;
show(el('h1', { textContent: 'Can your phone hear you for the coach?' }),
  ...(fell ? [el('p', { className: 'fell', textContent: `Last time the page closed while it was at “${fell}”. If the phone did that by itself, it ran out of memory: tell Claude that line.` })] : []),
  el('p', { textContent: 'Three minutes. You say fourteen short lines while the 3D lifter moves, and it shows what it heard and how fast.' }),
  el('p', { className: 'small', textContent: 'It downloads 62 MB, so use Wi-Fi. If you lift with a headset, put it on. It asks for your microphone; the sound stays on this phone and isn’t kept.' }),
  actionNode('Start', { does: 'run', type: 'button', id: 'start', class: 'last' }, run));
document.documentElement.dataset.ready = 'hear';
