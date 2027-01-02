/**
 * Open mic (ADR 0036): no button and no trigger word. Eric, Dec 21: "you could just be like a walkie", with "voice
 * detection [to] basically filter out everything else", and he finds chained messages with no gap annoying. What
 * the phone hears here is made up; only his phone, headset and a class can show what it really hears.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { judge, canAnswer, isDialogue, forCoach, understand, EchoGuard, talkFacts } from '../../src/talk.ts';
import { Listener, SETTLE_MS } from '../../src/talk-listen.ts';
import { coachVoice, TAIL_MS, CHECK_SCRIPT, hearLine, micWanted } from '../../src/talk-ui.ts';
import { Talk, MAX_OPEN, OPEN_GAP_MS } from '../../src/talk-session.ts';
import { askRequest, KEEP } from '../../src/talk-claude.ts';
import { Director, speechMs } from '../../src/director.ts';
import { Reserve } from '../../src/zones.ts';

/** Tonight's ride: no sensors at all, the rider reads the bike's screen aloud. */
const blind = () => talkFacts({ live: { watts: null, hr: null, rpm: null }, ftp: 200, maxHr: 190, reserve: new Reserve(200), snap: { elapsedMs: 7e5, avgWatts: null }, coach: { mode: 'hr', low: 133, high: 151, hot: null }, plan: null });
const facts = (hot = null) => talkFacts({ live: { watts: 182, hr: 151, rpm: 88 }, ftp: 200, maxHr: 190, reserve: new Reserve(200), snap: { elapsedMs: 7e5, avgWatts: 170 }, coach: { mode: 'power', low: 155, high: 180, hot }, plan: null });

/** A clock the test winds by hand. */
function handClock() {
  let t = 0; let id = 0; let q = [];
  return {
    now: () => t,
    setTimer: (fn, ms) => { q.push({ id: ++id, at: t + ms, fn }); return id; },
    clearTimer: (h) => { q = q.filter((x) => x.id !== h); },
    wind(ms) {
      const end = t + ms;
      for (;;) {
        const n = q.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!n) break;
        t = n.at; q = q.filter((x) => x !== n); n.fn();
      }
      t = end;
    },
  };
}
/** A stand-in for the browser's recogniser, driven by the test. */
function fake() {
  const made = [];
  class R { declare onresult: (e?: object) => void; declare onend: () => void; declare onstart: () => void;
    constructor() { made.push(this); }
    start() { this.onstart?.(); }
    abort() { this.onend?.(); }
    say(text, isFinal = true, confidence = 0.9) { this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence }], { isFinal })] }); }
  }
  return { R, made };
}
const ear = (o = {}) => {
  const { R, made } = fake(); const c = handClock(); const heard = []; const states = [];
  const l = new Listener({ Recognition: R, onHeard: (t, conf, over) => heard.push([t, over]), onState: (s) => states.push(s), ...c, ...o });
  return { l, made, c, heard, states };
};

// ---- keeps itself listening ----

test('Chrome ends a session after silence: listening starts again by itself', () => {
  const { l, made, c } = ear(); l.start();
  for (let i = 0; i < 5; i++) { c.wind(6000); made.at(-1).abort(); c.wind(1000); }
  assert.equal(l.starts, 6);
});

test('sessions that keep dying are retried ever more slowly, and a doubled end event starts one session, not two', () => {
  const { l, made, c } = ear(); l.start();
  for (let i = 0; i < 60; i++) { made.at(-1).abort(); made.at(-1).abort(); c.wind(1000); }
  assert.ok(l.starts <= 9, `${l.starts} starts in a minute`);
  c.wind(40000); const n = l.starts; made.at(-1).say('power'); c.wind(5000); made.at(-1).abort(); c.wind(400);
  assert.equal(l.starts, n + 1, 'quick again once it hears');
});

test('Q: I say "ready" over and over, and the phone closes the line each time. Is the microphone still called fine?', () => {
  const { l, made, c, states, heard } = ear(); l.start();
  for (let i = 0; i < 12; i++) { made.at(-1).say('ready'); c.wind(700); made.at(-1).abort(); c.wind(500); }
  c.wind(SETTLE_MS + 1);
  assert.ok(heard.length, 'it was heard');
  assert.ok(!states.includes('no-mic'), 'a line that came in twice still came in');
});

test('off means off, and a refused microphone is not asked again', () => {
  const a = ear(); a.l.start(); a.l.stop(); a.c.wind(6e5); assert.equal(a.l.starts, 1); assert.equal(a.states.at(-1), 'off');
  const b = ear(); b.l.start(); b.made[0].onerror({ error: 'not-allowed' }); b.made[0].abort(); b.c.wind(6e5);
  assert.equal(b.l.starts, 1); assert.equal(b.states.at(-1), 'blocked');
  const d = ear({ Recognition: null }); d.l.start(); assert.deepEqual(d.states, ['unsupported']);
});

