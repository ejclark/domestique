/**
 * An idea from a workout (ADR 0110). The lifter's questions: "What can everybody read?", "Where do my own words go?", "Did it file twice?",
 * "I deleted it: is it gone there too?". The real server and sync, a made-up GitHub, made-up words. No real issue is ever filed here.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { aboutBody, behind, fault, halfOf, plainLine, plainRequest, quotes } from '../src/strength/idea.js';
import { fileIdea, ideaDoor, readIdea } from '../src/home/idea.js';
import { dropSaid, markFiled } from '../src/strength/lift-rows.js';
import { onlineSaid } from '../src/home/said.js';
import { asker, signedIn, sync } from '../src/home/sync.js';
import { takeCard } from '../src/home/page.js';
import { K, memoryRows, records } from '../src/saved.js';
import { memoryStorage } from '../src/strength/store.js';
import { createLocal } from '../tools/local/serve.mjs';
import { home } from '../tools/home/stand-in.mjs';

const HOME = 'http://home.test';
const AT = { home: HOME, notes: true };
const SAID = { v: 1, build: 'abc1234', whole: 1, marks: [{ id: 'm1', at: 60_000, lift: 'row', set: null, build: 'abc1234', kind: 'idea' }],
  lines: [[20_000, 'me', 'long before', 'row', 1, 'talk'], [40_000, 'me', 'these gloves are thick', 'row', 1, 'talk'], [60_000, 'me', 'note the start button is way too small for me', 'row', null, 'feedback'], [64_000, 'me', 'my elbow hurts when I reach for it', 'row', null, 'feedback'], [66_000, 'coach', 'Got it.', 'row', null], [80_000, 'me', 'ow that hurts', 'row', 2, 'pain'], [82_000, 'held', null, 'row', 2], [120_000, 'me', 'long after', 'row', 2, 'talk']] };
const LINES = () => behind(SAID, SAID.marks[0]);
const PUBLIC = 'Make the start button larger, so it can be pressed with gloves on.';

async function person(h = home(), who = 'rider@example.com') {
  const storage = memoryStorage();
  const get = (url, o) => h.fetch(url, o);
  assert.equal(await takeCard(h.card(who), { home: HOME, storage, get }), '');
  return { h, storage, get, gh: h.github, ask: ideaDoor(storage, AT, get), notes: () => h.db.prepare('SELECT * FROM notes').all() };
}
const send = (ask, more = {}) => fileIdea(ask, { workout: 5, mark: 'm1', line: PUBLIC, build: 'abc1234', half: halfOf(SAID.marks[0], LINES()), ...more });

test('"What goes with it?" The talk around the idea; what touches the body starts out left behind, and he can tick or untick each line', () => {
  assert.deepEqual(LINES().map((l) => [l.text, l.goes]), [['these gloves are thick', true], ['note the start button is way too small for me', true], ['my elbow hurts when I reach for it', false], ['Got it.', true], ['ow that hurts', false]]);
  const half = halfOf(SAID.marks[0], LINES());
  assert.doesNotMatch(JSON.stringify(half), /elbow|hurts/);
  assert.equal(half.left, 2, 'it says that something was left out, not what');
});

test('"What can everybody read?" One clean line, the version, and a reference: nothing of his words, the lift or the time', async () => {
  const { ask, gh, notes } = await person();
  const r = await send(ask);
  assert.equal(r.n, 41);
  assert.match(r.ref, /^[\w-]{22}$/);
  assert.equal(gh.calls.length, 1);
  const { title, body } = gh.calls[0].body;
  assert.ok(title.startsWith('Feedback: Make the start button'), 'the title that wakes the chat');
  assert.equal(body.split('\n').at(-1), `Context: ${r.ref}`);
  assert.ok(body.includes(PUBLIC));
  assert.doesNotMatch(title + body, /gloves are thick|way too small|elbow|row|60000|lift-5/);
  assert.equal(notes()[0].workout, '5');
  assert.doesNotMatch(JSON.stringify(notes().map(({ body: b, ...n }) => n)), /gloves|button/, 'the server keeps the words squeezed, as they came');
});

test('"Where do my own words go?" To him, on any device signed in as him; to anybody else it is as if there were none', async () => {
  const me = await person();
  const { ref } = await send(me.ask);
  assert.deepEqual((await readIdea(me.ask, ref)).lines.map((l) => l[2]), ['these gloves are thick', 'note the start button is way too small for me', 'Got it.']);
  const phone = await person(me.h);
  assert.equal((await readIdea(phone.ask, ref)).lines.length, 3);
  const other = await person(me.h, 'partner@example.com');
  assert.equal(await readIdea(other.ask, ref), null);
  const [theirs, madeUp, none] = [await me.h.fetch(`${HOME}/note/${ref}`, { headers: { authorization: `Bearer ${signedIn(other.storage).token}` } }), await me.h.fetch(`${HOME}/note/${'x'.repeat(22)}`, { headers: { authorization: `Bearer ${signedIn(me.storage).token}` } }), await me.h.fetch(`${HOME}/note/${ref}`)];
  assert.deepEqual([theirs.status, await theirs.text()], [madeUp.status, await madeUp.text()], 'the same answer as for one that was never there');
  assert.equal(none.status, 401);
});

test('"Did it file twice?" Not when he taps again, not from another device, not when GitHub’s answer was lost on the way', async () => {
  const { ask, gh, h, notes } = await person();
  const first = await send(ask);
  assert.deepEqual(await send(ask), first);
  assert.equal(gh.calls.length, 1);
  gh.cut = true; // GitHub files it, and the server never hears
  assert.ok((await send(ask, { mark: 'm2' })).why);
  gh.cut = false;
  assert.ok((await send(ask, { mark: 'm2' })).why, 'it may still be on its way');
  h.db.exec('UPDATE notes SET at = 0 WHERE issue IS NULL');
  const again = await send(ask, { mark: 'm2' });
  assert.equal(again.n, 42);
  assert.equal(gh.calls.length, 2, 'found by its reference, not filed again');
  assert.equal((await readIdea(ask, again.ref)).lines.length, 3, 'and its words are there');
  gh.down = true; // GitHub never got it
  assert.ok((await send(ask, { mark: 'm3' })).why);
  gh.down = false;
  h.db.exec('UPDATE notes SET at = 0 WHERE issue IS NULL');
  assert.equal((await send(ask, { mark: 'm3' })).n, 43);
  assert.equal(notes().length, 3);
});

test('GitHub says no: nothing is kept, and he is told that it didn’t get through', async () => {
  const { ask, gh, notes } = await person();
  gh.status = 403;
  assert.match((await send(ask)).why, /didn’t get through/);
  assert.equal(notes().length, 0);
});

test('words that can’t be taken are refused whole, before anything is filed', async () => {
  const { ask, gh, notes } = await person();
  for (const context of [{ workout: 'x', body: 'aaaa' }, { workout: '5', body: '' }, { workout: '5', body: '%%%' }, { workout: '5', body: 'a'.repeat(40_004) }, { workout: 5, body: 'aaaa' }]) {
    const r = await (await ask('/note', { method: 'POST', body: JSON.stringify({ op: 'add', id: 'lift-5-m9', line: PUBLIC, context }) })).json();
    assert.deepEqual(r, { ok: false, why: 'bad' });
  }
  assert.deepEqual([gh.calls.length, notes().length], [0, 0]);
});

test('"I deleted it: is it gone there too?" Deleting what was said, throwing the workout away, taking the issue back, deleting the account', async () => {
  const me = await person();
  const rows = { ride: null, lift: records('lift', { rows: memoryRows() }) };
  const go = () => sync({ ask: asker(HOME, signedIn(me.storage).token, me.get), storage: me.storage, person: 1, rows, busy: () => false });
  for (const id of [5, 6, 7]) {
    await rows.lift.put({ id, at: id, name: 'Day', said: SAID });
    const r = await send(me.ask, { workout: id });
    await markFiled(rows.lift, id, 'm1', { issue: r.n, ref: r.ref });
    assert.equal(onlineSaid((await rows.lift.get(id)).said).marks[0].ref, r.ref, 'another device can ask for the words by it');
  }
  await go();
  const left = () => me.notes().filter((n) => n.body).map((n) => n.workout);
  await dropSaid(rows.lift, 5);
  assert.equal((await go()).did, 'all');
  assert.deepEqual(left(), ['6', '7']);
  await rows.lift.put({ ...await rows.lift.get(6), discarded: Date.now() });
  await go();
  assert.deepEqual(left(), ['7']);
  await me.ask('/note', { method: 'POST', body: JSON.stringify({ op: 'back', id: 'lift-7-m1' }) });
  assert.deepEqual(left(), []);
  assert.equal(me.notes().length, 3, 'which note became which issue stays');
  const other = await person(me.h, 'partner@example.com');
  assert.ok((await send(other.ask, { workout: 5 })).n, 'two lifts may begin in the same moment');
  await me.ask('/note', { method: 'POST', body: JSON.stringify({ op: 'forget', workout: '5' }) });
  assert.equal(left().length, 1, 'only his own');
  await me.ask('/me', { method: 'DELETE' });
  assert.deepEqual([me.notes().length, me.h.db.prepare('SELECT count(*) n FROM forgotten').get().n], [1, 0]);
});

/** One device of a person, with its own lifts. */
async function lifter(h) {
  const me = await person(h);
  const rows = { ride: null, lift: records('lift', { rows: memoryRows() }) };
  return { ...me, rows, go: () => sync({ ask: asker(HOME, signedIn(me.storage).token, me.get), storage: me.storage, person: 1, rows, busy: () => false }), kept: () => me.notes().filter((n) => n.body).length };
}
const file = async (d, id = 5) => { const r = await send(d.ask, { workout: id }); await markFiled(d.rows.lift, id, 'm1', { issue: r.n, ref: r.ref }); return r; };
/** The database says no once, to the step that empties. */
const failOnce = (h, re) => { const { prepare } = h.env.DB; let n = 1; h.env.DB.prepare = (sql) => { const st = prepare(sql); return re.test(sql) && n-- > 0 ? { bind: () => ({ run: async () => { throw new Error('busy'); } }) } : st; }; };

