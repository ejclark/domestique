/**
 * Answers to tap when there is no breath to talk (ADR 0036, Eric, Dec 21). The rider's question: "can I keep this
 * going without saying a word, and without it getting in my way?"
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cannedFor } from '../../src/talk-canned.js';
import { FIRST, UNCLEAR, QUESTIONS, CHEERS, Starter, isLater, isYes, LATER_MS } from '../../src/talk-starter.js';
import { Talk } from '../../src/talk-session.js';
import { talkFacts, understand } from '../../src/talk.js';
import { Reserve } from '../../src/zones.js';

const facts = (hot = null) => talkFacts({ live: { watts: 150, hr: 150, rpm: 85 }, ftp: 200, maxHr: 190, reserve: new Reserve(200), snap: { elapsedMs: 6e5, avgWatts: 140 }, coach: { mode: 'power', low: 140, high: 160, hot }, plan: null });
const rig = (hot = null) => {
  let t = 1e6; const calls = []; const spoken = []; const tones = []; const trace = [];
  const talk = new Talk({ now: () => t, director: { until: 0, answer: (x) => spoken.push(x), say: (x) => spoken.push(x), tone: (k) => tones.push(k) }, facts: () => facts(hot), getKey: () => 'k', ask: async (k, r) => { calls.push(r); return { text: 'Good.', usage: {} }; }, trace: (type, d) => trace.push([type, d]) });
  talk.start(); return { talk, calls, spoken, tones, trace, later: (ms) => { t += ms; }, now: () => t };
};
const everything = [FIRST, UNCLEAR, ...CHEERS, ...QUESTIONS.map((q) => q.text({ watts: 180, known: false }))];

test('every question the coach asks by itself has answers that fit, three at most, short enough to read bouncing', () => {
  for (const q of everything) {
    const a = cannedFor(q); assert.ok(a.length >= 1 && a.length <= 3, q);
    for (const x of a) { assert.ok(x.length <= 18, x); assert.equal(understand(x), null, `${x} would be taken for a question`); }
  }
  assert.deepEqual(cannedFor(FIRST), ['Fresh', 'Heavy', 'Not now']); assert.ok(isLater('Not now')); assert.ok(isYes(cannedFor(CHEERS[0])[0]));
});

test("a question Claude words gets yes and no only when they answer it; a plain line gets nothing", () => {
  assert.deepEqual(cannedFor('Nice, fresh legs. Did you ride yesterday?'), ['Yes', 'No', 'Not now']);
  assert.deepEqual(cannedFor('How did you sleep?'), ['Good', 'Not great', 'Not now']);
  assert.deepEqual(cannedFor('Do you want hills or flat today?'), ['Not now'], 'yes is no answer to this or that');
  for (const t of ['Loud and clear.', '', null, 'Is it hot? Drink something.']) assert.deepEqual(cannedFor(t), []);
});

test('a tap counts as saying it: Claude gets it with the question, and a tick says it landed', async () => {
  const r = rig(); r.talk.open({ kind: 'first', text: FIRST }); await r.talk.tapped('Heavy');
  assert.match(r.calls[0].messages.at(-1).content, /Heard: Heavy$/); assert.equal(r.calls[0].messages.at(-2).content, FIRST);
  assert.equal(r.spoken.at(-1), 'Good.'); assert.deepEqual(r.tones, ['tick']); assert.deepEqual(r.trace.find(([t]) => t === 'heard')[1].by, 'tap');
});

test('"Not now" and a yes to a cheer end it there: no call, nothing more said', async () => {
  const r = rig(); r.talk.open({ kind: 'cheer', text: CHEERS[0] }); const n = r.spoken.length; await r.talk.tapped('Still good');
  r.talk.open({ kind: 'question', id: 'aim', text: QUESTIONS.find((q) => q.id === 'aim').text() }); await r.talk.tapped('Not now');
  assert.equal(r.calls.length, 0); assert.equal(r.spoken.length, n + 1); assert.equal(r.talk.starter.notBefore, r.now() + LATER_MS);
  assert.equal(r.talk.starter.next(facts(), r.now() + LATER_MS - 1000), null); assert.equal(new Starter().asked, null);
});

test('near max heart rate a tap gets ease off, not a chat; after the ride it does nothing', async () => {
  const r = rig({ kind: 'ease', hr: 186, over: false }); await r.talk.tapped('Tough but okay'); assert.match(r.spoken.at(-1), /near your max/); assert.equal(r.calls.length, 0);
  r.talk.stop(); assert.equal(await r.talk.tapped('Yes'), undefined); assert.equal(r.calls.length, 0);
});

test('on the page: hidden until asked, over the view so nothing moves, and big enough to hit', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8'); const css = readFileSync(new URL('../../talk.css', import.meta.url), 'utf8');
  assert.match(html, /id="talk-canned"[^>]*role="group"[^>]*aria-label="Tap an answer"[^>]*hidden/);
  assert.match(css, /\.talk-pop \{ position: absolute/); assert.match(css, /\.talk-canned button \{ min-height: 72px/);
});
