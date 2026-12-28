/**
 * A workout kept like a meeting (ADR 0109). The lifter's questions: "What did I do, and what did I say?", "Where did my words go?", "Is it on my
 * other device?", "Did an old page lose it?", "I deleted it: is it gone everywhere?". The real coach, log, rows, sync and server; every word made up.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gunzipSync } from 'node:zlib';
import { gym, says, WORKOUT } from './strength/buddy-gym.js';
import { liftDetail, dropSaid, fileSaid } from '../src/strength/lift-rows.js';
import { EXERCISES } from '../src/strength/library.js';
import { BuddyLog } from '../src/strength/buddy-log.js';
import { pastList, pastView } from '../src/strength/past.js';
import { isOf, saidOf, toFile } from '../src/strength/said.js';
import { MARK_KINDS, SAFE_ACTS, joinSaid, onlineSaid } from '../src/home/said.js';
import { asker, forTheRoad, signedIn, sync, unpack } from '../src/home/sync.js';
import { takeCard } from '../src/home/page.js';
import { memoryRows, records } from '../src/saved.js';
import { memoryStorage } from '../src/strength/store.js';
import { home } from '../tools/home/stand-in.mjs';

const HOME = 'http://home.test';
const TV = 'tonight at nine the detective returns to the harbor';
const PAIN = 'ow my elbow hurts';

/** A made-up workout, talked through: a chat, the television, an idea, pain, an answer that brings the elbow up again later, and a last word after it all. */
async function workout({ room: named = false, at = 1_700_000_000_000 } = {}) {
  const g = gym({ room: named, at, reply: (_, n) => says(n > 1 ? 'Mind the elbow on this one.' : 'Fair enough.') });
  const to = (line) => g.say(named ? `coach ${line}` : line);
  const set = async () => { await to('ready'); await g.wait(45); await to('done'); await g.wait(6); };
  await to('ready');
  await g.wait(20);
  await g.say(TV);
  await g.wait(25);
  await to('done');
  await g.wait(8);
  await to('feedback the start button is too small to hit');
  await g.wait(8);
  await to('more rest');
  await g.wait(60);
  await set();
  await g.wait(60);
  await to('ready');
  await g.wait(10);
  await to(PAIN);
  await g.wait(12);
  await to('it is fine carry on');
  await g.wait(60);
  await set();
  await to('what do you think about my form today');
  await g.wait(90);
  const { session } = g;
  if (session.phase !== 'finished') session.finish(g.log.now());
  g.buddy.finished('Done.');
  const row = { id: session.startedAt, at: session.startedAt, name: WORKOUT.name, minutes: 12, setsDone: session.log.length, setsPlanned: 4, ...liftDetail(WORKOUT, { row: { weight: 25 } }, session) };
  g.log.isOf(row.at);
  await g.wait(5);
  await to('the elbow was sore all week honestly');
  await g.wait(15);
  g.buddy.stop();
  return { g, row };
}
const rowsWith = async (row) => { const r = records('lift', { rows: memoryRows() }); await r.put(row); return r; };
const every = (v) => (Array.isArray(v) ? v.flatMap(every) : v && typeof v === 'object' ? Object.values(v).flatMap(every) : typeof v === 'string' ? [v] : []);
const ALLOWED = new Set([...SAFE_ACTS, ...MARK_KINDS, ...Object.keys(EXERCISES), 'me', 'set', 'test', 'm1', 'm2', 'm3']);

