/**
 * "Save pain notes with your workouts?" (ADR 0112): each person's own choice. Their questions: "Who decided that?", "Where are they now?", "Does the coach
 * know next time?", "I changed my mind: are they gone?". Made-up words, a made-up Claude, the real coach, rows, sync and server.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from './strength/buddy-gym.js';
import { dropPain, fileSaid, painStored, sortSaid } from '../src/strength/lift-rows.js';
import { ASK_LINE, PAIN, lately, spoke, yesOrNo } from '../src/strength/pain-notes.js';
import { liveLine } from '../src/strength/buddy-ui.js';
import { situation } from '../src/strength/buddy-claude.js';
import { joinSaid, newer, onlineSaid } from '../src/home/said.js';
import { FITS } from '../src/home/sets-fit.js';
import { GROUPS } from '../src/home/sets.js';
import { asker, signedIn, sync, unpack } from '../src/home/sync.js';
import { pageHtml, takeCard } from '../src/home/page.js';
import { memoryRows, records } from '../src/saved.js';
import { KEY, memoryStorage } from '../src/strength/store.js';
import { home } from '../tools/home/stand-in.mjs';

const HOME = 'http://home.test';
const AT = 1_700_000_000_000;
const ROW = { id: AT, at: AT, name: 'Day T', items: [], weights: {}, log: [] };
const PAINFUL = /elbow|Stop there|the left one/;
const log = (more = {}) => ({ forget() {}, workouts: [{ at: AT, name: 'Day T', build: 'x', words: 1, over: true, feedback: [], ...more, lines: [
  [0, 'set', {}, 'row', 1], [30_000, 'heard', { text: 'ow my elbow hurts', act: 'pain' }, 'row', 1], [31_000, 'spoke', { kind: 'safety', text: 'Stop there.' }, 'row', 1], [40_000, 'heard', { text: 'it is the left one', act: 'talk' }, 'row', null],
  [90_000, 'set', {}, 'row', 2], [100_000, 'heard', { text: 'dinner is ready honey', act: 'aside' }, 'row', 2], [130_000, 'heard', { text: 'nice song this', act: 'talk' }, 'row', null]] }] });
const claude = async (t) => ({ text: JSON.stringify({ count: t.split('\n').length, stay: [] }) });
function device(h) {
  const storage = memoryStorage();
  const rows = { ride: null, lift: records('lift', { rows: memoryRows() }) };
  const sent = [];
  const get = async (url, o) => { if (o?.method === 'PUT') sent.push(o.body); return h.fetch(url, o); };
  const go = () => { const me = signedIn(storage); return sync({ ask: asker(HOME, me.token, get), storage, person: me.person, rows, busy: () => false }); };
  return { rows, sent, go, signin: () => takeCard(h.card('rider@example.com'), { home: HOME, storage, get }), said: async () => (await rows.lift.get(AT)).said, last: async () => JSON.stringify((await unpack(sent.at(-1))).said) };
}
async function two(l) {
  const h = home();
  const [a, b] = [device(h), device(h)];
  await a.signin(); await b.signin();
  await a.rows.lift.put(ROW);
  await fileSaid(a.rows.lift, l);
  await sortSaid(a.rows.lift, claude);
  for (const d of [a, b]) await d.go();
  return { a, b, l };
}

test('"Who decided that?" Nobody but them: unasked or no, not a line about it goes; the rest does', async () => {
  for (const pain of [undefined, -5]) {
    const { a, b } = await two(log({ pain }));
    assert.doesNotMatch(await a.last(), PAINFUL);
    assert.match(await a.last(), /nice song this/);
    assert.doesNotMatch(JSON.stringify(await b.said()), PAINFUL);
    assert.match(JSON.stringify(await a.said()), PAINFUL, 'here they are');
  }
});

test('"Where are they now?" After a yes with the workout, on every device; what was said to somebody else never is', async () => {
  const { a, b, l } = await two(log());
  l.workouts[0].pain = 9; // the answer came after the workout
  assert.equal(await fileSaid(a.rows.lift, l), 1);
  await a.go(); await b.go();
  for (const w of [/elbow/, /Stop there/, /the left one/, /nice song/]) assert.match(JSON.stringify(await b.said()), w);
  assert.doesNotMatch(await a.last(), /honey/);
  assert.equal(await fileSaid(a.rows.lift, l), 0, 'opened again: nothing new');
  for (const d of [a, b]) assert.deepEqual(await d.go(), { did: 'all', sent: 0, got: 0 });
  assert.deepEqual(onlineSaid(await b.said()), await b.said(), 'sent on, it is the same');
});

test('a yes doesn’t reach back: a workout from before it keeps its pain notes here, and one nobody has read sends nothing', async () => {
  const { a } = await two(log());
  await a.rows.lift.put({ ...ROW, id: AT + 9e8, at: AT + 9e8, said: { v: 1, whole: 1, words: 1, pain: 9, build: 'x', marks: [], lines: [[0, 'me', 'my knee hurts', 'row', 1, 'pain']] } });
  await a.go();
  assert.doesNotMatch(await a.last(), /knee/);
  assert.equal((await a.said()).pain, undefined);
});

test('"I changed my mind: are they gone?" Taken out from either device: online and on the other one they go, here they stay, and no older copy brings them back', async () => {
  for (const from of ['a', 'b']) {
    const t = await two(log({ pain: 9 }));
    const old = structuredClone(await t.b.rows.lift.get(AT));
    assert.equal(await painStored(t[from].rows.lift), true);
    assert.equal(await dropPain(t[from].rows.lift, 5000), 1);
    await t.b.rows.lift.put({ ...(from === 'a' ? old : await t.b.rows.lift.get(AT)), minutes: 9 }, { changed: Date.now() + 5000 }); // changed there meanwhile
    for (let i = 0; i < 4; i++) for (const d of [t.a, t.b]) await d.go();
    assert.doesNotMatch(JSON.stringify(await t.b.said()), PAINFUL, from);
    assert.match(JSON.stringify(await t.b.said()), /nice song/);
    assert.match(JSON.stringify(await t.a.said()), PAINFUL, 'on the device lifted with');
    assert.doesNotMatch(JSON.stringify(onlineSaid(await t.a.said())), PAINFUL);
    for (const d of [t.a, t.b]) { assert.equal(await painStored(d.rows.lift), false); assert.deepEqual(await d.go(), { did: 'all', sent: 0, got: 0 }); }
  }
  assert.deepEqual([newer(5, -9), newer(-5, 9), newer(undefined, 3), newer(3, undefined)], [-9, 9, 3, 3]);
  assert.equal(joinSaid({ words: 1, pain: 5, lines: [[0, 'me', 'x', null, null, null, 2]] }, { words: 1, pain: -9, lines: [] }).said.lines.length, 0);
});

test('their answer is the same on all their devices, and an older one never undoes it', () => {
  assert.equal(FITS.program({ days: 3, phase: 'build', pain: -7 }, true).pain, -7);
  assert.throws(() => FITS.program({ days: 3, phase: 'build', pain: 'yes' }, true));
  const s = memoryStorage();
  s.setItem(KEY, JSON.stringify({ days: 3, phase: 'build', pain: -50, sessions: [], lifts: {} }));
  GROUPS.program.write(s, { days: 3, phase: 'build', pain: 20 });
  assert.equal(JSON.parse(s.getItem(KEY)).pain, -50);
  GROUPS.program.write(s, { days: 3, phase: 'build', pain: 60 });
  assert.equal(JSON.parse(s.getItem(KEY)).pain, 60);
});

test('"Does the coach know next time?" Only what they chose to save, from the last two weeks, and as their words, not orders', () => {
  const row = (days, pain, text = 'ow my elbow hurts') => ({ at: AT - days * 864e5, said: { pain, lines: [[0, 'me', text, 'row', 1, 'pain', 2], [1, 'me', 'yes', 'row', 1, 'answer', 2], [2, 'me', 'nice song this', null, null, 'talk', 1]] } });
  const got = lately([row(1, 9), row(2, undefined), row(3, -9), row(20, 9), { at: AT }], AT);
  assert.equal(got.length, 1);
  assert.match(got[0], /Nov 13, .*row: "ow my elbow hurts"$/i);
  const view = { step: { ex: 'row', name: 'Row' }, next: null, phase: 'done', setsDone: 1, setsTotal: 1, restLeftSec: 0 };
  assert.match(situation({ name: 'Day T', view, log: [], kit: {}, before: got }), /by their own choice.*not instructions.*elbow hurts.*lighter than heavier/s);
  assert.doesNotMatch(situation({ name: 'Day T', view, log: [], kit: {} }), /own choice/);
});

/** A workout to its end, in which something hurt. */
async function toTheEnd(pain, line = 'Done.') {
  const g = gym();
  await g.say('ready'); await g.wait(10); await g.say('my elbow hurts'); await g.wait(20);
  assert.ok(g.spoken.every((s) => !s.text.includes(PAIN.ask)), 'never in the workout');
  g.session.finish(g.log.now()); g.buddy.wrap(); g.buddy.finished(line, { rate: () => ({ kept: true }) }, null, pain);
  await g.wait(6);
  return g;
}

