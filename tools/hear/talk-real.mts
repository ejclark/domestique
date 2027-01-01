#!/usr/bin/env node
/**
 * Think out loud (how-said-talk.html, ADR 0151) with the real listeners and computer voices: one rambles with long pauses, asks, cuts in and ends it; the other is
 * Claude's, and comes back through the microphone as from a loudspeaker. Claude's answers are made up (no key here), and so is the browser's own voice. On GitHub's machine:
 *   node tools/look/ask.mts run tools/hear/talk-real.mts --out "{out}" --minutes 20 [--url https://...]
 *   ... --laptop     from `npm run talk` instead, with a made-up Claude Code behind the real server; the listeners' files then come from the live site
 */
import { execFileSync, spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { MAC_LAPTOP } from '../e2e/devices.mts';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mts';
import { CLAUDE } from './talk.mts';

const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null);
const out = resolve(opt('--out') ?? mkdtempSync(join(tmpdir(), 'tr-'))), dir = mkdtempSync(join(tmpdir(), 'tr-'));
mkdirSync(out, { recursive: true });
execFileSync('sudo', ['apt-get', 'update', '-qq']);
execFileSync('sudo', ['apt-get', 'install', '-y', '-qq', 'libttspico-utils']);
const lean = (w) => `<volume level="170"><pitch level="125"><speed level="70">${w}</speed></pitch></volume>`, gap = (ms) => `|${ms}|`;
/** Made up. The voice shortens a long pause in its own markup (6 s became 1.6), so the pauses are put between pieces here. Pauses of two to six seconds in the middle of a thought, a question to himself, a sentence begun twice. */
const HIS = {
  ramble: `I keep going back and forth about the garden this year. ${gap(2200)} The beans look tired and I do not know why. ${gap(600)} I think we should move them to the ${lean('south')} side of the house. ${gap(6000)} Or maybe ${gap(3000)} maybe we leave them where they are for one more week. ${gap(600)} How do you even move a whole bed of beans? ${gap(4000)} The path needs new stones before the winter comes back, and I am not sure that we have enough of them. ${gap(1500)} Over to you.`,
  asks: `I would rather have a place to ${lean('sit')} in the evening than more beans. ${gap(2000)} What do you think?`,
  cuts: `Wait, that is not what I meant. ${gap(900)} I was talking about the roses by the door, not the bench. ${gap(700)} Over to you.`,
  yes: 'Yeah, okay.',
  ends: 'Good, that helps. End the talk.',
};
const ANSWERS = ['So the beans worry you, but the stones decide it. Count the stones first. What would make you leave the beans alone?', 'A bench beats a bed of beans. Put it where the evening sun falls, and plant nothing new until you have used it for a whole month and know which corner you like best.', 'Then cut the roses back in spring and not before.'];
const say = (lang, name, text) => { const f = join(dir, `${name}.wav`); execFileSync('pico2wave', ['-l', lang, '-w', f, text]); return readFileSync(f).toString('base64'); };
const his = Object.fromEntries(Object.entries(HIS).map(([k, t]) => [k, t.split('|').map((x, i) => (i % 2 ? Number(x) : say('en-US', `${k}${i}`, x)))])); // words, ms, words
const its = Object.fromEntries(ANSWERS.flatMap((a) => a.split(/(?<=[.?!])\s+/)).map((s, i) => [s, say('en-GB', `its${i}`, s)]));
/** His voice and Claude's meet in one microphone; Claude's at a quarter, as from a loudspeaker across the desk. */
const ROOM = `if (location.protocol.startsWith('http')) { const HIS = ${JSON.stringify(his)}, ITS = ${JSON.stringify(its)}; window.LOG = []; const note = (what, more) => window.LOG.push([Math.round(performance.now()), what, more]); window.note = note;
  const c = new AudioContext({ sampleRate: 48000 }), room = c.createMediaStreamDestination(), of = (b) => c.decodeAudioData(Uint8Array.from(atob(b), (x) => x.charCodeAt(0)).buffer);
  const hum = new AudioBufferSourceNode(c, { loop: true, buffer: (() => { const b = c.createBuffer(1, 48000, 48000), x = b.getChannelData(0); for (let i = 0; i < x.length; i += 1) x[i] = (Math.random() - 0.5) * 0.002; return b; })() }); hum.connect(room); hum.start();
  navigator.mediaDevices.getUserMedia = async () => { await c.resume(); return room.stream.clone(); };
  window.play = async (k) => { const all = await Promise.all(HIS[k].map((x) => (typeof x === 'number' ? x : of(x)))); let t = c.currentTime + 0.05, s; for (const x of all) { if (typeof x === 'number') { t += x / 1000; continue; } s = new AudioBufferSourceNode(c, { buffer: x }); s.connect(room); s.start(t); t += x.duration; } note('he starts', k); return new Promise((ok) => { s.onended = () => { note('he stops', k); ok(); }; }); };
  { const W = window.Worker; window.Worker = class extends W { constructor(...a) { super(...a); this.addEventListener('message', ({ data: d }) => { if (d.k === 'line') note('line', { text: d.text, done: d.done, at: d.at, from: d.from, sec: d.sec }); }); } }; }
  let on = null; const synth = { getVoices: () => [], async speak(u) { on = u; if (!ITS[u.text]) note('no voice for', u.text); const s = new AudioBufferSourceNode(c, { buffer: await of(ITS[u.text]) }); if (on !== u) return; s.connect(new GainNode(c, { gain: 0.25 })).connect(room); u.s = s; s.onended = () => { if (on === u) { on = null; note('it stops'); u.onend?.(); } }; s.start(); note('it says', u.text); u.onstart?.(); }, cancel() { const u = on; on = null; if (u) { u.s?.stop(); note('it is cut'); setTimeout(() => u.onerror?.({ error: 'interrupted' }), 0); } } };
  Object.defineProperty(window, 'speechSynthesis', { value: synth }); window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
  let was = null; new MutationObserver(() => { const now = document.documentElement.dataset.whose; if (now !== was) note('whose', was = now); }).observe(document, { subtree: true, attributes: true, attributeFilter: ['data-whose'] }); }`;