for (const named of [false, true]) {
  const where = named ? 'on the laptop, called by name' : 'on the phone';
  test(`"What did I say?" ${where}: every word is kept with the workout, on this device`, async () => {
    const { g, row } = await workout({ room: named });
    const rows = await rowsWith(row);
    assert.equal(await fileSaid(rows, g.log), 1);
    assert.equal(await fileSaid(rows, g.log), 0, 'twice changes nothing');
    const { said } = await rows.get(row.id);
    const mine = said.lines.filter((l) => l[1] === 'me').map((l) => l[2]);
    for (const w of ['more rest', PAIN, 'the start button is too small', 'about my form', 'sore all week']) assert.ok(mine.some((t) => t.includes(w)), `${w}: ${mine.join(' | ')}`);
    assert.equal(mine.some((t) => t.includes('detective')), !named, 'called by name, the television is known for what it is: no words of it, not even here');
    if (named) assert.ok(said.lines.some((l) => l[1] === 'held' && l[2] === null), 'only that something was said, and when');
    assert.ok(said.marks.length >= 1);
    assert.deepEqual([said.marks[0].lift, said.marks[0].kind], ['goblet-squat', 'idea']);
    const done = said.lines.find((l) => l[5] === 'done');
    assert.deepEqual(done.slice(3, 5), ['goblet-squat', 1], 'the set it ended, not the rest it began');
  });

  test(`"Where did my words go?" ${where}: online is no word anybody said, and nothing that tells pain from the television`, async () => {
    const { g, row } = await workout({ room: named });
    const rows = await rowsWith(row);
    await fileSaid(rows, g.log);
    const { said } = forTheRoad('lift', await rows.get(row.id));
    for (const w of every(said)) assert.ok(ALLOWED.has(w), `"${w}" went online`);
    assert.ok(said.lines.some((l) => l[5] === 'more') && said.lines.some((l) => l[1] === 'set'), 'the short asks and the sets do');
    assert.equal(said.whole, undefined);
    assert.ok(said.lines.every(([ms]) => ms % 1000 === 0), 'to the second');
    assert.equal(said.lines.some((l) => ['done', 'number', 'log'].includes(l[5])), false, 'nor what ended a set: the one without would be the one that hurt');
    const pain = (await rows.get(row.id)).said.lines.find((l) => l[2] === PAIN || l[2]?.includes('elbow hurts'));
    assert.equal(pain[5], 'pain', 'the coach knew');
    assert.equal(said.lines.some((l) => l[5] && !SAFE_ACTS.includes(l[5])), false, 'and says so nowhere online');
  });
}

test('a new kind of line, or a field nobody thought of, never goes online by itself', () => {
  const out = onlineSaid({ v: 1, build: 'a b<c>', whole: 1, extra: 'words', lines: [[1, 'me', 'my knee', 'row', 1, 'knee'], [2, 'whisper', 'secret', 'row', 1], [3, 'set', 'words', 'My Row!', 'two']], marks: [{ id: 'm1', at: 5, lift: 'row', set: 1, kind: 'my knee', note: 'words', ref: 'short' }, { id: 'words here' }] });
  assert.deepEqual(out, { v: 1, build: 'unknown', lines: [[0, 'set', null, null, null]], marks: [{ id: 'm1', at: 0, lift: 'row', set: 1, build: 'unknown', kind: 'idea' }] });
  for (const said of [{ lines: [null, 4, [1, 'set', null, 'row', 1]], marks: [null, 'x'] }, { lines: 5, marks: {} }]) assert.doesNotThrow(() => onlineSaid(said), 'one bad row keeps no other from being copied');
});

test('"Can anybody tell which set hurt?" A set that pain ended and one that "done" ended leave the same online, to the second', () => {
  const begun = [[0, 'set', null, 'row', 1]];
  const next = [[90_000, 'me', 'more rest', 'row', null, 'more'], [160_000, 'set', null, 'row', 2]];
  const ends = [[[40_000, 'me', PAIN, 'row', 1, 'pain'], [41_000, 'coach', 'Stop there.', 'row', null]], [[40_000, 'me', 'done', 'row', 1, 'done'], [41_000, 'coach', 'Nice.', 'row', null]], [[40_000, 'me', 'nine', 'row', 1, 'number']], [[40_000, 'held', null, 'row', 1]], []];
  const online = ends.map((end) => JSON.stringify(onlineSaid({ v: 1, build: 'x', whole: 1, lines: [...begun, ...end, ...next], marks: [] })));
  assert.equal(new Set(online).size, 1);
});

