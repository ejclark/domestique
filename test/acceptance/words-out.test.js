/**
 * What a rider or lifter says to the coach is kept with that ride or workout, in their private account, with no word to say first (ADR 0120). The questions: "is it captured,
 * whatever happens to the page or the signal?", "did I have to do anything?", "is it there once, and all of it?" and "who can read it?". Made-up people and remarks; the
 * real coach, records, way out and server (tools/rehearse/words.mjs).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { CASES, walk } from '../../tools/rehearse/words.mjs';
import { aboutScreen, aboutThem } from '../../src/stays.js';
import { IN_ACCOUNT, NO_DOOR, RETRY_MS, STAYS, WAITS, WordsOut, unsent } from '../../src/words-out.js';
import { BuddyLog, KEEP_WORKOUTS } from '../../src/strength/buddy-log.js';
import { KEEP_LINES, TalkLog } from '../../src/talk-log.js';
import { memoryStorage } from '../../src/strength/store.js';
import { pageHtml } from '../../src/home/page.js';
import { K, mayTravel, memoryRows } from '../../src/saved.js';
import { Safe } from '../../src/words-safe.js';
import { home } from '../../tools/home/stand-in.mjs';

for (const c of CASES) {
  test(`${c.id}: ${c.kept ? 'in the account' : 'not in the account'}, and whole on the device`, async () => {
    const r = await walk(c);
    assert.deepEqual(r.missing, []);
    assert.equal(r.twice, 0, 'something is there twice');
    assert.ok(r.onDevice, 'lost on the device');
    assert.equal(r.elsewhere, 0, 'something went anywhere but the account');
    if (c.kept && !c.trouble) assert.ok(r.seconds <= 25, `${r.seconds} s from the last word to the account`);
  });
}

test('they hear the coach go on as ever, and nothing about keeping or sending', async () => {
  for (const r of await Promise.all(CASES.filter((c) => !c.trouble).map((c) => walk(c)))) for (const line of r.said) assert.doesNotMatch(line, /\b(note|noted|feedback|sent|send|saved|account|report)\b/i);
});

test('whoever reads it has every word, the moment it was about, the workout and the version', async () => {
  const [n] = (await walk(CASES[0])).notes.slice(-1);
  assert.match(n.text, /^\d+:\d\d after Goblet squat, set 1 of 2: the rest is too long$/m);
  assert.equal(n.by, 'lift');
  assert.equal(n.build, 'made-up');
  assert.ok(Date.parse(n.said) && n.workout);
});

for (const [said, stays] of [
  ['the rest is too long', false], ['the button is stuck', false], ['go back does nothing', false], ['his hands go through the bar', false], ['the heart rate is hard to read', false], ['the page died on me', false],
  ['the rest is too long and my back is sore', true], ['my left knee clicks on the way down', true], ['i got dizzy reading the screen', true], ['i can’t breathe', true], ['my shoulder feels off', true], ['i took a pill for it', true],
]) test(`"${said}" ${stays ? 'is about them, and stays' : 'goes'}`, () => assert.equal(aboutThem(said), stays));

test('130 made-up lines by a writer who never saw the words: none about a body goes, few about the app stay, nothing said to the room is taken for the app', () => {
  const { body, app, room } = JSON.parse(readFileSync(new URL('../fixtures/remarks/lines.json', import.meta.url), 'utf8'));
  assert.deepEqual(body.filter((t) => !aboutThem(t)), []);
  assert.ok(app.filter((t) => aboutThem(t)).length <= 2, app.filter((t) => aboutThem(t)).join('; '));
  assert.deepEqual(room.filter(aboutScreen), []);
});

// ---- the way out, the same for a ride and a workout ----
const HOME = 'http://home.test';
const KINDS = {
  lift: { Log: BuddyLog, begin: (log, i = 0) => log.begin({ name: `Day ${i}`, build: 'x' }) },
  ride: { Log: TalkLog, begin: (log) => log.begin('ride', { build: 'x', openMic: true }) },
};
async function phone({ kind = 'lift', signedIn = true, h = home({ invited: 'lifter@example.com, other@example.com' }), who = 'lifter@example.com', door } = {}) {
  let t = 1_000_000_000;
  const storage = memoryStorage(), disk = memoryRows(), net = { up: true, asked: 0 };
  const card = await (await h.fetch(`${HOME}/signin`, { method: 'POST', body: JSON.stringify({ credential: h.card(who) }) })).json();
  const signIn = () => storage.setItem(K.homeSignIn, JSON.stringify(card));
  if (signedIn) signIn();
  const now = () => t;
  const fetchImpl = async (url, o) => { net.asked += 1; if (!net.up) throw new TypeError('offline'); return h.fetch(url, o); };
  /** Another page, or the same one loaded again. */
  const page = () => { const l = new KINDS[kind].Log({ storage, now }); return Object.assign(new WordsOut({ log: l, kind, storage, now, at: { home: HOME, door }, fetchImpl, safe: new Safe({ kind, rows: disk, now }), setTimer: () => {} }), { say: (text, more) => l.add('heard', { text, act: 'talk', by: 'mic', ...more }) }); };
  const words = page(), { log, say } = words;
  const begin = (i) => { log.end({}); KINDS[kind].begin(log, i); };
  begin();
  const rows = () => h.db.prepare('SELECT * FROM notes WHERE body IS NOT NULL ORDER BY at, id').all().map((r) => ({ ...r, ...JSON.parse(r.body) }));
  const said = () => rows().flatMap((r) => r.text.split('\n').map((l) => l.replace(/^.*?\d:\d\d[^:]*: /, '')));
  return { h, net, disk, storage, log, signIn, card, page, words, say, begin, rows, said, on: (sec) => { t += sec * 1000; } };
}
const both = (name, fn) => { for (const kind of ['lift', 'ride']) test(`${kind}: ${name}`, () => fn((o) => phone({ kind, ...o }), kind)); };