test('"And if something goes wrong while it is deleted?" Asked again until it is gone; never called done before', async () => {
  for (const how of ['words', 'workout']) {
    const d = await lifter(home());
    await d.rows.lift.put({ id: 5, at: 5, said: SAID });
    await file(d);
    await d.go();
    if (how === 'words') await dropSaid(d.rows.lift, 5); else await d.rows.lift.put({ ...await d.rows.lift.get(5), discarded: Date.now() });
    failOnce(d.h, how === 'words' ? /UPDATE notes SET body = NULL/ : /INSERT INTO rows/);
    assert.notEqual((await d.go()).did, 'all', how);
    for (let i = 0; i < 3; i++) await d.go();
    assert.equal(d.kept(), 0, how);
  }
});

test('filed before the workout was copied, then thrown away: the words behind it go too, and nothing of the workout is sent', async () => {
  const d = await lifter(home());
  await d.rows.lift.put({ id: 5, at: 5, name: 'Day', said: SAID });
  const { ref } = await file(d);
  await d.rows.lift.put({ ...await d.rows.lift.get(5), discarded: Date.now() });
  await d.go();
  assert.deepEqual([d.kept(), await readIdea(d.ask, ref), d.h.db.prepare('SELECT body FROM rows').get().body], [0, null, null]);
});