function device(h) {
  const storage = memoryStorage();
  const rows = { ride: records('ride', { rows: memoryRows() }), lift: records('lift', { rows: memoryRows() }) };
  const sent = [];
  const get = async (url, o) => { if (o?.method === 'PUT') sent.push(o.body); return h.fetch(url, o); };
  const go = () => { const me = signedIn(storage); return sync({ ask: asker(HOME, me.token, get), storage, person: me.person, rows, busy: () => false }); };
  return { rows, sent, signin: () => takeCard(h.card('rider@example.com'), { home: HOME, storage, get }), go, until: async () => { let r; for (let i = 0; i < 4 && r?.did !== 'all'; i++) r = await go(); return r; } };
}
async function two() {
  const h = home();
  const [a, b] = [device(h), device(h)];
  await a.signin(); await b.signin();
  const { g, row } = await workout();
  await a.rows.lift.put(row);
  await fileSaid(a.rows.lift, g.log);
  await a.go(); await b.go();
  return { h, a, b, id: row.id, whole: (await a.rows.lift.get(row.id)).said };
}

test('"Is it on my other device?" The notes, when each set began and what was asked for; it says where the words are', async () => {
  const { a, b, id } = await two();
  const v = pastView(await b.rows.lift.get(id));
  assert.match(v.did.map((d) => `${d.name}: ${d.text}`).join('; '), /Goblet squat: 25 lb.*10 and 10 reps/);
  assert.match(v.said, /on the device you lifted with/);
  const lines = v.talk.flatMap((t) => t.items.map((i) => i.text));
  assert.ok(lines.includes('You asked for more rest'));
  for (const body of a.sent) assert.doesNotMatch(JSON.stringify((await unpack(body)).said), /elbow|detective|button/);
  assert.match(pastView(await a.rows.lift.get(id)).said, /Every word, on this device only/);
});

test('"Did an old page lose it?" One that doesn’t know the field changes the workout: no line is lost, here, there or online', async () => {
  const { a, b, id, whole } = await two();
  const { said, ...old } = await b.rows.lift.get(id);
  await b.rows.lift.put({ ...old, minutes: 13 });
  await b.go();
  const r = await a.go();
  assert.equal(r.did, 'later', 'it isn’t called copied while the home lacks it');
  assert.deepEqual((await a.rows.lift.get(id)).said, whole);
  assert.equal((await a.rows.lift.get(id)).minutes, 13, 'and the change is in');
  assert.equal((await a.until()).did, 'all');
  await b.go();
  assert.deepEqual((await b.rows.lift.get(id)).said, onlineSaid(whole), 'back on the other device');
  for (const d of [a, b]) assert.deepEqual(await d.go(), { did: 'all', sent: 0, got: 0 }, 'and it comes to rest');
});

test('a page of today that changes the workout sends its shorter copy, and the device with the words keeps them', async () => {
  const { a, b, id, whole } = await two();
  await b.rows.lift.put({ ...await b.rows.lift.get(id), minutes: 14 });
  await b.go();
  assert.equal((await a.go()).did, 'all');
  const mine = await a.rows.lift.get(id);
  assert.deepEqual([mine.said, mine.minutes], [whole, 14]);
});

test('"I deleted it: is it gone everywhere?" From this device, online and the other device, and no older copy brings it back', async () => {
  for (const from of ['a', 'b']) {
    const t = await two();
    const [x, y] = from === 'a' ? [t.a, t.b] : [t.b, t.a];
    const before = await y.rows.lift.get(t.id);
    await dropSaid(x.rows.lift, t.id);
    await y.rows.lift.put({ ...before, minutes: 15 }, { changed: Date.now() + 5000 }); // changed there in the meantime, with the words still on it, and newer
    for (const d of [x, y, x, y, x, y]) await d.go();
    for (const d of [x, y]) {
      const row = await d.rows.lift.get(t.id);
      assert.deepEqual(Object.keys(row.said), ['off'], from);
      assert.doesNotMatch(JSON.stringify(row), /elbow|button/, `${from}: nor in the version kept beside it`);
      assert.equal(row.minutes, 15);
      assert.deepEqual(await d.go(), { did: 'all', sent: 0, got: 0 });
    }
  }
});

