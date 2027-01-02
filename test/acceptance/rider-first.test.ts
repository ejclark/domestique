/**
 * The rider comes first (ADR 0036). On Eric's first real ride (Dec 21) the coach dropped 18 of the 34 lines it heard,
 * most because they overlapped its own voice; it cut in with a cue while he was talking, and asked him to repeat
 * feedback it had already heard. He stopped after six minutes. The rider's questions: "does it hear all of it?",
 * "does it stop when I start?" and "where does my feedback go?" The ride below has that ride's timing and shape; the
 * words are made up, because the repo is public.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CLASS_MS, POLITE_MS } from '../../src/talk-session.ts';
import { TalkLog, reportText, tally, KEEP_SESSIONS, KEEP_LINES } from '../../src/talk-log.ts';
import { unsent, wordsOf } from '../../src/words-out.ts';
import { EchoGuard } from '../../src/talk.ts';
import { SYSTEM, OPEN_MIC } from '../../src/talk-claude.ts';
import { freshLine } from '../../src/talk-ui.ts';
import { createSpeaker, AFTER_CANCEL_MS } from '../../src/voice.ts';
import { store, facts, wired } from '../fixtures/wired.mts';
import { madeUp } from '../../tools/types/made-up.mts';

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
  for (const [word, cut] of [['wait', true], ['hold on', true], ['yeah', false]] as const) {
    const r = wired(); r.director.answer(LONG); await r.wait(1000); await r.talks(word); assert.equal(Boolean(r.spoken[0].cut), cut, word);
  }
});

test('near max heart rate nothing the rider says stops or holds back the coach', async () => {
  const r = wired(); r.s.hot = { kind: 'ease', hr: 186, over: false }; r.director.say('Heart rate near your max. Ease off.', 'nudge'); await r.wait(300);
  await r.talks('but I really want to keep going a bit longer here'); assert.ok(!r.spoken[0].cut);
  assert.equal(r.talk.riderTalking(), false);
  await r.wait(16000); assert.equal(r.director.say('Ease under 130 watts.', 'nudge'), true);
});

test('feeling unwell is answered at once, over the rider', async () => {
  const r = wired(); await r.talks('the screen is too dim'); await r.wait(1000); await r.talks('I feel dizzy'); await r.wait(900);
  assert.match(r.said().at(-1), /Stop pedaling/);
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
  assert.equal(freshLine({ text: 'Go in 10 seconds.', kind: 'step', ageMs: 2000 }, madeUp(f)), 'Go in 10 seconds.');
  assert.match(freshLine({ text: 'Go in 10 seconds.', kind: 'step', ageMs: 9000 }, madeUp(f)), /^Interval 1: 90 to 130 watts\. You are at 96/);
  assert.equal(freshLine({ text: 'Keep going or rest?', kind: 'choice', ageMs: 9000 }, madeUp(f)), 'Keep going or rest?');
  assert.equal(freshLine({ text: 'Lap 2.', kind: 'step', ageMs: 9000 }, facts()), 'Lap 2.'); assert.equal(freshLine({ text: 'Lap 2.', kind: 'step', ageMs: 40000 }, null), null);
});

test('a class that never pauses holds cues back for a while, not all ride', async () => {
  const r = wired(); for (let i = 0; i < CLASS_MS / 2000 + 2; i++) (r.talk.words('everybody up now') as undefined) || await r.wait(1900);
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

// ---- what he says is kept ----

test('no word to say first: a remark is in the record that goes to his account, whether or not the coach took it for its own, and nothing answers it', async () => {
  const r = wired({ reply: () => 'NOTED' });
  const parts = ['the list of rides loads slowly when I open it', 'feedback the colours on the map are hard to tell apart', 'I wish you would show the next hill on the screen'];
  for (const p of parts) { await r.talks(p); await r.wait(4000); }
  assert.deepEqual(unsent(r.log.all()[0]).map(wordsOf), parts); assert.deepEqual(r.said(), []);
});

test('the microphone goes off in the middle of a line: the words are there to keep, once, and nobody answers them', async () => {
  const r = wired(); await r.talks('the lights in this room are', { finish: false });
  assert.equal(r.mic.letGo(), 'the lights in this room are'); assert.equal(r.mic.letGo(), ''); await r.wait(5000); assert.equal(r.asked.length, 0);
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
  class U {
  declare text: any; constructor(x) { this.text = x; } }
  const sp = createSpeaker({ synth: { speak: (u) => { said.push(u); u.onstart(); }, cancel: () => { cancels += 1; } }, Utterance: U, now: () => t, setTimer: (fn, ms) => timers.push([t + ms, fn]), clearTimer: () => {}, onGone: () => {} });
  sp.hush(); assert.equal(cancels, 0, 'nothing playing, nothing to stop');
  sp.say('a long line', 1); sp.say('waits', 2); sp.hush(); said[0].onerror({ error: 'interrupted' }); assert.ok(cancels >= 1);
  sp.say('Got it.', 1); const n = said.length; t = AFTER_CANCEL_MS; timers.filter(([at]) => at <= t).forEach(([, fn]) => fn());
  assert.equal(said.at(-1).text, 'Got it.'); assert.ok(said.length === n + 1, 'after the gap Chrome needs');
});

// ---- the ride itself ----

test("the first real ride again, same timing and shape: nothing the rider says is lost, and the coach never talks over them", async () => {
  const r = wired({ ms: 1100, reply: () => 'Nice.' });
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
  const kept = unsent(r.log.all()[0]).map(wordsOf).join(' | ');
  const lost = mine.filter((m) => m.split(' ').length > 2 && !kept.includes(m)); assert.deepEqual(lost, []);
  const over = r.spoken.filter((x) => spans.some(([a, b]) => x.from > a && x.from < b)).map((x) => x.text); assert.deepEqual(over, []);
  assert.ok(!r.said().some((x) => /bits of words/.test(x)));
  assert.ok(r.lines('spoke').length > 3);
});