both('it goes with nothing switched on; switched off, or with all copying off, nothing does', async (make) => {
  for (const off of [(p) => p.words.set(false), (p) => p.storage.setItem(K.homeOff, '1')]) {
    const p = await make();
    off(p);
    p.say('the rest is too long');
    p.on(20);
    await p.words.tick({ all: true });
    assert.equal(p.rows().length, 0);
    assert.equal(p.words.line(), '');
    p.words.set(true);
    p.storage.removeItem(K.homeOff);
    await p.words.tick({ all: true });
    assert.deepEqual(p.said(), [], 'said while it was off, so it never goes');
    p.say('the clock is too small');
    await p.words.tick({ all: true });
    assert.deepEqual(p.said(), ['the clock is too small']);
  }
});

both('somebody else signs in on the same device: they never get what was said before', async (make) => {
  const p = await make();
  p.net.up = false;
  p.say('the rest is too long');
  await p.words.tick({ all: true });
  p.net.up = true;
  for (const k of [K.homeSignIn, K.homeWas]) p.storage.removeItem(k); // the first one's account is deleted, or left for another
  const other = await (await p.h.fetch(`${HOME}/signin`, { method: 'POST', body: JSON.stringify({ credential: p.h.card('other@example.com') }) })).json();
  p.storage.setItem(K.homeSignIn, JSON.stringify(other));
  await p.words.tick({ all: true });
  assert.deepEqual(p.said(), []);
  p.begin(2);
  p.say('the clock is too small');
  await p.words.tick({ all: true });
  assert.deepEqual(p.rows().map((r) => r.person), [other.person], 'their own goes to them');
});

