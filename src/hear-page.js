/**
 * The hearing test (hear.html, ADR 0119): one button, then it leads. It brings NVIDIA's reader and the program that runs it (about 60 MB) from this site,
 * checks each file, asks twice whether the music kept playing, has a dozen words said, listens to the song alone, and ends on one verdict.
 * The sound is worked on here and thrown away line by line: nothing is kept and nothing is sent.
 */
import { actionNode } from './kit/press/button.js';
import { RATE, command, features, pieces, verdict } from './hear.js';

const AT = new URL('../voice/', import.meta.url);
export const FILES = {
  'reader.onnx': [46419854, '66cfde4ce0b6da9e1a4352e58f0c968f87da23070cf229c81ae0d520cddad2a2'],
  'tokens.txt': [11611, '1adce7866285e6a4aac6208b120d5b8e4302b7cae5f2ae541c343097773fd988'],
  'ort.wasm.min.mjs': [53725, 'c21d9c326d453a4a61398270c804d5979e118540597cb0c07f7b3d64e6098234'],
  'ort-wasm-simd-threaded.mjs': [24738, '30ed0b5cd1182ede931fea448afb567d4dc705ec957af09f108a2be5f770dac3'],
  'ort-wasm-simd-threaded.wasm': [14848852, '4b884c203b0fa48d057be3332c65513ff85aa3c5bddd6946acc0fab7ecda001d'],
};
/** What to say, and the moment it would be said in. "Done" and "ready" most: nobody has recordings of them. */
export const SAY = [['done', 'set'], ['ready', 'rest'], ['stop', 'set'], ['go', 'rest'], ['done', 'set'], ['yes', 'asked'], ['ready', 'rest'], ['pause', 'set'], ['done', 'set'], ['no', 'asked'], ['ready', 'rest'], ['go', 'rest']];
const LINE_SEC = 2.6;
const SONG_LINES = 8;

const main = document.getElementById('hear');
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const show = (...kids) => { main.replaceChildren(...kids); main.querySelector('button')?.focus({ preventScroll: true }); };
const pause = (ms) => new Promise((ok) => setTimeout(ok, ms));
const press = (...labels) => new Promise((ok) => {
  const row = el('div', { className: 'two' }, ...labels.map((textContent, i) => actionNode(textContent, { does: 'run', type: 'button', class: i ? 'no' : undefined }, () => ok(i))));
  main.append(row);
  row.firstChild.focus({ preventScroll: true });
});

/** No answer for this long and it says so, instead of a bar that stands still. */
const STALL_MS = 30000;
const soon = (what, name) => { let t; return Promise.race([what, new Promise((_, no) => { t = setTimeout(() => no(new Error(`${name}: no answer`)), STALL_MS); })]).finally(() => clearTimeout(t)); };
/** Are they on the site? Asked before the phone is asked for its microphone. */
const there = () => Promise.all(Object.keys(FILES).map(async (name) => { const r = await soon(fetch(new URL(name, AT), { method: 'HEAD', cache: 'no-store' }), name); if (!r.ok) throw new Error(`${name}: ${r.status}`); }));