test('Android sends a sentence several times as it grows: it is heard once', () => {
  const { l, made, c, heard } = ear(); l.start();
  for (const t of ['what', "what's my", "what's my power", "what's my power"]) { made[0].say(t); c.wind(100); }
  c.wind(SETTLE_MS + 1); made[0].say("what's my power"); c.wind(SETTLE_MS + 1);
  assert.deepEqual(heard, [["what's my power", false]]);
});

// ---- deaf while the coach talks ----

test('a line that began while the coach was speaking is marked, even when its words land after', () => {
  let talking = true; const { l, made, c, heard } = ear({ coachTalking: () => talking }); l.start();
  made[0].say('ease under', false); talking = false; c.wind(300); made[0].say('ease under one eighty'); c.wind(SETTLE_MS + 1);
  made[0].say('how am I doing'); c.wind(SETTLE_MS + 1);
  assert.deepEqual(heard, [['ease under one eighty', true], ['how am I doing', false]]);
});

test('the coach counts as speaking until just after its line ends', () => {
  let t = 0; let on = false; const director = new Director({ speak: () => {}, chime: () => {}, now: () => t });
  const talking = coachVoice({ director, speaking: () => on, now: () => t });
  t = 5000; assert.equal(talking(), false);
  director.say('Ease under 180 watts.', 'step'); assert.equal(talking(), true);
  t += speechMs('Ease under 180 watts.') + TAIL_MS - 1; assert.equal(talking(), true);
  t += 2; assert.equal(talking(), false);
  on = true; assert.equal(talking(), true); on = false; t += TAIL_MS + 1; assert.equal(talking(), false);
});

// ---- what gets through ----

test('noise, the coach and the class are dropped on the phone, each with the reason in words', () => {
  const act = (t, c, o?) => judge(t, c, o).act;
  for (const [t, c] of [['', 0.9], ['uh', 0.9], ['ha ha ha', 0.9], ['the the the', 0.9], ['what is my power', 0.2]] as const) assert.equal(act(t, c), 'ignore', t);
  assert.equal(isDialogue('what is my power', 0), true, 'no confidence given is not held against a line');
  assert.equal(act("what's my power", 0.9, { echo: true }), 'ignore');
  for (const t of ['come on riders all the way to the top', 'add some power to that flywheel', 'take it to zone four', 'you have thirty seconds left', 'cadence eighty to ninety', 'in three two one']) assert.equal(act(t, 0.9), 'ignore', t);
  assert.match(judge('uh', 0.9).why, /noise/); assert.match(judge("what's my power", 0.9, { echo: true }).why, /own voice/);
});

test('the rider gets through with no trigger word: numbers free, the rest to Claude', () => {
  assert.deepEqual([judge("what's my power", 0.9).act, judge('how long can I hold this', 0.9).act], ['answer', 'answer']);
  assert.equal(judge('my legs feel heavy today', 0.9).act, 'claude');
  assert.equal(judge('yeah pretty good thanks', 0.9, { sinceCoachMs: 5000 }).act, 'claude', 'a reply just after the coach spoke');
  assert.equal(judge('I feel dizzy', 0.9, { echo: true }).act, 'answer', 'feeling unwell is heard whoever is talking');
});

test('after a run of lines that were not for the coach, only questions and its name get through', () => {
  assert.equal(forCoach('I want everybody up on this climb', { skips: 0 }), true);
  assert.equal(forCoach('I want everybody up on this climb', { skips: 3 }), false);
  assert.equal(forCoach('coach my knee hurts', { skips: 3 }), true);
});

test("the coach's own words coming back are not taken for the rider", () => {
  let t = 0; const g = new EchoGuard({ now: () => t }); g.said('182 watts. Zone 4, threshold. 91 percent of FTP.');
  t = 3000; assert.equal(g.isEcho('watts zone 4 threshold'), true); assert.equal(g.isEcho("what's my heart rate"), false);
});

test("quiet, or can't hear my instructor, is understood", () => {
  for (const q of ['quiet', 'stop talking', "I can't hear my instructor"]) assert.equal(understand(q), 'quiet', q);
  assert.equal(understand('quiet your mind and ride'), null); assert.equal(understand('stop listening'), 'deaf', 'the voice and the mic are two things');
});

// ---- the ride ----