both('never signed in on this device: the page says so, and what was said goes once somebody signs in, after a reload too', async (make) => {
  const p = await make({ signedIn: false });
  assert.equal(p.words.shut(), true, 'said before the workout, to anybody the coach listens to');
  p.say('the rest is too long');
  await p.words.tick();
  assert.equal(p.words.line(), NO_DOOR);
  assert.equal(p.net.asked, 0);
  p.signIn();
  await p.page().tick({ all: true });
  assert.deepEqual(p.said(), ['the rest is too long']);
});

test('never signed in, and the ride discarded: its words are gone from the device', async () => {
  const p = await phone({ kind: 'ride', signedIn: false });
  p.say('the clock is too small');
  p.on(60);
  p.log.end({});
  assert.equal(p.log.take(0, 9e12).length, 1);
  assert.deepEqual(p.log.all(), []);
  p.signIn();
  await p.words.tick({ all: true });
  assert.deepEqual(p.said(), []);
});

both('never signed in, and switched off then: that stays, also after a sign-in', async (make) => {
  const p = await make({ signedIn: false });
  p.words.set(false);
  p.say('the rest is too long');
  await p.words.tick();
  assert.equal(p.words.shut(), false, 'nothing waits, so nothing to say');
  p.words.set(true);
  p.signIn();
  await p.words.tick({ all: true });
  assert.deepEqual(p.said(), []);
});

/** The battery dies: what the browser hadn't put on the disk yet is gone, and only the storage as it was at `was` is there when the page opens. */
const dies = (p, was) => { for (const k of [K.buddyLog, K.talkLog]) if (was[k] === undefined) p.storage.removeItem(k); else p.storage.setItem(k, was[k]); return p.page(); };
const onDisk = (p) => Object.fromEntries([K.buddyLog, K.talkLog].map((k) => [k, p.storage.getItem(k) ?? undefined]));

both('the battery dies right after a line: it is there when the page opens, and goes', async (make) => {
  for (const before of [false, true]) {
    const p = await make();
    if (before) { p.say('the rest is too long'); p.on(5); }
    const was = onDisk(p);
    p.say('the clock is too small');
    p.on(3600);
    const again = dies(p, was);
    await again.back();
    assert.deepEqual(p.said(), [...(before ? ['the rest is too long'] : []), 'the clock is too small']);
    await p.page().back();
    assert.equal(p.said().length, before ? 2 : 1, 'once');
    assert.deepEqual(await p.disk.ids(), [], 'gone, so its copy is let go');
  }
});

both('a copy kept for the battery never outlives what became of the line', async (make) => {
  const p = await make({ signedIn: false });
  p.storage.setItem(K.homeWas, p.card.who);
  p.say('the clock is too small');
  p.log.clear(); // the report deleted by hand
  await new Promise((ok) => setTimeout(ok, 5));
  assert.deepEqual(await p.disk.ids(), []);
  p.begin(1);
  p.words.set(false);
  p.say('said while it was off');
  assert.deepEqual(await p.disk.ids(), []);
  p.words.set(true);
  p.say('the rest is too long');
  const was = onDisk(p);
  p.on(2 * 86400);
  await dies(p, was).back();
  assert.deepEqual(await p.disk.ids(), [], 'two days on nobody needs it');
});

both('the battery dies, and somebody else signs in: they don’t get the line that came back', async (make) => {
  const p = await make();
  const was = onDisk(p);
  p.say('the clock is too small');
  for (const k of [K.homeSignIn, K.homeWas]) p.storage.removeItem(k);
  p.storage.setItem(K.homeSignIn, JSON.stringify(await (await p.h.fetch(`${HOME}/signin`, { method: 'POST', body: JSON.stringify({ credential: p.h.card('other@example.com') }) })).json()));
  await dies(p, was).back();
  assert.deepEqual(p.said(), []);
});

