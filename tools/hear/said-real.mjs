#!/usr/bin/env node
/**
 * The talks of said-talks.mjs, read by the page's own engine with the times of each word. Needs the open net (the model is 165 MB), so on GitHub's machine:
 *   node tools/look/ask.mjs run tools/hear/said-real.mjs --out "{out}" --minutes 30
 * talks.json: what was put in and what the engine wrote. sounds.webm: the sound, one after the other, to measure again without the engine.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bring } from './fetch.mjs';
import { join32, planted, read16, talks } from './said-talks.mjs';

const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null);
const out = resolve(opt('--out') ?? mkdtempSync(join(tmpdir(), 'said-'))), dir = mkdtempSync(join(tmpdir(), 'said-voice-'));
mkdirSync(out, { recursive: true });
execFileSync('sudo', ['apt-get', 'update', '-qq']);
execFileSync('sudo', ['apt-get', 'install', '-y', '-qq', 'libttspico-utils', 'espeak-ng', 'ffmpeg']);
await bring(join(dir, 'voice'));
writeFileSync(join(dir, 'voice/moonshine/package.json'), '{"type":"module"}');
const { Transcriber, AssetDownloader } = await import(pathToFileURL(join(dir, 'voice/moonshine/index.js')).href);
const seed = Number(opt('--seed') ?? 1), all = talks(dir, seed);
/** With the file that times the words, as two-mics-worker.js adds it. */
const downloader = new (class extends AssetDownloader { downloadManifest(json) { const m = JSON.parse(json), one = m.groups[0].files.find((f) => f.name === 'decoder_kv.ort'); m.groups[0].files.push({ name: 'decoder_kv_with_attention.ort', url: one.url.replace('decoder_kv', 'decoder_kv_with_attention') }); return super.downloadManifest(JSON.stringify(m)).then((files) => { console.log('the file that times words:', files.get('decoder_kv_with_attention.ort').byteLength); return files; }); } })();
const t = await Transcriber.load({ language: 'en', modelArch: 4, options: { word_timestamps: 'true' }, downloader });
const proof = t.transcribe(all[0].sound, { sampleRate: 16000 }).lines.flatMap((l) => l.words ?? []).length;
if (!proof) { console.log('no times of words'); process.exit(1); }
const lineOf = (l) => ({ text: l.text, start: l.startTime, sec: l.duration, words: (l.words ?? []).map((w) => [w.text, +w.start.toFixed(3), +w.end.toFixed(3)]) });
/** Real people reading, about half a minute each: 20 of them, other ones with another seed. */
execFileSync('curl', ['-sSfL', '-o', join(dir, 'r.tgz'), 'https://www.openslr.org/resources/31/dev-clean-2.tar.gz']);
execFileSync('tar', ['xzf', join(dir, 'r.tgz'), '-C', dir]);
const box = join(dir, 'LibriSpeech/dev-clean-2'), people = readdirSync(box).sort();
const readers = people.map((who) => { const book = readdirSync(join(box, who)).sort()[0], parts = [], used = []; let n = 0; for (const f of readdirSync(join(box, who, book)).filter((x) => x.endsWith('.flac')).sort()) { if (n > 30 * 16000) break; const x = read16(join(box, who, book, f)); parts.push(x); used.push(f); n += x.length; } const sound = join32(parts); const text = Object.fromEntries(readFileSync(join(box, who, book, readdirSync(join(box, who, book)).find((f) => f.endsWith('.trans.txt'))), 'utf8').trim().split('\n').map((l) => [l.split(' ')[0], l.slice(l.indexOf(' ') + 1)])); return { who, said: used.map((f) => text[f.replace('.flac', '')]).join(' '), sound, words: t.transcribe(sound, { sampleRate: 16000 }).lines.flatMap((l) => (l.words ?? []).map((w) => [w.text, w.start, w.end])) }; });
writeFileSync(join(out, 'words-at.json'), JSON.stringify(readers.map(({ who, words, sound, said }) => ({ who, said, sec: sound.length / 16000, words: words.slice(0, 40) }))));
all.push(...planted(readers.filter((r) => r.words.length > 30).slice(0, 38), seed));
const raw = join(dir, 'all.f32');
writeFileSync(raw, Buffer.concat(all.map((k) => Buffer.from(k.sound.buffer, k.sound.byteOffset, k.sound.byteLength))));
execFileSync('ffmpeg', ['-v', 'error', '-f', 'f32le', '-ar', '16000', '-ac', '1', '-i', raw, '-c:a', 'libopus', '-b:a', '48k', join(out, 'sounds.webm')]);
const got = [];
let n = 0;
for (const k of all) {
  const at = Date.now(), whole = t.transcribe(k.sound, { sampleRate: 16000 }).lines.map(lineOf);
  const s = t.createStream({ updateInterval: 0.3 }), live = [];
  s.addListener({ onLineCompleted: ({ line }) => live.push(lineOf(line)) });
  s.start();
  for (let i = 0; i < k.sound.length; i += 1600) { s.addAudio(k.sound.subarray(i, i + 1600), 16000); if (i % 4800 === 0) s.transcribe(); }
  s.stop();
  got.push({ voice: k.voice, from: n, length: k.sound.length, truth: k.truth, whole, live, ms: Date.now() - at });
  n += k.sound.length;
  writeFileSync(join(out, 'talks.json'), JSON.stringify(got)); // a run that is cut off still leaves what it had
  console.log(k.voice, `${(k.sound.length / 16000).toFixed(0)} s`, whole.map((l) => l.text).join(' / ').slice(0, 300));
}
process.exit(0); // the engine's threads would keep it here
