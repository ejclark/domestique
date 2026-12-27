/**
 * Was I heard, and is an answer coming? (ADR 0036, "What a real ride showed"). On a real ride the coach's report said 1.7 seconds
 * and the rider felt 10 to 30: answers were cut off as they began and never came back, and silence looked like a dead
 * microphone. These hold the wait he feels, on a phone as slow and a room as loud as his. Every word is made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rough, NEVER } from '../../tools/rehearse/rough.mjs';
import { wired } from '../fixtures/wired.mjs';
import { setupGear } from '../../src/gear.js';
import { Listener, STILL_MS, SURE_MS } from '../../src/talk-listen.js';
import { Note, NOTE_DONE_MS, NOTE_QUIET_MS } from '../../src/talk-notes.js';
import { Reply, HEARD_MS, OWED_MS, NOTED_MS } from '../../src/talk-reply.js';
import { Director, speechMs } from '../../src/director.js';
import { Spell, SPELL_MS } from '../../src/mic-watch.js';
import { waits } from '../../src/talk-log.js';
import { CHECKS } from '../../src/ride-checks.js';

const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
const LONG = 'You are doing well so hold it there and let your heart rate come to you slowly.';
/** Only a question gets an answer; what else is said wasn't for the coach. */
const onlyAsked = (q) => (/ease off|my ride going/.test(q.messages.at(-1).content.split('Heard: ').at(-1)) ? LONG : 'SKIP');
const until = async (r, n) => { for (let i = 0; i < 100 && r.spoken.length < n; i++) await r.wait(100); };

// ---- the gate: this fails when an answer gets slow again ----

test('on a bad phone in a loud room every question gets an answer he can hear, and soon', async () => {
  const rows = Object.fromEntries((await rough()).map((r) => [r.name, r]));
  const most = { 'a question, quiet room': 3200, 'goes on just as the answer starts': 3200, 'a word or two as it starts, and no more': 3200, 'the line stays open, music playing': 3500, 'feedback, plainly said': 5600, 'feedback in two halves': 5800, 'a tap, a class talking on': 1500, 'a cue gets there first': 7500, 'is anybody there': 2600 };
  assert.deepEqual(Object.keys(rows), Object.keys(most));
  for (const [name, ms] of Object.entries(most)) assert.ok(rows[name].felt <= ms, `${name}: ${rows[name].felt >= NEVER ? 'never' : rows[name].felt}`);
  for (const r of Object.values(rows)) assert.ok(r.sign <= 2100, `${r.name}: nothing on screen for ${r.sign}`);
});

// ---- the answer he is owed ----

test('an answer cut off as it began comes back once he has finished, to its end, and only once', async () => {
  const r = wired({ reply: (q) => (/ease off/.test(q.messages.at(-1).content.split('Heard: ').at(-1)) ? LONG : 'NOTED') });
  await r.talks('should I ease off a little now'); await until(r, 1); await r.talks('my legs feel kind of strange today'); const done = r.now(); await r.wait(20000);
  const all = r.spoken.filter((x) => x.text === LONG); assert.deepEqual(all.map((x) => Boolean(x.cut)), [true, false]); assert.ok(all[1].from >= done, 'not over him');
  assert.match(r.asked[1].messages.at(-1).content, /never heard your last answer/); assert.doesNotMatch(r.asked[0].messages.at(-1).content, /never heard/);
  const [a] = r.lines('answered'); assert.equal(a.cuts, 1); assert.equal(a.by, 'voice'); assert.equal(r.lines('answered').length, 1);
});

test('told to stop, it stays stopped; a newer answer takes the old one\'s place', async () => {
  const r = wired({ reply: onlyAsked }); await r.talks('should I ease off a little now'); await until(r, 1); await r.talks('stop'); await r.wait(20000);
  assert.equal(r.said().length, 1); assert.equal(r.lines('answered')[0].none, 'he stopped it');
  const s = wired({ reply: onlyAsked }); await s.talks('should I ease off a little now'); await until(s, 1); await s.talks("what's my power"); await s.wait(20000);
  assert.equal(s.said().length, 2); assert.match(s.said()[1], /96 watts/);
});

