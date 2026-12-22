/**
 * The rider comes first (ADR 0036). On Eric's first real ride (Dec 21) the coach dropped 18 of the 34 lines it heard,
 * most because they overlapped its own voice; it cut in with a cue while he was talking, and asked him to repeat
 * feedback it had already heard. He stopped after six minutes. The rider's questions: "does it hear all of it?",
 * "does it stop when I start?" and "where does my feedback go?" The ride below has that ride's timing and shape; the
 * words are made up, because the repo is public.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Talk, CLASS_MS, POLITE_MS } from '../../src/talk-session.js';
import { Listener } from '../../src/talk-listen.js';
import { TalkLog, reportText, tally, KEEP_SESSIONS, KEEP_LINES } from '../../src/talk-log.js';
import { opensNote, asksNoted, endsNote, addsMore, GOT_IT, NO_NOTE, NOTE_QUIET_MS, NOTE_FIRST_MS, NOTE_MAX_MS } from '../../src/talk-notes.js';
import { talkFacts, EchoGuard } from '../../src/talk.js';
import { SYSTEM, OPEN_MIC } from '../../src/talk-claude.js';
import { coachVoice, freshLine } from '../../src/talk-ui.js';
import { Director, speechMs } from '../../src/director.js';
import { createSpeaker, AFTER_CANCEL_MS } from '../../src/voice.js';
import { Reserve } from '../../src/zones.js';

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v), removeItem: (k) => m.delete(k) }; };
const facts = (hot = null) => talkFacts({ live: { watts: 96, hr: 124, rpm: 61 }, ftp: 174, maxHr: 190, reserve: new Reserve(174), snap: { elapsedMs: 9e4, avgWatts: 90 }, coach: { mode: 'power', low: 90, high: 130, hot }, plan: null });

/**
 * The page's own wiring over a clock: a microphone that hears words as they are said, the phone's voice with real line
 * lengths, the coach's cues, the ride's log, and Claude played by the test.
 */
function wired({ reply = () => 'Nice.', ms = 1000, echo = false } = {}) {
  let t = 0; let id = 0; let q = []; let rec = null;
  const now = () => t;
  const setTimer = (fn, d) => { q.push({ id: ++id, at: t + d, fn }); return id; };
  const clearTimer = (h) => { q = q.filter((x) => x.id !== h); };
  const s = { hot: null, reply }; const spoken = []; const asked = []; const tones = [];
  let line = null; // what the phone is saying: { text, from, to }
  const speaking = () => Boolean(line) && t < line.to;
  const director = new Director({
    now, chime: (k) => tones.push(k), hush: () => { if (speaking()) { line.to = t; spoken.at(-1).to = t; spoken.at(-1).cut = true; } },
    speak: (text) => { if (speaking()) spoken.at(-1).to = t; line = { text, from: t, to: t + speechMs(text) * 0.8 }; spoken.push({ text, from: t, to: line.to }); talk.echo.said(text, { cue: true }); },
  });
  const log = new TalkLog({ storage: store(), now });
  const talk = new Talk({
    director, facts: () => facts(s.hot), getKey: () => 'k', now, setTimer, clearTimer, busy: speaking, playing: speaking, trace: (type, d) => log.add(type, d),
    ask: (k, r) => new Promise((done) => { asked.push(r); const text = s.reply(r); setTimer(() => done({ text, usage: {} }), ms); }),
  });
  director.yielding = () => talk.riderTalking();
  class R { constructor() { rec = this; } start() { this.onstart?.(); } abort() { this.onend?.(); } }
  const mic = new Listener({ Recognition: R, now, setTimer, clearTimer, coachTalking: coachVoice({ director, speaking, now }), onWords: (w) => talk.words(w), onHeard: (...a) => talk.heard(...a), onState: () => {} });
  const flush = () => new Promise((r) => setImmediate(r));
  const step = async () => {
    t += 100;
    for (const x of q.filter((y) => y.at <= t).sort((a, b) => a.at - b.at)) { q = q.filter((y) => y !== x); x.fn(); }
    await flush();
    mic.coachTalking();
    if (!speaking()) director.release((h) => freshLine(h, facts(s.hot)));
  };
  const hears = (text, isFinal) => rec.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence: 0.95 }], { isFinal })] });
  const wait = async (d) => { for (const end = t + d; t < end;) await step(); };
  /** Someone says this, a word every 350 ms; the phone marks it finished at the end. */
  const talks = async (text, { finish = true } = {}) => {
    const words = text.split(' ');
    for (let i = 1; i <= words.length; i++) { hears(words.slice(0, i).join(' '), false); await wait(350); }
    if (finish) hears(text, true);
  };
  log.begin('ride', { build: 'x', openMic: true }); talk.start(); mic.start();
  return { talk, mic, director, log, spoken, asked, tones, s, wait, talks, now, end: () => rec.onend?.(), lines: (type) => log.sessions.at(-1)?.lines.filter((l) => l[1] === type).map((l) => l[2]) ?? [], said: () => spoken.map((x) => x.text) };
}
const LONG = 'That is a lovely start, so ease into the warm-up and let your heart rate come to you slowly over the next few minutes.';
const ignored = (r) => r.lines('heard').filter((h) => h.act === 'ignore');

