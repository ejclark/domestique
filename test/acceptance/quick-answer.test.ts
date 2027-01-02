/**
 * How soon the coach answers (ADR 0036). The rider's question: "I asked, so why is it still quiet?" The times are over a
 * pretend phone and a pretend Claude (tools/rehearse/lag.mts); the words are made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { sweep, overPauses } from '../../tools/rehearse/lag.mts';
import { Listener, SETTLE_MS, SURE_MS } from '../../src/talk-listen.ts';
import { waits, reportText } from '../../src/talk-log.ts';
import { ANSWER_GAP_MS, TALK_GAP_MS, OTHERS_MS } from '../../src/talk-session.ts';
import { CHECKS } from '../../src/ride-checks.ts';
import { wired } from '../fixtures/wired.mts';

/** A microphone driven by hand, over a clock. */
function ear() {
  let t = 0; let q = []; let id = 0; const made = []; const heard = []; let same = 0;
  class R { declare onresult: (e?: object) => void; constructor() { made.push(this); } start() {} abort() {} say(text, confidence = 0.9, isFinal = true) { this.onresult({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence }], { isFinal })] }); } }
  const l = new Listener({ Recognition: R, now: () => t, setTimer: (fn, ms) => { q.push({ id: ++id, at: t + ms, fn }); return id; }, clearTimer: (h) => { q = q.filter((x) => x.id !== h); }, onHeard: (...a) => heard.push(a), onSame: () => { same += 1; }, onState: () => {} });
  const wind = (ms) => { const end = t + ms; for (let n; (n = q.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0]);) { t = n.at; q = q.filter((x) => x !== n); n.fn(); } t = end; };
  l.start();
  return { l, made, heard, wind, same: () => same };
}

// ---- the whole wait ----

test('from the last word to the answer: soon in a quiet room, bounded beside a class, and never over the rider longer than before', async () => {
  const rows = Object.fromEntries((await sweep()).map((r) => [r.name, r]));
  const at = (name, mid, worst) => { const r = rows[name]; assert.ok(r.mid <= mid && r.worst <= worst, `${name}: ${r.mid}, ${r.worst}`); };
  at('a number the phone knows, quiet room', 1300, 1700); at('a question for Claude, quiet room', 2100, 3100);
  at('stops to think for 1.2 s, then goes on', 2100, 3100); at('the phone sends the line twice', 2100, 3100);
  at('a number, a class talking on', 3600, 4000); at('for Claude, a class talking on', 3800, 4000);
  for (const r of Object.values(rows)) { assert.ok(r.over <= 800, `${r.name}: over them ${r.over}`); assert.ok(r.whole <= 12000, `${r.name}: whole ${r.whole}`); }
  assert.equal(rows['stops to think for 1.2 s, then goes on'].over, 0);
});

test('whatever the pause for thought, the coach is hardly ever over the rider when they go on', async () => {
  assert.ok(await overPauses("how's my power") <= 80); assert.ok(await overPauses('should I ease off a little now') <= 20);
});

// ---- the coach's turn ----

test('a line that stops short is given time to go on; a whole one is not', async () => {
  for (const [ask, gap] of [["how's my power", ANSWER_GAP_MS], ["how's my power and", TALK_GAP_MS]] as const) {
    const r = wired(); await r.talks(ask); const t0 = r.now(); await r.wait(4000);
    assert.ok(Math.abs(r.spoken[0].from - t0 - gap) <= 100, `${ask}: ${r.spoken[0].from - t0}`);
  }
});

test('going on while Claude thinks: all of it is asked at once, and the answer to half of it is never said', async () => {
  const r = wired({ ms: 3000, reply: (q) => (/next hill/.test(q.messages.at(-1).content) ? 'Whole.' : 'Half.') });
  r.s.usage = { input_tokens: 1000, output_tokens: 100 };
  await r.talks('should I ease off a little now'); await r.wait(900); await r.talks('before the next hill'); const done = r.now(); await r.wait(9000);
  assert.deepEqual(r.said(), ['Whole.']); assert.ok(r.spoken[0].from - done <= 3400, `${r.spoken[0].from - done}`);
  assert.equal(r.asked.length, 2); assert.deepEqual(r.lines('reply').map((d) => Boolean(d.late)), [true, false]);
  assert.equal(r.talk.spend.calls, 2); assert.equal(r.talk.spend.usd.toFixed(3), '0.006', 'the one that was dropped is paid for too'); assert.equal(r.lines('lag')[0].asks, 2);
});

