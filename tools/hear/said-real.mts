#!/usr/bin/env node
/**
 * The talks of said-talks.mts, read by the page's own engine; the times of the words come later, from the small reader, which runs anywhere (src/word-times.ts). Needs the open net (the model is 165 MB), so on GitHub's machine:
 *   node tools/look/ask.mts run tools/hear/said-real.mts --out "{out}" --minutes 30
 * talks.json: what was put in and what the engine wrote. sounds.webm: the sound, one after the other, to measure again without the engine.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { bring } from './fetch.mts';
import { join32, read16, talks } from './said-talks.mts';

const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : null);
const out = resolve(opt('--out') ?? mkdtempSync(join(tmpdir(), 'said-'))), dir = mkdtempSync(join(tmpdir(), 'said-voice-'));
mkdirSync(out, { recursive: true });
execFileSync('sudo', ['apt-get', 'update', '-qq']);
execFileSync('sudo', ['apt-get', 'install', '-y', '-qq', 'libttspico-utils', 'espeak-ng', 'ffmpeg']);
await bring(join(dir, 'voice'));
writeFileSync(join(dir, 'voice/moonshine/package.json'), '{"type":"module"}');
const { Transcriber } = await import(pathToFileURL(join(dir, 'voice/moonshine/index.js')).href);
const seed = Number(opt('--seed') ?? 1), all: { voice: string; sound: Float32Array; truth?: object[]; said?: string }[] = talks(dir, seed);
const t = await Transcriber.load({ language: 'en', modelArch: 4, options: {} });
const lineOf = (l) => ({ text: l.text, start: l.startTime, sec: l.duration });
/** Real people reading, about half a minute each: 38 of them; silences and leaned-on words are put in later (planted in said-talks.mts). */
execFileSync('curl', ['-sSfL', '-o', join(dir, 'r.tgz'), 'https://www.openslr.org/resources/31/dev-clean-2.tar.gz']);
execFileSync('tar', ['xzf', join(dir, 'r.tgz'), '-C', dir]);
const box = join(dir, 'LibriSpeech/dev-clean-2'), people = readdirSync(box).sort();
const readers = people.map((who) => { const book = readdirSync(join(box, who)).sort()[0], parts = [], used = []; let n = 0; for (const f of readdirSync(join(box, who, book)).filter((x) => x.endsWith('.flac')).sort()) { if (n > 30 * 16000) break; const x = read16(join(box, who, book, f)); parts.push(x); used.push(f); n += x.length; } const sound = join32(parts); const text = Object.fromEntries(readFileSync(join(box, who, book, readdirSync(join(box, who, book)).find((f) => f.endsWith('.trans.txt'))), 'utf8').trim().split('\n').map((l) => [l.split(' ')[0], l.slice(l.indexOf(' ') + 1)])); return { voice: `reader ${who}`, said: used.map((f) => text[f.replace('.flac', '')]).join(' '), sound }; });
all.push(...readers);
const raw = join(dir, 'all.f32');
writeFileSync(raw, Buffer.concat(all.map((k) => Buffer.from(k.sound.buffer, k.sound.byteOffset, k.sound.byteLength))));
execFileSync('ffmpeg', ['-v', 'error', '-f', 'f32le', '-ar', '16000', '-ac', '1', '-i', raw, '-c:a', 'libopus', '-b:a', '48k', join(out, 'sounds.webm')]);
const got = [];
let n = 0;
for (const k of all) {
  const at = Date.now();
  const s = t.createStream({ updateInterval: 0.3 }), live = [];
  s.addListener({ onLineCompleted: ({ line }) => live.push(lineOf(line)) });
  s.start();
  for (let i = 0; i < k.sound.length; i += 1600) { s.addAudio(k.sound.subarray(i, i + 1600), 16000); if (i % 4800 === 0) s.transcribe(); }
  s.stop();
  got.push({ voice: k.voice, from: n, length: k.sound.length, truth: k.truth, said: k.said, live, ms: Date.now() - at });
  n += k.sound.length;
  writeFileSync(join(out, 'talks.json'), JSON.stringify(got)); // a run that is cut off still leaves what it had
  console.log(k.voice, `${(k.sound.length / 16000).toFixed(0)} s`, live.map((l) => l.text).join(' / ').slice(0, 300));
}
process.exit(0); // the engine's threads would keep it here