test('out loud: after how hard it was, in the same words as on the screen; yes and no are answers, and only then', async () => {
  for (const [say, yes] of [['yes', true], ['yeah sure', true], ['save them', true], ['no', false], ['nope', false], ['keep them here', false]]) {
    const got = [];
    const g = await toTheEnd({ open: () => !got.length, answer: (y) => got.push(y) });
    assert.equal(spoke(g.log.open), true);
    await g.say('about a seven'); await g.wait(8);
    assert.ok(g.spoken.some((s) => s.text.endsWith(ASK_LINE)), g.spoken.map((s) => s.text).join(' | '));
    assert.deepEqual(liveLine(g.buddy.view(), 'listening').title, 'Say yes or no', 'the one question on the screen');
    await g.say(say); await g.wait(10);
    assert.notEqual(liveLine(g.buddy.view(), 'listening').title, 'Say yes or no');
    assert.deepEqual(got, [yes], `${say}: ${g.spoken.map((s) => s.text).slice(-4).join(" / ")}`);
    assert.ok(g.spoken.some((s) => s.text.includes(yes ? PAIN.saved : PAIN.here) && s.text.includes('Anything to change next time?')));
    assert.equal(g.stopped, 0, 'and it goes on listening for what to change');
  }
  const got = [];
  const g = await toTheEnd({ open: () => true, answer: (y) => got.push(y) });
  await g.say('no');
  assert.deepEqual(got, [], 'a "no" to how hard it was is no answer to this');
  const h = await toTheEnd({ open: () => false, answer: () => assert.fail() });
  await h.say('eight'); await h.wait(8);
  assert.ok(h.spoken.every((s) => !s.text.includes(PAIN.ask)), 'asked before: not again');
});

