/**
 * Laps by voice (ADR 0039). Eric, Dec 21: laps are a ride configuration, in "minutes or miles or whatever", and he'd
 * rather tell the coach than tap. The rider's questions: "can I just say it?", "did it get it right?", "can I take it
 * back?" and "will a class change my laps?" No line here is something he said: the repo is public.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { lapWords, numberIn, plain, lapRule, loadRule, saveRule, amount, AUTO_LAP_KEY, DEFAULT_RULE, OFF, LIMITS } from '../../src/lap-rule.js';
import { VoiceSettings, BY_VOICE, ABOUT_MS } from '../../src/voice-settings.js';
import { Talk } from '../../src/talk-session.js';
import { Laps } from '../../src/laps.js';
import { cannedFor } from '../../src/talk-canned.js';
import { SYSTEM } from '../../src/talk-claude.js';
import { Director } from '../../src/director.js';
import { talkFacts } from '../../src/talk.js';
import { Reserve } from '../../src/zones.js';
import { rideToFit } from '../../src/fit-write.js';

const mi = (every) => ({ rule: { every, unit: 'mi' } });
const min = (every) => ({ rule: { every, unit: 'min' } });

test('"Can I just say it?" plain ways to ask for laps are read as miles, minutes or off', () => {
  for (const [said, want] of [
    ['lap every ten minutes', min(10)], ['Set my laps to every 2 miles.', mi(2)], ['coach, change the auto lap to five miles', mi(5)],
    ['can you do a lap every twenty five minutes', min(25)], ['make laps one and a half miles', mi(1.5)], ['lap every half mile', mi(0.5)],
    ['lap every quarter mile', mi(0.25)], ['lap every 1.5 miles', mi(1.5)], ['lap every mile', mi(1)], ['laps every minute please', min(1)],
    ['set auto lap to half an hour', min(30)], ['lap every two point five miles', mi(2.5)], ['labs every ten minutes', min(10)], ['lap every 1 mile', mi(1)],
    ['turn auto lap off', { rule: OFF }], ['turn off laps', { rule: OFF }], ['stop auto laps', { rule: OFF }],
    ['lap every ten', { ask: 'unit', every: 10 }], ['change my lap setting', { ask: 'amount' }], ['lap every 500 miles', { ask: 'range' }],
    ['lap every five kilometers', { ask: 'metric' }], ['lap every 5k', null], ["what's my lap setting", { tell: true }], ['how often do laps happen', { tell: true }],
  ]) assert.deepEqual(lapWords(said), want, said);
});

test('"Will a class change my laps?" talk of laps, numbers and minutes that asks for nothing changes nothing', () => {
  const lines = [
    'last lap, every minute counts', 'two minutes', 'ten more minutes', 'every minute counts', 'one more lap in two minutes', 'I did three laps in ten minutes',
    'that lap was nine minutes', 'lap two was four miles', "don't lap every ten minutes", 'this lap is two miles', 'we climb for five minutes', 'make it harder',
    'every mile', 'overlap the two minutes', 'set the resistance to forty', '', 'lap',
  ];
  for (const l of lines) assert.equal(lapWords(l), null, l);
  // laps just spoken of: a class still can't, short of saying it as an order
  for (const l of lines.filter((x) => x !== 'every mile')) assert.equal(lapWords(l, { about: true }), null, `after a lap: ${l}`);
  assert.deepEqual(lapWords('every two miles', { about: true }), mi(2));
  assert.deepEqual(lapWords('no, make that ten minutes', { about: true }), min(10));
});

test('numbers said or written come out the same; two numbers are no number', () => {
  for (const [t, n] of [['ten', 10], ['twenty five', 25], ['1.5', 1.5], ['two point five', 2.5], ['one and a half miles', 1.5], ['ninety', 90], ['thirty', 30], ['forty five', 45], ['fifty', 50], ['sixty', 60], ['five or six', null], ['none', null]]) assert.equal(numberIn(plain(t)), n, t);
});

test('the rule keeps within limits, both edges, and what was saved before still reads', () => {
  assert.deepEqual([lapRule(0.25, 'mi').every, lapRule(0.24, 'mi'), lapRule(100, 'mi').every, lapRule(101, 'mi')], [0.25, null, 100, null]);
  assert.deepEqual([lapRule(1, 'min').every, lapRule(0.9, 'min'), lapRule(180, 'min').every, lapRule(181, 'min'), lapRule(5, 'km')], [1, null, 180, null, null]);
  const m = new Map(); const storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.deepEqual(loadRule(storage), DEFAULT_RULE);
  for (const [kept, rule] of [['10', { every: 10, unit: 'mi' }], ['0', OFF], ['junk', DEFAULT_RULE], ['-3', DEFAULT_RULE], ['999min', DEFAULT_RULE]]) {
    m.set(AUTO_LAP_KEY, kept);
    assert.deepEqual(loadRule(storage), rule, kept);
  }
  for (const r of [{ every: 7.5, unit: 'min' }, { every: 2, unit: 'mi' }, OFF]) { saveRule(storage, r); assert.deepEqual(loadRule(storage), r); }
  assert.deepEqual([amount({ every: 1, unit: 'mi' }), amount({ every: 0.5, unit: 'mi' }), amount({ every: 0.25, unit: 'mi' }), amount({ every: 10, unit: 'min' })], ['1 mile', 'half a mile', 'a quarter mile', '10 minutes']);
  assert.deepEqual(LIMITS, { mi: [0.25, 100], min: [1, 180] });
});

/** The settings over real laps, as laps-ui.js hands them in. */
function settings({ speed = true } = {}) {
  const laps = new Laps(DEFAULT_RULE); const notes = [];
  const api = { rule: () => laps.rule, setRule: (r) => laps.follow(r), mark: () => laps.mark(), unmark: () => Boolean(laps.unmark()), count: () => laps.done.length, speed: () => speed };
  const ride = (sec) => { for (let i = 0; i < sec; i++) laps.add({ watts: 200 }); };
  const s = new VoiceSettings({ laps: api, note: (type, d) => notes.push([type, d]) });
  let t = 0;
  return { laps, notes, ride, s, wait: (ms) => { t += ms; }, take: (text, o) => s.take(text, { now: t, ...o }), about: () => s.about(t) };
}

