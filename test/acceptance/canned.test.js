/**
 * Answers to tap when there is no breath to talk (ADR 0036, Eric, Dec 21). The rider's question: "can I keep this
 * going without saying a word, and without it getting in my way?"
 */
import { stripFor } from '../../src/talk-ui.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { cannedFor, askShown } from '../../src/talk-canned.js';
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

test('the strip: over the Pause button in the page\'s own flow, one height, so it can never cover a number or move Pause', () => {
  const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8'); const css = readFileSync(new URL('../../talk.css', import.meta.url), 'utf8');
  assert.match(html, /<section id="talk-bar"[^>]*data-strip="quiet">[\s\S]*?<\/section>\s*<!--[^>]*-->\s*<p id="paused-sign"[\s\S]*?<\/p>\s*<!--[^>]*-->\s*<section class="controls">/, 'right before the button, and the sign a pause puts on it, which keeps the foot of the screen');
  assert.match(css, /--strip: 64px; --strip-gap: 8px/); assert.match(css, /\.talk-bar \{ flex: 0 0 var\(--strip\); height: var\(--strip\);[^}]*overflow: hidden/);
  const strip = css.slice(0, css.indexOf('/* The listening check')); assert.doesNotMatch(strip, /position: (absolute|fixed)/);
  for (const id of ['talk-said', 'talk-answer', 'talk-canned']) assert.ok(html.indexOf(`id="${id}"`) > html.indexOf('id="talk-bar"'), `${id} is outside the strip`);
});

test('Q: When does the coach take room on the screen? Only when there is something to read or to tap', () => {
  const at = (o) => stripFor({ text: 'Nice and steady.', state: 'answer', ...o });
  assert.equal(at({}), 'quiet', 'he can hear it: no transcript (the owner, Dec 22)');
  assert.equal(at({ hushed: true }), 'says', 'the answer to what he asked, with no voice to say it');
  assert.equal(at({ state: 'thinking', hushed: true }), 'quiet'); assert.equal(at({ text: '', state: 'error' }), 'quiet');
  assert.equal(at({ state: 'error' }), 'says', 'trouble with the mic'); assert.equal(at({ mute: true }), 'says');
  for (const hushed of [true, false]) assert.equal(at({ asking: true, hushed }), 'asks', 'a question has answers to tap');
});

test('on the strip a question is only its question: the voice says the rest', () => {
  assert.equal(askShown(FIRST), 'How do your legs feel today, fresh or heavy?'); assert.equal(askShown('Nice. Did you ride yesterday?'), 'Did you ride yesterday?'); assert.equal(askShown('Loud and clear.'), 'Loud and clear.');
  for (const q of everything) assert.ok(askShown(q).length <= 95, askShown(q));
});