test('deleted here, the coach’s own log lets go of it too, and it isn’t filed again', async () => {
  const { g, row } = await workout();
  const rows = await rowsWith(row);
  await fileSaid(rows, g.log);
  await dropSaid(rows, row.id);
  assert.equal(await fileSaid(rows, g.log), 0);
  assert.equal(new BuddyLog({ storage: g.storage }).workouts.length, 0);
});

test('thrown away and put back, the words are there again; thrown away, nothing of them is online', async () => {
  const { a, h, id, whole } = await two();
  await a.rows.lift.put({ ...await a.rows.lift.get(id), discarded: Date.now() });
  await a.go();
  assert.equal((await unpack(a.sent.at(-1))).said, undefined);
  const { discarded, ...row } = await a.rows.lift.get(id);
  await a.rows.lift.put(row);
  await a.go();
  assert.deepEqual((await unpack(a.sent.at(-1))).said, onlineSaid(whole));
  assert.ok(h);
});

test('the page closes in the middle: one workout, one transcript, and it is filed at the next open', async () => {
  let t = 1_700_000_000_000;
  const storage = memoryStorage();
  const first = new BuddyLog({ storage, now: () => t });
  first.begin({ name: 'Day T', build: 'one' });
  t += 5000; first.add('heard', { text: 'before the page closed', act: 'talk' });
  const again = new BuddyLog({ storage, now: () => t });
  again.begin({ name: 'Day T', build: 'two' }, { again: true });
  t += 60_000; again.add('heard', { text: 'and after', act: 'talk' });
  const row = { id: 1_700_000_004_000, at: 1_700_000_004_000, name: 'Day T' };
  const later = new BuddyLog({ storage, now: () => t });
  const [f] = toFile(later.workouts, [row]);
  assert.deepEqual(f.said.lines.map((l) => l[2]), ['before the page closed', 'and after']);
  assert.deepEqual(toFile(later.workouts, [{ ...row, at: row.at - 1e9, id: 1 }, { ...row, name: 'Day B' }]), [], 'nobody else’s');
  later.begin({ name: 'Day T', build: 'two' });
  later.add('heard', { text: 'a new day', act: 'talk' });
  assert.equal(later.workouts.length, 2, 'a workout begun afresh is its own');
});

test('what they said before the first set about what hurts is written down nowhere, only that something was said', () => {
  const w = { at: 1000, build: 'x', feedback: [], lines: [[10, 'heard', { text: '(what hurts: kept out of the report)', act: 'asked' }], [20, 'spoke', { kind: 'cue', text: '(what hurts: kept out of the report)' }], [30, 'spoke', { kind: 'cue', text: 'Go.' }]] };
  assert.deepEqual(saidOf(w, 1000).lines, [[10, 'held', null, null, null], [20, 'held', null, null, null], [30, 'coach', 'Go.', null, null]]);
});

test('an idea that became an issue stands in the transcript as its link, its words one tap further; which one it became comes from the other device', () => {
  const said = { v: 1, build: 'x', whole: 1, lines: [[1000, 'me', 'note the button is small', 'row', 1, 'feedback'], [2000, 'me', 'make it bigger', 'row', 1, 'feedback'], [3000, 'coach', 'Got it.', 'row', 1]], marks: [{ id: 'm1', at: 1000, lift: 'row', set: 1, build: 'x', kind: 'idea' }] };
  const got = { ...onlineSaid(said), marks: [{ id: 'm1', at: 1000, lift: 'row', set: 1, build: 'x', kind: 'idea', issue: 12, ref: 'made-up-reference-1' }] };
  const { said: both, again } = joinSaid(said, got);
  assert.equal(again, false);
  assert.equal(both.lines, said.lines);
  const [group] = pastView({ id: 1, at: 1, said: both }).talk;
  assert.equal(group.items[0].issue, 12);
  assert.deepEqual(group.items[0].words, ['note the button is small', 'make it bigger']);
  assert.equal(group.items.length, 2);
});

