/** Two microphones side by side (two-mics.html, ADR 0135): what counts as understood, what he is told, and that nothing else of the app is touched. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LINES, PARTS, outcome, understood } from '../src/two-mics.js';
import { pageEar } from '../src/page-ear.js';
import { Listener } from '../src/talk-listen.js';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

test('a line is understood when the lifting page would do the same thing, however it is written', () => {
  for (const l of LINES) { assert.ok(understood(l, l), l); assert.ok(understood(l, `${l[0].toUpperCase()}${l.slice(1)}.`), l); }
  assert.ok(understood('eight reps', '8 reps') && understood('twenty five pounds', '25 pounds'));
  assert.ok(!understood('eight reps', '8 rats') && !understood('eight reps', 'ten reps') && !understood('done', '') && !understood('yes', 'no'));
  assert.ok(LINES.every((l, i) => !understood(l, LINES[(i + 1) % LINES.length])), 'a late answer could be taken for the next line');
});

const rows = (own, chrome) => PARTS.flatMap((part) => LINES.map((line, i) => ({ part, line, own: { ms: i < own ? 800 : null, got: 'x' }, chrome: { ms: i < chrome ? 1200 : null, got: '' } })));
const told = (own, chrome, more = {}) => outcome({ rows: rows(own, chrome), alone: { own: ['oh baby', 'one more'], chrome: [] }, drawn: { before: 60, during: 59 }, busy: 0.4, ...more });

test('he is told who heard him better, and a line or two of twenty is no difference', () => {
  assert.equal(told(9, 7).title, 'The new one heard you better');
  assert.equal(told(7, 9).title, 'Chrome heard you better');
  assert.equal(told(9, 8).title, 'They heard you about the same');
  const o = told(9, 7);
  assert.deepEqual(o.table.slice(1), [['Understood in quiet', '9 of 10', '7 of 10'], ['Understood over music', '9 of 10', '7 of 10'], ['Time to understand', '0.8 s', '1.2 s'], ['Words it took from the music', '4', '0']]);
  assert.match(o.text, /Chrome missed: .*skip this one \(music\): nothing/);
  assert.deepEqual(told(0, 0).table[3].slice(1), ['–', '–']);
});

test('a laptop that can’t keep up, a choppy page and a lost line to Google are said', () => {
  assert.deepEqual(told(9, 9).notes, ['The page stayed smooth: 59 pictures a second.']);
  assert.match(told(9, 9, { busy: 0.95 }).notes[0], /couldn’t keep up/);
  assert.match(told(9, 9, { drawn: { before: 60, during: 40 } }).notes[0], /choppy: 40 pictures a second, 60 before/);
  assert.match(told(9, 9, { lost: true }).notes.at(-1), /lost its line to Google/);
  assert.match(told(9, 9, { busy: null }).text, /smooth/);
});

test('our listener takes the one inside the page for the browser’s own', async () => {
  const sound = globalThis.MediaStreamTrackProcessor;
  let port = null, stopped = false;
  globalThis.MediaStreamTrackProcessor = class { constructor() { this.readable = { getReader: () => ({ read: async () => ({ done: true }) }) }; } };
  try {
    const ear = pageEar({ engine: 'x', worker: () => (port = { postMessage: (d) => d.k === 'load' && setTimeout(() => port.onmessage({ data: { k: 'ready' } }), 0), terminate: () => { stopped = true; } }) });
    const got = [], states = [], l = new Listener({ Recognition: ear.Recognition, onHeard: (t) => got.push(t), onState: (s) => states.push(s) });
    Object.defineProperty(globalThis.navigator, 'mediaDevices', { configurable: true, value: { getUserMedia: async () => ({ getAudioTracks: () => [{ stop() {} }] }) } });
    l.start();
    for (let i = 0; i < 50 && !states.length; i += 1) await new Promise((ok) => { setTimeout(ok, 2); });
    port.onmessage({ data: { k: 'line', text: 'Eight', done: false } });
    port.onmessage({ data: { k: 'line', text: 'Eight reps.', done: true } });
    port.onmessage({ data: { k: 'line', text: '', done: true } });
    await new Promise((ok) => { setTimeout(ok, 260); });
    assert.deepEqual([states, got], [['listening'], ['Eight reps.']]);
    l.stop();
    ear.close();
    assert.ok(stopped);
  } finally { globalThis.MediaStreamTrackProcessor = sound; delete globalThis.navigator.mediaDevices; }
});

test('an engine that never comes is no microphone, not a wait for ever', async () => {
  let port;
  const said = [], ear = pageEar({ engine: 'x', worker: () => (port = { postMessage: () => setTimeout(() => port.onmessage({ data: { k: 'fail', why: 'the download stopped' } }), 0) }), tell: (k, d) => said.push([k, d.why]) });
  await assert.rejects(ear.load(), /the download stopped/);
  assert.deepEqual(said, [['fail', 'the download stopped']]);
});

test('the headers are for this page alone: no other page asks for its helper, and the app’s own is as it was', () => {
  assert.match(read('src/two-mics-page.js'), /register\('two-mics-sw\.js', \{ scope: 'two-mics\.html' \}\)/);
  for (const f of ['src/app.js', 'src/strength/main.js', 'sw.js']) assert.doesNotMatch(read(f), /two-mics|Embedder/);
  for (const f of ['src/app.js', 'src/strength/main.js', 'src/talk-listen.js']) assert.doesNotMatch(read(f), /page-ear/);
  assert.doesNotMatch(read('two-mics-sw.js'), /caches/);
  assert.doesNotMatch(read('src/two-mics-page.js'), /localStorage|indexedDB|sendBeacon|method: 'POST'/);
  assert.match(read('.github/workflows/build-site.sh'), /two-mics\.html two-mics-sw\.js two-mics-worker\.js/);
});
