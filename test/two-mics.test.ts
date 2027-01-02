/** Two microphones side by side (two-mics.html, ADR 0140): what counts as understood, what he is told, and that nothing else of the app is touched. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { LINES, PARTS, better, outcome, understood } from '../src/two-mics.ts';
import { pageEar } from '../src/page-ear.ts';
import { Listener } from '../src/talk-listen.ts';
import { madeUp } from '../tools/types/made-up.mts';

const read = (f) => readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');

const ALL = Object.values(LINES).flat();
test('a line is understood when the lifting page would do the same thing, however it is written', () => {
  for (const l of ALL) { assert.ok(understood(l, l), l); assert.ok(understood(l, `${l[0].toUpperCase()}${l.slice(1)}.`), l); }
  assert.ok(understood('eight reps', '8 reps') && understood('twenty five pounds', '25 pounds'));
  assert.ok(!understood('eight reps', '8 rats') && !understood('eight reps', 'ten reps') && !understood('done', '') && !understood('yes', 'no'));
  for (const part of PARTS) assert.ok(LINES[part].every((l, i) => !i || !understood(l, LINES[part][i - 1])), 'a late answer could be taken for the next line');
});

/** So many lines that only the new one got, only Chrome, both. */
const half = (part, own, chrome, both) => [[own, 800, null], [chrome, null, 1200], [both, 900, 1300]].flatMap(([n, a, b]) => Array.from({ length: n }, () => ({ part, line: 'done', own: { ms: a, got: 'x' }, chrome: { ms: b, got: '' } })));
test('who heard better: only what one got and the other didn’t counts, and little is called little', () => {
  assert.equal(better(half('quiet', 4, 0, 6)), 'the new one, clearly');
  assert.equal(better(half('quiet', 3, 0, 7)), 'the new one, by a little');
  assert.equal(better(half('quiet', 1, 4, 5)), 'Chrome, by a little');
  assert.equal(better(half('quiet', 0, 6, 0)), 'Chrome, clearly');
  assert.equal(better(half('quiet', 2, 1, 7)), 'about the same');
  assert.equal(better(half('quiet', 0, 0, 0)), 'about the same');
});

const told = (more = {}) => outcome({ rows: [...half('quiet', 4, 0, 5), ...half('music', 1, 3, 5)], alone: { own: ['oh baby', 'one more'], chrome: [] }, drawn: { before: 60, during: 59 }, busy: 0.4, ...more });
test('each half has a line of its own, so one never hides the other', () => {
  const o = told();
  assert.deepEqual(o.title, ['In quiet: the new one, clearly', 'Over music: Chrome, by a little']);
  assert.deepEqual(o.table.slice(1), [['Understood in quiet', '9 of 9', '5 of 9'], ['Understood over music', '6 of 9', '8 of 9'], ['From showing to understood', '0.9 s', '1.3 s'], ['Words taken from the music, fewer is better', '4', '0']]);
  assert.match(o.text, /Chrome missed: .*done \(quiet\): nothing/);
  assert.deepEqual(told({ rows: half('quiet', 0, 0, 0) }).table[3].slice(1), ['–', '–']);
});

test('a laptop that can’t keep up, a choppy page and a lost connection to Google are said', () => {
  assert.deepEqual(told({ rows: [...half('quiet', 0, 0, 20), ...half('music', 0, 0, 20)] }).notes, ['The page stayed smooth: 59 pictures a second.']);
  assert.match(told().notes.at(-1), /can still be luck/);
  assert.ok(told({ busy: 0.95 }).notes.some((n) => /couldn’t keep up/.test(n)));
  assert.ok(told({ whole: 0.6 }).notes.some((n) => /couldn’t keep up/.test(n)) && /on 60% of the sound/.test(told({ whole: 0.6 }).text));
  assert.ok(told({ drawn: { before: 60, during: 40 } }).notes.some((n) => /choppy: 40 pictures a second, 60 before/.test(n)));
  assert.ok(told({ drawn: { before: null, during: null } }).notes.every((n) => !/pictures/.test(n)), 'nothing was counted, so nothing is said');
  assert.match(told({ lost: true }).notes[0], /lost its connection to Google/);
});

test('our listener takes the one inside the page for the browser’s own', async () => {
  const sound = globalThis.MediaStreamTrackProcessor;
  let port = null, stopped = false;
  globalThis.MediaStreamTrackProcessor = class {
  declare readable: any; constructor() { this.readable = { getReader: () => ({ read: async () => ({ done: true }) }) }; } };
  try {
    const ear = pageEar({ engine: 'x', worker: () => madeUp((port = { postMessage: (d) => d.k === 'load' && setTimeout(() => port.onmessage({ data: { k: 'ready' } }), 0), terminate: () => { stopped = true; } })) });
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
  } finally { globalThis.MediaStreamTrackProcessor = sound; delete (globalThis.navigator as { mediaDevices?: MediaDevices }).mediaDevices; }
});

test('an engine that never comes is no microphone, not a wait for ever', async () => {
  let port;
  const said = [], ear = pageEar({ engine: 'x', worker: () => madeUp((port = { postMessage: () => setTimeout(() => port.onmessage({ data: { k: 'fail', why: 'the download stopped' } }), 0) })), tell: (k, d) => said.push([k, d.why]) });
  await assert.rejects(ear.load(), /the download stopped/);
  assert.deepEqual(said, [['fail', 'the download stopped']]);
});

test('the headers are for this page alone: no other page asks for its helper, and the app’s own is as it was', () => {
  assert.match(read('src/page-store.ts'), /register\('two-mics-sw\.[jt]s', \{ scope \}\)/);
  assert.match(read('src/page-store.ts'), /\$\{SITE\}two-mics\/voice\/index\.[jt]s[^]*\$\{SITE\}two-mics-worker\.[jt]s/, 'a worker outside the helper’s addresses gets no headers, and doesn’t start');
  for (const f of ['src/app.ts', 'src/strength/main.ts', 'sw.ts']) assert.doesNotMatch(read(f), /two-mics|how-said|Embedder/);
  for (const f of ['src/app.ts', 'src/strength/main.ts', 'src/talk-listen.ts']) assert.doesNotMatch(read(f), /page-ear/);
  assert.doesNotMatch(read('two-mics-sw.ts').replace(/caches\.open\('domestique-lists'\)\.then\(\(c\) => Promise\.all\(\['two-mics', 'how-said', 'how-said-talk'\]/, ''), /caches/, 'of the app’s stores it touches three notes, the ones about these pages');
  for (const f of ['src/two-mics-page.ts', 'src/how-said-page.ts', 'src/how-said-ear.ts', 'src/page-store.ts']) assert.doesNotMatch(read(f), /localStorage|indexedDB|sendBeacon|method: 'POST'|MediaRecorder/);
  assert.match(read('.github/workflows/build-site.sh'), /two-mics\.html how-said\.html how-said-talk\.html two-mics-sw\.[jt]s two-mics-worker\.[jt]s two-mics-reader\.[jt]s/);
});
