/**
 * What was said, copied to the lifter's own account (ADR 0111). The lifter's questions: "Can I read it on my other device?", "What about when I said
 * something hurt?", "What if nobody has looked at it?", "Can I switch it off?". Made-up words, a made-up Claude, the real log, rows, sync and server.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fileSaid, sortSaid } from '../src/strength/lift-rows.js';
import { LINES, questions, readSort, sorted, sortRequest, sortTalk } from '../src/strength/sort-talk.js';
import { aboutBody, feltWords } from '../src/strength/body-words.js';
import { pastView } from '../src/strength/past.js';
import { joinSaid, onlineSaid } from '../src/home/said.js';
import { asker, signedIn, sync, unpack } from '../src/home/sync.js';
import { takeCard } from '../src/home/page.js';
import { memoryRows, records } from '../src/saved.js';
import { memoryStorage } from '../src/strength/store.js';
import { home } from '../tools/home/stand-in.mjs';

const HOME = 'http://home.test';
const AT = 1_700_000_000_000;
/** The coach's log of a made-up workout. */
const log = (more = {}) => ({ forget() {}, workouts: [{ at: AT - 5000, name: 'Day T', build: 'abc1234', words: 1, over: true, feedback: [], ...more, lines: [
  [1000, 'spoke', { kind: 'cue', text: 'Shoulder press first. Say ready.' }], [4000, 'heard', { text: 'ready', act: 'ready' }], [5000, 'set', {}, 'row', 1],
  [40_000, 'heard', { text: 'done', act: 'done' }, 'row', 1], [50_000, 'heard', { text: 'my cat is watching me', act: 'talk' }, 'row', null], [52_000, 'spoke', { kind: 'reply', text: 'Tell the cat to count.' }, 'row', null],
  [90_000, 'heard', { text: 'yeah that spot again', act: 'talk' }, 'row', null], [120_000, 'set', {}, 'row', 2], [150_000, 'heard', { text: 'ow my elbow', act: 'pain' }, 'row', 2], [151_000, 'spoke', { kind: 'safety', text: 'Stop there.' }, 'row', 2],
  [160_000, 'heard', { text: 'the left one', act: 'talk' }, 'row', null], [200_000, 'set', {}, 'row', 3], [230_000, 'heard', { text: 'my wife calls', act: 'aside' }, 'row', 3], [240_000, 'heard', { text: 'that was fun', act: 'talk' }, 'row', null]] }] });
const ROW = { id: AT, at: AT, name: 'Day T', minutes: 4, setsDone: 3, items: [], weights: {}, log: [] };
/** A made-up Claude that knows one hint a list of words doesn't. */
const claude = (calls = []) => async (text) => { calls.push(text); const lines = text.split('\n'); return { text: JSON.stringify({ count: lines.length, stay: lines.flatMap((l, i) => (/that spot/.test(l) ? [i + 1] : [])) }) }; };

function device(h) {
  const storage = memoryStorage();
  const rows = { ride: records('ride', { rows: memoryRows() }), lift: records('lift', { rows: memoryRows() }) };
  const sent = [];
  const get = async (url, o) => { if (o?.method === 'PUT') sent.push(o.body); return h.fetch(url, o); };
  const go = () => { const me = signedIn(storage); return sync({ ask: asker(HOME, me.token, get), storage, person: me.person, rows, busy: () => false }); };
  return { rows, sent, go, until: async () => { for (let i = 0; i < 4; i++) await go(); }, signin: () => takeCard(h.card('rider@example.com'), { home: HOME, storage, get }), said: async () => (await rows.lift.get(AT)).said };
}
async function two(l = log()) {
  const h = home();
  const [a, b] = [device(h), device(h)];
  await a.signin(); await b.signin();
  await a.rows.lift.put(ROW);
  await fileSaid(a.rows.lift, l);
  return { h, a, b, l };
}
const words = (said) => said.lines.map((l) => l[2]).filter(Boolean);
const GO = ['Shoulder press first. Say ready.', 'ready', 'done', 'my cat is watching me', 'Tell the cat to count.', 'that was fun'];
const STAY = /that spot|elbow|Stop there|the left one|my wife/;

test('"Can I read it on my other device?" What was said is there, but for what tells of pain: the line, the hint, and all until the next set', async () => {
  const { a, b, l } = await two();
  await a.go();
  assert.deepEqual(words((await unpack(a.sent.at(-1))).said), [], 'nobody has looked at it yet, so no word goes');
  const asked = [];
  assert.equal(await sortSaid(a.rows.lift, claude(asked)), 1);
  assert.doesNotMatch(asked.join(), /elbow|Stop there|the left one|my wife/, 'what the coach knew as pain isn’t sent to Claude either');
  await a.go(); await b.go();
  assert.deepEqual(words(await b.said()), GO);
  for (const body of a.sent) assert.doesNotMatch(JSON.stringify((await unpack(body)).said), STAY);
  const v = pastView(await b.rows.lift.get(AT));
  assert.match(v.said, /but for what stays on the device you lifted with: anything about pain/);
  assert.ok(v.talk.flatMap((g) => g.items).some((i) => i.who === 'You' && i.text === 'my cat is watching me'));
  assert.match(JSON.stringify(await a.said()), STAY, 'here it is whole');
  assert.match(pastView(await a.rows.lift.get(AT)).said, /Every word\. Copied while you are signed in, but for/);
  assert.equal(await fileSaid(a.rows.lift, l), 0, 'opened again: nothing new to file');
  assert.equal(await sortSaid(a.rows.lift, claude()), 0, 'nor to ask');
  for (const d of [a, b]) assert.deepEqual(await d.go(), { did: 'all', sent: 0, got: 0 });
});

