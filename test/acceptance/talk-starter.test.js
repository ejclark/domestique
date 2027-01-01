/**
 * The coach speaks first (ADR 0036). Eric, Dec 21: "I have a hard time with conversation starters. But once the
 * conversation gets rolling, it's really easy for me"; quiet can mean "the instructor's busting my ass"; and in a hard
 * part a line he can answer with "yep" is fine. The rider's question: "will it get me talking, and know when not to?"
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Starter, FIRST, UNCLEAR, QUESTIONS, CHEERS, START_MS, QUIET_MS, HARD_MS, SETTLED_MS, CHEER_GAP_MS, LATER_MS, REPLY_MS, CALLED_MS, isLater, isYes, calledOut } from '../../src/talk-starter.js';
import { Talk } from '../../src/talk-session.js';
import { talkFacts, EchoGuard } from '../../src/talk.js';
import { coachVoice, TAIL_MS } from '../../src/talk-ui.js';
import { Director } from '../../src/director.js';
import { Reserve } from '../../src/zones.js';

const f = ({ watts = null, hr = null, hot = null, paused = false, high = 400, mode = 'power', elapsedMs = 6e4 }                                                                                                           = {}) => talkFacts({ live: { watts, hr, rpm: null }, ftp: 200, maxHr: 190, reserve: new Reserve(200), snap: { elapsedMs, avgWatts: null }, coach: { mode, low: 100, high, hot }, plan: null, paused });
const EASY = f({ watts: 110 }); const HARD = f({ watts: 230 }); const BLIND = f();

/** The page's loop: a look every 2 s, a session with a real director, and Claude played by the test. */
function rig({ facts = BLIND, reply = 'Nice.' }                                  = {}) {
  let t = 1e6; let timers = [];
  const now = () => t; const spoken = []; const calls = []; const trace = [];
  const s = { facts, reply, t0: t };
  const director = new Director({ speak: (x) => spoken.push(x), chime: () => {}, now });
  const talk = new Talk({ director, facts: () => s.facts, getKey: () => 'k', now, ask: async (k, r) => { calls.push(r); return typeof s.reply === 'string' ? { text: s.reply, usage: {} } : s.reply; }, trace: (type, d) => trace.push([type, d]), setTimer: (fn, ms) => timers.push([t + ms, fn]), clearTimer: () => { timers = []; } });
  talk.start();
  const run = async (ms, o ) => { for (const end = t + ms; t < end;) { t += 2000; const due = timers.filter(([at]) => at <= t); timers = timers.filter(([at]) => at > t); due.forEach(([, fn]) => fn()); await talk.tick(o); } };
  return { talk, spoken, calls, trace, run, s, director, now };
}

test('as the ride starts, one easy question; then nothing more until he has been quiet a while', async () => {
  const r = rig(); await r.run(START_MS - 2000); assert.deepEqual(r.spoken, []);
  await r.run(4000); assert.deepEqual(r.spoken, [FIRST]);
  await r.run(QUIET_MS.unknown - 20000); assert.equal(r.spoken.length, 1);
  assert.equal(r.calls.length, 0, 'ready made, so free');
});

test('one word answers it, reaches Claude with the question, and the talk goes on', async () => {
  const r = rig({ reply: 'Heavy is fine. Start gently. Did you ride yesterday?' }); await r.run(20000);
  await r.run(8000); await r.talk.heard('heavy', 0.9);
  const m = r.calls[0].messages;
  assert.deepEqual(m.slice(-2).map((x) => x.role), ['assistant', 'user']);
  assert.equal(m.at(-2).content, FIRST); assert.match(m.at(-1).content, /Heard: heavy$/);
  await r.run(2000); assert.match(r.spoken.at(-1), /Did you ride yesterday/);
  await r.run(8000); await r.talk.heard('no', 0.9);
  assert.equal(r.calls.length, 2, 'a question back takes one word too');
});

test("an answer in the question's own words is an answer, not the coach's echo; a long copy is the echo", () => {
  let t = 0; const g = new EchoGuard({ now: () => t }); g.said(QUESTIONS.find((q) => q.id === 'both').text()); t = 9000;
  assert.equal(g.isCopy('I can hear the class and you at the same time'), false);
  assert.equal(g.isCopy('hear the class and me at the same time'), true); assert.equal(g.isCopy('the class'), false);
});

test('a number answers "from one to ten"', async () => {
  const r = rig({ facts: EASY }); await r.run(20000); await r.run(8000); await r.talk.heard('7', 0.9);
  assert.equal(r.calls.length, 1); await r.run(60000); await r.talk.heard('7', 0.9); assert.equal(r.calls.length, 1, 'but not out of nowhere');
});

