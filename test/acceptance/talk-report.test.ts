/**
 * The report for the chat (ADR 0036). Eric, Dec 21: "I'm not sure how that pipes back to you ... we need an event to
 * kind of pick that up and process that", to "drive that learning loop". The rider's question: "can I send you what
 * just happened, and do I know what's in it?" The builder's: "what was heard, what was done with it, and why?"
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { TalkLog, reportText, tally, LOG_KEY, KEEP_SESSIONS, KEEP_LINES } from '../../src/talk-log.ts';
import { memoryStorage } from '../../src/strength/store.ts';
import { HOLDS } from '../../src/talk-report-ui.ts';
import { Talk, ANSWER_WAIT_MS, OPEN_GAP_MS } from '../../src/talk-session.ts';
import { OWED_MS } from '../../src/talk-reply.ts';
import { talkFacts } from '../../src/talk.ts';
import { askClaude } from '../../src/talk-claude.ts';
import { Reserve } from '../../src/zones.ts';

const KEY = 'sk-ant-user-made_up-NOT-REAL';
const store = (full = false) => {
  const m = new Map();
  return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { if (full) throw new Error('full'); m.set(k, v); }, removeItem: (k) => m.delete(k) };
};
const env = { build: 'abc1234', now: 0, userAgent: 'Pixel 6', speechIn: true, openMic: true, key: KEY };
const about = { build: 'abc1234', openMic: true };
const facts = (hot = null) => talkFacts({ live: { watts: 182, hr: 151, rpm: 88 }, ftp: 200, maxHr: 190, reserve: new Reserve(200), snap: { elapsedMs: 7e5, avgWatts: 170 }, coach: { mode: 'power', low: 155, high: 180, hot }, plan: null });

/** A ride with the log wired as the page wires it. */
function ride({ reply = { text: 'Hold it there.', usage: { input_tokens: 500, output_tokens: 90 } }, hot = null, key = KEY, answers = () => true }: { reply?: any; hot?: any; key?: any; answers?: (...a: any[]) => any } = {}) {
  let t = 1000; let timers = [];
  const storage = store();
  const log = new TalkLog({ storage, now: () => t });
  const talk = new Talk({
    director: { say: () => true, answer: answers }, facts: () => facts(hot), getKey: () => key, now: () => t,
    ask: async () => { t += 1400; return reply; }, trace: (type, d) => log.add(type, d),
    setTimer: (fn, ms) => timers.push([t + ms, fn]), clearTimer: () => { timers = []; },
  });
  log.begin('ride', about); talk.start();
  const wind = (ms) => { const end = t + ms; while (timers.length && timers[0][0] <= end) { const [at, fn] = timers.shift(); t = at; fn(); } t = end; };
  return { talk, log, storage, wind, lines: () => log.sessions.at(-1)?.lines.map(([ms, type, d]) => ({ ms, type, ...d })) ?? [] };
}

test('a question to Claude is there from heard to spoken, with the time it took, tokens and ride numbers', async () => {
  const r = ride(); await r.talk.heard('should I ease off a bit', 0.914);
  assert.deepEqual(r.lines().map((l) => l.type), ['heard', 'ask', 'reply', 'spoke']);
  const [heard, ask, reply, spoke] = r.lines();
  assert.deepEqual([heard.text, heard.confidence, heard.act, heard.by], ['should I ease off a bit', 0.91, 'claude', 'mic']);
  assert.match(ask.ride, /power 182 W/);
  assert.deepEqual([reply.ms, reply.text, reply.tokensIn, reply.tokensOut], [1400, 'Hold it there.', 500, 90]);
  assert.equal(spoke.text, 'Hold it there.');
});

test('a line that was dropped says why, the hidden reasons too', async () => {
  const quiet = ride({ reply: { text: 'SKIP' } });
  await quiet.talk.heard('push it people let us go', 0.9);
  await quiet.talk.heard('should we go and get lunch', 0.9);
  await quiet.talk.heard('what do we do about dinner', 0.9);
  assert.deepEqual(quiet.lines().filter((l) => l.type === 'heard').map((l) => l.why), ["ignored: didn't sound meant for the coach", 'asked Claude', "ignored: too soon after a line that wasn't for the coach"]);
  assert.equal(quiet.lines().find((l) => l.type === 'reply').text, 'SKIP');
  quiet.wind(OPEN_GAP_MS); await quiet.talk.heard('what do we do about dinner', 0.9);
  assert.equal(quiet.lines().filter((l) => l.type === 'ask').length, 2);
  const hot = ride({ hot: { kind: 'ease', hr: 186, over: false } }); await hot.talk.heard('should I keep going like this', 0.9);
  assert.match(hot.lines()[0].why, /near max heart rate/);
  const none = ride({ key: null }); await none.talk.heard('should I keep going like this', 0.9);
  assert.match(none.lines()[0].why, /no key/);
});