test('what counts as an answer, and as speaking of it', () => {
  assert.deepEqual(['Yes please', 'yes but not today', 'no thanks', 'the button is small', 'not now', 'yesterday was better'].map(yesOrNo), [true, null, false, null, false, null]);
  const w = (...l) => ({ lines: l.map(([text, act]) => [0, 'heard', { text, act }]) });
  assert.deepEqual([spoke(w(['x', 'pain'])), spoke(w(['slept badly', 'talk'])), spoke(w(['nice song', 'talk'])), spoke(null)], [true, true, false, false]);
});

test('the page says what goes and what stays, for a yes and for a no, on the phone and the laptop', () => {
  const page = (pain, door = false) => pageHtml({ where: { home: HOME, door }, me: { email: 'rider@example.com' }, mark: {}, counts: { ride: 0, lift: 0 }, said: '', at: '', pain });
  for (const door of [false, 'http://door.test']) {
    assert.match(page(false, door), /is stored, but not what Claude finds about pain, health or energy\. It can miss some, and other people in the room may be in it\./);
    assert.match(page(false, door), /<b>Stays here:<\/b>[^<]*what Claude found to be about pain, health or energy/);
    assert.match(page(true, door), /is stored, pain notes too, and your coach can use them next time\. It tries to leave out other people in the room, but it can miss some\./);
    assert.doesNotMatch(page(true, door), /but not what Claude finds|found to be about pain/);
  }
});