test('one ride open in two tabs: what each heard is kept', async () => {
  const p = await phone({ kind: 'ride', signedIn: false });
  p.storage.setItem(K.homeWas, p.card.who);
  p.say('the dial is too dark');
  const b = p.page();
  b.log.goOn('ride', { build: 'x', openMic: true });
  p.on(5);
  b.say('the lap button is hard to reach');
  p.on(5);
  p.say('the voice is too quick');
  p.on(5);
  b.say('the map is dark');
  p.signIn();
  await p.page().tick({ all: true });
  assert.deepEqual(p.said().sort(), ['the dial is too dark', 'the lap button is hard to reach', 'the map is dark', 'the voice is too quick']);
});

test('a ride begun by an older version and gone on with: only what is said from then on goes', async () => {
  const p = await phone({ kind: 'ride' });
  p.say('the old words');
  p.log.change(() => { delete p.log.all()[0].goes; });
  const b = p.page();
  b.log.goOn('ride', { build: 'y', openMic: true });
  p.on(5);
  b.say('the new words');
  await b.tick({ all: true });
  assert.deepEqual(p.said(), ['the new words']);
});

both('what an older version wrote down, when all of it stayed here, stays here', async (make) => {
  const p = await make();
  p.say('the picture is upside down');
  delete p.log.all()[0].goes;
  await p.words.tick({ all: true });
  assert.equal(p.rows().length, 0);
});

both('the coach’s own voice, noise, a tapped answer and a question about what hurts never go', async (make) => {
  const p = await make();
  for (const act of ['echo', 'noise', 'asked']) p.say(`this was ${act}`, { act });
  p.log.add('heard', { text: 'Keep it', by: 'tap' });
  p.log.add('spoke', { text: 'Good set.' });
  p.log.add('heard', { act: 'not for the coach' });
  p.say('Good set. the clock is too small', { mine: 'the clock is too small' });
  await p.words.tick({ all: true });
  assert.deepEqual(p.said(), ['the clock is too small']);
});

both('a card, a code or an address stays on the device', async (make) => {
  const p = await make();
  p.say('my card is four four one two three three one nine eight');
  p.say('the clock is too small');
  await p.words.tick({ all: true });
  assert.deepEqual(p.said(), ['the clock is too small']);
});

both('signed out: nothing is lost, the page says so, and it goes after they sign in', async (make) => {
  const p = await make({ signedIn: false });
  p.storage.setItem(K.homeWas, p.card.who);
  assert.equal(p.words.shut(), true);
  p.say('the rest is too long');
  for (let i = 1; i < 45; i += 1) { p.on(86400); p.begin(i); p.say(`the clock is wrong ${i}`); }
  await p.words.tick({ all: true });
  assert.equal(p.net.asked, 0);
  assert.equal(p.words.line(), NO_DOOR);
  p.signIn();
  for (let i = 0; i < 12; i += 1) await p.words.tick({ all: true });
  assert.equal(p.said().length, 45);
});

both('never signed in: a month of talk waits, older talk falls off, and the storage doesn’t fill', async (make) => {
  const p = await make({ signedIn: false });
  for (let i = 0; i < 90; i += 1) { p.on(86400); p.begin(i); p.say(`the clock is wrong ${i}`); }
  const kept = p.log.all().length;
  assert.ok(kept >= 29 && kept <= 30 + KEEP_WORKOUTS, `${kept} kept`);
});

test('on the laptop, never signed in, it says so before the workout', async () => assert.equal((await phone({ signedIn: false, door: 'x' })).words.shut(), true));

both('signed out by the home: it stops asking, says so, and loses nothing', async (make) => {
  const p = await make();
  p.storage.setItem(K.homeWas, '1');
  p.h.env.INVITED = '';
  p.say('the rest is too long');
  p.on(20);
  await p.words.tick();
  await p.words.tick({ all: true });
  assert.equal(p.net.asked, 1);
  assert.equal(p.words.line(), NO_DOOR);
  assert.equal(unsent(p.log.all()[0]).length, 1);
});