test('questions wait for an easy stretch; a hard one gets a short line, and "yep" ends it there', async () => {
  const r = rig({ facts: EASY }); await r.run(20000); r.s.facts = HARD; r.talk.starter.heard('fine', r.now());
  await r.run(HARD_MS - 4000); assert.equal(r.spoken.length, 1);
  await r.run(10000); assert.equal(r.spoken.length, 2); assert.ok(CHEERS.includes(r.spoken[1]));
  await r.run(4000); await r.talk.heard('yep', 0.9); await r.run(6000);
  assert.equal(r.spoken.length, 2); assert.equal(r.calls.length, 0);
  await r.run(CHEER_GAP_MS - 60000); assert.equal(r.spoken.length, 2, 'not chatty about it');
  r.s.facts = EASY; await r.run(SETTLED_MS - 4000); assert.equal(r.spoken.length, 2, 'breath back first');
  await r.run(QUIET_MS.easy); assert.equal(r.spoken.length, 3); assert.ok(!CHEERS.includes(r.spoken[2]));
});

test('"no" to "holding up?" is not swallowed', async () => {
  const r = rig({ facts: HARD }); r.talk.starter.opened = true; await r.run(60000); assert.ok(CHEERS.includes(r.spoken[0]));
  await r.run(4000); await r.talk.heard('no', 0.9); assert.equal(r.calls.length, 1);
});

test('"not yet" makes it back off, and says little about it', async () => {
  const r = rig({ facts: EASY }); await r.run(24000); await r.talk.heard('not yet', 0.9);
  assert.deepEqual(r.spoken, [FIRST, 'Okay.']); assert.equal(r.calls.length, 0);
  await r.run(LATER_MS - 10000); assert.equal(r.spoken.length, 2);
  await r.run(20000); assert.equal(r.spoken.length, 3);
  for (const q of ['not now', 'maybe later', 'not right now coach', 'hold on']) assert.ok(isLater(q), q);
  for (const q of ['not yet we have two more to go', 'later in this class', 'no']) assert.ok(!isLater(q), q);
});

test('"not yet" from the class, with nothing asked, changes nothing', async () => {
  const r = rig({ facts: EASY }); await r.run(20000); await r.run(REPLY_MS + 10000); await r.talk.heard('not yet', 0.9);
  assert.equal(r.talk.starter.notBefore, -Infinity);
});

test('questions nobody answers come ever more slowly', () => {
  const s = new Starter(); s.start(0); const at = [];
  for (let t = 0; t <= 60 * 6e4; t += 2000) { const w = s.next(EASY, t); if (w) { at.push(t); s.said(w, t, t + 5000); } }
  const gaps = at.slice(1).map((x, i) => x - at[i]);
  assert.ok(gaps.every((g, i) => i === 0 || g >= gaps[i - 1]), String(gaps)); assert.ok(gaps[1] > gaps[0] * 1.5);
  assert.ok(at.length <= 6, `${at.length} in an hour of silence`);
});

test('never over a safety cue, a pause, a step about to change, or while told to ease off', () => {
  const at = (facts, set = {}) => { const s = new Starter(); s.start(0); s.next(facts, 0); Object.assign(s, set); return s.next(facts, 9e5); };
  assert.ok(at(EASY)); assert.ok(at(HARD));
  assert.equal(at(f({ watts: 110, hot: { kind: 'ease', hr: 186 } })), null);
  assert.equal(at(f({ watts: 110, paused: true })), null);
  assert.equal(at({ ...EASY, stepLeftMs: 15000 }), null); assert.ok(at({ ...EASY, stepLeftMs: 60000 }));
  assert.equal(at(f({ watts: 230, high: 180 })), null, 'over the band');
});

test('the start line and any cue finish first, and it waits for a gap in the words, but not forever', async () => {
  const r = rig(); await r.run(12000); r.director.say('Zone 2 for ten minutes, nice and steady now.', 'step'); await r.run(4000);
  assert.equal(r.spoken.length, 1); await r.run(10000); assert.equal(r.spoken.at(-1), FIRST);
  const c = rig(); await c.run(START_MS + 6000, { talking: true }); assert.equal(c.spoken.length, 0);
  await c.run(20000, { talking: true }); assert.equal(c.spoken.length, 1);
});

test('with no sensors, the numbers he reads out say how hard it is, for a while', () => {
  assert.deepEqual([calledOut("I'm at 230 watts"), calledOut('heart rate is 152'), calledOut('power is about 190')], [{ watts: 230 }, { hr: 152 }, { watts: 190 }]);
  for (const no of ['how long can I hold 180 watts', '80 to 90 watts', 'heart rate 900', 'two more minutes', '30 minutes', 'my ftp is 200 watts']) assert.equal(calledOut(no), null, no);
  const s = new Starter(); s.start(0); assert.equal(s.effortOf(BLIND, 0), 'unknown');
  s.heard("I'm at 230 watts", 0); assert.equal(s.effortOf(BLIND, 1000), 'hard');
  s.heard("I'm at 120 watts", 2000); assert.equal(s.effortOf(BLIND, 3000), 'easy');
  s.heard('heart rate is 175', 4000); assert.equal(s.effortOf(BLIND, 5000), 'hard');
  assert.equal(s.effortOf(BLIND, 4000 + CALLED_MS), 'unknown');
});

