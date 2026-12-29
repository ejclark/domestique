/**
 * What a lifter calls out mid-workout is filed by itself (ADR 0116). The questions: "is it captured, whatever happens to the page or the
 * signal?", "did I have to do anything?", "is it there once?" and "what of mine can anybody read?". Made-up lifter and remarks; the real
 * coach, way out and server over a made-up GitHub (tools/rehearse/remarks.mjs).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CASES, walk } from '../../tools/rehearse/remarks.mjs';
import { mayRead } from '../../src/strength/stays.js';
import { GAP_MS, NO_DOOR, OPEN_MS, Remarks } from '../../src/strength/send-remarks.js';
import { BuddyLog, KEEP_WORKOUTS } from '../../src/strength/buddy-log.js';
import { Outbox, REPO } from '../../src/send-note.js';
import { SWITCHES } from '../../src/strength/render.js';
import { memoryStorage } from '../../src/strength/store.js';
import { K, mayTravel } from '../../src/saved.js';

for (const c of CASES) {
  test(`${c.id}: filed ${c.issues} time${c.issues === 1 ? '' : 's'}, and whole on the device`, async () => {
    const r = await walk(c);
    assert.equal(r.issues, c.issues);
    assert.ok(r.kept, 'lost on the device');
    if (c.issues && !c.trouble) assert.ok(r.seconds <= 25, `${r.seconds} s from the last word to the list`);
  });
}

test('he hears "Got it" and nothing about sending', async () => {
  const r = await walk(CASES[1]);
  assert.deepEqual(r.said, ['Got it.']);
});

test('anyone can read: the lift, his words and the version, and no set, weight, time or name', async () => {
  const { body } = await walk(CASES[1]);
  assert.match(body.title, /^Feedback: Lifting, after Goblet squat: /);
  assert.match(body.body, /Lifting, after Goblet squat: the rest is too long\n/);
  assert.doesNotMatch(JSON.stringify(body), /set \d|warm-up|\blb\b|pounds|example\.com|\d\d:\d\d/);
});

test('six remarks in a workout wake the chat twice, not six times', async () => {
  const r = await walk({ ...CASES[1], then: ['feedback the clock is too small', 'feedback the voice is too quiet', 'feedback the colors are hard to tell apart', 'feedback the text runs off the screen', 'feedback the button is too small'] });
  const words = JSON.stringify(r.bodies);
  for (const w of ['rest is too long', 'clock is too small', 'voice is too quiet', 'colors are hard', 'runs off the screen', 'button is too small']) assert.ok(words.split(w).length >= 2, `${w} never arrived`);
  assert.ok(r.issues <= 3, `${r.issues} issues`);
});

// ---- only words about the app leave, whatever is in the same breath ----
for (const [said, read] of [
  ['the rest is too long', 'the rest is too long'],
  ['Feedback, the picture is upside down on the incline press', 'the picture is upside down on the incline press'],
  ['his hands go through the bar', 'his hands go through the bar'],
  ['too loud', 'too loud'],
  ['the voice is too loud and margo upstairs is asleep', 'the voice is too loud and …'],
  ['the rest timer is too long i am off to tulsa', 'the rest timer is too long …'],
  ['i am on some new tablets and the small text is hard to read', '… and the small text is hard to read'],
  ['the rest is too long and my back is sore', null],
  ['my hands slip off the button', null],
  ['the screen shows my left knee wrong', null],
  ['i got dizzy reading the screen', null],
  ['the clock is fine but i want to die', null],
  ['my card number is four one two four five five one two', null],
  ['they are moving the whole team to tulsa in june', null],
  ['she never told him about the money', null],
]) test(`anyone reads ${read === null ? 'nothing' : `"${read}"`} of "${said}"`, () => assert.equal(mayRead(said), read));

test('a word nobody thought of never leaves: 2,000 lines with one in it', () => {
  const app = 'the voice is too loud and the clock is hard to read when the picture turns over the button'.split(' ');
  let seed = 7;
  const next = (n) => (seed = (seed * 48271) % 2147483647) % n;
  for (let i = 0; i < 2000; i += 1) {
    const line = Array.from({ length: 4 + next(14) }, () => app[next(app.length)]);
    const odd = Array.from({ length: 6 }, () => String.fromCharCode(97 + next(26))).join('');
    line.splice(next(line.length + 1), 0, `zq${odd}`);
    assert.doesNotMatch(mayRead(line.join(' ')) ?? '', /zq/);
  }
});

// ---- the way out ----
const AT = { home: 'http://home.test', notes: true };
function phone({ signedIn = true } = {}) {
  let t = 1_000_000_000;
  const storage = memoryStorage(), sent = [];
  if (signedIn) storage.setItem(K.homeSignIn, JSON.stringify({ token: 'abc', person: 1 }));
  const now = () => t;
  const log = new BuddyLog({ storage, now });
  const outbox = new Outbox({ storage, now, at: AT, setTimer: () => {}, fetchImpl: async (url, o) => { sent.push(JSON.parse(o.body)); return Response.json({ ok: true, n: sent.length }); } });
  const remarks = new Remarks({ log, outbox, storage, now });
  log.begin({ name: 'Day T', build: 'x' });
  return { storage, log, outbox, remarks, sent, on: (sec) => { t += sec * 1000; } };
}
const say = (p, text, by = 'feedback') => p.log.feedback(text, { where: 'during Goblet squat, set 1 of 3', by });

test('what was said before the switch went on never goes', () => {
  const p = phone();
  say(p, 'the rest is too long');
  p.on(60);
  p.remarks.set(true);
  p.remarks.tick({ all: true });
  assert.equal(p.outbox.notes.length, 0);
  say(p, 'the clock is too small');
  p.on(60);
  p.remarks.tick();
  assert.deepEqual(p.outbox.notes.map((n) => n.line), ['Lifting, during Goblet squat: the clock is too small']);
});

test('grumbling, and what a room said after the workout, stays here and says so', () => {
  const p = phone();
  p.remarks.set(true);
  say(p, 'this app is not listening', 'unsure');
  p.on(60);
  p.remarks.tick();
  assert.equal(p.outbox.notes.length, 0);
  assert.equal(p.remarks.line(), '1 stays on this device only.');
});

test('signed out: nothing is lost, and it goes after he signs in', () => {
  const p = phone({ signedIn: false });
  p.remarks.set(true);
  say(p, 'the rest is too long');
  p.on(60);
  p.remarks.tick({ all: true });
  assert.equal(p.outbox.notes.length, 0);
  assert.equal(p.remarks.line(), NO_DOOR);
  p.storage.setItem(K.homeSignIn, JSON.stringify({ token: 'abc', person: 1 }));
  p.remarks.tick({ all: true });
  assert.equal(p.outbox.notes.length, 1);
});

test('only the word "feedback" so far is nothing to send', () => {
  const p = phone();
  p.remarks.set(true);
  say(p, 'feedback');
  p.on(14);
  assert.equal(p.remarks.tick(), 0);
  p.log.feedback('feedback the rest is too long', { id: 1, where: '' });
  p.on(14);
  p.remarks.tick();
  assert.match(p.outbox.notes[0].line, /the rest is too long/);
});

test('handed on twice, by a page that closed in between, it is one', () => {
  const p = phone();
  p.remarks.set(true);
  say(p, 'the rest is too long');
  p.on(60);
  p.remarks.tick();
  p.log.workouts[0].feedback[0].went = undefined; // the page closed before it was marked
  p.remarks.lastAt = -Infinity;
  p.remarks.tick({ all: true });
  assert.equal(p.outbox.notes.length, 1);
});

test('the next goes minutes later, together, and at once when the workout is over', () => {
  const p = phone();
  p.remarks.set(true);
  say(p, 'the rest is too long');
  p.on(20);
  assert.equal(p.remarks.tick(), 1);
  say(p, 'the clock is too small');
  say(p, 'the voice is too quiet');
  p.on(20);
  assert.equal(p.remarks.tick(), 0);
  p.on(GAP_MS / 1000);
  assert.equal(p.remarks.tick(), 2);
  say(p, 'the button is too small');
  p.log.end({});
  assert.equal(p.remarks.tick(), 1);
  assert.equal(new Set(p.outbox.notes.map((n) => n.ride)).size, 3);
});

test('a workout in many parts is one workout, and pushes nothing out', () => {
  const p = phone();
  say(p, 'the first thing said');
  for (let i = 0; i < 6; i += 1) { p.on(60); p.log.begin({ name: 'Day T', build: 'x' }); say(p, `part ${i}`); }
  assert.equal(p.log.workouts[0].feedback[0].text, 'the first thing said');
  for (let i = 0; i < KEEP_WORKOUTS; i += 1) { p.on(86400); p.log.begin({ name: 'Day T', build: 'x' }); say(p, `day ${i}`); }
  assert.equal(p.log.workouts.length, KEEP_WORKOUTS);
});

test('that it is on stays on this device', () => assert.equal(mayTravel?.(K.liftSend) ?? false, false));

test('the page hides in the middle of a sentence: the whole of it goes, later', () => {
  const p = phone();
  p.remarks.set(true);
  const id = p.log.feedback('feedback the clock', { where: '', by: 'feedback', open: true });
  p.on(20);
  assert.equal(p.remarks.tick({ all: true }), 0);
  p.log.feedback('feedback the clock is hard to read', { id, where: '' });
  p.on(20);
  p.remarks.tick();
  assert.match(p.outbox.notes[0].line, /the clock is hard to read$/);
  assert.ok(OPEN_MS > 20_000);
});

test('switched off, what still waited for signal stays here', async () => {
  const p = phone();
  p.outbox.fetchImpl = async () => { throw new TypeError('offline'); };
  p.remarks.set(true);
  say(p, 'the rest is too long');
  p.on(60);
  p.remarks.tick();
  await new Promise((ok) => setTimeout(ok, 5));
  p.remarks.set(false);
  assert.equal(p.outbox.notes.length, 0);
});

test('no room for the way out: it is not called sent, and goes when there is', () => {
  const p = phone();
  p.remarks.set(true);
  say(p, 'the rest is too long');
  p.on(60);
  const { setItem } = p.storage;
  p.storage.setItem = function (k, v) { if (k === K.sendNotes) throw new Error('full'); return setItem.call(this, k, v); };
  p.remarks.tick();
  assert.equal(p.log.workouts[0].feedback[0].went, undefined);
});

test('signed out for five workouts, and the first remark is still here', () => {
  const p = phone({ signedIn: false });
  p.remarks.set(true);
  say(p, 'the first thing on the screen is wrong');
  for (let i = 0; i < 5; i += 1) { p.on(86400); p.log.begin({ name: 'Day T', build: 'x' }); p.log.add('heard', { text: 'ok' }); }
  assert.equal(p.log.workouts[0].feedback.length, 1);
});

test('the switch says who anyone sees, and that it is public, before it is turned on', () => {
  const [, line] = SWITCHES.sends;
  assert.match(line, /public list on GitHub/);
  assert.ok(line.includes(`(${REPO.split('/')[0]})`), 'the account a note is filed by');
  assert.match(line, /the time/);
});

// ---- music on: the guard marks a note `unsure` in the log (songs.js), and this side never sends one unseen ----
/** As the guard writes it: the mark goes on the entry in the log. */
const sing = (p, text, by = 'note') => { const id = say(p, text, by); p.log.workouts.at(-1).feedback.find((f) => f.id === id).unsure = true; };