test('"Did it get it right? Can I take it back?" a change is said back, and "undo that" puts back what was there', () => {
  const x = settings();
  assert.equal(x.take('lap every ten minutes').say, 'Okay, a lap every 10 minutes. Say undo that if I got it wrong.');
  assert.deepEqual(x.laps.rule, { every: 10, unit: 'min' });
  assert.equal(x.take('lap every ten minutes').say, "It's already a lap every 10 minutes.");
  assert.equal(x.take("what's my lap setting").say, "Now it's a lap every 10 minutes.");
  assert.equal(x.take('undo that').say, 'Back to a lap every 5 miles.');
  assert.deepEqual(x.laps.rule, DEFAULT_RULE);
  assert.equal(x.take('undo that'), null, 'nothing left: somebody else said it');
  assert.equal(x.take('turn laps off').say, 'Okay, no automatic laps. Say undo that if I got it wrong.');
  assert.equal(x.take('stop auto laps').say, 'Automatic laps are already off.');
  assert.deepEqual(x.notes.map(([type, d]) => [type, d.by, d.to]), [['setting', 'voice', '10 min'], ['setting', 'undo', '5 mi'], ['setting', 'voice', '0 mi']]);
  assert.doesNotMatch(JSON.stringify(x.notes), /every/, 'the log never holds the words');
});

