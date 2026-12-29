/**
 * The laptop's trial of knowing one voice (ADR 0119). The questions are the lifter's. No model runs here: the sums that go into it
 * are checked, and what the app does with its answer. How often the model is right: research/whose-voice, on recordings of other people.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { memoryStorage } from '../../src/strength/store.js';
import { onlyTheirs } from '../../src/strength/whose-line.js';
import { createLocal } from '../../tools/local/serve.mjs';
import { FILES, createWhose } from '../../tools/local/whose.mjs';
import { Ear, forget, saved, verdict } from '../../tools/local/whose/ear.js';
import { Lately, RATE, alike, features, voiced } from '../../tools/local/whose/hear.js';
import { freePort } from './free-port.js';

const hum = (sec, hz = 180, loud = 0.2) => Float32Array.from({ length: sec * RATE }, (_, i) => loud * Math.sin((2 * Math.PI * hz * i) / RATE));
const quiet = (sec) => new Float32Array(sec * RATE);
const joined = (...parts) => { const all = new Float32Array(parts.reduce((n, p) => n + p.length, 0)); parts.reduce((i, p) => { all.set(p, i); return i + p.length; }, 0); return all; };
const face = (k) => Array.from({ length: 192 }, (_, i) => (i === k ? 1 : 0));
const settle = () => new Promise((ok) => setTimeout(ok, 0));

test('does the trial change anything where it is off? no: every line goes straight to the coach', () => {
  const words = () => {}, heard = () => {}, Recognition = class {};
  assert.deepEqual(onlyTheirs(null, { Recognition, words, heard, other: () => assert.fail() }), { Recognition, onWords: words, onHeard: heard });
});

test('a line in another voice: not acted on and not kept; mine and one too short to tell go through, in order', async () => {
  const got = [], answers = ['theirs', 'other', 'short'];
  const ear = { words: (R) => R, whose: async () => ({ is: answers.shift() }) };
  const { onHeard } = onlyTheirs(ear, { Recognition: null, words: () => {}, heard: (t) => got.push(t), other: (...a) => got.push(['other', ...a]) });
  for (const t of ['that felt heavy', 'a line of a song', 'go']) onHeard(t, 0.9, false, { passed: 9000, openMs: 1000, grew: 8500 });
  await settle();
  assert.deepEqual(got, ['that felt heavy', ['other'], 'go']);
});

test('the voice check breaks in the middle of a workout: the coach still hears me', async () => {
  const got = [];
  const { onHeard, onWords } = onlyTheirs({ words: (R) => R, whose: () => Promise.reject(new Error('no model')) }, { Recognition: null, words: (t) => got.push(t), heard: (t) => got.push(t), other: () => assert.fail() });
  onWords('do');
  onHeard('done', 0.9, false, { passed: 9000, openMs: 1000, grew: 8500 });
  await settle();
  assert.deepEqual(got, ['do', 'done']);
});

test('somebody else talks over the coach: it goes on speaking', async () => {
  const { onWords } = onlyTheirs({ words: (R) => R, whose: async () => ({ is: 'other' }) }, { Recognition: null, words: () => assert.fail('stopped for another voice'), heard: () => {}, other: () => {} });
  onWords('and then I');
  await settle();
});

test('which sound was that line? from just before its first words to its last, and never the line before it', async () => {
  let t = 0;
  const heard = [];
  const ear = new Ear({ storage: memoryStorage(), now: () => t, model: async (_, frames) => { heard.push(frames); return face(0); } });
  ear.mine = face(0);
  for (let i = 0; i < 100; i++) { t += 100; ear.lately.add(hum(0.1), t); }
  assert.equal((await ear.whose({ from: 4000, to: 5000 })).is, 'theirs');
  assert.ok(Math.abs(heard[0] - 290) < 12, `2.9 s, 100 a second: ${heard[0]}`);
  await ear.whose({ from: 5400, to: 6000 });
  assert.ok(Math.abs(heard[1] - 140) < 12, `it starts where the last one ended: ${heard[1]}`);
});

test('quiet round a word is not voice; a click is too short to tell', async () => {
  const x = voiced(joined(quiet(1), hum(0.5), quiet(1)));
  assert.ok(x.length / RATE > 0.45 && x.length / RATE < 0.7, `${x.length / RATE}`);
  assert.equal(voiced(quiet(1)).length, 0);
  assert.equal(verdict(0, 0.2), 'short');
  assert.equal(verdict(0.9, 1.5), 'theirs');
  assert.equal(verdict(0, 1.5), 'other');
});

test('my sample: read for a while, breaths not counted, and only numbers and the day are kept', async () => {
  const storage = memoryStorage(), shares = [];
  const ear = new Ear({ storage, now: () => Date.UTC(2026, 11, 29), model: async () => face(3) });
  ear.open = async () => {};
  const done = ear.learn(1, (s) => shares.push(s));
  await settle();
  for (const x of [quiet(0.5), hum(0.5), quiet(0.5), hum(0.5)]) ear.onSound(x);
  assert.equal(await done, true);
  assert.deepEqual(shares, [0.5, 1]);
  assert.deepEqual(saved(storage), { voice: face(3), at: '2026-12-29' });
  forget(storage);
  assert.equal(saved(storage), null);
});

test('not now, half way through the reading: nothing is kept', async () => {
  const storage = memoryStorage(), stop = new AbortController();
  const ear = new Ear({ storage, model: async () => assert.fail('no sample, no model') });
  ear.open = async () => {};
  const done = ear.learn(20, () => {}, stop.signal);
  await settle();
  ear.onSound(hum(1));
  stop.abort();
  assert.equal(await done, false);
  assert.equal(saved(storage), null);
});

test('what the model is fed: 80 bands, a hundred steps a second, each band evened out', () => {
  const { data, frames } = features(joined(hum(0.5, 200), hum(0.5, 900)));
  assert.equal(data.length, 80 * frames);
  assert.ok(Math.abs(frames - 100) <= 2);
  for (const b of [0, 40, 79]) assert.ok(Math.abs(data.subarray(b * frames, (b + 1) * frames).reduce((a, x) => a + x, 0) / frames) < 1e-3);
  assert.equal(alike([1, 0], [2, 0]), 1);
  assert.equal(alike([1, 0], [0, 1]), 0);
  const l = new Lately(1);
  l.add(hum(2), 2000);
  assert.equal(l.between(0, 5000).length, RATE);
});

test('the files come only when asked for, from the pages named, and one that was tampered with is not kept', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'voice-')), asked = [];
  const w = createWhose(dir, async (url) => { asked.push(url); return new Response('not the model'); });
  assert.equal(await w.here(), false);
  assert.deepEqual(asked, []);
  await assert.rejects(w.bring(), /not the file that was tested/);
  assert.deepEqual(readdirSync(dir), []);
  for (const f of Object.values(FILES)) assert.match(f.from, /^https:\/\/(github\.com\/k2-fsa\/sherpa-onnx\/releases|cdn\.jsdelivr\.net\/npm\/onnxruntime-web@\d+\.\d+\.\d+)\//);
  writeFileSync(join(dir, 'ort.wasm.min.mjs'), 'changed later');
  assert.equal(await w.read('ort.wasm.min.mjs'), null);
  assert.equal(await w.read('../../secret'), null);
});

test("the laptop's page has the trial, and only that page can bring the files", async () => {
  const port = await freePort(), asked = [], one = Buffer.from('one'), sha = createHash('sha256').update(one).digest('hex');
  const whose = { read: async (n) => (n === 'ort.wasm.min.mjs' ? one : null), type: () => 'text/javascript', here: async () => true, bring: async () => { asked.push(sha); } };
  const local = createLocal({ port, whose, mark: 'm'.repeat(32) });
  await local.listen();
  try {
    const at = `http://localhost:${port}`;
    assert.match(await (await fetch(`${at}/strength.html`)).text(), /src="\/local\/whose\/page\.js"/);
    assert.equal((await fetch(`${at}/local/whose/ear.js`)).status, 200);
    assert.equal((await fetch(`${at}/local/whose/whose.mjs`)).status, 404);
    assert.equal(await (await fetch(`${at}/local/voice/ort.wasm.min.mjs`)).text(), 'one');
    assert.equal((await fetch(`${at}/local/voice/other.bin`)).status, 404);
    const post = (headers) => fetch(`${at}/local/voice`, { method: 'POST', headers: { 'content-type': 'application/json', ...headers }, body: '{"op":"bring"}' });
    assert.notEqual((await post({})).status, 200);
    assert.deepEqual(asked, []);
    assert.deepEqual(await (await post({ 'x-coach-laptop': 'm'.repeat(32), origin: at })).json(), { here: true });
    assert.equal(asked.length, 1);
  } finally { await local.close?.(); local.server.close(); }
});