function rig({ reply = { text: 'Nice.', usage: {} }, hot = null, f = () => facts(hot) }: { reply?: any; hot?: any; f?: (...a: any[]) => any } = {}) {
  const c = handClock(); const spoken = []; const calls = []; const shown = [];
  const director = new Director({ speak: (s) => spoken.push(s), chime: () => {}, now: c.now });
  const s = { reply };
  const talk = new Talk({ director, facts: f, getKey: () => 'fake', ask: async (k, r) => { calls.push(r); return typeof s.reply === 'function' ? s.reply() : s.reply; }, show: (t) => shown.push(t), ...c });
  talk.start(); c.wind(60000);
  return { talk, c, spoken, calls, shown, s };
}

test('a line for the coach is answered; one that was not is met with silence, on screen too', async () => {
  const r = rig(); await r.talk.heard('my legs feel heavy today', 0.9);
  assert.equal(r.spoken.at(-1), 'Nice.');
  r.s.reply = { text: 'SKIP', usage: {} }; r.c.wind(60000); const [n, m] = [r.spoken.length, r.shown.length];
  await r.talk.heard('I want everybody up on this climb', 0.9);
  assert.equal(r.spoken.length, n); assert.equal(r.shown.length, m); assert.equal(r.talk.skips, 1);
});

test('trouble with Claude is not announced to a rider who asked nothing', async () => {
  const r = rig({ reply: { error: 'offline' } }); await r.talk.heard('my legs feel heavy today', 0.9);
  assert.equal(r.spoken.length, 0);
});

test('a class that keeps getting through is held to a gap and a ceiling', async () => {
  const r = rig({ reply: { text: 'SKIP', usage: {} } });
  await r.talk.heard('what do we do on hills', 0.9); await r.talk.heard('why are we here today', 0.9);
  assert.equal(r.calls.length, 1, 'no second call inside the gap');
  for (let i = 0; i < MAX_OPEN + 20; i++) { r.c.wind(OPEN_GAP_MS); await r.talk.heard(`why are we here ${i}`, 0.9); }
  assert.equal(r.calls.length, MAX_OPEN);
  r.s.reply = { text: 'Still here.', usage: {} }; await r.talk.said('did I go out too hard');
  assert.equal(r.spoken.at(-1), 'Still here.', 'the Talk button still works');
});

test('with no sensors the coach works from the numbers read out, and none are invented', async () => {
  const r = rig({ f: blind, reply: { text: 'NOTED', usage: {} } });
  await r.talk.heard('I am at 180 watts', 0.9); await r.talk.heard('heart rate is 152', 0.9);
  assert.equal(r.calls.length, 2); assert.equal(r.spoken.length, 0, 'noted, not echoed back');
  r.s.reply = { text: 'You said 180, so zone 3.', usage: {} }; await r.talk.heard('what zone am I in', 0.9);
  const m = r.calls.at(-1).messages;
  assert.equal(r.spoken.at(-1), 'You said 180, so zone 3.', 'a question the ride can not answer goes to the conversation');
  assert.ok(m.some((x) => /180 watts/.test(x.content)) && m.some((x) => /152/.test(x.content)), 'what was read out is kept');
  assert.match(m.at(-1).content, /power: no reading; FTP 200 W, power zones 2 to 7 start at 110, 152, 182, 212, 242, 302 W/);
  assert.match(r.calls.at(-1).system, /never make up a reading/);
});

test('no sensors and no key: it says so, never a number', async () => {
  const c = handClock(); const spoken = [];
  const t = new Talk({ director: new Director({ speak: (x) => spoken.push(x), chime: () => {}, now: c.now }), facts: blind, getKey: () => null, ask: async () => assert.fail('no call'), ...c });
  t.start(); await t.said("what's my power"); assert.match(spoken.at(-1), /No power reading/);
  assert.equal(canAnswer('power', blind()), false); assert.equal(canAnswer('power', facts()), true);
});

test('numbers read off the bike get through; an instructor calling a range does not', () => {
  for (const q of ['180 watts', 'heart rate is 152', 'cadence 88', "I'm at 200 watts now", 'power is about 190']) assert.equal(judge(q, 0.9).act, 'claude', q);
  for (const q of ['cadence 80 to 90', 'resistance 40 to 50', 'watts between 150 and 200']) assert.equal(judge(q, 0.9).act, 'ignore', q);
});

test('a rider who pauses mid-thought gets one answer to the whole of it, not half', async () => {
  const land = []; const r = rig({ reply: () => new Promise((x) => land.push(x)) });
  const first = r.talk.heard('my legs feel heavy', 0.9); const rest = r.talk.heard('and I slept badly so should I ease off', 0.9);
  land[0]({ text: 'Half.', usage: {} }); await new Promise((x) => setImmediate(x));
  land[1]({ text: 'Whole.', usage: {} }); await first; await rest;
  assert.deepEqual(r.spoken, ['Whole.']); assert.match(r.calls[1].messages.at(-1).content, /legs feel heavy and I slept badly/);
});

