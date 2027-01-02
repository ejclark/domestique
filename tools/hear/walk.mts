/**
 * The phone test (hear.html, ADR 0159), walked from Start to its verdict in a browser with a made-up microphone.
 * In the release check (tools/e2e/run.mts) the reader is made up too, and knows each line by its tone. With the real one, by hand: real.mts.
 */
import { OVER_COACH, SAY, SENTENCE } from '../../src/hear-lines.ts';

export const must = (ok, why) => { if (!ok) throw new Error(why); };
const READY = `document.documentElement.dataset.ready === 'hear'`;
/** All that the page asks for, and its sentence. */
export const LINES = [...new Set(SAY), SENTENCE];
/** A microphone that hears each line soon after it stands on the screen: a tone of its own pitch, or a voice that says it. @param voices line by line, a sound file in base64; the coach's own too, and then he is heard over the phone's speaker, half as loud */
export const mic = (voices: Record<string, string> = {}, hum = false) => `(() => {
  if (!location.protocol.startsWith('http')) return;
  window.asked = []; window.streams = [];
  const LINES = ${JSON.stringify(LINES)}, VOICES = ${JSON.stringify(voices)}, c = new AudioContext(), out = c.createMediaStreamDestination(), bytes = (x) => Uint8Array.from(atob(x), (v) => v.charCodeAt(0)).buffer;
  const sounds = Object.fromEntries(Object.entries(VOICES).map(([k, v]) => [k, c.decodeAudioData(bytes(v))]));
  const air = c.createBuffer(1, c.sampleRate, c.sampleRate); air.getChannelData(0).forEach((_, i, x) => { x[i] = (Math.random() - 0.5) * 2e-3; }); // a quiet room: nothing at all is a microphone that was taken away
  const room = new AudioBufferSourceNode(c, { buffer: air, loop: true }); room.connect(out); room.start();
  let on = '';
  if (${hum}) { const h = new OscillatorNode(c, { frequency: 180 }); h.connect(out); h.start(); }
  const say = async (line) => {
    await c.resume();
    if (sounds[line]) { const b = new AudioBufferSourceNode(c, { buffer: await sounds[line] }); b.connect(out); b.start(c.currentTime + 0.4); return; }
    const t = new OscillatorNode(c, { frequency: 200 + 120 * LINES.indexOf(line) }), g = new GainNode(c, { gain: 0.3 });
    t.connect(g).connect(out); t.start(c.currentTime + 0.4); t.stop(c.currentTime + (line.length > 30 ? 2.4 : 0.9));
  };
  document.addEventListener('DOMContentLoaded', () => new MutationObserver(() => { const line = document.querySelector('.say b')?.textContent ?? ''; if (line === on) return; on = line; if (LINES.includes(line)) say(line); }).observe(document.body, { subtree: true, childList: true, characterData: true }));
  navigator.mediaDevices.getUserMedia = async ({ audio }) => {
    window.asked.push(audio);
    await c.resume();
    const stream = new MediaStream(out.stream.getAudioTracks().map((t) => t.clone()));
    window.streams.push(stream);
    return stream;
  };
  navigator.mediaDevices.enumerateDevices = async () => [{ kind: 'audioinput', deviceId: 'default', label: 'Default' }, { kind: 'audioinput', deviceId: 'a', label: 'Speakerphone' }, { kind: 'audioinput', deviceId: 'c', label: 'Headset earpiece' }, { kind: 'audioinput', deviceId: 'b', label: 'Bluetooth headset' }];
  speechSynthesis.speak = async (u) => {
    u.onstart?.();
    const his = Object.keys(sounds).filter((k) => u.text.includes(k) && !LINES.includes(k));
    for (const k of his) await sounds[k].then((buffer) => new Promise((ok) => { const b = new AudioBufferSourceNode(c, { buffer }); b.onended = ok; b.connect(new GainNode(c, { gain: 0.5 })).connect(out); b.start(); }));
    setTimeout(() => u.onend?.(), his.length ? 0 : 1500);
  };
})()`;
/** One that only hums, for two-mics.html. */
export const MIC = mic({}, true);
/** A reader that knows the tones. Its files have the real sizes, and their checksums are taken as read. */
const READER = `(() => {
  if (!location.protocol.startsWith('http')) return;
  const LINES = ${JSON.stringify(LINES.map((l) => l.toLowerCase().split(' ')))}, WORDS = [...new Set(LINES.flat())], lines = ['<unk> 0', ...WORDS.map((w, i) => '\\u2581' + w + ' ' + (i + 1)), '<blk> ' + (WORDS.length + 1)].join('\\n');
  const ORT = \`const LINES = \${JSON.stringify(LINES)}, W = \${JSON.stringify(WORDS)};
    let looks = [];
    export const env = { wasm: {} };
    export class Tensor { constructor(type, data, dims) { Object.assign(this, { type, data, dims }); } }
    const finder = async ({ x: { data } }) => { const loud = Math.hypot(...data) / Math.sqrt(512) > 0.1; if (loud) { let turns = 0; for (let i = 1; i < 512; i++) if (data[i] >= 0 !== data[i - 1] >= 0) turns += 1; looks.push(turns); } return { prob: { data: [loud ? 1 : 0] }, new_h: 0, new_c: 0 }; };
    const reader = async () => {
      const hz = (looks.sort((a, b) => a - b)[looks.length >> 1] ?? 0) / 0.064, line = LINES[Math.round((hz - 200) / 120)] ?? [], size = W.length + 2, ids = [size - 1, ...line.flatMap((w) => [W.indexOf(w) + 1, size - 1])], data = new Float32Array(ids.length * size).fill(-12);
      looks = []; // the middle one: a look with half a tone in it has half the turns
      ids.forEach((k, t) => { data[t * size + k] = -0.01; });
      return { logprobs: { data, dims: [1, ids.length, size] } };
    };
    export const InferenceSession = { create: async (b) => ({ run: b.byteLength === 643854 ? finder : reader }) };\`;
  const real = window.fetch, digest = crypto.subtle.digest.bind(crypto.subtle);
  let files; // asked for only once the page is up: its own script needs the page around it
  const known = () => (files ??= import('/src/reader-files.js').then((m) => m.EAR));
  window.fetch = async (url, init) => {
    const name = /\\/voice\\/([^/?]+)$/.exec(String(url?.url ?? url))?.[1];
    if (!name) return real(url, init);
    if (init?.cache !== 'no-store') throw new Error(name + ' would be kept by the browser');
    if (init.method === 'HEAD') return new Response(null);
    const text = new TextEncoder().encode(name === 'tokens.txt' ? lines : name === 'ort.wasm.min.mjs' ? ORT : ''), all = new Uint8Array((await known())[name][0]).fill(10);
    all.set(text);
    return new Response(all);
  };
  crypto.subtle.digest = async (how, b) => {
    const f = Object.values(await known()).find(([size]) => size === b.byteLength);
    return f ? Uint8Array.from(f[1].match(/../g), (x) => parseInt(x, 16)).buffer : digest(how, b);
  };
})()`;