test('each question is heard once, and says whether it was spoken, tapped or picked up by the open mic', async () => {
  const r = ride();
  await r.talk.heard("how's my power", 0.9); await r.talk.said("how's my power", 'tap'); await r.talk.said('did I start too hard');
  assert.deepEqual(r.lines().filter((l) => l.type === 'heard').map((l) => l.by), ['mic', 'tap', 'button']);
});

test('an answer that never got said is there, with why', async () => {
  const r = ride({ answers: () => false }); await r.talk.said("how's my power");
  r.wind(ANSWER_WAIT_MS + 1000);
  assert.notEqual(r.lines().at(-1).type, 'unspoken', 'behind the coach\'s own line it waits longer');
  r.wind(OWED_MS - ANSWER_WAIT_MS);
  assert.match(r.lines().findLast((l) => l.type === 'unspoken').why, /speaking for too long/);
  await r.talk.said("how's my power"); await r.talk.said('what zone am I in');
  assert.equal(r.lines().at(-1).why, 'a newer answer');
  r.talk.stop();
  assert.equal(r.lines().at(-1).why, 'the ride ended');
});

test("trouble with Claude keeps the server's status", async () => {
  const bad = await askClaude(KEY, {}, { fetchImpl: async () => ({ ok: false, status: 529, json: async () => ({}) }) });
  assert.deepEqual(bad, { error: 'busy', status: 529 });
  const r = ride({ reply: bad }); await r.talk.said('did I start too hard');
  assert.equal(r.lines().find((l) => l.type === 'reply').status, 529);
  assert.equal(tally(r.log.sessions[0]).errors, 1);
});

test('the key is never in the phone log or the report, even if it was read out or came back in a reply', async () => {
  const odd = 'a key with no known shape';
  const r = ride({ reply: { text: `Your key is ${KEY}` } }); await r.talk.said('did I start too hard');
  r.log.add('heard', { text: `it is ${odd}` });
  assert.ok(!reportText(r.log.sessions, env).includes('NOT-REAL'));
  assert.ok(!reportText(r.log.sessions, { ...env, key: odd }).includes(odd));
  const plain = ride(); await plain.talk.said('did I start too hard');
  assert.ok(!plain.storage.m.get(LOG_KEY).includes('sk-ant'));
});