test('the list: newest first, none thrown away; one from before all this has its notes, and says nothing was kept', () => {
  const row = (id, more) => ({ id, at: id, name: 'Day', ...more });
  assert.deepEqual(pastList([row(1), row(3), row(2, { discarded: 5 })]).map((r) => r.id), [3, 1]);
  const v = pastView(row(1, { log: [{ kind: 'warmup', ex: 'row', weight: 10, reps: 5 }, { kind: 'work', ex: 'row', weight: 20, reps: 10 }, { kind: 'work', ex: 'row', weight: 25, reps: 8 }], weights: { row: { weight: 30 } } }));
  assert.deepEqual([v.did[0].text, v.up[0].text, v.said, v.canDelete], ['20 lb dumbbell, 10 reps; then 25 lb dumbbell, 8 reps', '30 lb dumbbell', 'Nothing was kept of what was said.', false]);
});

test('the copy that goes online, line by line', () => {
  const lines = [[-4400, 'coach', 'Hello.', null, null], [-1600, 'me', 'ready', null, null, 'ready'], [0, 'set', null, 'row', 1], [10_499, 'me', 'a chat', 'row', 1, 'talk'], [11_500, 'me', PAIN, 'row', 1, 'pain'], [12_000, 'held', null, 'row', 1],
    [20_000, 'me', 'done', 'row', 1, 'done'], [21_000, 'me', 'one', 'row', null, 'talk'], [22_000, 'me', 'two', 'row', null, 'talk'], [23_000, 'me', 'three', 'curl', null, 'talk'], [24_000, 'me', 'four', 'curl', 1, 'talk'], [25_000, 'set', null, 'curl', 1], [26_000, 'me', 'five', 'curl', 1, 'talk']];
  const mark = { id: 'm1234', at: 26_000, lift: 'curl', set: 1, build: 'x'.repeat(20), kind: 'liked', issue: 7, ref: 'a'.repeat(16) };
  assert.deepEqual(onlineSaid({ v: 1, build: 'b'.repeat(20), whole: 1, lines, marks: [mark, { ...mark, id: 'm12345' }, { ...mark, id: 'm2', ref: 'a'.repeat(41), build: 'x'.repeat(21) }, { ...mark, id: 'm3', ref: 'a'.repeat(40) }] }), {
    v: 1, build: 'b'.repeat(20),
    lines: [[-2000, 'me', null, null, null, 'ready'], [0, 'set', null, 'row', 1], [25_000, 'set', null, 'curl', 1]],
    marks: [mark, { id: 'm2', at: 26_000, lift: 'curl', set: 1, build: 'unknown', kind: 'liked', issue: 7 }, { ...mark, id: 'm3', ref: 'a'.repeat(40) }],
  });
  assert.equal(onlineSaid(undefined), undefined);
  assert.deepEqual(onlineSaid({ off: 1_700_000_000_400, lines, marks: [] }), { off: 1_700_000_000_000 });
  assert.deepEqual(joinSaid({ off: 900 }, { off: 2000 }).said, { off: 2000 });
  assert.deepEqual(joinSaid(undefined, undefined), { said: undefined, again: false });
});

test('whoever spoke first stands first, also where the log wrote the answer down before the question', () => {
  const w = { at: 0, build: 'x', feedback: [{ id: 2, ms: 900, text: 'b', lift: 'row', set: 2, kind: 'problem' }, { id: 1, ms: 400, text: 'a' }],
    lines: [[100, 'spoke', { kind: 'reply', text: 'Sure.' }, 'row', 1], [100, 'set', {}, 'row', 1], [100, 'heard', { text: 'ready', act: 'ready' }], [200, 'heard', { text: 'x', act: 'echo' }], [201, 'heard', { text: 'x', act: 'noise' }], [202, 'heard', { text: 'coach', act: 'name' }], [203, 'spoke', { kind: 'count', text: '3' }], [204, 'mic', { state: 'x' }], [150, 'heard', { text: 'coach more rest', mine: 'more rest', act: 'more' }]] };
  const s = saidOf(w, 100);
  assert.deepEqual(s.lines, [[0, 'me', 'ready', null, null, 'ready'], [0, 'set', null, 'row', 1], [0, 'coach', 'Sure.', 'row', 1], [50, 'me', 'more rest', null, null, 'more']]);
  assert.deepEqual(s.marks, [{ id: 'm1', at: 300, lift: null, set: null, build: 'x', kind: 'idea' }, { id: 'm2', at: 800, lift: 'row', set: 2, build: 'x', kind: 'problem' }]);
});