test('an answer he has heard half of, or one from too long ago, is not said again', () => {
  let t = 0; const seen = []; const q = []; const make = () => new Reply({ now: () => t, trace: (type, d) => seen.push(d), setTimer: (f, ms) => q.push([f, t + ms]) });
  const a = make(); a.asked(0, 'voice'); a.given(LONG); t = speechMs(LONG) / 2; assert.equal(a.cut(LONG), false);
  const b = make(); t = 0; b.asked(0, 'voice'); b.given(LONG); t = speechMs(LONG) / 2 - 1; assert.equal(b.cut(LONG), true); t += OWED_MS; assert.equal(b.again(), null);
  const c = make(); t = 0; c.asked(0, 'voice'); c.given(LONG); t = 100; c.cut('another line'); assert.ok(c.giving); assert.equal(c.cut(LONG), true); assert.equal(c.again().text, LONG); assert.equal(c.again(), null);
  c.given(LONG, { again: true }); assert.equal(c.cut(LONG), false, 'once');
});

test('a tap\'s answer isn\'t cut off by the room, only by a word for the coach; tapped again on the way, it is still one question', async () => {
  const TAP = 'Coach, how is my ride going so far?';
  const r = wired({ reply: onlyAsked }); r.talk.said(TAP, 'tap'); await r.wait(300); r.talk.said(TAP, 'tap'); await until(r, 1); r.talk.said(TAP, 'tap');
  await r.talks('three more breaths and then we climb'); assert.ok(!r.spoken[0].cut); await r.wait(20000); assert.equal(r.said().filter((x) => x === LONG).length, 1); assert.ok(r.lines('tap').length >= 2);
  const s = wired({ reply: onlyAsked }); s.talk.said(TAP, 'tap'); await until(s, 1); await s.wait(500); await s.talks('coach hold on'); assert.ok(s.spoken[0].cut);
  await s.wait(20000); s.talk.said(TAP, 'tap'); await s.wait(3000); assert.ok(s.asked.length >= 2, 'later on it asks again');
});

test('"coach", which stops it, and then "stop": it stays stopped', async () => {
  for (const words of [['coach stop'], ['okay stop'], ['but I think', 'stop']]) for (const other of ['NOTED', 'SKIP']) {
    const r = wired({ reply: (q) => (onlyAsked(q) === LONG ? LONG : other) }); await r.talks('should I ease off a little now'); await until(r, 1); for (const w of words) { await r.talks(w); await r.wait(900); } await r.wait(20000);
    assert.equal(r.said().filter((x) => x === LONG).length, 1, `${words}: ${other}`);
  }
});

test('a class talking while a tapped question is on its way: the light stays on the button and the answer is said whole', async () => {
  const TAP = 'Coach, how is my ride going so far?'; const r = wired({ reply: onlyAsked }); r.talk.said(TAP, 'tap'); await r.wait(200); await r.talks('three more breaths and then we climb'); await r.wait(20000);
  assert.equal(r.said().filter((x) => x === LONG).length, 1); assert.ok(!r.spoken.at(-1).cut); assert.deepEqual([...new Set(r.signs.filter((s) => s.sign).map((s) => s.by))], ['tap']);
  const s = wired({ reply: onlyAsked }); await s.talks('what do we do on hills'); await s.wait(300); s.talk.said(TAP, 'tap'); await s.wait(20000);
  assert.deepEqual(s.said(), [LONG], 'tapped while a class\'s line was with Claude: asked all the same'); assert.equal(s.lines('answered').at(-1).by, 'tap');
});

