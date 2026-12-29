#!/usr/bin/env node
/**
 * The hearing test (hear.html, ADR 0119), walked from Start to its verdict in a browser with a made-up microphone.
 * In the release check (tools/e2e/run.mjs) the reader is made up too, and hears whatever the page asks for. By hand it is the real one:
 *   node tools/hear/walk.mjs --out <folder>             this version, built with its files
 *   node tools/hear/walk.mjs --url <site> --out <folder>   the live page
 * The microphone hums, so the real reader has to come to a verdict and hear no words; how well it hears words is research/whose-voice.
 */
import { execFileSync } from 'node:child_process';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const must = (ok, why) => { if (!ok) throw new Error(why); };
const READY = `document.documentElement.dataset.ready === 'hear'`;
const MIC = `(() => {
  if (!location.protocol.startsWith('http')) return;
  window.asked = [];
  navigator.mediaDevices.getUserMedia = async ({ audio }) => {
    window.asked.push(audio);
    const c = new AudioContext(), hum = new OscillatorNode(c, { frequency: 180 }), out = c.createMediaStreamDestination();
    hum.connect(out); hum.start(); await c.resume();
    return out.stream;
  };
  navigator.mediaDevices.enumerateDevices = async () => [{ kind: 'audioinput', deviceId: 'default', label: 'Default' }, { kind: 'audioinput', deviceId: 'a', label: 'Speakerphone' }, { kind: 'audioinput', deviceId: 'b', label: 'Bluetooth headset' }];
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
  const files = import('/src/hear-page.js').then((m) => m.FILES);
  window.fetch = async (url, init) => {
    const name = /\\/voice\\/([^/?]+)$/.exec(String(url?.url ?? url))?.[1];
    if (!name) return real(url, init);
    const text = new TextEncoder().encode(name === 'tokens.txt' ? lines : name === 'ort.wasm.min.mjs' ? ORT : ''), all = new Uint8Array((await files)[name][0]).fill(10);
    all.set(text);
    return new Response(all);
  };
  crypto.subtle.digest = async (how, b) => {
    const f = Object.values(await files).find(([size]) => size === b.byteLength);
    return f ? Uint8Array.from(f[1].match(/../g), (x) => parseInt(x, 16)).buffer : digest(how, b);
  };
})()`;

/** From Start to the verdict. @param {object} p a page (tools/e2e/run.mjs) @param {string} url @param {{shot?: (name: string) => Promise<void>, music?: boolean}} [o] music: does it keep playing with the phone's own microphone? */
export async function walk(p, url, { shot = async () => {}, music = true } = {}) {
  await p.go(url);
  await p.waitFor(READY, 'the page');
  await shot('1-start');
  await p.tap('#start');
  await p.waitFor(`/Is your song playing/.test(document.querySelector('h1')?.textContent) && document.querySelector('.two button')`, 'the reader, ready', 120000);
  await p.tap('.two button');
  const answer = (yes) => p.tap(`.two button:nth-child(${yes ? 1 : 2})`);
  await p.waitFor(`/still playing/.test(document.body.innerText) && document.querySelector('.two .no')`, 'whether the music kept playing');
  await shot('2-music');
  await answer(music);
  if (!music) {
    await p.waitFor(`/your headset’s microphone/.test(document.querySelector('h1').textContent) && document.querySelector('.two .no')`, 'the same with the headset’s microphone');
    await answer(true);
  }
  await p.waitFor(`/say each word/.test(document.querySelector('h1')?.textContent) && document.querySelector('.two button')`, 'the words');
  await p.tap('.two button');
  await p.waitFor(`document.querySelector('.say b')?.textContent === 'done'`, 'the first word');
  await shot('3-say');
  await p.waitFor(`document.documentElement.dataset.result`, 'the verdict', 150000);
  await shot('4-verdict');
  const got = await p.evaluate(`({ result: document.documentElement.dataset.result, text: document.getElementById('hear').innerText, asked: window.asked, over: document.documentElement.scrollWidth > innerWidth })`);
  must(got.result !== 'stopped', `it stopped: ${got.text}`);
  must(!got.over, 'the verdict is wider than the screen');
  return got;
}

export const hearScenario = {
  name: 'the hearing test, start to verdict',
  async run(p, base) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${MIC};${READER}` });
    const got = await walk(p, `${base}hear.html`);
    must(got.result === 'yes' && /12 of 12 heard right/.test(got.text) && /never taken for you/.test(got.text), `a phone that does all of it is told: ${got.text}`);
    must(got.asked.every((a) => a.echoCancellation === false), 'the phone’s own microphone was opened as a call: Android then turns the music down');
    must(got.asked.at(-1).deviceId.exact === 'a', 'it listened with another microphone than the phone’s own');
    const kept = await p.evaluate(`caches.keys().then((ks) => Promise.all(ks.map((k) => caches.open(k).then((c) => c.keys())))).then((all) => all.flat().filter((r) => /\\/voice\\//.test(r.url)).length + Object.keys(localStorage).length)`);
    must(kept === 0, 'something was kept on the phone');
    must(!p.requests.some((u) => !u.startsWith(base) && !/^(blob|data):|fonts\.g(oogleapis|static)\.com/.test(u)), 'it asked another site for something');
  },
};

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { Cdp, findChrome, launch, serve } = await import('../e2e/run.mjs'), { PRIMARY } = await import('../e2e/devices.mjs');
  const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null), out = opt('--out') ?? mkdtempSync(join(tmpdir(), 'hear-walk-'));
  let url = opt('--url'), home = null;
  if (!url) { // this version, built as a deploy builds it, with the real files
    const site = mkdtempSync(join(tmpdir(), 'hear-site-'));
    execFileSync('bash', ['.github/workflows/build-site.sh', '.', site, execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()], { env: { ...process.env, HEAR_FILES: '1' }, stdio: 'inherit' });
    home = await serve(site);
    url = home.url;
  }
  const browser = await launch(findChrome());
  try {
    const p = await (await Cdp.open(browser.ws)).page(PRIMARY);
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: MIC });
    const got = await walk(p, `${url}hear.html`, { music: false, shot: async (name) => writeFileSync(join(out, `${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64')) });
    must(/\b0 of 12 heard right/.test(got.text), `a hum was taken for words: ${got.text}`);
    console.log(JSON.stringify({ ok: !p.errors.length, errors: p.errors, text: got.text }));
    process.exitCode = p.errors.length ? 1 : 0;
  } finally { await browser.stop(); home?.close(); }
}
