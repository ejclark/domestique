#!/usr/bin/env node
/**
 * The talks of said-talks.mjs, read by the page's own engine with the times of each word. Needs the open net (the model is 165 MB), so on GitHub's machine:
 *   node tools/look/ask.mjs run tools/hear/said-real.mjs --out "{out}" --minutes 30
 * talks.json: what was put in and what the engine wrote. sounds.webm: the sound, one after the other, to measure again without the engine.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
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
const { Transcriber } = await import(pathToFileURL(join(dir, 'voice/moonshine/index.js')).href);
const seed = Number(opt('--seed') ?? 1), all = talks(dir, seed);
const t = await Transcriber.load({ language: 'en', modelArch: 4, options: { word_timestamps: 'true' } });
const lineOf = (l) => ({ text: l.text, start: l.startTime, sec: l.duration, words: (l.words ?? []).map((w) => [w.text, +w.start.toFixed(3), +w.end.toFixed(3)]) });
/** Real people reading, about half a minute each: 20 of them, other ones with another seed. */
execFileSync('curl', ['-sSfL', '-o', join(dir, 'r.tgz'), 'https://www.openslr.org/resources/31/dev-clean-2.tar.gz']);
execFileSync('tar', ['xzf', join(dir, 'r.tgz'), '-C', dir]);
const box = join(dir, 'LibriSpeech/dev-clean-2'), people = readdirSync(box).sort();
const readers = people.map((who) => { const book = readdirSync(join(box, who)).sort()[0], parts = []; let n = 0; for (const f of readdirSync(join(box, who, book)).filter((x) => x.endsWith('.flac')).sort()) { if (n > 30 * 16000) break; const x = read16(join(box, who, book, f)); parts.push(x); n += x.length; } const sound = join32(parts); return { who, sound, words: t.transcribe(sound, { sampleRate: 16000 }).lines.flatMap((l) => (l.words ?? []).map((w) => [w.text, w.start, w.end])) }; });
writeFileSync(join(out, 'words-at.json'), JSON.stringify(readers.map(({ who, words, sound }) => ({ who, sec: sound.length / 16000, words: words.slice(0, 40) }))));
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