test('feeling faint is never lost to a pause for breath, on any phone', async () => {
  for (const [a, b] of [['I feel', 'faint'], ['my chest', 'hurts'], ['I have chest', 'pain'], ['I think I am going to', 'pass out'], ['I am feeling really', 'dizzy']]) for (const gap of [900, 1300, 2500]) {
    const r = wired({ reply: () => 'SKIP' }); await r.wait(12000); await r.talks(a, { finish: false }); await r.wait(gap); const all = `${a} ${b}`; r.hears(all, false); await r.wait(300); r.hears(all, true); await r.wait(3000);
    assert.match(r.said()[0] ?? '', /^Stop pedaling/, `${all}, ${gap}`);
    const s = wired({ reply: () => 'SKIP' }); await s.wait(12000); await s.talks(a); await s.wait(gap); await s.talks(b); await s.wait(3000); assert.match(s.said()[0] ?? '', /^Stop pedaling/, `two lines: ${all}, ${gap}`);
  }
  const f = ear(); f.l.urgent = (t) => /faint/.test(t); f.say('I feel fine'); f.wind(STILL_MS); f.say('I feel faint', true); f.wind(SURE_MS); assert.equal(f.heard.at(-1)[0], 'I feel faint', 'the phone thinking better of a word');
});

test('once "I feel faint" is answered, the next lines are only themselves', async () => {
  for (const said of [['I feel faint'], ['I feel', 'faint']]) {
    const r = wired({ reply: () => 'SHORT: You are holding it well.' }); await r.wait(12000); for (const l of said) { await r.talks(l); await r.wait(900); }
    const LATER = ['the music is good today', 'I like this bike a lot', 'how is my ride going so far', 'the window is open', 'that was a big hill']; for (const l of LATER) { await r.talks(l); await r.wait(1500); }
    const unwell = r.lines('heard').filter((e) => e.intent === 'unwell'); assert.equal(unwell.length, 1, JSON.stringify(unwell.map((e) => e.text)));
  }
});

test('a class that talks for ever costs no more calls for the hurry', async () => {
  const r = wired({ reply: () => 'SKIP' }); const LINES = ['what are we going to do now', 'can you feel that in your legs', 'I want you to push with me']; await r.wait(12000);
  for (let i = 0; i < 100; i++) { await r.talks(LINES[i % 3], { finish: i % 3 === 2 }); await r.wait(1500); } assert.ok(r.asked.length <= 24, `${r.asked.length}`);
});

test('the wait, the light and what is owed, at their edges', () => {
  let t = 0; const seen = []; let q = []; const wind = (ms) => { t += ms; q.filter((x) => x.at <= t).forEach((x) => x.f()); q = q.filter((x) => x.at > t); };
  const make = () => { t = 0; q = []; seen.length = 0; return new Reply({ now: () => t, trace: (type, d) => seen.push(d), setTimer: (f, ms) => q.push({ f, at: t + ms }) }); };
  const idle = { asking: false, waiting: false, speaking: false, writing: false };
  let a = make(); a.asked(100, 'voice'); a.asked(400, 'voice'); t = 1000; a.given('Hold it there.'); wind(HEARD_MS - 1); assert.equal(seen.length, 0); wind(1); assert.deepEqual(seen, [{ ms: 600, by: 'voice', cuts: 0, none: undefined }]);
  a = make(); a.asked(0, 'voice'); a.given(LONG); wind(HEARD_MS); a.cut(LONG); assert.equal(seen.length, 1); assert.ok(a.owed, 'heard a little, still worth saying');
  a = make(); a.asked(0, 'voice'); a.given(LONG); t = 200; a.cut(LONG); assert.deepEqual(a.signal(idle), { sign: 'working', by: 'voice' }); t = 200 + OWED_MS - 1; assert.equal(a.again().text, LONG);
  a = make(); a.asked(0, 'voice'); a.given(LONG); t = 200; a.cut(LONG); a.asked(900, 'voice'); t = 1000; a.drop(); assert.equal(seen[0].none, 'moved on'); t = 2900; a.given('Got it.'); wind(3000); assert.deepEqual([seen[1].ms, seen[1].cuts], [2000, 0], 'the next wait starts at his last word');
  a = make(); a.none('noted'); assert.equal(a.signal(idle).sign, 'noted'); t = NOTED_MS; assert.equal(a.signal(idle).sign, null); assert.equal(a.signal({ ...idle, asking: true }).sign, null, 'the coach thinking up a question of its own shows nothing');
  a = make(); a.asked(0, 'tap'); a.given(LONG); t = HEARD_MS + 1; assert.equal(a.signal({ ...idle, speaking: true }).sign, 'answering'); assert.equal(a.signal(idle).sign, null);
});