both('what is said within a few seconds goes together, in one row, once', async (make) => {
  const p = await make();
  p.say('the rest is too long'); p.on(5);
  p.say('and the clock is too small'); p.on(5);
  await p.words.tick();
  assert.equal(p.net.asked, 0);
  p.on(11);
  await Promise.all([p.words.tick(), p.words.tick()]);
  assert.equal(p.net.asked, 1);
  assert.equal(p.rows().length, 1);
  assert.deepEqual(p.said(), ['the rest is too long', 'and the clock is too small']);
  await p.page().tick({ all: true });
  assert.equal(p.net.asked, 1);
});

both('they go on talking while it is on its way: that goes next', async (make) => {
  const p = await make();
  p.say('the clock is hard to read');
  const going = p.words.tick({ all: true });
  p.on(1);
  p.say('and too small');
  await going;
  await p.words.tick({ all: true });
  assert.deepEqual(p.said(), ['the clock is hard to read', 'and too small']);
});

both('the answer got lost and they said more: all of it is there, and once', async (make) => {
  const p = await make();
  p.say('the clock is hard to read');
  const { fetchImpl } = p.words;
  p.words.fetchImpl = async (...a) => { await fetchImpl(...a); throw new TypeError('lost'); };
  await p.words.tick({ all: true });
  p.words.fetchImpl = fetchImpl;
  p.on(3);
  p.say('and too small');
  await p.words.tick({ all: true });
  assert.deepEqual(p.said(), ['the clock is hard to read', 'and too small']);
});

test('the first half, arriving late, never takes the place of the whole', async () => {
  const p = await phone();
  const post = (text, last) => p.h.fetch(`${HOME}/note`, { method: 'POST', headers: { authorization: `Bearer ${p.card.token}` }, body: JSON.stringify({ op: 'keep', id: 'lift-1-1', text, last }) }).then((r) => r.json());
  assert.deepEqual(await post('the clock is hard to read', 20), { ok: true });
  assert.deepEqual(await post('the clock', 10), { ok: true });
  assert.deepEqual(p.rows().map((r) => r.text), ['the clock is hard to read']);
});

both('no signal: one try a minute, and it goes when there is some', async (make) => {
  const p = await make();
  p.net.up = false;
  p.say('the rest is too long');
  p.on(20);
  for (let i = 0; i < 30; i += 1) { await p.words.tick(); p.on(1); }
  assert.equal(p.net.asked, 1);
  assert.equal(p.words.line(), WAITS);
  p.net.up = true;
  p.on(RETRY_MS / 1000);
  await p.words.tick();
  assert.equal(p.rows().length, 1);
  assert.equal(p.words.line(), IN_ACCOUNT);
});

both('three hours with no signal: not one line is pushed out, and all of them get there, a few rows at a time', async (make) => {
  const p = await make();
  p.net.up = false;
  const n = KEEP_LINES + 1000;
  for (let i = 0; i < n; i += 1) { p.on(8); p.say(`the clock is wrong ${[...String(i)].map((d) => 'abcdefghij'[d]).join('')}`); p.log.add('spoke', { text: `line ${i}` }); }
  await p.words.tick({ all: true });
  p.net.up = true;
  let most = 0;
  const { fetchImpl } = p.words;
  let size = 0;
  p.words.fetchImpl = (u, o) => { size += o.body.length; return fetchImpl(u, o); };
  for (let i = 0; i < 40; i += 1) { size = 0; await p.words.tick({ all: true }); most = Math.max(most, size); }
  assert.equal(new Set(p.said()).size, n);
  assert.ok(most < 60_000, `${most} letters at once: a closing page may send 64 KB`);
});

both('a server from before this, or in trouble, takes nothing: it waits', async (make) => {
  for (const answer of [() => Response.json({ ok: false, why: 'bad' }), () => new Response('no', { status: 500 }), () => new Response('<html>')]) {
    const p = await make();
    p.say('the rest is too long');
    p.words.fetchImpl = async () => answer();
    await p.words.tick({ all: true });
    assert.equal(unsent(p.log.all()[0]).length, 1);
    await p.page().tick({ all: true });
    assert.equal(p.rows().length, 1);
  }
});