test('a log from before all this finds its workout by its name and its time', () => {
  const w = { at: 10_000, name: 'Day B', lines: [[0, 'mic', {}], [50_000, 'heard', { text: 'x' }]], feedback: [] };
  const is = (at, name = 'Day B') => isOf(w, { at, name });
  assert.deepEqual([is(9999), is(10_000), is(60_000), is(60_001), is(20_000, 'Day A')], [false, true, true, false, false]);
  assert.equal(isOf({ ...w, lines: [[4e6, 'heard', {}]] }, { at: 10_000 + 3_600_000, name: 'Day B' }), false, 'an hour is another workout');
  assert.deepEqual([isOf({ ...w, row: 5 }, { at: 5, name: 'any' }), isOf({ ...w, row: 5 }, { at: 20_000, name: 'Day B' })], [true, false], 'told which, it goes by that alone');
});

test('the notes and the transcript, as they read', () => {
  const day = Date.parse('2026-12-26T18:00:00Z');
  const row = { id: day, at: day, name: 'Day B', setsDone: 3, setsPlanned: 4, minutes: 20, weights: { row: { weight: 25 }, 'db-bench': { weight: 20 } },
    log: [{ kind: 'work', ex: 'row', weight: 20, reps: 10 }, { kind: 'work', ex: 'row', weight: 20, reps: 9 }, { kind: 'work', ex: 'db-bench', weight: 20, reps: 8 }],
    said: { v: 1, build: 'x', whole: 1, marks: [{ id: 'm1', at: 61_400, lift: 'row', set: 1, kind: 'problem' }], lines: [[-500, 'coach', 'Hello.', null, null], [0, 'set', null, 'row', 1], [61_400, 'me', 'feedback it froze', 'row', 1, 'feedback'], [61_600, 'me', 'done', 'row', 1, 'done'], [70_000, 'held', null, 'row', null], [80_000, 'me', 'bye', null, null, 'talk']] } };
  const v = pastView(row);
  assert.deepEqual([v.day, v.sub, v.ideas, v.canDelete], ['Sat, Dec 26', '3 of 4 sets, 20 min', '1 problem', true]);
  const kinds = (...k) => pastView({ id: 1, at: 1, said: { v: 1, lines: [], marks: k.map((kind, i) => ({ id: `m${i}`, at: i, kind })) } }).ideas;
  assert.deepEqual([kinds('idea', 'liked', 'idea'), kinds('problem', 'idea'), kinds()], ['2 ideas, 1 liked', '1 idea, 1 problem', '']);
  assert.deepEqual(v.did, [{ name: EXERCISES.row.name, text: '20 lb dumbbell, 10 and 9 reps' }, { name: EXERCISES['db-bench'].name, text: '20 lb each hand, 8 reps' }]);
  assert.deepEqual(v.up, [{ name: EXERCISES.row.name, text: '25 lb dumbbell' }], 'the bench starts the same next time');
  assert.deepEqual(v.talk.map((g) => [g.head, g.items.map((i) => [i.at, i.who, i.text, i.words])]), [
    ['Before the first set', [['', 'Coach', 'Hello.', undefined]]],
    [`${EXERCISES.row.name}, set 1`, [['1:01', '', 'A problem in the app', ['feedback it froze']], ['1:02', 'You', 'done', undefined]]],
    [`${EXERCISES.row.name}, resting`, [['1:10', '', 'Something was said. Its words weren’t kept.', undefined]]],
    ['After the last set', [['1:20', 'You', 'bye', undefined]]],
  ]);
  const gone = pastView({ ...row, setsPlanned: 3, said: { off: 5 } });
  assert.deepEqual([gone.sub, gone.said, gone.talk, gone.canDelete], ['3 sets, 20 min', 'You deleted what was said.', [], false]);
});

/**
 * Made-up weeks on three devices: the one lifted with, one of today, and one whose page is from before all this and drops the field with every change.
 * They change, sync, go offline, discard, put back and delete in any order. The rules are a lifter's: no word of mine online, ever; none lost here
 * unless I deleted it; deleted, it is gone everywhere; and in the end all of them agree and stop sending.
 */