test('a note taken from plain talk counts its quiet from the last word, whatever the clock does in between', async () => {
  const r = wired({ reply: () => 'FEEDBACK' }); await r.talks('should the dial have bigger numbers on it'); const done = r.now(); await r.wait(12000); const [n] = r.log.sessions.at(-1).lines.filter((l) => l[1] === 'feedback'); assert.ok(n[0] - done <= NOTE_DONE_MS + 300, `${n[0] - done}`);
});

// ---- the phone's part of it ----

/** A microphone driven by hand, over a clock. */
function ear() {
  let t = 0; let q = []; let id = 0; let rec; const heard = []; const words = [];
  class R { constructor() { rec = this; } start() {} abort() {} }
  const l = new Listener({ Recognition: R, now: () => t, setTimer: (fn, ms) => { q.push({ id: ++id, at: t + ms, fn }); return id; }, clearTimer: (h) => { q = q.filter((x) => x.id !== h); }, onHeard: (text, c, over, when) => heard.push([text, when.early, when.openMs]), onWords: (w) => words.push(w), onState: () => {} });
  const wind = (ms) => { const end = t + ms; for (let n; (n = q.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0]);) { t = n.at; q = q.filter((x) => x !== n); n.fn(); } t = end; };
  l.start();
  return { l, heard, words, wind, say: (text, isFinal = false, confidence = isFinal ? 0.9 : 0) => rec.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence }], { isFinal })] }), rec: () => rec };
}

test('words that have stopped growing go on without waiting for the phone to finish the line, and are not passed on twice', () => {
  const e = ear(); e.say('should I'); e.wind(400); e.say('should I ease off'); e.wind(STILL_MS - 1); assert.equal(e.heard.length, 0); e.wind(1); assert.deepEqual(e.heard, [['should I ease off', true, 400 + STILL_MS]]);
  e.wind(4000); const n = e.words.length; e.say('Should I ease off', true); e.wind(3000); assert.equal(e.heard.length, 1); assert.equal(e.words.length, n, 'and they are no new words');
  e.say('should I ease off', true); e.wind(SURE_MS); assert.equal(e.heard.length, 2, 'later on, it is asked again');
});

test('what he adds to a line still open is passed on by itself; a line that is nothing like it is whole', () => {
  const e = ear(); e.say('the window is open'); e.wind(STILL_MS); e.say('the window is open and now it is cold'); e.wind(300); e.say('the window is open and now it is cold', true); e.wind(SURE_MS);
  assert.deepEqual(e.heard.map((h) => h[0]), ['the window is open', 'and now it is cold']);
  const f = ear(); f.say('the window is open'); f.wind(STILL_MS); f.say('what about a longer cool down', true); f.wind(SURE_MS); assert.equal(f.heard.at(-1)[0], 'what about a longer cool down');
  const g = ear(); g.say('the window is open'); g.wind(STILL_MS); g.rec().onend(); g.wind(1000); g.say('the window is open again', true); g.wind(SURE_MS); assert.equal(g.heard.at(-1)[0], 'the window is open again', 'a new session starts afresh');
});

test('the phone thinking better of a line it had open, or finishing it in two, doubles nothing', () => {
  const run = (...steps) => { const e = ear(); for (const [text, fin, conf, ms] of steps) { e.say(text, fin, conf); e.wind(ms); } return e.heard.map((h) => h[0]); };
  assert.deepEqual(run(['how is my power', false, 0, STILL_MS], ["how's my power", true, 0.9, 3000]), ['how is my power']);
  assert.deepEqual(run(['should I ease off', false, 0, STILL_MS], ['should I ease off today', true, 0.9, 400], ['should I ease off today', true, 0.9, 3000]), ['should I ease off', 'today']);
  assert.deepEqual(run(["how's my power", false, 0, STILL_MS], ["How's my power", true, 0, 8000], ["how's my cadence", true, 0, 2000]), ["how's my power", "how's my cadence"]);
});

test('the voice\'s turn ends when the phone says so, not when the estimate does', () => {
  let t = 0; const d = new Director({ speak() {}, chime() {}, now: () => t }); d.answer(LONG); t = 2000; assert.equal(d.answer('Next.'), false); d.ended('Another line.'); assert.equal(d.answer('Next.'), false); d.ended(LONG); assert.equal(d.answer('Next.'), true);
  assert.match(read('src/voice.js'), /'speech-end', \{ text \}/); assert.match(read('src/talk-ui.js'), /'speech-end'\) director\.ended\(/);
});

