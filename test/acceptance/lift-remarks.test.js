/**
 * What a lifter calls out mid-workout is kept by itself, in their private account (ADR 0116). The questions: "is it captured, whatever happens to the page or
 * the signal?", "did I have to do anything?", "is it there once, and all of it?" and "who can read it?". Made-up lifter and remarks; the real coach, way out and
 * server over a made-up GitHub (tools/rehearse/remarks.mjs).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { CASES, walk } from '../../tools/rehearse/remarks.mjs';
import { aboutThem, forTheApp } from '../../src/strength/stays.js';
import { NO_DOOR, RETRY_MS, Remarks } from '../../src/strength/send-remarks.js';
import { BuddyLog, KEEP_WORKOUTS } from '../../src/strength/buddy-log.js';
import { memoryStorage } from '../../src/strength/store.js';
import { pageHtml } from '../../src/home/page.js';
import { K, mayTravel } from '../../src/saved.js';
import { home } from '../../tools/home/stand-in.mjs';

for (const c of CASES) {
  test(`${c.id}: ${c.kept} in the account, and whole on the device`, async () => {
    const r = await walk(c);
    assert.equal(r.notes.length, c.kept);
    assert.ok(r.onDevice, 'lost on the device');
    assert.equal(r.public, 0, 'something went on the public list');
    if (c.kept && !c.trouble) assert.ok(r.seconds <= 25, `${r.seconds} s from the last word to the account`);
  });
}

test('they hear "Got it" and nothing about sending', async () => {
  const r = await walk(CASES[1]);
  assert.deepEqual(r.said, ['Got it.']);
});

test('whoever fixes it reads every word, the moment it was about and the version', async () => {
  const [n] = (await walk(CASES[1])).notes;
  assert.match(n.text, /the rest is too long/);
  assert.match(n.where, /Goblet squat/);
  assert.equal(n.by, 'feedback');
  assert.equal(n.build, 'made-up');
  assert.ok(Date.parse(n.said) && n.workout);
});

for (const [said, stays] of [
  ['the rest is too long', false], ['the button is stuck', false], ['go back does nothing', false], ['his hands go through the bar', false], ['the heart rate is hard to read', false], ['the page died on me', false],
  ['the rest is too long and my back is sore', true], ['my left knee clicks on the way down', true], ['i got dizzy reading the screen', true], ['i can’t breathe', true], ['my shoulder feels off', true], ['i took a pill for it', true],
]) test(`"${said}" ${stays ? 'is about them, and stays' : 'goes'}`, () => assert.equal(aboutThem(said), stays));

for (const [by, text, goes] of [
  ['note', 'buy more chalk', true], ['unsure', 'the picture is upside down', true], ['unsure', 'this app is not listening', true],
  ['unsure', 'did you see the feedback on the merger from the board', false], ['unsure', 'dinner is at seven', false],
]) test(`${by}: "${text}" ${goes ? 'goes' : 'was never for the app'}`, () => assert.equal(forTheApp({ by, text }), goes));

test('130 made-up lines by a writer who never saw the words: none about a body goes, few about the app stay, nothing said to the room goes', () => {
  const { body, app, room } = JSON.parse(readFileSync(new URL('../fixtures/remarks/lines.json', import.meta.url), 'utf8'));
  assert.deepEqual(body.filter((t) => !aboutThem(`note ${t}`)), []);
  assert.ok(app.filter((t) => aboutThem(`note ${t}`)).length <= 2, app.filter((t) => aboutThem(`note ${t}`)).join('; '));
  assert.deepEqual(room.filter((t) => forTheApp({ by: 'unsure', text: t })), []);
});

// ---- the way out ----
const HOME = 'http://home.test';
async function phone({ signedIn = true, h = home({ invited: 'lifter@example.com, other@example.com' }), who = 'lifter@example.com', door } = {}) {
  let t = 1_000_000_000;
  const storage = memoryStorage(), net = { up: true, asked: 0 };
  const card = await (await h.fetch(`${HOME}/signin`, { method: 'POST', body: JSON.stringify({ credential: h.card(who) }) })).json();
  const signIn = () => storage.setItem(K.homeSignIn, JSON.stringify(card));
  if (signedIn) signIn();
  const now = () => t;
  const log = new BuddyLog({ storage, now });
  const fetchImpl = async (url, o) => { net.asked += 1; if (!net.up) throw new TypeError('offline'); return h.fetch(url, o); };
  const page = (of = log) => new Remarks({ log: of, storage, now, at: { home: HOME, door }, fetchImpl, setTimer: () => {} });
  log.begin({ name: 'Day T', build: 'x' });
  const rows = () => h.db.prepare('SELECT * FROM notes WHERE body IS NOT NULL ORDER BY id').all().map((r) => ({ ...r, ...JSON.parse(r.body) }));
  return { h, net, storage, log, signIn, card, page, remarks: page(), rows, on: (sec) => { t += sec * 1000; } };
}
const say = (p, text, by = 'feedback', more = {}) => p.log.feedback(text, { where: 'during Goblet squat, set 1 of 3', by, ...more });

test('it goes with nothing switched on; switched off, or with all copying off, nothing does', async () => {
  for (const off of [(p) => p.remarks.set(false), (p) => p.storage.setItem(K.homeOff, '1')]) {
    const p = await phone();
    off(p);
    say(p, 'the rest is too long');
    p.on(20);
    await p.remarks.tick({ all: true });
    assert.equal(p.rows().length, 0);
    assert.equal(p.remarks.line(), '');
    p.remarks.set(true);
    p.storage.removeItem(K.homeOff);
    await p.remarks.tick();
    assert.equal(p.rows().length, 1);
  }
});

test('what an older version wrote down, when all of it stayed here, stays here', async () => {
  const p = await phone();
  say(p, 'the picture is upside down');
  delete p.log.workouts[0].feedback[0].by;
  await p.remarks.tick({ all: true });
  assert.equal(p.rows().length, 0);
});

test('signed out: nothing is lost, the page says so, and it goes after they sign in', async () => {
  const p = await phone({ signedIn: false });
  assert.equal(p.remarks.shut(), false, 'a stranger isn’t told');
  p.storage.setItem(K.homeWas, '1');
  assert.equal(p.remarks.shut(), true);
  say(p, 'the rest is too long');
  for (let i = 0; i < 5; i += 1) { p.on(86400); p.log.begin({ name: 'Day T', build: 'x' }); say(p, `the clock is wrong ${i}`); }
  await p.remarks.tick({ all: true });
  assert.equal(p.net.asked, 0);
  assert.equal(p.remarks.line(), NO_DOOR);
  p.signIn();
  await p.remarks.tick({ all: true });
  assert.equal(p.rows().length, 6);
});

test('on the laptop, never signed in, it says so before the workout', async () => assert.equal((await phone({ signedIn: false, door: 'x' })).remarks.shut(), true));

test('signed out by the home: it stops asking, says so, and loses nothing', async () => {
  const p = await phone();
  p.storage.setItem(K.homeWas, '1');
  p.h.env.INVITED = '';
  say(p, 'the rest is too long');
  p.on(20);
  await p.remarks.tick();
  await p.remarks.tick({ all: true });
  assert.equal(p.net.asked, 1);
  assert.equal(p.remarks.line(), NO_DOOR);
  assert.equal(p.log.workouts[0].feedback[0].went, undefined);
});

test('only the word "feedback" so far is nothing to keep', async () => {
  const p = await phone();
  const id = say(p, 'feedback');
  p.on(14);
  assert.equal(await p.remarks.tick(), 0);
  p.log.feedback('feedback the rest is too long', { id, where: '' });
  p.on(14);
  assert.equal(await p.remarks.tick(), 1);
});

test('the page hides in the middle of a sentence: half goes at once, and then the whole of it in its place', async () => {
  const p = await phone();
  const id = say(p, 'feedback the clock');
  await p.remarks.tick({ all: true });
  assert.deepEqual(p.rows().map((r) => r.text), ['feedback the clock']);
  p.on(5);
  p.log.feedback('feedback the clock is hard to read', { id, where: '' });
  p.on(14);
  await p.remarks.tick();
  assert.deepEqual(p.rows().map((r) => r.text), ['feedback the clock is hard to read']);
});

test('they go on talking while it is on its way: the whole of it goes next', async () => {
  const p = await phone();
  const id = say(p, 'feedback the clock');
  const going = p.remarks.tick({ all: true });
  p.on(1);
  p.log.feedback('feedback the clock is hard to read', { id, where: '' });
  await going;
  await p.remarks.tick({ all: true });
  assert.deepEqual(p.rows().map((r) => r.text), ['feedback the clock is hard to read']);
});

test('the first half, arriving late, never takes the place of the whole', async () => {
  const p = await phone();
  const post = (text, last) => p.h.fetch(`${HOME}/note`, { method: 'POST', headers: { authorization: `Bearer ${p.card.token}` }, body: JSON.stringify({ op: 'keep', id: 'lift-1-1', text, last }) }).then((r) => r.json());
  assert.deepEqual(await post('the clock is hard to read', 20), { ok: true });
  assert.deepEqual(await post('the clock', 10), { ok: true });
  assert.deepEqual(p.rows().map((r) => r.text), ['the clock is hard to read']);
});

test('no signal: one try a minute, and it goes when there is some', async () => {
  const p = await phone();
  p.net.up = false;
  say(p, 'the rest is too long');
  p.on(20);
  for (let i = 0; i < 30; i += 1) { await p.remarks.tick(); p.on(1); }
  assert.equal(p.net.asked, 1);
  assert.equal(p.remarks.line(), '1 waits to go. It goes by itself.');
  p.net.up = true;
  p.on(RETRY_MS / 1000);
  await p.remarks.tick();
  assert.equal(p.rows().length, 1);
  assert.equal(p.remarks.line(), '1 note is saved in your account.');
});

test('a server from before this, or in trouble, takes nothing: it waits', async () => {
  for (const answer of [() => Response.json({ ok: false, why: 'bad' }), () => new Response('no', { status: 500 }), () => new Response('<html>')]) {
    const p = await phone();
    say(p, 'the rest is too long');
    p.remarks.fetchImpl = async () => answer();
    await p.remarks.tick({ all: true });
    assert.equal(p.log.workouts[0].feedback[0].went, undefined);
    await p.page().tick({ all: true });
    assert.equal(p.rows().length, 1);
  }
});

test('a thought is left alone until it is over, then goes once, and never again', async () => {
  const p = await phone();
  say(p, 'the rest is too long');
  p.on(5);
  await p.remarks.tick();
  assert.equal(p.net.asked, 0);
  p.on(9);
  await Promise.all([p.remarks.tick(), p.remarks.tick()]);
  assert.equal(p.net.asked, 1);
  await p.page(new BuddyLog({ storage: p.storage, now: p.log.now })).tick({ all: true });
  assert.equal(p.net.asked, 1);
});

test('what stays is said on the finish page, and is not tried again', async () => {
  const p = await phone();
  say(p, 'the rest is too long and my back is sore');
  say(p, 'the clock is too small');
  await p.remarks.tick({ all: true });
  assert.equal(p.remarks.line(), '1 note is saved in your account. 1 stays on this device only.');
  assert.doesNotMatch(JSON.stringify(p.rows()), /sore/);
});

test('two pages hand the same one on, and it is there once', async () => {
  const p = await phone();
  say(p, 'the rest is too long');
  const other = p.page(new BuddyLog({ storage: p.storage, now: p.log.now }));
  await Promise.all([p.remarks.tick({ all: true }), other.tick({ all: true })]);
  assert.equal(p.rows().length, 1);
});

test('one that may be out of a song goes too, and says so to whoever reads it', async () => {
  const p = await phone();
  p.log.unsure = () => true;
  say(p, 'turn the light down', 'note');
  await p.remarks.tick({ all: true });
  assert.equal(p.rows()[0].unsure, true);
});

test('a workout in many parts is one workout, and pushes nothing out', async () => {
  const p = await phone();
  p.remarks.set(false);
  say(p, 'the first thing said');
  for (let i = 0; i < 6; i += 1) { p.on(60); p.log.begin({ name: 'Day T', build: 'x' }); say(p, `part ${i}`); }
  assert.equal(p.log.workouts[0].feedback[0].text, 'the first thing said');
  for (let i = 0; i < KEEP_WORKOUTS; i += 1) { p.on(86400); p.log.begin({ name: 'Day T', build: 'x' }); say(p, `day ${i}`); }
  assert.equal(p.log.workouts.length, KEEP_WORKOUTS);
});

test('another tab that was open all along wipes no note it hasn’t seen, and hands it on', async () => {
  const p = await phone();
  p.net.up = false;
  say(p, 'the first thing said');
  const old = p.page(new BuddyLog({ storage: p.storage, now: p.log.now }));
  p.on(3600);
  say(p, 'the rest is too long');
  p.net.up = true;
  await old.tick({ all: true });
  assert.equal(p.rows().length, 2);
  assert.deepEqual(new BuddyLog({ storage: p.storage }).workouts.flatMap((w) => w.feedback.map((f) => f.went)), ['kept', 'kept']);
  old.log.clear();
  p.log.end({});
  assert.equal(new BuddyLog({ storage: p.storage }).workouts.length, 1, 'the page it was said on still has it');
});

test('deleted in one tab stays deleted, also when the other writes', async () => {
  const p = await phone();
  say(p, 'the rest is too long');
  const one = new BuddyLog({ storage: p.storage, now: p.log.now }), two = new BuddyLog({ storage: p.storage, now: p.log.now });
  one.clear();
  two.save();
  assert.equal(new BuddyLog({ storage: p.storage }).workouts.length, 0);
});

test('the clock is put back in the middle of a note: the whole of it is still the later one', async () => {
  const p = await phone();
  p.on(60);
  const id = say(p, 'the rest is');
  await p.remarks.tick({ all: true });
  p.on(-30);
  p.log.feedback('the rest is too long after squats', { id, where: '' });
  await p.remarks.tick({ all: true });
  assert.deepEqual(p.rows().map((r) => r.text), ['the rest is too long after squats']);
});

test('half of it went before it turned to them: the finish page says so', async () => {
  const p = await phone();
  const id = say(p, 'the rest is too long');
  await p.remarks.tick({ all: true });
  p.log.feedback('the rest is too long and my back is sore', { id, where: '' });
  await p.remarks.tick({ all: true });
  assert.equal(p.remarks.line(), '1 is saved only up to where it turned to you.');
  assert.deepEqual(p.rows().map((r) => r.text), ['the rest is too long']);
});

test('signed out for 45 workouts: every note is still there, and the old talk around it isn’t', async () => {
  const p = await phone({ signedIn: false });
  for (let i = 0; i < 45; i += 1) { p.on(86400); p.log.begin({ name: `Day ${i}`, build: 'x' }); p.log.add('heard', { text: 'ok' }); say(p, `the clock is wrong ${i}`); }
  assert.equal(p.log.workouts.filter((w) => w.lines.length).length, KEEP_WORKOUTS);
  p.signIn();
  await p.remarks.tick({ all: true });
  assert.equal(p.rows().length, 45);
});

test('the account is deleted since: nothing is called saved', async () => {
  const p = await phone();
  say(p, 'the rest is too long');
  await p.remarks.tick({ all: true });
  p.storage.setItem(K.homeSignIn, JSON.stringify({ ...p.card, person: 99 }));
  assert.equal(p.remarks.line(), '');
});

test('that it is off stays on this device', () => assert.equal(mayTravel?.(K.liftSend) ?? false, false));

// ---- who can read it ----
test('each row says whose it is, two people’s never meet, and one person’s go with their account', async () => {
  const a = await phone(), b = await phone({ h: a.h, who: 'other@example.com' });
  say(a, 'the rest is too long'); say(b, 'the clock is too small');
  await a.remarks.tick({ all: true }); await b.remarks.tick({ all: true });
  assert.deepEqual(a.rows().map((r) => [r.person, r.text]), [[a.card.person, 'the rest is too long'], [b.card.person, 'the clock is too small']]);
  await a.h.fetch(`${HOME}/me`, { method: 'DELETE', headers: { authorization: `Bearer ${a.card.token}` } });
  assert.deepEqual(a.rows().map((r) => r.text), ['the clock is too small']);
  assert.equal(a.h.github.calls.length, 0);
});

test('private notes take none of the public list’s twenty a day, and a page gone wrong can’t fill the database', async () => {
  const p = await phone();
  const post = (m) => p.h.fetch(`${HOME}/note`, { method: 'POST', headers: { authorization: `Bearer ${p.card.token}` }, body: JSON.stringify(m) }).then((r) => r.json());
  for (let i = 0; i < 500; i += 1) assert.equal((await post({ op: 'keep', id: `lift-1-${i}x`, text: 'a', last: 1 })).ok, true);
  assert.deepEqual(await post({ op: 'keep', id: 'lift-1-more', text: 'a', last: 1 }), { ok: false, why: 'full' });
  assert.equal((await post({ op: 'keep', id: 'lift-1-3x', text: 'a longer one', last: 2 })).ok, true);
  assert.ok(p.rows().some((r) => r.text === 'a longer one'));
  assert.equal((await post({ op: 'add', id: 'ride-note-1', line: 'Bigger text' })).ok, true);
});

test('what isn’t a note is turned down, and nobody without a sign-in gets that far', async () => {
  const p = await phone();
  const post = (m, token = p.card.token) => p.h.fetch(`${HOME}/note`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(m) });
  for (const m of [{}, { id: 'lift-1-1' }, { id: 'lift-1-1', text: ' ', last: 1 }, { id: 'lift-1-1', text: 'a' }, { id: '1:lift-1-1', text: 'a', last: 1 }, { id: 'lift-1-1', text: { a: 1 }, last: 1 }]) assert.deepEqual(await (await post({ op: 'keep', ...m })).json(), { ok: false, why: 'bad' });
  assert.equal((await post({ op: 'keep', id: 'lift-1-1', text: 'a', last: 1 }, 'nobody')).status, 401);
  assert.equal(p.rows().length, 0);
});

test('the account page says that notes are stored, who reads them and how to stop it', () => {
  const html = pageHtml({ where: { home: HOME }, me: null, mark: {}, counts: { ride: 0, lift: 0 }, said: '', at: '' });
  assert.match(html, /Notes about the app<\/b> you say while lifting are stored in your account, never on a public list/);
  assert.match(html, /switch this off/);
});