test('the report parses: a head, a line for each session, a line for each event', async () => {
  const r = ride(); await r.talk.heard('should I ease off a bit', 0.9); r.log.end({ micStarts: 7 });
  const text = reportText(r.log.sessions, env);
  const [head, body] = text.split('\n\n');
  assert.match(head, /^domestique-talk-report v1\nbuild: abc1234\nmade: 1970/);
  assert.match(head, /phone: Pixel 6\nspeech recognition: yes\nopen mic: on\nkey saved: yes/);
  const [title, ...events] = body.split('\n');
  assert.match(title, /^## 1 ride at .* build abc1234 open-mic on: heard 1, ignored 0, asked Claude 1, spoke 1, errors 0$/);
  for (const e of events) assert.doesNotThrow(() => JSON.parse(e.match(/^\d+\.\d [a-z]+ (\{.*\})$/)[1]), e);
  assert.deepEqual(JSON.parse(events.at(-1).split(' end ')[1]), { micStarts: 7 });
});

test('it outlives a reload, keeps only the last few, and Delete report leaves nothing', () => {
  const storage = store(); const log = new TalkLog({ storage });
  for (let i = 0; i < KEEP_SESSIONS + 2; i++) { log.begin('check', about); log.add('heard', { text: `line ${i}`, act: 'ignore' }); log.end(); }
  const again = new TalkLog({ storage });
  assert.equal(again.sessions.length, KEEP_SESSIONS);
  assert.equal(again.sessions[0].lines[0][2].text, 'line 2');
  again.clear();
  assert.equal(storage.m.has(LOG_KEY), false);
  assert.equal(new TalkLog({ storage }).sessions.length, 0);
});

test('a ride with no talk leaves nothing, and lines after the end belong to no ride', () => {
  const storage = store(); const log = new TalkLog({ storage });
  log.begin('ride', about); log.end({ micStarts: 0 }); log.add('heard', { text: 'late' });
  assert.equal(log.sessions.length, 0);
});

test('a talkative class drops the oldest lines and says how many; full or broken storage breaks nothing', () => {
  const log = new TalkLog({ storage: store() }); log.begin('ride', about);
  for (let i = 0; i < KEEP_LINES + 5; i++) log.add('heard', { text: `line ${i}` });
  assert.equal(log.sessions[0].lines.length, KEEP_LINES);
  assert.match(reportText(log.sessions, env), /first 5 lines dropped/);
  const full = new TalkLog({ storage: store(true) }); full.begin('ride', about); full.add('heard', { text: 'still here' });
  assert.match(reportText(full.sessions, env), /still here/);
  const broken = store(); broken.m.set(LOG_KEY, '{"not":"a list"');
  assert.deepEqual(new TalkLog({ storage: broken }).sessions, []);
});

test('the page says what it holds before the buttons, and nothing but a tap sends it', () => {
  for (const must of [/holds your words/, /other people's/, /ride numbers/, /stays on this phone and leaves only when you tap/, /only when you tap/, /key is never in it/, /saved ride keeps its part until you discard/]) assert.match(HOLDS, must);
  const src = ['talk-log', 'talk-report-ui'].map((f) => readFileSync(new URL(`../../src/${f}.ts`, import.meta.url), 'utf8')).join('');
  assert.doesNotMatch(src, /fetch\(|sendBeacon|XMLHttpRequest|WebSocket/);
  const html = readFileSync(new URL('../../ride.html', import.meta.url), 'utf8');
  for (const id of ['talk-report', 'sum-talk']) assert.match(html, new RegExp(`id="${id}"[^>]*hidden`));
});

test('the counts are right, and empty details are left out of a line', () => {
  const log = new TalkLog({ storage: store() }); log.begin('ride', about);
  log.add('heard', { text: 'a', act: 'ignore', confidence: null, intent: undefined, overCoach: false, why: '', n: 0 });
  log.add('heard', { text: 'b', act: 'claude' }); log.add('ask', {}); log.add('reply', { error: 'slow' }); log.add('button', { error: 'no-speech' });
  log.add('reply', { text: 'fine' }); log.add('spoke', { text: 'fine' }); log.add('mic', { state: 'x', error: 'not counted' });
  assert.deepEqual(log.sessions[0].lines[0][2], { text: 'a', act: 'ignore', n: 0 });
  assert.deepEqual(tally(log.sessions[0]), { heard: 2, ignored: 1, asked: 1, spoken: 1, questions: 0, errors: 2 });
});

test('A ride that took an update is one report, however often it did, with what was said before it', () => {
  const storage = memoryStorage();
  const log = new TalkLog({ storage, now: () => 1000 });
  log.begin('ride', { build: 'aaaaaaa', openMic: true });
  log.add('feedback', { text: 'the clock is too small' });
  log.end({ calls: 1 });
  for (const build of ['bbbbbbb', 'ccccccc', 'ddddddd', 'eeeeeee']) {
    const next = new TalkLog({ storage, now: () => 2000 });
    next.goOn('ride', { build, openMic: true });
    next.end({ calls: 2 });
  }
  const { sessions } = new TalkLog({ storage });
  assert.equal(sessions.length, 1);
  assert.deepEqual(sessions[0].lines.map(([, type]) => type), ['feedback', 'update', 'update', 'update', 'update', 'end']);
  const other = new TalkLog({ storage, now: () => 3000 });
  other.goOn('demo', { build: 'fffffff', openMic: false });
  other.add('heard', { text: 'hi' });
  assert.equal(other.sessions.length, 2, 'a practice ride never goes on in a real one');
  const later = new TalkLog({ storage: memoryStorage(), now: () => 1000 });
  later.begin('ride', { build: 'aaaaaaa' }); later.add('heard', { text: 'the ride before' }); later.end();
  later.now = () => 9000;
  later.goOn('ride', { build: 'bbbbbbb' }, 8000); later.add('heard', { text: 'this one' });
  assert.deepEqual(later.sessions.map((s) => s.lines.length), [2, 1], 'nor an update in the first silent seconds in the ride before it');
});

test('A ride picked up after the page closed, or after a stop, is one report, with a mic check in between or not', () => {
  const storage = memoryStorage();
  let now = 1000;
  const page = () => new TalkLog({ storage, now: () => now }); // each is the page loaded again
  const check = (text) => { const log = page(); log.begin('check', { build: 'aaaaaaa' }); log.add('heard', { text }); log.end(); };
  const first = page();
  first.goOn('ride', { build: 'aaaaaaa' }, 1000, 'resumed'); first.add('feedback', { text: 'the clock is too small' }); // no end: the phone closed the page
  now = 60000; check('one two');
  now = 90000;
  const back = page();
  back.goOn('ride', { build: 'bbbbbbb' }, 1000, 'resumed'); back.add('heard', { text: 'lap' }); back.end({ calls: 1 });
  back.goOn('ride', { build: 'bbbbbbb' }, 1000, 'resumed'); back.end({ calls: 2 }); // stopped and resumed, same page
  const rides = page().of(1000, 90000);
  assert.equal(rides.length, 1);
  assert.deepEqual(rides[0].lines.map(([ms, type]) => [ms, type]), [[0, 'feedback'], [89000, 'resumed'], [89000, 'heard'], [89000, 'resumed'], [89000, 'end']]);
  assert.equal(page().sessions.at(-1).kind, 'ride', 'and it is the newest, so later checks push the older check out first');
  now = 100000;
  const next = page();
  next.goOn('ride', { build: 'bbbbbbb' }, 100000, 'resumed'); next.add('heard', { text: 'another day' });
  assert.deepEqual(next.sessions.filter((s) => s.kind === 'ride').map((s) => s.lines.length), [5, 1], 'a new ride never goes on in the last one');
  assert.equal(next.sessions.at(-1).lines[0][1], 'heard', 'and does not say it was resumed');
});