// ---- your voice wins ----

test('the coach stops within a second or so of the rider starting, and the whole line gets through', async () => {
  const r = wired(); r.director.answer(LONG); await r.wait(1500);
  await r.talks('should I be spinning faster than this or is slow fine for now'); await r.wait(2500);
  assert.ok(r.spoken[0].cut && r.spoken[0].to < 1500 + 1500, `stopped at ${r.spoken[0].to}`);
  assert.equal(ignored(r).length, 0); assert.match(r.asked[0].messages.at(-1).content, /should I be spinning faster than this or is slow fine for now/);
  assert.equal(r.said().at(-1), 'Nice.');
});

test("the coach's own voice in the microphone, garbled too, neither stops it nor counts as the rider", async () => {
  const r = wired(); r.director.answer(LONG); await r.wait(300);
  await r.talks('that is a lovely start so he is into the warm-up and let your part rate come to you'); await r.wait(8000);
  assert.ok(!r.spoken[0].cut); assert.equal(r.asked.length, 0); assert.match(ignored(r)[0].why, /own voice/);
  let t = 0; const g = new EchoGuard({ now: () => t }); g.said(LONG); t = 2000;
  assert.ok(g.isOwn('ease into the warm-up')); assert.ok(!g.isOwn('I want to tell you what went wrong with the start of this')); assert.equal(g.share(''), 0);
});

test("a word stops it only when it's a word for stopping", async () => {
  for (const [word, cut] of [['wait', true], ['hold on', true], ['yeah', false]]) {
    const r = wired(); r.director.answer(LONG); await r.wait(1000); await r.talks(word); assert.equal(Boolean(r.spoken[0].cut), cut, word);
  }
});

test('near max heart rate nothing the rider says stops or holds back the coach', async () => {
  const r = wired(); r.s.hot = { kind: 'ease', hr: 186, over: false }; r.director.say('Heart rate near your max. Ease off.', 'nudge'); await r.wait(300);
  await r.talks('but I really want to keep going a bit longer here'); assert.ok(!r.spoken[0].cut);
  r.talk.openNote('feedback the button is small'); assert.equal(r.talk.riderTalking(), false);
  await r.wait(16000); assert.equal(r.director.say('Ease under 130 watts.', 'nudge'), true, 'a note does not hold it either');
});

test('feeling unwell is answered at once, over the rider and in the middle of a note', async () => {
  const r = wired(); await r.talks('feedback the screen is too dim'); await r.wait(1000); await r.talks('I feel dizzy'); await r.wait(900);
  assert.match(r.said().at(-1), /Stop pedaling/); assert.match(r.lines('feedback')[0].text, /too dim/);
});

test('words cut off when the phone ends a session, or never marked finished, still count', async () => {
  const r = wired(); await r.wait(500); await r.talks('should I ease off before the next hill', { finish: false }); r.end(); await r.wait(3000);
  assert.match(r.asked[0].messages.at(-1).content, /ease off before the next hill/);
});

test('a class that talks over every line: after two wrong stops the coach finishes its lines, and says again what was cut', async () => {
  const r = wired({ reply: () => 'SKIP' });
  for (let i = 0; i < 4; i++) { r.director.answer(`${LONG} ${i}`); await r.wait(500); await r.talks('come on riders everybody up to the top'); await r.wait(20000); }
  const cuts = r.spoken.filter((x) => x.cut).length;
  assert.equal(cuts, 2); assert.ok(r.said().filter((x) => x.endsWith('0')).length === 2, 'the cut line came back');
  r.s.reply = () => 'Sure.'; await r.talks('coach should I keep this up for longer'); await r.wait(5000);
  r.director.answer(LONG); await r.wait(500); await r.talks('actually can you tell me more about the pace'); assert.ok(r.spoken.at(-1).cut, 'and the rider can stop it again');
});

// ---- cues wait ----