test('miles with no speed on the ride: the coach says so, since that lap would never close', () => {
  const x = settings({ speed: false });
  assert.match(x.take('lap every two miles').say, /^Okay, a lap every 2 miles\. I can't see your speed yet/);
  assert.match(x.take('lap every ten minutes').say, /Say undo that/);
});

test('a missing half is asked for, then the answer alone is enough; other words leave the question open', () => {
  const x = settings();
  assert.equal(x.take('lap every ten').say, '10 minutes or 10 miles?');
  assert.deepEqual(x.laps.rule, DEFAULT_RULE, 'nothing changed yet');
  assert.equal(x.take('push through this one'), null);
  assert.match(x.take('minutes').say, /a lap every 10 minutes/);
  assert.equal(x.take('change my lap setting').say, 'How long should a lap be, in minutes or miles?');
  assert.equal(x.take('three').say, '3 minutes or 3 miles?');
  assert.match(x.take('three miles').say, /a lap every 3 miles/);
  x.take('lap every ten');
  assert.equal(x.take('never mind').say, 'Okay, nothing changed.');
  assert.equal(x.take('ten minutes'), null, 'the question is closed');
  assert.deepEqual(x.laps.rule, { every: 3, unit: 'mi' });
});

test('"every two miles" alone counts for a minute after laps were spoken of, and not once the coach moved on', () => {
  const x = settings();
  assert.equal(x.take('every two miles'), null);
  x.about();
  x.wait(ABOUT_MS - 1);
  assert.ok(x.take('every two miles'));
  x.wait(ABOUT_MS);
  assert.equal(x.take('every three miles'), null);
  x.about();
  x.s.leave();
  assert.equal(x.take('every three miles'), null);
  assert.equal(x.take('ten minutes', { onPurpose: true }), null, 'a tapped "ten minutes" answers another question');
});

test('"lap" still marks one by voice, and "undo that" takes back that lap, but never a later one', () => {
  const x = settings();
  assert.equal(x.take('lap').say, 'Nothing ridden yet, so no lap.');
  x.ride(60);
  assert.deepEqual(x.take('coach, mark a lap'), { did: 'marked a lap', say: null });
  assert.equal(x.laps.done.length, 1);
  assert.equal(x.take('undo that').say, 'Lap undone.');
  assert.equal(x.laps.done.length, 0);
  x.take('lap'); x.ride(30); x.laps.mark();
  assert.equal(x.take('undo the lap').say, "It's too late to undo that lap.");
  assert.equal(x.laps.done.length, 2);
  x.ride(10); x.take('new lap'); x.wait(ABOUT_MS);
  assert.equal(x.take('undo that'), null, 'a minute later it may be the class');
  assert.equal(x.take('undo that', { onPurpose: true }).say, 'Lap undone.', 'from the Talk button it is the rider');
});

test('words the phone is unsure of change nothing, and only laps can be changed by voice', () => {
  const x = settings();
  assert.equal(x.take('lap every ten minutes', { confidence: 0.3 }), null);
  assert.deepEqual(BY_VOICE, ['auto-lap']);
  for (const l of ['set my ftp to 300', 'change my max heart rate to 200', 'set threshold heart rate to 150', 'change my key', 'make it easier', 'set my weight to 150']) {
    assert.equal(x.take(l, { onPurpose: true }), null, l);
  }
  assert.deepEqual(x.laps.rule, DEFAULT_RULE);
});

/** A ride's conversation with laps in it, no phone and no Claude. */
function talking({ hot = null } = {}) {
  let t = 0; const spoken = []; const asked = []; const traced = []; const s = { hot };
  const x = settings();
  const facts = () => talkFacts({ live: { watts: 150, hr: 130, rpm: 80 }, ftp: 200, maxHr: 190, reserve: new Reserve(200), snap: { elapsedMs: 6e5 }, coach: { mode: 'power', low: 90, high: 130, hot: s.hot }, plan: null });
  const director = new Director({ now: () => t, chime: () => {}, speak: (text) => spoken.push(text) });
  const talk = new Talk({ director, facts, settings: x.s, getKey: () => 'k', now: () => t, setTimer: () => 0, clearTimer: () => {}, trace: (type, d) => traced.push([type, d]), ask: async (k, r) => { asked.push(r); return { text: 'Nice.', usage: {} }; } });
  talk.start();
  return { ...x, talk, spoken, asked, traced, s, wait: (ms) => { t += ms; } };
}

test('on a ride: the open mic changes laps on the phone, with no call to Claude, and the report says what was done', async () => {
  const r = talking();
  assert.deepEqual(await r.talk.heard('lap every ten minutes', 0.9), { act: 'setting' });
  assert.deepEqual(r.laps.rule, { every: 10, unit: 'min' });
  assert.match(r.spoken.at(-1), /^Okay, a lap every 10 minutes/);
  r.wait(8000);
  await r.talk.heard('undo that', 0.9); // the coach just said those two words: still the rider's
  assert.equal(r.spoken.at(-1), 'Back to a lap every 5 miles.');
  assert.equal(r.asked.length, 0);
  assert.deepEqual(r.traced.filter(([type]) => type === 'heard').map(([, d]) => [d.act, d.why]), [['setting', 'changed the lap setting'], ['setting', 'undone']]);
});

test("the coach's own voice never changes laps, nor does a line while a note is being taken", async () => {
  const r = talking();
  await r.talk.heard('lap every ten minutes', 0.9);
  await r.talk.heard('undo that', 0.9, true); // over its own "say undo that"
  assert.deepEqual(r.laps.rule, { every: 10, unit: 'min' });
  r.wait(20000);
  await r.talk.heard('feedback the laps are confusing', 0.9);
  await r.talk.heard('lap every two miles', 0.9);
  assert.deepEqual(r.laps.rule, { every: 10, unit: 'min' });
});

test('near max heart rate a setting waits and the coach says to ease off; a lap can still be marked', async () => {
  const r = talking({ hot: { kind: 'ease', hr: 186, ceiling: 180 } });
  r.ride(60);
  await r.talk.heard('lap every ten minutes', 0.9);
  assert.deepEqual(r.laps.rule, DEFAULT_RULE);
  assert.doesNotMatch(r.spoken.join(), /Okay, a lap/);
  await r.talk.heard('lap', 0.9);
  assert.equal(r.laps.done.length, 1);
});

test('no breath to talk: "10 minutes or 10 miles?" gets those two to tap, and a tap sets it', async () => {
  const r = talking();
  await r.talk.heard('lap every ten', 0.9);
  assert.equal(r.spoken.at(-1), '10 minutes or 10 miles?');
  assert.deepEqual(cannedFor(r.spoken.at(-1)), ['10 minutes', '10 miles', 'Never mind']);
  assert.deepEqual(cannedFor('1 minute or 1 mile?'), ['1 minute', '1 mile', 'Never mind']);
  r.wait(5000);
  await r.talk.tapped('10 miles');
  assert.deepEqual(r.laps.rule, { every: 10, unit: 'mi' });
  r.wait(8000);
  await r.talk.heard('change my lap setting', 0.9);
  assert.deepEqual(cannedFor(r.spoken.at(-1)), ['10 minutes', '5 miles', 'Never mind']);
  r.wait(5000);
  await r.talk.tapped('Never mind');
  assert.equal(r.spoken.at(-1), 'Okay, nothing changed.');
  assert.equal(r.asked.length, 0);
});

test('a question still waiting for its turn is shown once, so the answers a tap opened stay open', () => {
  let t = 0; let again = null; const shown = [];
  const x = settings();
  const talk = new Talk({ director: { until: 0, answer: () => false }, facts: () => ({ hot: null }), settings: x.s, getKey: () => 'k', show: (text) => shown.push(text), now: () => t, setTimer: (fn) => { again = fn; }, clearTimer: () => {}, ask: async () => ({}) });
  talk.start();
  talk.setting('lap every ten');
  t += 400;
  again();
  assert.deepEqual(shown, ['10 minutes or 10 miles?']);
});

test("after another question of the coach's, \"thirty minutes\" is the answer to that, not a lap", async () => {
  const r = talking();
  await r.talk.heard('change my lap setting', 0.9);
  r.wait(20000);
  r.talk.open({ kind: 'ask', text: 'How long are you riding today?' });
  r.wait(3000);
  await r.talk.heard('thirty minutes', 0.9);
  assert.deepEqual(r.laps.rule, DEFAULT_RULE);
  assert.equal(r.asked.length, 1, 'Claude answers that one');
});

test('Claude is told it cannot change settings, and which words do', () => {
  assert.match(SYSTEM, /You can't change settings, laps or the workout, so never say you did/);
  for (const words of ['lap every ten minutes', 'lap every two miles', 'turn laps off']) {
    assert.ok(SYSTEM.includes(`"${words}"`));
    assert.ok(lapWords(words)?.rule, words);
  }
});

test('the file for Garmin says how each lap closed: by hand, by time, by distance, or the ride ending', () => {
  const T = 1e12; // each lap's trigger is field 24 of the FIT SDK's lap message: 0 manual, 1 time, 2 distance, 7 session end
  const samples = Array.from({ length: 40 }, (_, i) => ({ t: T + i * 1000, watts: 200, hr: 140 }));
  const lap = (sec, auto) => ({ t: T + sec * 1000, type: 'lap', ms: 10000, ...(auto && { auto }) });
  const bytes = (events) => Buffer.from(rideToFit({ samples, events }));
  const one = (auto) => bytes([lap(10, auto)]);
  const differs = (a, b) => [...a].map((v, i) => [i, v, b[i]]).filter(([i, v, w]) => v !== w && i < a.length - 2); // the last two bytes are the checksum
  for (const [auto, n] of [['min', 1], ['mi', 2]]) assert.deepEqual(differs(one(), one(auto)).map(([, v, w]) => [v, w]), [[0, n]]);
});