test('back and forth has no forced gap, and the talk is remembered', async () => {
  const r = rig(); for (let i = 0; i < 20; i++) { r.c.wind(4000); await r.talk.heard(`do you think I can do ${i} more`, 0.9); }
  assert.equal(r.calls.length, 20); assert.equal(r.spoken.length, 20);
  assert.equal(r.calls.at(-1).messages.length, KEEP * 2 + 1);
});

test('near max heart rate the open mic starts no chat', async () => {
  const r = rig({ hot: { kind: 'ease', hr: 186, over: false } }); await r.talk.heard('my legs feel heavy today', 0.9);
  assert.equal(r.calls.length, 0);
});

test('Claude is told the mic is open, and only then', () => {
  assert.match(askRequest({ said: 'x', facts: facts(), history: [], open: true }).system, /exactly SKIP/);
  assert.doesNotMatch(askRequest({ said: 'x', facts: facts(), history: [] }).system, /SKIP/);
});

test('Settings: open mic is hidden without a key and says it comes on by itself; the free check says it never asks Claude', () => {
  const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8');
  assert.match(html, /id="talk-open-row" class="set-on" hidden><input id="talk-open" type="checkbox" role="switch"[^>]*>[^<]*by itself when you start a ride/);
  assert.match(html, /Once a key is saved, the microphone comes on when you start a ride/);
  assert.match(html, /id="talk-check"/); assert.match(html, /never asks Claude, so it's free/);
});

// ---- Eric's first listening check: his Pixel, quiet room, no class, no fans (Dec 21) ----

test("the owner's own first check: remarks and scraps stay on the phone, questions get through", () => {
  const want = {
    'hello can you hear me': 'answer',
    "I can't hear anything": 'answer',
    "if you're talking": 'ignore',
    "but I can see that you're capturing my text so that that's a good news": 'ignore',
    "oh is this just so you're able to capture my voice": 'claude',
    'but then': 'ignore',
    "this is probably the demo where you'll get this back but I guess I was under the impression that I was going to hear the card code for you know a voice coach back was I mistaken": 'claude',
  };
  assert.deepEqual(Object.fromEntries(Object.keys(want).map((t) => [t, judge(t, 0.9).act])), want);
});

test('being less eager does not lose what a rider tells a coach, or an answer to its question', () => {
  for (const q of ['my knee is a bit sore', "I'm pretty tired tonight", 'I want to go easy today', 'I had nothing to eat', "I think I'm pushing too much", "I'm not sure about this but could you explain zone two"]) assert.equal(judge(q, 0.9).act, 'claude', q);
  assert.equal(judge('I had a sandwich', 0.9).act, 'ignore');
  assert.equal(judge('I had a sandwich', 0.9, { sinceCoachMs: 6000 }).act, 'claude', 'the coach asked a moment ago');
});

test('"can you hear me" is answered on the phone, free, with or without sensors', async () => {
  for (const f of [blind, facts]) {
    const r = rig({ f }); await r.talk.heard('hello can you hear me', 0.9);
    assert.equal(r.spoken.at(-1), 'I hear you. Ask me anything.'); assert.equal(r.calls.length, 0);
  }
  for (const no of ['can you hear me over there everybody', 'hello riders are you ready', "I can't hear my instructor"]) assert.notEqual(understand(no), 'hello', no);
});

test('"how long can I hold 180 watts" is not answered with the power right now', async () => {
  assert.equal(understand('how long can I hold 180 watts'), null);
  for (const f of [blind, facts]) { const r = rig({ f }); await r.talk.heard('how long can I hold 180 watts', 0.9); assert.equal(r.calls.length, 1); }
});

test('the check says it is silent before and during, and how to hear the coach after', () => {
  const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8');
  assert.match(html, /The check is silent\..*the coach doesn't talk back/);
  assert.match(CHECK_SCRIPT, /staying silent/);
  assert.equal(hearLine({ key: true, open: false }), 'To hear the coach, tick Open mic, start a ride (no sensors needed) and ask “can you hear me”.');
  assert.match(hearLine({ key: false, open: false }), /save your Claude key, start/);
  assert.match(hearLine({ key: true, open: true }), /^To hear the coach, start a ride/);
});

// ---- on from the start (Eric, Dec 21: "just have the mic hot out of the gate with a ride") ----

test('the mic comes on with a ride once a key is saved, stays off once turned off, and never without a key', () => {
  assert.equal(micWanted({ key: 'k', kept: null }), true);
  assert.equal(micWanted({ key: 'k', kept: 'on' }), true, 'ticked in the first version');
  assert.equal(micWanted({ key: 'k', kept: 'off' }), false);
  assert.equal(micWanted({ key: null, kept: null }), false); assert.equal(micWanted({ key: '', kept: 'on' }), false);
});