test('feedback Claude heard in plain talk is written down as soon as the thought is whole; one he opened by name, or left hanging, gets time', () => {
  const over = (text, ms) => { const n = new Note({ at: 1000, saidAt: 0, ride: '' }); n.add(text, 1000); return n.over(ms, 0); };
  assert.ok(!over('I want the numbers bigger', NOTE_DONE_MS - 1)); assert.ok(over('I want the numbers bigger', NOTE_DONE_MS));
  for (const t of ['one thing I would like to be', 'feedback the numbers are small']) { assert.ok(!over(t, NOTE_QUIET_MS - 1), t); assert.ok(over(t, NOTE_QUIET_MS), t); }
});

// ---- what he sees ----

test('the icon: he is heard, an answer is coming, it is being said, and then nothing', async () => {
  const r = wired({ reply: () => LONG }); await r.talks('should I ease off a little now'); await r.wait(20000);
  assert.deepEqual(r.signs.map((s) => s.sign), [null, 'working', 'answering', null]); assert.ok(r.signs.every((s) => s.by === 'voice'));
  const n = wired({ reply: () => 'NOTED' }); await n.talks('my legs feel kind of strange today'); await n.wait(9000); assert.deepEqual(n.signs.map((s) => s.sign), [null, 'working', 'noted', null]);
  const t = wired({ reply: () => LONG }); t.talk.said('Coach, how is my ride going so far?', 'tap'); await t.wait(20000); assert.deepEqual([...new Set(t.signs.filter((s) => s.sign).map((s) => s.by))], ['tap'], 'on the button he used');
  const k = wired({ reply: () => 'SKIP' }); await k.talks('what do we do on hills'); await k.wait(9000); assert.deepEqual(k.signs.map((s) => s.sign), [null, 'working', null], 'a class\'s line leaves nothing behind');
  const c = wired({ reply: (q) => (/ease off/.test(q.messages.at(-1).content.split('Heard: ').at(-1)) ? LONG : 'NOTED') }); await c.talks('should I ease off a little now'); await until(c, 1); await c.talks('my legs feel kind of strange today'); await c.wait(20000);
  assert.deepEqual(c.signs.map((s) => s.sign), [null, 'working', 'answering', 'working', 'answering', null], 'cut off, it is still coming');
});