let url = opt('--url'), home = null;
if (process.argv.includes('--laptop')) {
  const list = join(dir, 'answers.json');
  writeFileSync(list, JSON.stringify([...ANSWERS, ...ANSWERS]));
  writeFileSync(join(dir, 'claude'), `#!/usr/bin/env node
const fs = require('node:fs'), out = (o) => process.stdout.write(JSON.stringify(o) + '\\n');
if (process.argv[2] === 'auth') { out({ loggedIn: true }); process.exit(0); }
require('node:readline').createInterface({ input: process.stdin }).on('line', (l) => { const hello = /Are you there/.test(l); let say = 'Here.'; if (!hello) { const a = JSON.parse(fs.readFileSync('${list}')); say = a.shift() ?? 'Go on.'; fs.writeFileSync('${list}', JSON.stringify(a)); } setTimeout(() => out({ type: 'result', is_error: false, duration_api_ms: 700, structured_output: { say } }), 700); });
`, { mode: 0o755 });
  const run = spawn(process.execPath, ['tools/local/serve.mts', '--talk'], { env: { ...process.env, PATH: `${dir}:${process.env.PATH}` }, stdio: ['ignore', 'pipe', 'inherit'] });
  await new Promise<void>((ok, no) => { let said = ''; run.stdout.on('data', (d) => { said += d; if (/answered in|No answer/.test(said)) ok(); }); run.on('exit', () => no(new Error(`the laptop's server stopped: ${said}`))); });
  home = { close: () => run.kill() };
  url = 'http://localhost:8767/';
} else if (!url) {
  const site = mkdtempSync(join(tmpdir(), 'tr-site-'));
  execFileSync('bash', ['.github/workflows/build-site.sh', '.', site, execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf8' }).trim()], { env: { ...process.env, HEAR_FILES: '1' }, stdio: 'inherit' });
  home = await serve(site);
  url = home.url;
}
let last = null;
const browser = await launch(findChrome()), bad = [], check = (ok, what) => { console.log(ok ? 'yes ' : 'NO  ', what); if (!ok) bad.push(what); };
try {
  const p = await (await Cdp.open(browser.ws)).page(MAC_LAPTOP);
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${CLAUDE}\n${ROOM}\nif (location.protocol.startsWith('http')) localStorage.setItem('ride-coach:claude', 'sk-ant-api03-made-up');` });
  await p.send('Emulation.setDeviceMetricsOverride', { width: 1920, height: 1080, deviceScaleFactor: 1, mobile: false });
  last = () => p.evaluate('LOG');
  const shot = async (n) => writeFileSync(join(out, `${n}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
  const state = (...s) => `${JSON.stringify(['stopped', ...s])}.includes(document.documentElement.dataset.state)`, whose = (s) => `document.documentElement.dataset.whose === '${s}'`, wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
  await p.go(`${url}how-said-talk.html`);
  await p.waitFor(state('start', 'door'), 'the first screen', 60000);
  const talks = [];
  for (const coin of [1, 0]) {
    await p.evaluate(`window.COIN = ${coin}; window.ANSWERS = ${JSON.stringify(ANSWERS)}; SENT.length = 0; LOG.length = 0`);
    if (coin) await shot('1-start');
    await p.tap('#start, #again');
    await p.waitFor(state('talking'), 'the page to listen', 300000);
    const first = p.evaluate(`play('ramble')`);
    await wait(18000);
    if (coin) await shot('2-his-turn');
    await first;
    check(await p.evaluate('SENT.length === 0'), 'it waited through every pause of the ramble, 6 s the longest');
    check(await p.evaluate(`LOG.at(-1)[0] - LOG.find((l) => l[1] === 'he starts')[0] > 33000`), 'and the ramble was as long as it was written');
    await p.waitFor(whose('claude'), 'an answer', 20000);
    await wait(1500);
    if (coin) await shot('3-claude');
    await p.waitFor(whose('his'), 'it to finish', 30000);
    check(await p.evaluate(`!LOG.some((l) => l[1] === 'it is cut')`), 'its own voice in the microphone didn’t stop it');
    await wait(3000);
    check(await p.evaluate('SENT.length === 1'), 'its own voice wasn’t taken for his');
    await p.evaluate(`play('asks')`);
    await p.waitFor(whose('claude'), 'an answer to his question', 20000);
    await wait(4500);
    await p.evaluate(`play('cuts')`);
    check(await p.evaluate(`LOG.some((l) => l[1] === 'it is cut')`), 'his voice stopped it');
    await p.waitFor(`SENT.length === 3`, 'what he said after he cut in', 20000);
    await p.waitFor(whose('claude'), 'the last answer', 20000);
    await p.evaluate(`LOG.push([performance.now(), 'yeah'])`);
    await p.evaluate(`play('yes')`);
    await p.waitFor(whose('his'), 'his last turn', 30000);
    check(await p.evaluate(`!LOG.slice(LOG.findIndex((l) => l[1] === 'yeah')).some((l) => l[1] === 'it is cut')`), 'a "yeah, okay" from him didn’t stop it');
    await p.evaluate(`play('ends')`);
    await p.waitFor(state('judge'), 'the one question', 20000);
    if (coin) await shot('4-judge');
    const log = await p.evaluate('LOG'), sent = await p.evaluate('SENT.map((s) => [Math.round(s.at), s.body.messages.at(-1).content])'), at = (what, more, from = 0) => log.find((l) => l[0] >= from && l[1] === what && (more === undefined || l[2] === more))?.[0];
    const cutIn = at('he starts', 'cuts');
    talks.push({ coin, sent: sent.map((s) => s[1]), ms: { 'last word to sent': sent[0][0] - at('he stops', 'ramble'), 'his question to sent': sent[1][0] - at('he stops', 'asks'), 'cut in to silence': at('it is cut', undefined, cutIn) - cutIn }, log });
    check(!/bench|evening sun/.test(sent[2][1].split('\n').slice(1).join(' ').replace(/not the bench/i, '')), 'what he said over its voice holds none of its words');
    check(/roses/i.test(sent[2][1]), 'and his own words are there');
    await p.tap(coin ? '#yes' : '#no');
    await p.waitFor(state('told'), 'which it was');
    if (coin) await shot('5-told');
  }
  check(/\[[\d.]+ s silence\]/.test(talks[0].sent[0]) && !/\[/.test(talks[1].sent[0]), 'the marks are in the first talk and not in the second');
  check((talks[0].sent[0].match(/\[([\d.]+) s silence\]/g) ?? []).some((m) => parseFloat(m.slice(1)) >= 5.5), 'the silence of 6 s is in it');
  check(!p.errors.length, `no errors ${p.errors.join('; ')}`);
  writeFileSync(join(out, 'talks.json'), JSON.stringify(talks, null, 1));
  for (const t of talks) console.log(JSON.stringify({ coin: t.coin, ms: t.ms, sent: t.sent }, null, 1));
} catch (err) { bad.push(err.message); console.log('STOPPED', err.message); writeFileSync(join(out, 'stopped.json'), JSON.stringify(await last?.().catch(() => null), null, 1)); } finally { await browser.stop(); home?.close(); }
if (bad.length) { console.log(`\n${bad.length} not right`); process.exit(1); }