test('a correction does not cut in on the rider; a step waits until they have finished', async () => {
  const r = wired(); await r.wait(20000); const talking = r.talks('I was thinking about how the last ride went and what I would change about it next time around'); await r.wait(2000);
  assert.equal(r.director.say('Even out your pedal stroke.', 'nudge'), false); assert.equal(r.director.say('Interval 1. 150 to 170 watts.', 'step'), true);
  assert.equal(r.spoken.length, 0); await talking; await r.wait(3500); assert.match(r.said()[0], /^Interval 1/);
});

test('a step that waited a long time is said as it stands now; a choice as it was', () => {
  const f = { ...facts(), step: { name: 'Interval 1' } };
  assert.equal(freshLine({ text: 'Go in 10 seconds.', kind: 'step', ageMs: 2000 }, f), 'Go in 10 seconds.');
  assert.match(freshLine({ text: 'Go in 10 seconds.', kind: 'step', ageMs: 9000 }, f), /^Interval 1: 90 to 130 watts\. You are at 96/);
  assert.equal(freshLine({ text: 'Keep going or rest?', kind: 'choice', ageMs: 9000 }, f), 'Keep going or rest?');
  assert.equal(freshLine({ text: 'Lap 2.', kind: 'step', ageMs: 9000 }, facts()), 'Lap 2.'); assert.equal(freshLine({ text: 'Lap 2.', kind: 'step', ageMs: 40000 }, null), null);
});

test('a class that never pauses holds cues back for a while, not all ride', async () => {
  const r = wired(); for (let i = 0; i < CLASS_MS / 2000 + 2; i++) r.talk.words('everybody up now') || await r.wait(1900);
  r.talk.words('everybody up now'); assert.equal(r.talk.riderTalking(), false);
});

test('an answer waits a moment for the rider to stop, then is said', async () => {
  const r = wired(); r.talk.words('one two three'); r.talk.say(() => 'Zone 2.'); assert.equal(r.spoken.length, 0);
  await r.wait(2500); assert.deepEqual(r.said(), ['Zone 2.']); assert.ok(r.now() < POLITE_MS);
});

test("the coach's questions wait for real quiet, and whole lines getting through mean the hearing is fine", async () => {
  const r = wired(); r.talk.starter.opened = true;
  for (let i = 0; i < 3; i++) { await r.talks('so'); await r.wait(1500); await r.talks('right then'); await r.wait(1500); await r.talks('that part was about the way the lights look in here'); await r.wait(3000); }
  assert.ok(r.talk.starter.scraps.length < 3);
});

// ---- feedback ----

test('"feedback" is a note for the builders; asking the coach for its view is not', () => {
  for (const q of ['feedback', 'I have some feedback', 'this is great feedback for later so far', 'log this for the diagnostics', 'can you file an issue about the lights', 'write this down', 'I want to give you feedback', 'that is a feature request']) assert.ok(opensNote(q), q);
  for (const q of ['give me some feedback', 'any feedback on my pacing', 'do you have feedback for me', 'did you get my feedback', 'my legs feel heavy', 'what is my power']) assert.ok(!opensNote(q), q);
  for (const q of ['did you get my feedback', 'are you taking notes', 'did you write down that note']) assert.ok(asksNoted(q), q);
  assert.ok(!asksNoted('did you hear the news')); assert.ok(endsNote("okay that's it")); assert.ok(endsNote("I'm done")); assert.ok(!endsNote("that's it for the lights but the sound"));
  assert.ok(addsMore('also the lights')); assert.ok(addsMore('the other thing is that it was far too loud')); assert.ok(!addsMore('should I go faster now or wait for the hill')); assert.ok(!addsMore('my legs are getting pretty tired after that one'));
});

test('a long note with pauses and cues around it: silence from the coach, every word kept, then "Got it"', async () => {
  const r = wired(); await r.wait(20000); r.director.answer(LONG); await r.wait(1000);
  await r.talks('okay feedback'); await r.wait(3000); const from = r.now();
  const parts = ['the first thing is the list of rides loads slowly when I open it', 'and then the colours on the map are hard to tell apart at night', 'what would be good is a bigger number for the distance'];
  for (const p of parts) { await r.talks(p); r.director.say('Pick it up a little.', 'nudge'); await r.wait(3500); }
  assert.equal(r.spoken.filter((x) => x.from >= from).length, 0, 'not a word over the note');
  await r.wait(NOTE_QUIET_MS); assert.equal(r.said().at(-1), GOT_IT); assert.equal(r.asked.length, 0, 'and no call to Claude');
  const [n] = r.lines('feedback'); for (const p of parts) assert.ok(n.text.includes(p), p);
  assert.match(n.ride, /power 96 W.*heart rate 124/); assert.equal(n.n, 1); assert.ok(r.tones.includes('tick'), 'a tick says it is writing');
});

