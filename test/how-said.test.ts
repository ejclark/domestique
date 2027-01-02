/** How you say it (how-said.html, ADR 0144): a mark stands where something was heard and nowhere else, in made-up sound with known answers. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { asPlain, asText, beats, marks, measure, pitch } from '../src/how-said.ts';
import { pageEar } from '../src/page-ear.ts';
import { cutAt, lay, spell, timer } from '../src/word-times.ts';
import { madeUp } from '../tools/types/made-up.mts';

const RATE = 16000;
/** A talk of buzzes: each word so many seconds long, so loud, so high, then so much quiet. */
function buzz(list): [Float32Array<ArrayBuffer>, { word: string, from: number, to: number }[]] {
  const total = list.reduce((s, w) => s + w.sec + w.gap, 0.3), x = new Float32Array(Math.ceil(total * RATE)), out = [];
  let t = 0.2, k = 1;
  for (const w of list) {
    for (let i = 0; i < w.sec * RATE; i += 1) { const at = i / RATE; let v = 0; for (let h = 1; h < 9; h += 1) v += Math.sin(2 * Math.PI * w.hz * h * at) / h; x[Math.round(t * RATE) + i] = v * w.loud * 0.1 * Math.min(1, at * 40, (w.sec - at) * 40); }
    out.push({ word: w.word, from: t, to: t + w.sec });
    t += w.sec + w.gap;
  }
  for (let i = 0; i < x.length; i += 1) { k = (k * 16807) % 2147483647; x[i] += (k / 2147483647 - 0.5) * 0.0006; }
  return [x, out];
}
const WORDS = 'table window garden paper yellow market river button winter pocket'.split(' ');
/** Ordinary words with a little of everything, and one change. */
const talk = (change = {}, n = 24) => Array.from({ length: n }, (_, i) => ({ word: WORDS[i % 10], sec: 0.3 + (i % 4) * 0.02, gap: i % 6 === 5 ? 0.4 : 0.06, hz: 118 + ((i * 7) % 5) * 3, loud: 0.8 + ((i * 3) % 4) * 0.08, ...change[i] }));
const mark = (change?, n?) => { const [x, w] = buzz(talk(change, n)); return marks(measure(x, w)).words; };
const only = (got, kind) => got.flatMap((w, i) => (w[kind] ? [i] : []));

test('nothing is marked where nothing happened', () => assert.equal(asText({ words: mark() }), asPlain({ words: mark() })));
test('a silence is marked with its length, and a short stop is not', () => {
  const got = mark({ 9: { gap: 1.5 }, 15: { gap: 0.6 } });
  assert.deepEqual(only(got, 'after'), [9]);
  assert.ok(Math.abs(got[9].after - 1.5) <= 0.1, `it says ${got[9].after}`);
  assert.match(asText({ words: got }), /pocket \[1\.[456] s silence\] table/);
});
test('a silence that the listener gave to a word is still a silence, and the word is no longer for it', () => {
  const [x, w] = buzz(talk({ 9: { gap: 1.5 }, 14: { gap: 1.1 } }));
  w[9].to = w[10].from; // given to the word before
  w[15].from = w[14].to; // and to the one after
  const got = marks(measure(x, w)).words;
  assert.deepEqual(only(got, 'after'), [9, 14]);
  assert.deepEqual(only(got, 'lean'), []);
});
test('small words are known as the listener writes them', () => assert.deepEqual(only(mark({ 8: { word: 'The', loud: 2.4, sec: 0.55 } }), 'lean'), only(mark({ 8: { word: 'the', loud: 2.4, sec: 0.55 } }), 'lean')));
test('a word is leaned on only when two things stand out, and it says which', () => {
  assert.deepEqual(only(mark({ 8: { loud: 2.4, hz: 170, sec: 0.55 } }), 'lean'), [8]);
  assert.equal(mark({ 8: { loud: 2.4, hz: 170, sec: 0.55 } })[8].lean, 'louder, higher, longer');
  assert.deepEqual(only(mark({ 8: { loud: 2.4 } }), 'lean'), [], 'one thing alone can be a cough, a bump or the word itself');
  assert.match(asText({ words: mark({ 8: { loud: 2.4, hz: 170, sec: 0.55 } }) }), / WINTER /);
});
test('a fast and a slow stretch are held against his own usual', () => {
  const pace = (sec) => Object.fromEntries([12, 13, 14, 15, 16, 17].map((i) => [i, { sec, gap: i === 17 ? 0.4 : 0.06 }]));
  assert.deepEqual(only(mark(pace(0.17)), 'pace'), [12]);
  assert.equal(mark(pace(0.17))[12].pace, 'faster');
  assert.equal(mark(pace(0.6))[12].pace, 'slower');
  assert.deepEqual(only(mark(Object.fromEntries(Array.from({ length: 24 }, (_, i) => [i, { sec: 0.6 }]))), 'pace'), [], 'somebody who is always slow isn’t slower');
});
test('a word said twice is kept and marked', () => { const got = mark({ 4: { word: 'paper' } }); assert.deepEqual(only(got, 'again'), [3]); assert.match(asText({ words: got }), /paper \[again\] paper/); });
test('low and high voices are read at their own pitch, a hiss at none', () => {
  for (const hz of [85, 130, 210, 300]) { const [x] = buzz([{ word: 'a', sec: 0.6, gap: 0.1, hz, loud: 1 }]); assert.ok(Math.abs(pitch(x, 0.5) - 12 * Math.log2(hz / 50)) < 0.4, `${hz} Hz read as ${50 * 2 ** (pitch(x, 0.5) / 12)}`); }
  for (const hz of [30, 45]) { const v = pitch(Float32Array.from({ length: 16000 }, (_, i) => 0.3 * Math.sin((2 * Math.PI * hz * i) / RATE)), 0.5); assert.ok(v === null || v < 30, `a hum of ${hz} Hz read as ${v && 50 * 2 ** (v / 12)}`); }
  let k = 1;
  assert.equal(pitch(Float32Array.from({ length: 16000 }, () => { k = (k * 16807) % 2147483647; return (k / 2147483647 - 0.5) * 0.2; }), 0.5), null);
});
test('beats, and the end of an empty talk', () => { assert.deepEqual(['garage', 'the', 'everything', 'nine'].map(beats), [2, 1, 4, 1]); assert.deepEqual(marks(measure(new Float32Array(16000), [])).words, []); });
test('the page gets a copy of the sound and the times of the words, and the last words before it ends', async () => {
  const was = globalThis.MediaStreamTrackProcessor, sent = [], got = [], told = [];
  globalThis.MediaStreamTrackProcessor = class {
  declare readable: any; constructor() { let n = 0; this.readable = { getReader: () => ({ read: async () => ((n += 1) > 4 ? new Promise(() => {}) : { done: false, value: { numberOfFrames: 1600, sampleRate: 16000, copyTo: (x) => x.fill(0.25), close() {} } }) }) }; } };
  try {
    let port = null;
    const ear = pageEar({ engine: 'x', sound: async () => madeUp(({ stop() {} })), heard: (x) => got.push(x.length), tell: (k, d) => told.push([k, d?.sec]), worker: () => madeUp((port = { postMessage: (d) => { sent.push(d.k); if (d.k === 'load') setTimeout(() => port.onmessage({ data: { k: 'ready' } }), 0); if (d.k === 'end') setTimeout(() => { port.onmessage({ data: { k: 'line', text: 'hi', done: true, at: '1', from: 0, sec: 0.2 } }); port.onmessage({ data: { k: 'ended' } }); }, 0); }, terminate() {} })) });
    new ear.Recognition().start();
    for (let i = 0; i < 100 && got.length < 4; i += 1) await new Promise((ok) => { setTimeout(ok, 2); });
    await ear.end();
    ear.close();
    assert.deepEqual(got, [1600, 1600, 1600, 1600]);
    assert.deepEqual(told.find(([k]) => k === 'line'), ['line', 0.2]);
    assert.equal(sent.at(-1), 'end');
  } finally { globalThis.MediaStreamTrackProcessor = was; }
});