test('with nothing known it asks for the numbers; "how hard at N watts" only with a real number', () => {
  const ask = (facts) => { const s = new Starter(); s.start(0); s.opened = true; const out = []; for (let i = 1; i < 12; i++) { const w = s.next(facts, i * 1e7); if (w?.id) { out.push(w); s.said(w, i * 1e7); s.missed = 0; s.asked = null; } } return out; };
  assert.equal(ask(BLIND)[0].id, 'numbers'); assert.ok(!ask(BLIND).some((q) => q.id === 'feel'));
  assert.ok(!ask(EASY).some((q) => q.id === 'numbers')); assert.match(ask(EASY).find((q) => q.id === 'feel').text, /At 110 watts/);
});

test('once he has talked, the next question picks up his thread, and a SKIP is silence', async () => {
  const r = rig({ facts: EASY }); await r.run(28000); await r.talk.heard('pretty fresh I took two days off', 0.9);
  r.s.reply = 'Did those two days off help?'; await r.run(QUIET_MS.easy + 20000);
  assert.match(r.calls.at(-1).messages.at(-1).content, /Speak first: one short, easy question/); assert.equal(r.spoken.at(-1), 'Did those two days off help?');
  const q = rig({ facts: EASY }); await q.run(28000); await q.talk.heard('pretty fresh', 0.9);
  q.s.reply = 'SKIP'; const n = q.spoken.length; await q.run(QUIET_MS.easy + 20000);
  assert.ok(!q.spoken.slice(n).some((x) => /skip/i.test(x)));
});

test('if he speaks while a question is being thought up, he is answered instead', async () => {
  const r = rig({ facts: EASY }); r.talk.starter.opened = true; r.talk.starter.follow = true;
  const land = []; r.talk.ask = (k, q) => new Promise((x) => land.push([x, q])); r.talk.starter.talkedAt = -1e9;
  const p = r.talk.tick(); r.talk.heard('my left knee is sore', 0.9);
  land[0][0]({ text: 'How was your day?', usage: {} }); await new Promise((x) => setImmediate(x));
  assert.match(land[1][1].messages.at(-1).content, /left knee is sore/); land[1][0]({ text: 'Ease the resistance.', usage: {} }); await p;
  assert.deepEqual(r.spoken, ['Ease the resistance.']);
});

test('a hard interval has just ended: no cheer into the rest that follows it', () => {
  const s = new Starter(); s.start(0); s.opened = true;
  const hard = { ...f({ watts: 225 }), step: { kind: 'work' } };
  for (let t = 0; t <= 200000; t += 2000) assert.equal(s.next(hard, t)?.kind === 'cheer', false);
  for (let t = 202000; t <= 230000; t += 2000) assert.notEqual(s.next({ ...f({ watts: 95 }), step: { kind: 'rest' } }, t)?.kind, 'cheer');
});

test('only scraps of words again and again: it asks what is going on, once', () => {
  const s = new Starter(); s.start(0); s.opened = true; for (let i = 0; i < 5; i++) s.scrap(40000 + i * 1000);
  const w = s.next(BLIND, 50000); assert.equal(w.text, UNCLEAR); s.said(w, 50000);
  for (let i = 0; i < 9; i++) s.scrap(1e5); assert.equal(s.next(BLIND, 1.1e5), null);
});

test('a ride picked up after a reload is not opened again', () => {
  const s = new Starter(); s.start(0); assert.equal(s.next(f({ watts: 110, elapsedMs: 9e5 }), START_MS), null);
});

test('yes in its short forms needs no reply; anything more does', () => {
  for (const q of ['yep', 'yeah', 'all good', 'still good', "yeah I'm good", 'holding up']) assert.ok(isYes(q), q);
  for (const q of ['no', 'not really', 'yeah but my knee hurts', 'barely']) assert.ok(!isYes(q), q);
});

test("a quick answer isn't lost: once the phone says when its voice ends, the long estimate is ignored", () => {
  let t = 0; let on = true; const d = { until: 7000 }; const v = coachVoice({ director: d, speaking: () => on, now: () => t });
  assert.equal(v(), true); t = 5000; v(); on = false; t = 5000 + TAIL_MS; assert.equal(v(), false);
});