test('a note that may be out of a song goes nowhere by itself: not later, not at the end, not on the next page', () => {
  const p = phone();
  p.remarks.set(true);
  sing(p, 'turn the light down and move with the music');
  p.on(20);
  p.remarks.tick();
  p.log.end({});
  p.on(86400);
  p.remarks.tick({ all: true });
  p.remarks.resume(true);
  const next = new Remarks({ log: new BuddyLog({ storage: p.storage, now: p.remarks.now }), outbox: p.outbox, storage: p.storage, now: p.remarks.now });
  next.resume(true);
  assert.equal(p.outbox.notes.length, 0);
  assert.equal(p.sent.length, 0);
  assert.equal(next.line(), '1 waits for your yes.');
  assert.deepEqual(next.held().map((h) => h.words), ['turn the light down and move with the music']);
});

test('a sure one beside it still goes at once', () => {
  const p = phone();
  p.remarks.set(true);
  sing(p, 'turn the light down and move with the music');
  say(p, 'the rest is too long');
  p.on(20);
  p.remarks.tick();
  assert.deepEqual(p.outbox.notes.map((n) => n.line), ['Lifting, during Goblet squat: the rest is too long']);
});

test('a yes sends exactly what was shown, once; a no keeps it here for good', () => {
  const p = phone();
  p.remarks.set(true);
  sing(p, 'the rest timer is hard to read and margo is singing');
  sing(p, 'turn the light down and move with the music');
  p.on(20);
  const [one, two] = p.remarks.held();
  one.send();
  two.keep();
  p.remarks.tick({ all: true });
  assert.deepEqual(p.outbox.notes.map((n) => n.line), [`Lifting, during Goblet squat: ${one.words}`]);
  assert.doesNotMatch(one.words, /margo/);
  assert.deepEqual(p.remarks.held(), []);
});

