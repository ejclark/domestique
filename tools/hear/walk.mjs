/**
 * The hearing test (hear.html, ADR 0119), walked from Start to its verdict in a browser with a made-up microphone.
 * In the release check (tools/e2e/run.mjs) the reader is made up too, and hears whatever the page asks for. With the real one, by hand: real.mjs.
 */
export const must = (ok, why) => { if (!ok) throw new Error(why); };
const READY = `document.documentElement.dataset.ready === 'hear'`;
export const MIC = `(() => {
  if (!location.protocol.startsWith('http')) return;
  window.asked = []; window.streams = [];
  navigator.mediaDevices.getUserMedia = async ({ audio }) => {
    window.asked.push(audio);
    const c = new AudioContext(), hum = new OscillatorNode(c, { frequency: 180 }), out = c.createMediaStreamDestination();
    hum.connect(out); hum.start(); await c.resume();
    window.streams.push(out.stream);
    return out.stream;
  };
  navigator.mediaDevices.enumerateDevices = async () => [{ kind: 'audioinput', deviceId: 'default', label: 'Default' }, { kind: 'audioinput', deviceId: 'a', label: 'Speakerphone' }, { kind: 'audioinput', deviceId: 'c', label: 'Headset earpiece' }, { kind: 'audioinput', deviceId: 'b', label: 'Bluetooth headset' }];
})()`;
/** A reader that hears the word on the screen, and hears nothing while the song plays alone. Its files have the real sizes, and their checksums are taken as read. */
const READER = `(() => {
  if (!location.protocol.startsWith('http')) return;
  const WORDS = ['done', 'ready', 'stop', 'go', 'yes', 'pause', 'no'], lines = ['<unk> 0', ...WORDS.map((w, i) => '\\u2581' + w + ' ' + (i + 1)), '<blk> 8'].join('\\n');
  const ORT = \`const W = \${JSON.stringify(WORDS)};
    export const env = { wasm: {} };
    export class Tensor { constructor(type, data, dims) { Object.assign(this, { type, data, dims }); } }
    export const InferenceSession = { create: async () => ({ run: async () => {
      const k = W.indexOf(document.querySelector('.say b')?.textContent) + 1, size = 9, data = new Float32Array(10 * size).fill(-12);
      for (let t = 0; t < 10; t++) data[t * size + (t === 4 ? k : 8)] = -0.01;
      return { logprobs: { data, dims: [1, 10, size] } };
    } }) };\`;
  const real = window.fetch, digest = crypto.subtle.digest.bind(crypto.subtle);
  let files; // asked for only once the page is up: its own script needs the page around it
  const known = () => (files ??= import('/src/reader-files.js').then((m) => m.FILES));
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

/** From Start to the verdict. @param {object} p a page (tools/e2e/run.mjs) @param {string} url @param {{shot?: (name: string) => Promise<void>, music?: boolean}} [o] music: does it keep its sound with the first way of listening? */
export async function walk(p, url, { shot = async () => {}, music = true } = {}) {
  await p.go(url);
  await p.waitFor(READY, 'the page');
  await shot('1-start');
  await p.tap('#start');
  await p.waitFor(`/Is your song playing/.test(document.querySelector('h1')?.textContent) && document.querySelector('.two button')`, 'the reader, ready', 120000);
  await p.tap('.two button');
  const answer = (yes) => p.tap(`.two button:nth-child(${yes ? 1 : 2})`);
  await p.waitFor(`/sound the same/.test(document.body.innerText) && document.querySelector('.two .no')`, 'whether the music kept playing');
  await shot('2-music');
  await answer(music);
  if (!music) {
    await p.waitFor(`/back to normal/.test(document.querySelector('h1')?.textContent) && document.querySelector('.two button')`, 'whether the song is back to normal');
    await p.tap('.two button');
    await p.waitFor(`/way 2/.test(document.querySelector('h1').textContent) && document.querySelector('.two .no')`, 'the same with the second way of listening');
    await answer(true);
  }
  await p.waitFor(`/say each word/.test(document.querySelector('h1')?.textContent) && document.querySelector('.two button')`, 'the words');
  // how long the word stands is the page's own time: ours began when we noticed it, and a slow machine read 1.7 s for one that stood 2 (Dec 30, it stopped a release)
  await p.evaluate(`(() => { const at = window.wordAt = {}; const look = () => { const now = document.querySelector('.say b')?.textContent; if (now === 'done') at.from ??= performance.now(); else if (at.from) at.to ??= performance.now(); }; new MutationObserver(look).observe(document.body, { subtree: true, childList: true, characterData: true }); })()`);
  await p.tap('.two button');
  await p.waitFor(`document.querySelector('.say b')?.textContent === 'done'`, 'the first word');
  await shot('3-say');
  await p.waitFor(`document.querySelector('.say b')?.textContent !== 'done'`, 'the end of the first word');
  const stood = Math.round(await p.evaluate('window.wordAt.to - window.wordAt.from'));
  must(stood > 1800, `the first word was gone after ${stood} ms: it was judged on what was heard before it`);
  await p.waitFor(`document.documentElement.dataset.result`, 'the verdict', 150000);
  await shot('4-verdict');
  const got = await p.evaluate(`({ result: document.documentElement.dataset.result, text: document.getElementById('hear').innerText, asked: window.asked, open: window.streams.filter((s) => s.getTracks().some((t) => t.readyState === 'live')).length, over: document.documentElement.scrollWidth > innerWidth })`);
  must(got.result !== 'stopped', `it stopped: ${got.text}`);
  must(got.open === 0, 'the microphone is still on after the verdict');
  must(!got.over, 'the verdict is wider than the screen');
  return got;
}

export const hearScenario = {
  name: 'the hearing test, start to verdict', here: true, // its made-up reader asks for a script as written, which only a local run has
  async run(p, base) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${MIC};${READER}` });
    const got = await walk(p, `${base}hear.html`);
    must(got.result === 'yes' && /12 of 12 heard right/.test(got.text) && /was never taken for you/.test(got.text), `a phone that does all of it is told: ${got.text}`);
    must(got.asked.every((a) => a.deviceId?.exact === 'a'), 'it opened another microphone than the phone’s own: the default one is the headset’s, and that is call sound');
    must(got.asked.filter((a) => a.echoCancellation === false).length === 2 && got.asked.at(-1).echoCancellation === true, 'it never told Android to let go of the microphone, so the music stays as it is');
    const kept = await p.evaluate(`caches.keys().then((ks) => Promise.all(ks.map((k) => caches.open(k).then((c) => c.keys())))).then((all) => all.flat().filter((r) => /\\/voice\\//.test(r.url)).length + Object.keys(localStorage).length)`);
    must(kept === 0, 'something was kept on the phone');
    must(!p.requests.some((u) => !u.startsWith(base) && !/^(blob|data):|fonts\.g(oogleapis|static)\.com/.test(u)), 'it asked another site for something');
  },
};