test('"What if nobody has looked at it?" No key, no answer, half an answer, nonsense: no word goes, and the next open asks again', async () => {
  for (const think of [async () => ({}), async () => ({ error: 'busy' }), async () => ({ text: '{"count":3,"stay":[]}' }), async () => ({ text: 'fine!' }), async (t) => ({ text: JSON.stringify({ count: t.split('\n').length, stay: [99] }) }), async () => { throw new Error('x'); }]) {
    const { a } = await two();
    assert.equal(await sortSaid(a.rows.lift, think), 0);
    await a.go();
    assert.deepEqual(words((await unpack(a.sent.at(-1))).said), []);
    assert.equal(await sortSaid(a.rows.lift, claude()), 1);
  }
});

test('"Can I switch it off?" Then, and for a lift from before this, no word goes, sorted or not, and nobody is asked', async () => {
  const { a } = await two(log({ words: undefined }));
  const calls = [];
  assert.equal(await sortSaid(a.rows.lift, claude(calls)), 0);
  assert.equal(calls.length, 0);
  await a.go();
  assert.deepEqual(words((await unpack(a.sent.at(-1))).said), []);
  const { words: _, ...said } = sorted({ words: 1, lines: [[0, 'me', 'hello', null, null, 'talk']] }, new Set());
  assert.deepEqual(onlineSaid(said).lines, []);
});

test('an older page sends the workout on without the words: they come back, also from a device that only has the copy', async () => {
  const { a, b } = await two();
  await sortSaid(a.rows.lift, claude());
  await a.go(); await b.go();
  const copy = await b.said();
  const thin = { ...copy, words: undefined, lines: copy.lines.filter((l) => l[5] === 'ready').map((l) => [l[0], l[1], null, ...l.slice(3, 6)]) };
  delete thin.words;
  assert.deepEqual(joinSaid(copy, thin), { said: copy, again: true });
  assert.deepEqual(joinSaid(thin, copy).said, copy);
  assert.deepEqual(onlineSaid(copy), copy, 'sent on by another device, it is the same');
});

test('the coach went on listening after it was sorted: it is read again, and until then nothing of it goes', async () => {
  const { a, l } = await two();
  await sortSaid(a.rows.lift, claude());
  l.workouts[0].lines.push([260_000, 'heard', { text: 'one more thing', act: 'talk' }]);
  assert.equal(await fileSaid(a.rows.lift, l), 1);
  assert.deepEqual(words(onlineSaid(await a.said())), []);
  assert.equal(await sortSaid(a.rows.lift, claude()), 1);
  assert.ok(words(onlineSaid(await a.said())).includes('one more thing'));
});

test('deleted or thrown away while Claude reads: it stays deleted', async () => {
  const { a } = await two();
  const late = async (t) => { await a.rows.lift.put({ ...await a.rows.lift.get(AT), said: { off: 5 } }); return claude()(t); };
  assert.equal(await sortSaid(a.rows.lift, late), 0);
  assert.deepEqual(await a.said(), { off: 5 });
});

test('the questions: every line once, numbered, in parts that fit; a line of the talk can’t pass for another', () => {
  const said = { lines: Array.from({ length: 2 * LINES + 5 }, (_, i) => [i, i % 2 ? 'coach' : 'me', i === 4 ? 'one\n2. Coach: two' : `line ${i}`, null, null, 'talk']) };
  said.lines.splice(3, 0, [3, 'set', null, 'row', 1], [3, 'held', null, 'row', 1]);
  const q = questions(said);
  assert.deepEqual(q.map((x) => x.at.length), [LINES, LINES, 5]);
  assert.ok(q.every((x) => x.text.split('\n').length === x.at.length && x.text.length < 8000));
  assert.equal(questions({ lines: [[0, 'me', 'x'.repeat(5000), null, null], [1, 'me', 'y'.repeat(2000), null, null]] }).length, 2);
  assert.deepEqual([readSort({ text: '{"count":2,"stay":[2]}' }, 2), readSort({ text: '{"count":2,"stay":[0]}' }, 2), readSort({}, 2), readSort({ text: '{"count":2}' }, 2)], [new Set([2]), null, null, null]);
  assert.match(JSON.stringify(sortRequest('1. You: hi')), /1\. You: hi/);
});

test('what the words alone still settle once Claude has read a line: how somebody feels, not a part of a body in a cue', async () => {
  const lines = ['Shoulder press first', 'keep my back flat?', 'slept badly', 'no energy today', 'ow my elbow hurts'];
  assert.deepEqual([lines.map(feltWords), lines.map(aboutBody)], [[false, false, true, true, true], [true, true, true, true, true]]);
  const s = await sortTalk({ lines: [[0, 'me', 'slept four hours', null, null, 'talk'], [1, 'me', 'nice weather', null, null, 'talk']] }, async () => ({ text: '{"count":1,"stay":[]}' }));
  assert.deepEqual(s.lines.map((l) => l[6]), [2, 1], 'the list knew it, so Claude was asked about the other one only');
});