test('the microphone\'s icon keeps what the coach is at, under what lasts a moment', (t) => {
  t.mock.timers.enable({ apis: ['setTimeout'] }); globalThis.document ??= undefined;
  const button = () => ({ dataset: {}, addEventListener() {}, setAttribute() {} }); const [mark, mic, voice] = [button(), button(), button()];
  const was = globalThis.document; globalThis.document = { documentElement: { style: { setProperty() {} } }, getElementById: () => null, head: { append() {} }, createElement: () => ({}) };
  try {
    const g = setupGear({ set innerHTML(v) {}, children: [mark, mic, voice] });
    g.hold('working'); g.sign('you'); assert.equal(mic.dataset.sign, 'working'); g.hold('answering'); g.sign('you'); assert.equal(mic.dataset.sign, 'you'); t.mock.timers.tick(5000); assert.equal(mic.dataset.sign, 'answering');
    g.hold(null); assert.equal(mic.dataset.sign, undefined); g.sign('missed'); g.hold(null); assert.equal(mic.dataset.sign, 'missed'); t.mock.timers.tick(5000); assert.equal(mic.dataset.sign, undefined);
  } finally { globalThis.document = was; }
  const css = read('gear.css') + read('effort-pop.css'); for (const s of ['working', 'answering', 'noted']) assert.match(css, new RegExp(`gear-sw[^{]*data-sign="${s}"`)); assert.match(css, /coach-me[^{]*data-sign="working"/);
  assert.match(css, /prefers-reduced-motion: no-preference\) \{[^@]*coming/, 'the dots say it with no movement too');
});

// ---- the report ----

test('the report counts the wait he felt: from his last word to an answer he heard, and the ones that never came', async () => {
  const r = wired({ reply: (q) => { const h = q.messages.at(-1).content.split('Heard: ').at(-1); return /ease off/.test(h) ? LONG : /strange/.test(h) ? 'NOTED' : 'SKIP'; } });
  await r.talks('should I ease off a little now'); await r.wait(12000); await r.talks('my legs feel kind of strange today'); await r.wait(12000); await r.talks('what do we do on hills'); await r.wait(12000);
  assert.deepEqual(r.lines('answered').map((d) => d.none ?? 'heard'), ['heard', 'noted', 'not for the coach']); assert.ok(!JSON.stringify(r.lines('answered')).includes('ease'));
  const line = waits(r.log.sessions.at(-1)); assert.match(line, /^answers: 1, half within \d\.\d s of the last word \(.*\), slowest \d\.\d s; no answer: noted 1, not for the coach 1$/);
  assert.match(waits({ lines: [[0, 'answered', { ms: 2000, cuts: 2 }], [1, 'answered', { ms: 9000, none: 'no answer' }]] }), /^answers: 1, half within 2\.0 s of the last word, slowest 2\.0 s; cut off as they began: 2; no answer: no answer 1$/);
  assert.equal(waits({ lines: [[0, 'answered', { ms: 9000, none: 'noted' }]] }), 'answers: 0; no answer: noted 1'); assert.match(waits({ lines: [[0, 'lag', { ms: 1500, thinkMs: 900 }]] }), /^answers: 1, half within 1\.5/, 'an older report still reads');
});

test('a tap is timed too, and an answer says what it waited behind', async () => {
  const r = wired({ reply: () => LONG }); r.director.say('Interval 1. 150 to 170 watts for the next four minutes.', 'step'); await r.wait(100); r.talk.said('Coach, how is my ride going so far?', 'tap'); await r.wait(20000);
  const [a] = r.lines('answered'); assert.equal(a.by, 'tap'); assert.ok(a.ms > 1000); assert.ok(r.lines('spoke')[0].behind.voice > 500); assert.ok(HEARD_MS < speechMs(LONG));
});

test('a long stretch with no words says whether the phone heard anything at all', () => {
  const s = new Spell(); s.begin(0, { sound: 1, speech: 0 }, 1); assert.equal(s.end(SPELL_MS - 1, { sound: 1, speech: 0 }, 1), null);
  assert.deepEqual(s.end(SPELL_MS - 1 + 88000, { sound: 4, speech: 2 }, 3), { secs: 88, sounds: 3, voices: 2, restarts: 2, tells: true });
  assert.equal(s.end(SPELL_MS * 9, { sound: 4, speech: 2 }, 3).voices, 0);
  const e = ear(); e.rec().onsoundstart(); e.rec().onspeechstart(); e.rec().onspeechstart(); assert.deepEqual(e.l.ears, { sound: 1, speech: 2 });
});

test('the ride asks whether he could tell he was heard', () => {
  const c = CHECKS.find((x) => x.id === 'heard'); assert.ok(c.ask.endsWith('?')); assert.ok(c.used('talk:answered', { ms: 1 })); assert.ok(!c.used('talk:heard', {})); assert.equal(CHECKS.find((x) => x.id === 'quick').v, 2);
});

// ---- the coach's own cues take the answer away (chaos rides, Dec 24: about one asked line in ten) ----

const HEADS = 'Interval 2 of 3 in 10 seconds, then build to 190 to 210 watts.';

test('a cue that cuts an answer off as it begins gives it back: he hears it after the cue, once', async () => {
  const r = wired({ ms: 1000, reply: () => 'You are doing well so hold it there and let it settle.' });
  await r.talks('should I ease off a little now');
  while (!r.spoken.length) await r.wait(100);
  await r.wait(500);
  assert.equal(r.director.say(HEADS, 'step'), true);
  await r.wait(20000);
  assert.deepEqual(r.said(), ['You are doing well so hold it there and let it settle.', HEADS, 'You are doing well so hold it there and let it settle.']);
  assert.ok(!r.spoken.at(-1).cut);
});

test('an answer he has heard most of is not said again after a cue', async () => {
  const r = wired({ ms: 1000, reply: () => 'You are doing well so hold it there.' });
  await r.talks('should I ease off a little now');
  while (!r.spoken.length) await r.wait(100);
  await r.wait(2600);
  r.director.say(HEADS, 'step');
  await r.wait(20000);
  assert.equal(r.said().length, 2);
});

test('an answer waits out a long line of the coach\'s own, and is said after it', async () => {
  const r = wired({ ms: 500 });
  const LONG = 'Rest. Ease under 110 watts. That one averaged 192 watts, on target. It added 55 seconds of VO2 work, so spin easy now and let your heart rate come all the way down.';
  await r.talks('should I ease off a little');
  r.talk.riderAt = -Infinity;
  r.director.yielding = () => false;
  assert.equal(r.director.say(LONG, 'step'), true);
  await r.wait(25000);
  assert.deepEqual(r.said(), [LONG, 'Nice.']);
});

test('an answer that never gets its turn is written where he can read it, and not dropped without a sign', async () => {
  const r = wired({ ms: 500 });
  const how = [];
  const { show } = r.talk;
  r.talk.show = (text, state, o) => { if (text) how.push([text, o?.mute ?? false]); show(text, state, o); };
  r.talk.busy = () => true; // a voice that never says it is done
  await r.talks('should I ease off a little now');
  await r.wait(25000);
  assert.deepEqual(r.said(), []);
  assert.deepEqual(how.at(-1), ['Nice.', true]);
});

test('"stop" during the cue lets the old answer go, and so does a tap to talk', async () => {
  const give = async () => {
    const r = wired({ ms: 1000, reply: onlyAsked });
    await r.talks('should I ease off a little now'); await until(r, 1); await r.wait(400);
    return r;
  };
  const a = await give(); a.director.say(HEADS, 'step'); await a.wait(1200); await a.talks('stop'); await a.wait(20000);
  assert.equal(a.said().filter((x) => x === LONG).length, 1);
  const b = await give(); b.talk.attend(); await b.wait(20000);
  assert.equal(b.said().length, 1);
});

test('an answer that comes back after a step change is worked out again, not the one from before', async () => {
  const r = wired(); let target = '190 to 210 watts, so hold it right there for me.';
  r.talk.say(() => target); await r.wait(500);
  target = 'Under 110 watts.'; r.director.say('Rest. Ease under 110 watts.', 'step'); await r.wait(20000);
  assert.equal(r.said().at(-1), 'Under 110 watts.');
});

test('near max heart rate a warning that cuts an answer off is said once, and the answer stays gone', async () => {
  const r = wired({ ms: 1000, reply: onlyAsked }); await r.talks('should I ease off a little now'); await until(r, 1); await r.wait(400);
  r.s.hot = { kind: 'ease', hr: 186, over: false }; r.director.say('Heart rate 186, near your max. Ease off.', 'warn'); await r.wait(20000);
  assert.equal(r.said().length, 2);
});

test('no way to reach Claude: called by name, the coach says so aloud once, then only on the screen until one gets through', async () => {
  const r = wired();
  const how = [];
  r.talk.show = (text, state) => { if (text) how.push([text, state]); };
  const { ask } = r.talk;
  r.talk.ask = async () => ({ error: 'offline' });
  await r.talks('coach how is my ride going so far'); await r.wait(9000);
  assert.equal(r.said().length, 1); assert.match(r.said()[0], /reach Claude/);
  await r.talks('coach should I ease off a little'); await r.wait(9000);
  assert.equal(r.said().length, 1, 'once an outage'); assert.deepEqual(how.at(-1), [r.said()[0], 'error']);
  r.talk.ask = ask; await r.talks('should I push a little now'); await r.wait(9000);
  assert.equal(r.said().at(-1), 'Nice.');
  assert.match(r.asked[0].messages.at(-1).content, /how is my ride going so far/, 'what went unanswered goes along with the next one');
  r.talk.ask = async () => ({ error: 'slow' }); await r.talks('coach should I ease off again now'); await r.wait(9000);
  assert.match(r.said().at(-1), /too long/);
});

test('no way to reach Claude: a question the ride itself cannot answer is not met with nothing', async () => {
  const r = wired(); const how = []; r.talk.show = (text, state) => { if (text) how.push([text, state]); };
  r.talk.ask = async () => ({ error: 'offline' });
  await r.talks('how much time is left'); await r.wait(9000);
  assert.equal(how.at(-1)?.[1], 'error');
});

test('no way to reach Claude: what may be a class is at most written, never said', async () => {
  for (const line of ['what do we do on hills', 'can I get ten more seconds out of you', 'how am I doing on time team', 'your coach is right here with you']) {
    const r = wired(); r.talk.ask = async () => ({ error: 'offline' });
    await r.talks(line); await r.wait(9000);
    assert.deepEqual(r.said(), [], line);
  }
});

test('the phone\'s voice never gets an answer out: he can read it, once, and it is not said late as well', async () => {
  const r = wired({ reply: onlyAsked }); const onScreen = []; const { show } = r.talk; r.talk.show = (x, state, o) => { if (o?.mute) onScreen.push(x); show(x, state, o); };
  await r.talks('should I ease off a little now'); await until(r, 1);
  r.talk.voiceless('Rest in 10 seconds.'); assert.deepEqual(onScreen, [], 'a cue is not an answer');
  r.talk.voiceless(LONG); r.director.line.cut = true; await r.wait(20000);
  assert.deepEqual(onScreen, [LONG]); assert.equal(r.said().filter((x) => x === LONG).length, 1);
  assert.equal(r.lines('answered').length, 1); r.talk.voiceless(LONG); assert.equal(onScreen.length, 1);
  assert.match(read('src/talk-ui.js'), /'speech-never' \|\| type === 'speech-skipped' \|\| \(type === 'error' && e\.last && !e\.started\)\) talk\.voiceless/);
});