test('it does not ask again without end, and a step that waited for the rider still goes first', async () => {
  const r = wired({ ms: 6000 }); await r.talks('should I ease off a little now');
  for (let i = 0; i < 6; i++) { await r.wait(700); await r.talks('and then a bit more'); }
  await r.wait(20000); assert.equal(r.asked.length, 4); assert.equal(r.said().length, 1);
  const s = wired(); await s.wait(20000); const talking = s.talks("how's my power"); await s.wait(500); s.director.say('Interval 1. 150 to 170 watts.', 'step'); await talking; await s.wait(9000);
  assert.match(s.said()[0], /^Interval 1/); assert.equal(s.said().length, 2);
});

test('near max heart rate an answer waits for nobody, and a ride that ended says nothing', async () => {
  const r = wired(); r.talk.words('one two three'); r.s.hot = { kind: 'ease', hr: 186, over: false }; r.talk.say(() => 'Ease off now.'); assert.deepEqual(r.said(), ['Ease off now.']);
  const s = wired({ ms: 2000 }); await s.talks('should I ease off a little now'); await s.wait(1000); s.talk.stop(); await s.wait(9000); assert.equal(s.said().length, 0);
});

test('a question about themselves is not held back because a class was just heard', async () => {
  const r = wired({ reply: (q) => (/should I/.test(q.messages.at(-1).content) ? 'Sure.' : 'SKIP') });
  await r.talks('what do we do on hills'); await r.wait(3000); await r.talks('why are we here today'); await r.wait(1500); await r.talks('should I ease off a little now'); await r.wait(4000);
  assert.deepEqual(r.said(), ['Sure.']); assert.equal(r.asked.length, 2, 'the class itself still waits');
});

test('cut for nothing once, the coach says it to its end; "stop" still stops it', async () => {
  for (const [word, cuts] of [['come on riders everybody up to the top', 1], ['stop', 2]] as const) {
    const r = wired({ reply: () => 'SKIP' }); const LINE = 'That is a lovely start so let your heart rate come to you slowly over the next few minutes.';
    r.director.answer(LINE); await r.wait(500); await r.talks('come on riders everybody up to the top'); await r.wait(3000);
    assert.equal(r.spoken.length, 2); await r.talks(word); await r.wait(9000);
    assert.equal(r.spoken.filter((x) => x.cut).length, cuts, word);
  }
});

test('an answer that began in a pause for thought stops at the first word when the rider goes on, not at its own echo', async () => {
  for (const [word, cut] of [['before', true], ['you', false], ['yore', false]] as const) {
    const r = wired({ ms: 800, reply: () => 'You are doing well so hold it there.' }); await r.talks('should I ease off a little now');
    while (!r.spoken.length) await r.wait(100);
    await r.wait(300); r.hears(word, false); assert.equal(Boolean(r.spoken[0].cut), cut, word);
  }
  const s = wired({ ms: 800, reply: () => 'You are doing well so hold it there for me and keep that going all the way.' }); await s.talks('should I ease off a little now');
  while (!s.spoken.length) await s.wait(100);
  await s.wait(2000); s.hears('before', false); assert.ok(!s.spoken[0].cut, 'well into it, one word is no reason');
});

test('hurrying costs two calls more at most, and the coach never starts over a rider who keeps going', async () => {
  for (const ms of [800, 1800]) for (const gap of [300, 1200]) {
    const r = wired({ ms }); await r.wait(12000); await r.talks('should I ease off a little now');
    for (let i = 0; i < 5; i++) { await r.wait(gap); await r.talks('and then a bit more'); }
    await r.wait(25000); assert.ok(r.asked.length <= 4, `${ms}, ${gap}: ${r.asked.length}`); // two, before
    assert.equal(r.said().filter((x) => x === 'Nice.').length >= 1, true);
  }
});

// ---- the microphone ----