both('what stays is said on the finish page, and is not tried again', async (make) => {
  const p = await make();
  p.say('the rest is too long and my back is sore');
  p.on(1);
  p.say('the clock is too small');
  await p.words.tick({ all: true });
  assert.equal(p.words.line(), `${IN_ACCOUNT} ${STAYS}`);
  assert.deepEqual(p.said(), ['the clock is too small']);
});

both('two pages hand the same one on, and it is there once', async (make) => {
  const p = await make();
  p.say('the rest is too long');
  await Promise.all([p.words.tick({ all: true }), p.page().tick({ all: true })]);
  assert.deepEqual(p.said(), ['the rest is too long']);
});

test('a workout in many parts is one workout, and pushes nothing out', async () => {
  const p = await phone();
  p.words.set(false);
  p.say('the first thing said');
  for (let i = 0; i < 6; i += 1) { p.on(60); p.begin(); p.say(`part ${i}`); }
  assert.equal(p.log.workouts[0].lines[0][2].text, 'the first thing said');
  for (let i = 0; i < KEEP_WORKOUTS; i += 1) { p.on(86400); p.begin(); p.say(`day ${i}`); }
  assert.equal(p.log.workouts.length, KEEP_WORKOUTS);
});

both('another tab that was open all along wipes no line it hasn’t seen, and hands it on', async (make) => {
  const p = await make();
  p.net.up = false;
  p.say('the first thing said');
  const old = p.page();
  p.on(3600);
  p.say('the rest is too long');
  p.net.up = true;
  await old.tick({ all: true });
  assert.deepEqual(p.said(), ['the first thing said', 'the rest is too long']);
  assert.equal(unsent(p.page().log.all()[0]).length, 0);
  old.log.clear();
  p.say('one more');
  assert.equal(p.page().log.all().length, 1, 'the page it was said on still has it');
});

both('deleted in one tab stays deleted, also when the other writes', async (make) => {
  const p = await make();
  p.say('the rest is too long');
  const one = p.page().log, two = p.page().log;
  one.clear();
  two.change(() => {});
  assert.equal(p.page().log.all().length, 0);
});

test('a ride thrown away with no signal: what was said in it still gets there, and then nothing of the ride is left', async () => {
  const p = await phone({ kind: 'ride' });
  p.net.up = false;
  p.say('the beeps are too loud');
  p.log.add('spoke', { text: 'Ease off.' });
  p.log.end({});
  const out = p.log.take(0, Infinity);
  assert.equal(out[0].lines.length, 3);
  assert.equal(p.log.of(0, Infinity).length, 0);
  p.log.give(out);
  assert.equal(p.log.of(0, Infinity)[0].lines.length, 3);
  p.log.take(0, Infinity);
  p.net.up = true;
  await p.words.tick({ all: true });
  assert.deepEqual(p.said(), ['the beeps are too loud']);
  assert.equal(p.log.all().length, 0);
});

test('a line the ride’s coach passed over goes too, and says so: on a ride most remarks are none of its questions', async () => {
  const p = await phone({ kind: 'ride' });
  p.say('the beeps are too loud', { act: 'ignore' });
  await p.words.tick({ all: true });
  assert.equal(p.rows()[0].text, '0:00 (maybe not to the coach): the beeps are too loud');
});

both('the account is deleted since: nothing is called saved', async (make) => {
  const p = await make();
  p.say('the rest is too long');
  await p.words.tick({ all: true });
  p.storage.setItem(K.homeSignIn, JSON.stringify({ ...p.card, person: 99 }));
  assert.equal(p.words.line(), '');
});