async function week(seed, h = home()) {
  let s = seed;
  const rnd = (n) => { s = (s * 1103515245 + 12345) % 2147483648; return Math.floor((s / 2147483648) * n); };
  let t = Date.now();
  const make = async (old) => {
    const storage = memoryStorage();
    const lifts = records('lift', { rows: memoryRows(), now: () => t });
    const get = (url, o) => h.fetch(url, o);
    await takeCard(h.card('rider@example.com'), { home: HOME, storage, get });
    const me = signedIn(storage);
    // an older page keeps what it fetched, and leaves the field out of what it sends
    const lift = !old ? lifts : { ...lifts, get: async (id) => { const r = await lifts.get(id); if (r) delete r.said; return r; }, put: (r, o) => { const { said, ...rest } = r; return lifts.put(rest, o); } };
    return { old, lift, go: () => sync({ ask: asker(HOME, me.token, get), storage, person: me.person, rows: { ride: null, lift }, busy: () => false, now: () => t }) };
  };
  const [a, b, c] = [await make(), await make(), await make(true)];
  const all = [a, b, c];
  const lines = [[1000, 'me', 'secret words', 'row', 1, 'talk'], [2000, 'me', 'more rest', 'row', null, 'more'], [3000, 'coach', 'secret answer', 'row', null]];
  const whole = { v: 1, build: 'x', whole: 1, lines, marks: [] };
  await a.lift.put({ id: 5, at: 5, name: 'Day', reps: 0, said: whole });
  let deleted = false;
  const story = [];
  const clean = () => { for (const { body } of h.db.prepare("SELECT body FROM rows WHERE kind = 'lift' AND body IS NOT NULL").all()) if (body.length) assert.doesNotMatch(gunzipSync(Buffer.from(body)).toString(), /secret/, `${seed}: ${story}`); };
  for (let i = 0; i < 25; i++) {
    t += 50 + rnd(5) * 60_000; // nobody does two things on two devices in the same few milliseconds
    const k = rnd(3), d = all[k], act = rnd(12);
    const row = await d.lift.get(5);
    story.push(`${'abc'[k]}${act}`);
    if (act < 6) { await d.go(); clean(); } else if (!row) continue;
    else if (act < 9) await d.lift.put({ ...row, reps: i });
    else if (act === 9) await d.lift.put({ ...row, discarded: t });
    else if (act === 10) { const { discarded, ...back } = row; if (discarded) await d.lift.put(back); } else if (!d.old && !row.discarded && row.said && rnd(3) === 0) { await dropSaid(d.lift, 5, t); deleted = true; }
  }
  for (const d of all) { const r = await d.lift.get(5); if (r?.discarded) { const { discarded, ...back } = r; t += 1000; await d.lift.put(back); } }
  for (let i = 0; i < 6; i++) for (const d of all) { t += 1000; await d.go(); clean(); }
  for (const d of all) assert.deepEqual(await d.go(), { did: 'all', sent: 0, got: 0 }, `${seed}: at rest, ${story}`);
  const [x, y] = [await a.lift.get(5), await b.lift.get(5)];
  if (deleted) for (const r of [x, y]) assert.deepEqual(Object.keys(r?.said ?? {}), ['off'], `${seed}: deleted, ${story}`);
  else assert.deepEqual([x.said, y?.said], [whole, onlineSaid(whole)], `${seed}: ${story}`);
  assert.doesNotMatch(JSON.stringify(deleted ? [x, y] : y), /secret/, `${seed}: ${story}`);
  assert.equal(new Set((await Promise.all(all.map((d) => d.lift.get(5)))).map((r) => r?.reps)).size, 1, `${seed}: the same workout on each, ${story}`);
}
test('made-up weeks on three devices, one with an old page: no word online, none lost, deleted is deleted, and it comes to rest', async () => {
  const from = Number(process.env.WEEKS_FROM ?? 1);
  for (let seed = from; seed < from + Number(process.env.WEEKS ?? 40); seed++) await week(seed);
});