test('a line the phone is sure of goes on sooner; one it is not sure of, or a phone that grows its lines, waits', () => {
  const a = ear(); a.made[0].say('should I ease off'); a.wind(SURE_MS); assert.equal(a.heard.length, 1);
  const b = ear(); b.made[0].say('should I', 0); b.wind(SETTLE_MS - 1); assert.equal(b.heard.length, 0); b.wind(1); assert.equal(b.heard.length, 1);
  const c = ear(); c.made[0].say('should I'); c.wind(SURE_MS + 100); c.made[0].say('should I ease off'); c.wind(SURE_MS); assert.equal(c.heard.length, 1); c.wind(SETTLE_MS); assert.equal(c.heard.length, 2);
  const d = ear(); d.made[0].say('should I'); d.wind(3000); d.made[0].say('should I ease off'); d.wind(SURE_MS); assert.equal(d.heard.length, 2, 'a new line that starts the same is no growing one');
  assert.ok(ANSWER_GAP_MS >= SETTLE_MS && OTHERS_MS >= ANSWER_GAP_MS);
});

test('the same line again is no new words: nothing waits for it, and it stops nobody', () => {
  const e = ear(); let words = 0; e.l.onWords = () => { words += 1; };
  e.made[0].say('should I ease off'); e.wind(1000); e.made[0].say('should I ease off'); e.wind(1000);
  assert.equal(e.heard.length, 1); assert.equal(words, 1); assert.equal(e.same(), 1);
  e.wind(3000); e.made[0].say('should I ease off'); e.wind(1000); assert.equal(e.heard.length, 2, 'later on, it is asked again');
});

test('after a normal end the microphone opens again at once; one that fails still backs off; the gap is counted', () => {
  const e = ear(); e.made[0].onstart(); e.wind(8000); e.made[0].onend(); e.wind(0); assert.equal(e.made.length, 2);
  e.wind(250); e.made[1].onstart(); assert.deepEqual(e.l.gaps, { n: 1, ms: 250 });
  e.wind(100); e.made[1].onend(); e.wind(599); assert.equal(e.made.length, 2); e.wind(1); assert.equal(e.made.length, 3);
});

test('each line comes with when it was said: the last new word, the phone finishing it, and now', () => {
  const e = ear(); e.made[0].say('should I', 0, false); e.wind(400); e.made[0].say('should I ease off', 0, false); e.wind(700); e.made[0].say('should I ease off'); e.wind(SURE_MS);
  assert.deepEqual(e.heard[0][3], { grew: 400, final: 1100, passed: 1100 + SURE_MS, openMs: 1100 + SURE_MS, early: false });
});

// ---- the report, and the question ----

test('the report says how long the answers took and where the time went, without a word of what was said', async () => {
  const r = wired({ ms: 1100 }); await r.talks('should I ease off a little now'); await r.wait(9000); await r.talks("how's my power"); await r.wait(9000);
  await r.talks('hmm'); await r.wait(5000); r.talk.say(() => 'Something else.'); await r.wait(3000);
  const [a, b, ...more] = r.lines('lag'); assert.equal(more.length, 0, 'only answers count');
  assert.equal(a.by, 'claude'); assert.equal(a.thinkMs, 1100); assert.equal(b.by, 'phone'); assert.equal(b.thinkMs, 0);
  for (const d of [a, b]) { assert.equal(d.phoneMs + d.settleMs + d.thinkMs + d.turnMs + d.voiceMs, d.ms); assert.ok(!Object.values<string>(d).some((v) => /power|ease/.test(v))); }
  const s = r.log.sessions.at(-1); assert.match(waits(s), /^answers: 2, half within \d\.\d s of the last word \(.*Claude \d\.\d.*\), slowest \d\.\d s$/);
  assert.ok(reportText([s], { build: 'x', now: 0 }).includes(waits(s))); assert.equal(waits({ lines: [] }), '');
});

test('the ride asks how the wait felt, once a few answers were given', () => {
  const e = CHECKS.find((c) => c.id === 'quick'); assert.equal(e.least, 3); assert.ok(e.ask.endsWith('?')); assert.ok(!e.anyway);
  assert.ok(e.used('talk:lag', { by: 'claude' })); assert.ok(!e.used('talk:heard', { by: 'mic' })); assert.deepEqual(e.answers.map((a) => a[1]), ['worked', 'friction', 'friction']);
});