test('deleted on one device, filed from another that hasn’t heard, or by a try that was cut off before: the line goes, the words don’t come back', async () => {
  for (const how of ['words', 'workout']) {
    const h = home();
    const [a, b] = [await lifter(h), await lifter(h)];
    await a.rows.lift.put({ id: 5, at: 5, said: SAID });
    await a.go();
    await b.go();
    if (how === 'words') await dropSaid(b.rows.lift, 5); else await b.rows.lift.put({ ...await b.rows.lift.get(5), discarded: Date.now() });
    await b.go();
    assert.ok((await file(a)).n);
    assert.equal(a.kept(), 0, how);
  }
  const d = await lifter(home());
  d.gh.down = true;
  assert.ok((await send(d.ask)).why);
  d.gh.down = false;
  await d.ask('/note', { method: 'POST', body: JSON.stringify({ op: 'forget', workout: '5' }) });
  d.h.db.exec('UPDATE notes SET at = 0');
  assert.ok((await send(d.ask)).n);
  assert.equal(d.kept(), 0);
});

test('"back", and GitHub says no: the words are gone all the same', async () => {
  const me = await person();
  await send(me.ask);
  me.gh.status = 410;
  await me.ask('/note', { method: 'POST', body: JSON.stringify({ op: 'back', id: 'lift-5-m1' }) }).catch(() => {});
  assert.equal(me.notes()[0].body, null);
});

test('a stranger who copies the reference into an issue of their own gets nothing of it, nor does a gateway’s error file a second one', async () => {
  const me = await person();
  me.gh.cut = true;
  await send(me.ask);
  me.gh.cut = false;
  const [{ ref }] = me.notes();
  me.gh.issues.unshift({ number: 666, body: `hello\nContext: ${ref}` });
  me.h.db.exec('UPDATE notes SET at = 0');
  assert.equal((await send(me.ask)).n, 41);
  const you = await person();
  const real = you.h.env.FETCH;
  let first = true;
  you.h.env.FETCH = async (url, o) => { const r = await real(url, o); if (o.method !== 'POST' || !first) return r; first = false; return new Response('bad gateway', { status: 502 }); };
  assert.ok((await send(you.ask)).why);
  you.h.db.exec('UPDATE notes SET at = 0');
  assert.equal((await send(you.ask)).n, 41);
  assert.equal(you.gh.issues.length, 1);
});