test('nothing after "feedback" is said as nothing, never as kept', async () => {
  const r = wired(); await r.talks('feedback'); await r.wait(NOTE_QUIET_MS + 1000); assert.equal(r.said().length, 0, 'time to think first');
  await r.wait(NOTE_FIRST_MS); assert.equal(r.said().at(-1), NO_NOTE); assert.equal(r.lines('feedback').length, 0);
});

test('"that\'s it" ends a note at once; more in the same breath joins; "did you get it" is answered with its first words', async () => {
  const r = wired(); await r.talks("feedback the map is hard to read that's it"); await r.wait(3000); assert.equal(r.said().at(-1), GOT_IT);
  await r.talks('oh and the font is small'); await r.wait(NOTE_QUIET_MS + 2000); assert.equal(r.lines('feedback').length, 2); assert.equal(r.said().filter((x) => x === GOT_IT).length, 1, 'a tick, not another line');
  await r.talks('did you get my feedback'); await r.wait(2500); assert.match(r.said().at(-1), /^Yes, it's in your report\. It starts: oh and the font is small/);
  assert.equal(r.asked.length, 0);
});

test('feedback with no such word: Claude knows it when it hears it, and it is written down, not answered', async () => {
  const r = wired({ reply: () => 'FEEDBACK' }); await r.talks('I wish you would show the next hill on the screen'); await r.wait(NOTE_QUIET_MS + 4000);
  assert.match(r.lines('feedback')[0].text, /next hill/); assert.deepEqual(r.said(), [GOT_IT]); assert.match(OPEN_MIC, /exactly FEEDBACK/);
});

test('what was passed over just before a note is kept with it, and "did you get it" saves it even with no note', async () => {
  const r = wired(); await r.talks('the lights in this room are a funny colour'); await r.wait(3000); await r.talks('log that as feedback'); await r.wait(NOTE_QUIET_MS + 2000);
  assert.match(r.lines('feedback')[0].before, /funny colour/);
  const s = wired(); await s.talks('the lights in this room are a funny colour'); await s.wait(3000); await s.talks('did you get that feedback'); await s.wait(3000);
  assert.match(s.lines('feedback')[0].before, /funny colour/); assert.equal(s.said().at(-1), GOT_IT);
});

test('a reply still on its way does not land on a note, and the ride ending keeps the note', async () => {
  const r = wired({ ms: 3000 }); await r.talks('should I go a bit faster now'); await r.wait(800); await r.talks('feedback the start was confusing'); await r.wait(3000);
  assert.equal(r.spoken.length, 0); r.talk.stop(); assert.match(r.lines('feedback')[0].text, /start was confusing/); assert.equal(r.talk.notes, null);
});

test('a class cannot hold a note open for ever', async () => {
  const r = wired(); r.talk.openNote('feedback the lights'); for (let i = 0; i < NOTE_MAX_MS / 1000 + 5; i++) { r.talk.words('and up and down'); await r.wait(1000); }
  assert.equal(r.talk.notes, null); assert.equal(r.lines('feedback').length, 1);
});

test('the report counts notes, and neither a talkative class nor later rides push one out', () => {
  const log = new TalkLog({ storage: store() }); log.begin('ride', { build: 'x', openMic: true }); log.add('feedback', { n: 1, text: 'bigger map' });
  for (let i = 0; i < KEEP_LINES + 20; i++) log.add('heard', { text: 'x', act: 'ignore' }); log.end({});
  for (let i = 0; i < KEEP_SESSIONS + 1; i++) { log.begin('check', { build: 'x', openMic: true }); log.add('heard', { text: 'y', act: 'ignore' }); log.end({}); }
  assert.equal(log.sessions.length, KEEP_SESSIONS + 1); assert.equal(tally(log.sessions[0]).notes, 1);
  const text = reportText(log.sessions, { build: 'x', now: 0 }); assert.match(text, /^feedback: 1 /m); assert.match(text, /feedback \{"n":1,"text":"bigger map"\}/);
});

// ---- what it says ----

test('short replies, no promises it cannot keep, and it never tells the rider how to talk', () => {
  for (const must of [/two to four words/, /Don't repeat back/, /never promise/, /Never tell them how to talk/]) assert.match(SYSTEM, must);
});

test('lines nobody answered go along with the next question, once', async () => {
  const r = wired(); await r.talks('the lights in this room are a funny colour'); await r.wait(3000); assert.equal(r.asked.length, 0);
  await r.talks('should I ease off a little now'); await r.wait(4000); assert.match(r.asked[0].messages.at(-1).content, /not answered[^\n]*funny colour/);
  await r.talks('should I speed up a little now'); await r.wait(4000);
  assert.doesNotMatch(r.asked[1].messages.at(-1).content, /funny colour/); assert.match(r.asked[1].messages.at(-3).content, /funny colour/, 'but it is remembered');
});

// ---- the voice itself ----

test('hush: the phone stops, what was queued is dropped, and the next line still plays', () => {
  let t = 0; const timers = []; const said = []; let cancels = 0;
  class U { constructor(x) { this.text = x; } }
  const sp = createSpeaker({ synth: { speak: (u) => { said.push(u); u.onstart(); }, cancel: () => { cancels += 1; } }, Utterance: U, now: () => t, setTimer: (fn, ms) => timers.push([t + ms, fn]), clearTimer: () => {}, onGone: () => {} });
  sp.hush(); assert.equal(cancels, 0, 'nothing playing, nothing to stop');
  sp.say('a long line', 1); sp.say('waits', 2); sp.hush(); said[0].onerror({ error: 'interrupted' }); assert.ok(cancels >= 1);
  sp.say('Got it.', 1); const n = said.length; t = AFTER_CANCEL_MS; timers.filter(([at]) => at <= t).forEach(([, fn]) => fn());
  assert.equal(said.at(-1).text, 'Got it.'); assert.ok(said.length === n + 1, 'after the gap Chrome needs');
});

// ---- the ride itself ----

test("the first real ride again, same timing and shape: nothing the rider says is lost, and the coach never talks over them", async () => {
  const note = /slow|cut in|write|notes|again/i;
  const r = wired({ ms: 1100, reply: (q) => (note.test(q.messages.at(-1).content.split('Heard: ').at(-1)) ? 'FEEDBACK' : 'Nice.') });
  const at = async (sec, text) => { if (sec * 1000 > r.now()) await r.wait(sec * 1000 - r.now()); await r.talks(text); };
  const mine = [];
  const spans = [];
  const says = async (sec, text) => { mine.push(text); const t0 = Math.max(sec * 1000, r.now()); await at(sec, text); spans.push([t0 + 400, r.now()]); };
  await says(10, 'testing the mic can you hear me'); await says(25, 'good so say one thing back to me so I know it works');
  await says(40, 'wonderful'); r.director.answer('Quick question to get us going. How do your legs feel today, fresh or heavy?');
  await says(57, 'pretty fresh'); await says(76, 'a few things so far this is good feedback to have early on');
  await says(94, 'mostly'); r.director.say('Even out your stroke, left and right.', 'nudge'); await says(96, 'the lake');
  await says(99, 'the way it answered me could be cut down to something much more to the point'); await says(106, 'also');
  await says(114, 'while I was speaking a tip came in about my stroke and it cut in on me'); await says(125, 'not sure I like that one');
  await says(142, 'that belongs in the background and quieter now that there is music on'); await says(153, 'I want this logged so it can be built later as a request');
  await says(184, 'the replies are a bit slow I wanted you to'); await says(189, 'tell me so'); await says(197, 'you should be able to take what I say and file an issue');
  await says(212, 'if you still hear me I stopped pedaling to say this because the point is that it gets written down so when the ride is over the notes turn into work');
  await says(270, 'I need to be able to get a whole idea out'); await says(318, 'this is still new to me'); await says(327, 'I keep having to say it again');
  await r.wait(15000); r.talk.stop();
  const kept = [...r.lines('feedback').flatMap((n) => [n.text, n.before ?? '']), ...r.asked.flatMap((q) => q.messages.filter((m) => m.role === 'user').map((m) => m.content)), ...r.lines('heard').filter((h) => h.act === 'answer').map((h) => h.text)].join(' | ');
  const lost = mine.filter((m) => m.split(' ').length > 2 && !kept.includes(m)); assert.deepEqual(lost, []);
  assert.ok(r.lines('feedback').length >= 3, `${r.lines('feedback').length} notes`);
  const over = r.spoken.filter((x) => spans.some(([a, b]) => x.from > a && x.from < b)).map((x) => x.text); assert.deepEqual(over, []);
  assert.ok(!r.said().some((x) => /bits of words/.test(x)));
  const said = r.lines('spoke').length; assert.ok(said > 3 && r.said().filter((x) => x === GOT_IT).length <= 4, 'and it is not chatty about it');
});