/** @param {(share: number) => void} onShare @returns {Promise<Record<string, ArrayBuffer>>} */
async function bring(onShare) {
  const all = Object.values(FILES).reduce((a, [size]) => a + size, 0), got = {};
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

/** The reader, open. @returns {Promise<(sound: Float32Array) => Promise<{lp: Float32Array, size: number}>>} */
async function open(files) {
  const url = (name) => URL.createObjectURL(new Blob([files[name]], { type: 'text/javascript' }));
  const ort = await import(url('ort.wasm.min.mjs'));
  ort.env.wasm.numThreads = 1;
  ort.env.wasm.wasmPaths = { mjs: url('ort-wasm-simd-threaded.mjs') };
  ort.env.wasm.wasmBinary = files['ort-wasm-simd-threaded.wasm'];
  const session = await ort.InferenceSession.create(files['reader.onnx'], { executionProviders: ['wasm'] });
  return async (sound) => {
    const { data, frames } = features(sound);
    const { logprobs } = await session.run({ audio_signal: new ort.Tensor('float32', data, [1, 80, frames]), length: new ort.Tensor('int64', BigInt64Array.of(BigInt(frames)), [1]) });
    return { lp: logprobs.data, size: logprobs.dims[2] };
  };
}

const TAP = `registerProcessor('tap', class extends AudioWorkletProcessor { process([[x]]) { if (x) this.port.postMessage(x.slice()); return true; } });`;
/** A microphone, open. @param {MediaTrackConstraints} audio */
async function mic(audio) {
  const stream = await navigator.mediaDevices.getUserMedia({ audio: { channelCount: 1, ...audio } }), sound = new AudioContext({ sampleRate: RATE });
  const close = () => { stream.getTracks().forEach((t) => t.stop()); return sound.close().catch(() => {}); };
  let tap;
  try {
    await sound.resume();
    await sound.audioWorklet.addModule(URL.createObjectURL(new Blob([TAP], { type: 'text/javascript' })));
    tap = new AudioWorkletNode(sound, 'tap', { numberOfOutputs: 0 });
    tap.port.start(); // what is heard while nobody listens is dropped; unstarted, a port saves it all up for the first word
    sound.createMediaStreamSource(stream).connect(tap);
  } catch (err) { await close(); throw err; }
  return {
    name: stream.getAudioTracks()[0]?.label ?? '',
    /** @param {number} sec @returns {Promise<Float32Array>} */
    listen: (sec) => new Promise((ok, no) => {
      const all = new Float32Array(sec * RATE);
      let n = 0;
      const late = setTimeout(() => no(new Error(`the microphone gave ${(n / RATE).toFixed(1)} of ${sec} seconds`)), (sec + 6) * 1000); // another app can take it away without a word
      tap.port.onmessage = ({ data }) => {
        all.set(data.subarray(0, all.length - n), n);
        n = Math.min(all.length, n + data.length);
        if (n === all.length) { clearTimeout(late); tap.port.onmessage = null; ok(all); }
      };
    }),
    close,
  };
}

const RAW = { echoCancellation: false, noiseSuppression: false, autoGainControl: false }, CALL = { echoCancellation: true };
const inputs = async () => (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === 'audioinput' && d.deviceId !== 'default');
/** Opened as a call and closed at once: only then does Chrome tell Android to let go of the microphone it picked, and with it of the headset's call sound (media/audio/android in Chromium). */
const letGo = async (id) => (await navigator.mediaDevices.getUserMedia({ audio: { ...CALL, ...(id && { deviceId: { exact: id } }) } })).getTracks().forEach((t) => t.stop());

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

/** How loud a line was, in dB under the loudest there is. */
const level = (x) => 10 * Math.log10(x.reduce((a, v) => a + v * v, 0) / x.length + 1e-10);
const big = (small, word) => show(el('div', { className: 'say' }, el('p', { textContent: small }), el('b', { textContent: word })));

/** The microphone that is open, so that whatever happens it is closed. */
let now = null;
const listenWith = async (which) => { await now?.close(); now = await mic(which); return now; };
const playing = async (title, text, yes = 'It’s playing') => { show(el('h1', { textContent: title }), el('p', { textContent: text })); await press(yes); };

/** Does the song keep its sound while the phone listens this way? @returns {Promise<boolean>} */
async function keeps(way, n, all) {
  const m = await listenWith(way.audio);
  show(el('h1', { textContent: all > 1 ? `The phone is listening, way ${n} of ${all}` : 'The phone is listening now' }), el('p', { textContent: 'Listen to your song for a few seconds.' }));
  await m.listen(6);
  main.append(el('p', { textContent: 'Does it sound the same as before?' }));
  const worse = await press('The same', 'Worse');
  await m.close();
  await letGo(way.id);
  await pause(1500); // a headset takes a moment to go back to music
  return !worse;
}

/** Kept in memory while the page is open, so that starting again doesn't bring them twice. */
let files = null;

async function run() {
  let lock = null, found = [], result = '';
  const awake = async () => { if (document.visibilityState === 'visible') lock = await navigator.wakeLock?.request('screen').catch(() => null); };
  document.addEventListener('visibilitychange', awake); // Chrome drops it when they leave to start the song
  try {
    await awake();
    if (!files) await there();
    found = await ways();
    const bar = el('progress', { max: 1, value: 0 });
    bar.setAttribute('aria-label', 'How much has come');
    show(el('h1', { textContent: 'Getting ready' }), el('p', { textContent: 'About 60 MB. Start your song now, one with words, and keep it on.' }), bar);
    files ??= await bring((share) => { bar.value = share; });
    const read = await open(files), of = pieces(new TextDecoder().decode(files['tokens.txt']));
    await read(new Float32Array(RATE).map(() => Math.random() * 1e-3)); // the first one is always slow
    await playing('Is your song playing?', 'In your headset, as in a workout. Nobody is listening yet, so this is how it should sound.');

    const tried = [], times = [], louds = [];
    let kept = null;
    for (const [i, way] of found.entries()) {
      if (i) await playing('Is your song back to normal?', 'The phone has stopped listening. Start the song again if it stopped, and wait until it sounds as it should.', 'It’s back');
      const good = await keeps(way, i + 1, found.length);
      tried.push(`${way.how}: ${good ? 'the same' : 'worse'}`);
      if (good) { kept = way; break; }
    }
    const m = await listenWith((kept ?? found[0]).audio);
    const line = async (moment) => { const sound = await m.listen(LINE_SEC); louds.push(level(sound)); const t = performance.now(), { lp, size } = await read(sound), said = command(lp, size, moment, of); times.push(performance.now() - t); return said; };
    show(el('h1', { textContent: 'Now say each word you see' }), el('p', { textContent: 'Twelve words, one at a time, as you would in a workout. The phone can lie where it always does, if you can read it from there.' }));
    await press('Ready');
    let words = 0;
    const heard = [];
    for (const [word, moment] of SAY) {
      big('Say', word);
      const got = await line(moment);
      heard.push(`${word}: ${got.command ?? 'nothing'}`);
      if (got.command === word) words += 1;
      big(' ', '·');
      await pause(500);
    }
    const voice = Math.max(...louds.splice(0));
    if (voice < -90) throw new Error('the microphone gave only silence; another app may have it');
    big('Say nothing, let the song play', 'Shh');
    let song = 0;
    for (let i = 0; i < SONG_LINES; i++) if ((await line(i % 2 ? 'set' : 'rest')).command) song += 1;
    await m.close();

    const ms = times.sort((a, b) => a - b)[times.length >> 1], songLoud = Math.max(...louds), v = verdict({ music: kept?.name ?? null, words, of: SAY.length, song, songLoud, ms });
    show(el('h1', { textContent: v.title }),
      el('ul', {}, ...v.rows.map((r) => { const li = el('li', {}, el('b', { textContent: `${r.name}: ` }), r.text); li.dataset.ok = r.ok ? 'yes' : 'no'; return li; })),
      el('p', { className: 'small', textContent: `Heard: ${heard.join(', ')}. Microphone: ${m.name || 'no name'}. You ${Math.round(voice)} dB, the song ${Math.round(songLoud)} dB. Music by way of listening: ${tried.join(', ')}.` }),
      el('p', { textContent: 'Take a screenshot and send it to Claude. That’s all.' }),
      el('p', { className: 'small', textContent: 'Reader: NVIDIA Conformer-CTC Small, CC BY 4.0, packed by the sherpa-onnx project. No sound was kept or sent.' }));
    result = v.ok ? 'yes' : 'no';
  } catch (err) {
    console.warn('hearing test', err);
    result = 'stopped';
    show(el('h1', { textContent: 'The test stopped' }),
      el('p', { textContent: err?.name === 'NotAllowedError' ? 'The phone needs your yes to use the microphone. Press the icon beside the address, allow the microphone, then start again.' : `Take a screenshot and send it to Claude. It stopped at: ${String(err?.message ?? err).slice(0, 120)}` }),
      actionNode('Start again', { does: 'run', type: 'button', class: 'last' }, run));
  } finally {
    document.removeEventListener('visibilitychange', awake);
    lock?.release?.();
    await now?.close();
    now = null;
    if (found[0]) await letGo(found[0].id).catch(() => {}); // the music goes back to how it was
    document.documentElement.dataset.result = result;
  }
}

show(el('h1', { textContent: 'Can your phone hear you by itself?' }),
  el('p', { textContent: 'A 3-minute test. Put your headset on and have a song with words ready.' }),
  el('p', { className: 'small', textContent: 'It downloads about 60 MB. The sound stays on this phone and isn’t kept.' }),
  el('p', { className: 'small' }, 'At your laptop? ', el('a', { href: 'two-mics.html', textContent: 'Try two microphones side by side' }), '.'),
  actionNode('Start', { does: 'run', type: 'button', id: 'start', class: 'last' }, run));
document.documentElement.dataset.ready = 'hear';