test('an account deleted while its idea was still on the way: nothing is kept, nothing is filed', async () => {
  const me = await person();
  let go;
  const wait = new Promise((r) => { go = r; });
  const words = new TextEncoder().encode(JSON.stringify({ op: 'add', id: 'lift-5-m1', line: PUBLIC, build: 'x', context: { workout: '5', body: btoa('words') } }));
  const body = new ReadableStream({ async pull(c) { await wait; c.enqueue(words); c.close(); } });
  const late = me.h.fetch(`${HOME}/note`, { method: 'POST', body, duplex: 'half', headers: { authorization: `Bearer ${signedIn(me.storage).token}` } });
  await new Promise((r) => setTimeout(r, 20));
  await me.ask('/me', { method: 'DELETE' });
  go();
  assert.equal((await (await late).json()).ok, false);
  assert.deepEqual([me.notes().length, me.gh.calls.length], [0, 0]);
});

test('signed out, or copying off: there is no way to file it from here, so the page offers GitHub’s own', async () => {
  const me = await person();
  me.storage.setItem(K.homeOff, '1');
  assert.equal(ideaDoor(me.storage, AT, me.get), null);
  assert.equal(ideaDoor(memoryStorage(), AT), null);
  assert.equal(ideaDoor(memoryStorage(), { home: null }), null);
});

test('the line Claude writes stands in the box only if it is clean; the lifter’s own line gets a second look, never a no', () => {
  const lines = LINES();
  const wrote = (line) => plainLine({ text: JSON.stringify({ line }) }, lines);
  assert.equal(wrote(PUBLIC), PUBLIC);
  for (const bad of ['The start button is way too small for me', 'Bigger button: his elbow hurts', 'Bigger button, says my wife Anna', 'Call 563-555-0142 about the button', 'Bigger button for 45 lb sets', 'He slept badly, make the button bigger', '']) assert.equal(wrote(bad), '', bad);
  for (const r of [{}, undefined, { text: 'no json' }, { error: 'busy' }]) assert.equal(plainLine(r, lines), '');
  assert.equal(fault('The start button is way too small for me', lines, { own: true }), '');
  assert.match(fault('My elbow hurts at that button', lines, { own: true }), /everybody can read it/);
  assert.match(fault('Ask my wife Anna about it', lines, { own: true }), /personal/);
  assert.match(fault(' ', lines, { own: true }), /in a line/);
  assert.match(fault('ab '.repeat(90), lines, { own: true }), /240/);
  assert.deepEqual([quotes('one two three four', [{ text: 'one two three four' }]), quotes('One, two three four five!', [{ text: 'so one two three four five' }])], [false, true]);
  assert.deepEqual(['put the bar back', 'a bigger button', 'I slept badly', 'taking new meds'].map(aboutBody), [true, false, true, true]);
  assert.match(JSON.stringify(plainRequest('words')), /They said: words/);
});

test('from the laptop: an idea from a lift and letting go of its words go on to the home, a ride’s feedback doesn’t', async () => {
  const got = [];
  const l = createLocal({ port: 18_765, ask: null, keeper: { save: async () => ({}) }, plain: async (said) => ({ text: JSON.stringify({ line: `clean ${said}` }) }), sort: async (said) => ({ text: `sorted ${said}` }), home: { url: HOME, door: 'http://door.test', get: async (url, o) => { got.push([o.method, url, String(o.body ?? '')]); return Response.json({ ok: true, n: 1 }); } } });
  await l.listen();
  try {
    const post = (body) => fetch('http://localhost:18765/local/home/note', { method: 'POST', headers: { 'sec-fetch-site': 'same-origin', authorization: 'Bearer x' }, body: JSON.stringify(body) }).then((r) => r.status);
    assert.deepEqual([await post({ op: 'add', id: 'lift-5-m1', line: 'x' }), await post({ op: 'forget', workout: '5' }), await post({ op: 'add', id: 'a-ride-note-1', line: 'x' }), await post({ op: 'back', id: 'lift-5-m1' }), await post('x'), await post({ op: 'add', id: 'lift-5-m1', lines: ['a', 'b'] })], [200, 200, 404, 404, 404, 404]);
    assert.equal(got.length, 2);
    const plain = (headers, body = { said: 'words' }) => fetch('http://localhost:18765/local/plain', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:18765', ...headers }, body: JSON.stringify(body) });
    assert.deepEqual(await (await plain({ 'x-coach-laptop': l.mark })).json(), { text: '{"line":"clean words"}' });
    assert.deepEqual(await (await fetch('http://localhost:18765/local/sort', { method: 'POST', headers: { 'content-type': 'application/json', origin: 'http://localhost:18765', 'x-coach-laptop': l.mark }, body: '{"said":"1. You: hi"}' })).json(), { text: 'sorted 1. You: hi' });
    assert.equal((await plain({})).status, 403, 'only for its own page');
    assert.equal((await plain({ 'x-coach-laptop': l.mark }, { said: 5 })).status, 400);
  } finally {
    l.server.closeAllConnections?.();
    l.server.close();
  }
});