test('that it is off stays on this device', () => assert.equal(mayTravel?.(K.liftSend) ?? false, false));

// ---- who can read it ----
test('each row says whose it is, two people’s never meet, and one person’s go with their account', async () => {
  const a = await phone(), b = await phone({ h: a.h, who: 'other@example.com' });
  a.say('the rest is too long'); b.say('the clock is too small');
  await a.words.tick({ all: true }); await b.words.tick({ all: true });
  assert.deepEqual(a.rows().map((r) => [r.person, r.text.slice(r.text.lastIndexOf(': ') + 2)]), [[a.card.person, 'the rest is too long'], [b.card.person, 'the clock is too small']]);
  await a.h.fetch(`${HOME}/me`, { method: 'DELETE', headers: { authorization: `Bearer ${a.card.token}` } });
  assert.deepEqual(a.said(), ['the clock is too small']);
});

test('a page gone wrong can’t fill the database', async () => {
  const p = await phone();
  const post = (m) => p.h.fetch(`${HOME}/note`, { method: 'POST', headers: { authorization: `Bearer ${p.card.token}` }, body: JSON.stringify(m) }).then((r) => r.json());
  for (let i = 0; i < 500; i += 1) assert.equal((await post({ op: 'keep', id: `lift-1-${i}x`, text: 'a', last: 1 })).ok, true);
  assert.deepEqual(await post({ op: 'keep', id: 'lift-1-more', text: 'a', last: 1 }), { ok: false, why: 'full' });
  assert.equal((await post({ op: 'keep', id: 'lift-1-3x', text: 'a longer one', last: 2 })).ok, true);
  assert.ok(p.rows().some((r) => r.text === 'a longer one'));
});

test('what isn’t a note is turned down, and nobody without a sign-in gets that far', async () => {
  const p = await phone();
  const post = (m, token = p.card.token) => p.h.fetch(`${HOME}/note`, { method: 'POST', headers: { authorization: `Bearer ${token}` }, body: JSON.stringify(m) });
  for (const m of [{}, { id: 'lift-1-1' }, { id: 'lift-1-1', text: ' ', last: 1 }, { id: 'lift-1-1', text: 'a' }, { id: '1:lift-1-1', text: 'a', last: 1 }, { id: 'lift-1-1', text: { a: 1 }, last: 1 }]) assert.deepEqual(await (await post({ op: 'keep', ...m })).json(), { ok: false, why: 'bad' });
  assert.equal((await post({ op: 'keep', id: 'lift-1-1', text: 'a', last: 1 }, 'nobody')).status, 401);
  assert.equal(p.rows().length, 0);
});

test('the account page says that what they say is stored, who reads it and how to stop it', () => {
  const html = pageHtml({ where: { home: HOME }, me: null, mark: {}, counts: { ride: 0, lift: 0 }, said: '', at: '' });
  assert.match(html, /What you say to the coach<\/b> is kept with that ride or workout in your account, and your words are never public\./);
  assert.match(html, /public list of fixes gets that and when, picked from the app’s own words/); // ADR 0122
  assert.match(html, /switch this off/);
});

// home/remarks.js does write on the issue list, from fixed words of ours and never from these (ADR 0122, test/home-remarks.test.js)
test('nothing the site serves, and no other part of the server, knows a public way for words any more: no issue list, no relay, no invite', () => {
  const root = new URL('../../', import.meta.url);
  const live = [...readdirSync(root).filter((f) => /\.(html|css|js)$/.test(f)), ...['src/', 'src/home/', 'src/strength/', 'home/'].flatMap((d) => readdirSync(new URL(d, root)).filter((f) => f.endsWith('.js')).map((f) => d + f))].filter((f) => f !== 'home/remarks.js');
  for (const f of live) assert.doesNotMatch(readFileSync(new URL(f, root), 'utf8'), /api\.github\.com|issues\/new|script\.google\.com|GITHUB_KEY/, f);
});
