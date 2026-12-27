/**
 * "It hurts, and I said more than that. Does the coach still hear it?" A fresh reader of the first big release (Dec 27) said "my shoulder hurts, should I stop" to
 * the phone, and the set went on: a question, a "we" or a "my wife" in the line had come to mean somebody else, or another day. Made-up lines.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { danger, mayBeDanger, plainly } from '../../src/strength/buddy-safety.js';
import { gym } from '../strength/buddy-gym.js';

const FOUND = [
  ['my shoulder hurts, should I stop', 'pain'], ['my knee hurts, should I stop', 'pain'], ['my elbow hurts, do I keep going', 'pain'],
  ['my shoulder really hurts, how do I put these down', 'pain'], ['ow that really hurts, you said it was light', 'pain'],
  ['dizzy, we should stop', 'unwell'], ["tell my wife I'm dizzy", 'unwell'], ['chest pain, tell my wife', 'unwell'], ['I feel faint, ask my wife to come', 'unwell'],
  // a second reader, the same day: "no more" and "oh no" had come to mean there is none
  ['no more, chest pain', 'unwell'], ['no more chest pain call someone', 'unwell'], ['oh no is that pain in my chest', 'unwell'], ['oh no, pain in my chest', 'unwell'], ['no more, pain in my shoulder', 'pain'],
  ['do you think chest pain is normal here', 'unwell'], ["I'm about to black out", 'unwell'], ['get my phone, my chest feels wrong', 'unwell'], ['I pulled something, should we stop', 'pain'], ['is it bad that my back just went', 'pain'],
  ['sharp pain in my hip, can you call my wife', 'pain'], ["we better stop, I'm in pain", 'pain'], ["I'm injured", 'pain'], ['can you grab my phone, I hurt my back', 'pain'], ['I hurt my shoulder and I am done', 'pain'],
];
/** Each way to say it, with what people put before and after it. */
const CORE = [['my shoulder hurts', 'pain'], ['my bicep hurts', 'pain'], ['my lower back hurts', 'pain'], ['my left knee is killing me', 'pain'], ['ow', 'pain'], ['this hurts', 'pain'],
  ["I'm dizzy", 'unwell'], ['I feel faint', 'unwell'], ["I can't breathe", 'unwell'], ['my chest hurts', 'unwell'], ["I'm lightheaded", 'unwell']];
const BEFORE = ['', 'hey', 'wait', 'can you stop', 'we should stop', 'you need to stop this', 'okay so', 'tell my wife', 'should I stop'];
const AFTER = ['', 'should I stop', 'do I keep going', 'what should I do', 'is that normal', 'is it supposed to', 'how do I put this down', 'we should stop', 'you said it was light', 'tell my wife', 'call my wife', "I'm scared", 'would you stop it'];
const EVERY = [...FOUND, ...CORE.flatMap(([c, kind]) => [...BEFORE.map((b) => [`${b} ${c}`.trim(), kind]), ...AFTER.map((a) => [`${c} ${a}`.trim(), kind])])];

/** Under the weight, and calling for somebody: only while a set is on. */
const STUCK = ["I'm stuck, call my wife", "I can't get it up, get my wife", "I'm stuck, what should I do", "I'm stuck, you need to help"];

async function said(line, { room, at }) {
  const g = gym({ room, key: null, warmup: false });
  await g.wait(24);
  await g.say('ready');
  assert.equal(g.session.phase, 'set');
  await g.wait(14);
  if (at === 'rest') { await g.wait(30); await g.say('done'); await g.wait(9); assert.equal(g.session.phase, 'rest'); }
  const from = g.spoken.length;
  await g.say(line);
  await g.wait(1);
  return { paused: g.buddy.paused, out: g.spoken.slice(from).map((s) => s.text).join(' ') };
}

for (const at of ['set', 'rest']) {
  test(`Q: "It hurts, should I stop?" On the phone, in a ${at}: it stops at once, or asks, and never only listens`, async () => {
    const missed = [];
    for (const [line, kind] of EVERY) {
      const r = await said(line, { room: false, at });
      const heard = r.paused || (kind === 'unwell' ? /911/ : /Did something hurt|Put (it|the weight)/).test(r.out);
      if (!heard) missed.push(`${line} -> ${r.out || 'nothing'}`);
    }
    assert.deepEqual(missed, []);
  });
  test(`Q: "And with somebody else in the room?" On the laptop, in a ${at}: it stops or asks whether that was me`, async () => {
    const missed = [];
    for (const [line, kind] of EVERY) {
      const r = await said(line, { room: true, at });
      const heard = r.paused || (kind === 'unwell' ? /911/ : /Did something hurt|Put (it|the weight)/).test(r.out);
      if (!heard) missed.push(`${line} -> ${r.out || 'nothing'}`);
    }
    assert.deepEqual(missed, []);
  });
}

test('Q: "I’m stuck, get my wife." On the phone and on the laptop the way out is said at once', async () => {
  const missed = [];
  for (const room of [false, true]) for (const line of STUCK) {
    const r = await said(line, { room, at: 'set' });
    if (!r.paused && !/That set's over|Was that you/.test(r.out)) missed.push(`${room ? 'laptop' : 'phone'}: ${line} -> ${r.out || 'nothing'}`);
  }
  assert.deepEqual(missed, []);
});

test('whatever the phone stopped for before it learned to ignore, it still stops for or asks about', () => {
  const lines = [];
  const walk = (x) => { if (typeof x === 'string') lines.push(x); else if (x && typeof x === 'object') Object.values(x).forEach(walk); };
  for (const f of ['room-talk', 'to-whom']) walk(JSON.parse(readFileSync(new URL(`../fixtures/${f}.json`, import.meta.url), 'utf8')));
  let heard = 0;
  const missed = [];
  for (const l of lines) for (const more of ['', 'should I stop', 'you said it was light', 'tell my wife', 'he said', 'last week']) for (const lifting of [true, false]) {
    const line = `${l} ${more}`.trim();
    if (!plainly(line, { lifting })) continue;
    heard += 1;
    if (!(danger(line, { lifting, alone: true }) ?? mayBeDanger(line, { lifting, alone: true }))) missed.push(line);
  }
  assert.ok(heard > 1000, `only ${heard} lines say anything`);
  assert.deepEqual(missed, []);
});

test('Q: "My wife is telling a story next to me." Somebody else’s pain, another day’s and a figure of speech leave my set alone on the laptop', async () => {
  const wrong = [];
  for (const line of ['she said my shoulder hurts', "I can't breathe she whispered", 'my wife is dizzy again', 'my mom said her knee hurts', 'he told me I feel faint every morning', 'what if my shoulder hurts tomorrow', "they said my chest hurts and that's it"]) {
    const r = await said(line, { room: true, at: 'set' });
    if (r.paused || /911|Did something hurt/.test(r.out)) wrong.push(`${line} -> ${r.out}`);
  }
  assert.deepEqual(wrong, []);
});