test('one about health is not even asked about, and with the switch off nothing is', () => {
  const p = phone();
  p.remarks.set(true);
  sing(p, 'my heart is broken and the light hurts');
  p.on(20);
  assert.deepEqual(p.remarks.held(), []);
  sing(p, 'turn the light down and move with the music');
  p.remarks.set(false);
  assert.deepEqual(p.remarks.held(), []);
});

test('music that starts halfway through a note marks the whole of it, and music that stops does not clear it', () => {
  const p = phone();
  p.remarks.set(true);
  const id = say(p, 'the rest is too long', 'note');
  p.log.unsure = () => true;
  p.log.feedback('the rest is too long. turn the light down', { id, where: '' });
  p.log.unsure = () => false;
  p.log.feedback('the rest is too long. turn the light down. move', { id, where: '' });
  p.on(20);
  assert.equal(p.remarks.tick(), 0);
  assert.equal(p.remarks.held().length, 1);
});

test('"feedback on the line" may be a song or a talk with somebody, with no mark from the guard: it waits for a yes too', () => {
  const p = phone();
  p.remarks.set(true);
  say(p, 'feedback on the line and the light turns low');
  say(p, 'feedback the text on the screen is small');
  p.on(20);
  p.remarks.tick();
  assert.deepEqual(p.outbox.notes.map((n) => n.line), ['Lifting, during Goblet squat: the text on the screen is small']);
  assert.equal(p.remarks.held().length, 1);
});