/** A reader that is sure: piece by piece, a letter a moment. */
const OF = new Map(['▁go', '▁', 'g', 'o', 'n', '▁home', '<blk>'].map((w, i) => [w, i])), sure = (ids) => { const lp = new Float32Array(ids.length * 7).fill(-20); ids.forEach((k, t) => { lp[t * 7 + k] = 0; }); return lp; };
test('written words are laid where the small reader heard them', () => {
  assert.deepEqual(spell('Go!', OF), [0]);
  assert.deepEqual(spell('on', OF), [1, 3, 4]);
  assert.deepEqual(spell('20', OF), [], 'a number has no pieces');
  assert.deepEqual(lay(sure([6, 0, 0, 6, 6, 5, 6]), 7, ['Go', 'home.'], OF), [[1, 3], [5, 6]]);
  assert.deepEqual(lay(sure([6, 0, 6, 0, 6]), 7, ['go', 'go'], OF), [[1, 2], [3, 4]], 'said twice');
  assert.deepEqual(lay(sure([6]), 7, ['go', 'home'], OF), [null, null], 'no room for them');
});
test('a long talk is cut where it is quiet, and its times go on across the cut', async () => {
  const x = new Float32Array(14 * 16000).fill(0.1), q = 11 * 16000;
  x.fill(0, q, q + 3200);
  const at = cutAt(x);
  assert.ok(at >= q && at <= q + 3200 && at % 640 === 0, `cut at ${at / 16000}`);
  const t = timer(async (s) => ({ size: 7, lp: sure(Array.from({ length: s.length / 640 }, (_, i) => (i === 25 ? 0 : 6))) })); // "go" one second into each part
  for (let i = 0; i < 14; i += 1) t.give(x.slice(i * 16000, (i + 1) * 16000));
  t.give(new Float32Array(32000));
  const got = await t.words([{ text: 'Go', from: 0.8, sec: 1 }, { text: 'go 20', from: at / 16000 + 0.5, sec: 2 }], OF);
  assert.deepEqual(got.map((w) => [w.word, !!w.lost]), [['Go', false], ['go', false], ['20', true]]);
  [1, at / 16000 + 1, at / 16000 + 1].forEach((sec, i) => assert.ok(Math.abs(got[i].from - sec) < 0.05, `${got[i].word} at ${got[i].from}, not ${sec}`));
});