/** From Start to the verdict. @param p a page (tools/e2e/run.mts) */
export async function walk(p: Loose, url: string, { shot = async () => {} }: {shot?: (name: string) => Promise<void>} = {}) {
  const head = (words) => `new RegExp(${JSON.stringify(words)}).test(document.querySelector('h1')?.textContent)`, say = (line) => `document.querySelector('.say b')?.textContent === ${JSON.stringify(line)}`;
  await p.go(url);
  await p.waitFor(READY, 'the page');
  await shot('1-start');
  await p.tap('#start');
  await p.waitFor(`${head('Watch him')} || document.documentElement.dataset.result`, 'the lifter', 150000);
  await p.waitFor(`(${head('Say each line')} && document.querySelector('.two button')) || document.documentElement.dataset.result`, 'the listener, ready', 60000);
  await shot('2-ready');
  await p.tap('.two button');
  await p.waitFor(say(SAY[0]), 'the first line');
  await shot('3-say');
  await p.waitFor(say(SENTENCE), 'the sentence', 200000);
  await shot('4-sentence');
  await p.waitFor(`document.documentElement.dataset.result`, 'the verdict', 60000);
  await shot('5-verdict');
  const got = await p.evaluate(`({ result: document.documentElement.dataset.result, report: JSON.parse(document.documentElement.dataset.report ?? 'null'), text: document.getElementById('hear').innerText, asked: window.asked, open: window.streams.filter((s) => s.getTracks().some((t) => t.readyState === 'live')).length, over: document.documentElement.scrollWidth > innerWidth, at: localStorage.getItem('domestique:hear-at') })`);
  must(got.result !== 'stopped', `it stopped: ${got.text}`);
  must(got.open === 0, 'the microphone is still on after the verdict');
  must(!got.over, 'the verdict is wider than the screen');
  must(got.at === null && got.report.fell === null, 'a finished test still says that the phone closed the page');
  return got;
}

export const hearScenario = {
  name: 'the phone test, start to verdict', here: true, // its made-up reader asks for a script as written, which only a local run has
  async run(p, base) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${mic()};${READER}` });
    const got = await walk(p, `${base}hear.html`);
    must(got.report.heard === `${SAY.length}/${SAY.length}` && got.report.sentence[1] === '9/9', `a phone that hears all of it is told: ${got.text} ${JSON.stringify(got.report.lines)}`);
    must(got.report.alone === SAY.length - OVER_COACH && got.report.over === OVER_COACH && got.report.headset && got.report.spoke && !got.report.wrong, `the report says what was tested: ${JSON.stringify(got.report)}`);
    must(got.asked.every((a) => a.deviceId?.exact === 'a'), 'it opened another microphone than the phone’s own: the default one is the headset’s, and that is call sound');
    must(got.asked.filter((a) => a.echoCancellation === false).length === 1 && got.asked.at(-1).echoCancellation === true, 'it never told Android to let go of the microphone, so the music stays as it is');
    const kept = await p.evaluate(`caches.keys().then((ks) => Promise.all(ks.map((k) => caches.open(k).then((c) => c.keys())))).then((all) => all.flat().filter((r) => /\\/voice\\//.test(r.url)).length)`);
    must(kept === 0, 'something was kept on the phone');
    must(!p.requests.some((u) => !u.startsWith(base) && !/^(blob|data):|fonts\.g(oogleapis|static)\.com/.test(u)), 'it asked another site for something');
  },
};