test('the voice turns an answer down the moment it is handed over: it is on the screen all the same', async () => {
  const r = wired({ reply: onlyAsked }); const onScreen = []; r.talk.show = (x, state, o) => { if (o?.mute) onScreen.push(x); };
  const { speak } = r.director.out; r.director.out.speak = (text) => { speak(text); r.talk.voiceless(text); };
  await r.talks('should I ease off a little now'); await until(r, 1); await r.wait(3000); assert.deepEqual(onScreen, [LONG]);
});

test('an answer he can only read is not covered by a question of the coach\'s own (Dec 26)', async () => {
  const r = wired({ reply: onlyAsked }); let up = null; const { show } = r.talk; r.talk.show = (x, state, o) => { up = x; show(x, state, o); };
  await r.talks('should I ease off a little now'); await until(r, 1);
  r.talk.askQuiz = (q) => { up = q.text; }; r.talk.quiz.next = () => ({ id: 'place', text: 'Are you on the trainer, or out on the road?', answers: [] });
  r.talk.starter.talkedAt = -1e9; r.director.spokeWithin = () => false; // everything else would let it in now
  await r.wait(9000); r.talk.reply.over({ at: r.now() }); r.talk.gave = { text: LONG, line: () => LONG };
  r.talk.voiceless(LONG); assert.equal(up, LONG);
  r.talk.tick(); assert.equal(up, LONG, 'he is still reading');
  await r.wait(8000); r.talk.tick(); assert.match(up, /trainer/, 'then it may ask');
});

test('an answer the coach\'s cues cut off twice is on the screen to read, not said a third time', async () => {
  const r = wired({ reply: onlyAsked }); const onScreen = []; const { show } = r.talk; r.talk.show = (x, state, o) => { if (o?.mute) onScreen.push(x); show(x, state, o); };
  await r.talks('should I ease off a little now'); await until(r, 1); await r.wait(300); r.director.say('Rest in 10 seconds.', 'step');
  await until(r, 3); assert.equal(r.said().filter((x) => x === LONG).length, 2); assert.deepEqual(onScreen, []);
  await r.wait(300); r.director.say('Rest. Ease under 110 watts.', 'step'); await r.wait(20000);
  assert.deepEqual(onScreen, [LONG]); assert.equal(r.said().filter((x) => x === LONG).length, 2);
});
