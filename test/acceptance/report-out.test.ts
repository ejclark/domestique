/**
 * The report of a workout goes to the lifter's private account by itself (ADR 0134). A lifter's questions: "I pressed Done: is there anything left for me to copy?", "is all of it
 * there, whatever happened to the signal or the page?", "is it there once?" and "did what I said about my body stay here?". Made-up lifter and lines; the real coach,
 * record, way out and server.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym, says, WORKOUT } from '../strength/buddy-gym.ts';
import { BuddyLog, HIDDEN, reportText } from '../../src/strength/buddy-log.ts';
import { FILED, GOING, NO_DOOR, RETRY_MS, ReportOut, STILL_ON_MS, TOO_BIG, WAITING, outOf } from '../../src/strength/report-out.ts';
import { restLine } from '../../src/strength/buddy-words.ts';
import { WordsOut } from '../../src/words-out.ts';
import { Safe } from '../../src/words-safe.ts';
import { memoryRows } from '../../src/saved.ts';
import { K } from '../../src/saved-keys.ts';
import { home } from '../../tools/home/stand-in.mts';

const HOME = 'http://home.test';
const ME = 'lifter@example.com', OTHER = 'other@example.com';

/** A device with a workout on it: its account, its signal, and pages that open on the same storage. */
async function device({ who = ME, h = home({ invited: `${ME}, ${OTHER}` }), door, ...o }: { who?: string | null; h?: ReturnType<typeof home>; door?: string } & Parameters<typeof gym>[0] = {}) {
  const g = gym({ key: '', ...o }), { storage } = g, disk = memoryRows();
  const net: { up: boolean, lose: number, asked: number, small: number|null, refuse?: number } = { up: true, lose: 0, asked: 0, small: null }, timers = [];
  const cardFor = async (x) => (await h.fetch(`${HOME}/signin`, { method: 'POST', body: JSON.stringify({ credential: h.card(x) }) })).json();
  const signIn = async (x = ME) => { const card = await cardFor(x); storage.setItem(K.homeSignIn, JSON.stringify(card)); storage.setItem(K.homeWas, card.who); return card; };
  const signOut = () => storage.removeItem(K.homeSignIn);
  const me = who ? await signIn(who) : null;
  const fetchImpl = async (url, init) => {
    const report = JSON.parse(init.body).op === 'report';
    if (report) net.asked += 1;
    if (!net.up) throw new TypeError('Failed to fetch');
    if (report && net.small !== null && init.keepalive) throw new TypeError('keepalive quota');
    if (report && net.refuse) return new Response('{}', { status: net.refuse });
    const res = await h.fetch(url, { ...init, signal: undefined });
    if (report && net.lose-- > 0) throw new TypeError('Failed to fetch');
    return res;
  };
  const page = (log) => {
    const words = new WordsOut({ log, kind: 'lift', storage, now: g.now, build: () => 'made-up', at: { home: HOME, door }, fetchImpl, safe: new Safe({ kind: 'lift', rows: disk, now: g.now }), setTimer: () => {} });
    const report = new ReportOut({ log, words, env: () => ({ build: 'made-up', userAgent: 'a made-up phone', key: null }), now: g.now, fetchImpl, setTimer: (f, ms) => timers.push(ms) });
    return { log, words, report };
  };
  const all = () => h.db.prepare("SELECT * FROM notes WHERE id LIKE '%:report-%' ORDER BY id").all().map((r) => ({ ...r, ...JSON.parse(r.body as string) }));
  return { ...g, g, h, me, net, timers, signIn, signOut, page, all, first: page(g.log), again: () => page(new BuddyLog({ storage, now: g.now })) };
}
/** Two sets with talk between them, then the end. */
async function lift(d, { say = ['the rest is too long'], end = true }: { say?: any; end?: boolean } = {}) {
  await d.wait(8); await d.say('ready'); await d.wait(30); await d.say('done'); await d.wait(20);
  for (const line of say) { await d.say(line); await d.wait(6); }
  await d.say('ready'); await d.wait(30); await d.say('done'); await d.wait(4);
  if (end) d.buddy.finished('That was it.');
}
/** Without its first lines, which say when it was made. */
const from = (text) => text.slice(text.indexOf('\n## ')).trim();
const copied = (d) => from(reportText(d.log.workouts, { build: 'made-up', now: d.now() }));

test('I press Done and copy nothing: the account has the whole report, the same as Copy report gives, with when the microphone heard me', async () => {
  const d = await device();
  await lift(d);
  d.log.add('mic', { state: 'listening' });
  await d.first.report.ended();
  assert.equal(d.all().length, 1);
  assert.equal(from(d.all()[0].text), copied(d), 'as the summary comes up');
  assert.equal(d.first.report.line(), FILED);
  assert.equal(d.first.report.away(), true, 'no Copy needed beside Done');
  await d.say('and the music was good');
  d.buddy.stop(); // Done
  await d.first.report.tick({ all: true });
  const [r, ...more] = d.all();
  assert.equal(more.length, 0, 'one row a workout');
  assert.equal(from(r.text), copied(d), 'with what was said after it');
  assert.match(r.text, /mic \{"state":"listening"\}/);
  assert.match(r.text, /"text":"the rest is too long","conf":0\.95,.*"weight":25/);
  assert.deepEqual([r.person, r.by, r.issue, r.workout, r.build], [d.me.person, 'report', null, d.log.workouts[0].at, 'made-up']);
  const { asked } = d.net;
  for (let i = 0; i < 5; i += 1) await d.first.report.tick({ all: true });
  await d.again().report.tick({ all: true });
  assert.equal(d.net.asked, asked, 'sent once: nothing new, nothing asked');
  d.signOut();
  assert.equal(d.first.report.line(), FILED, 'signed out since: it is there all the same');
});

test('nothing goes while the workout is on', async () => {
  const d = await device();
  await lift(d, { end: false });
  await d.first.report.tick({ all: true });
  assert.equal(d.net.asked, 0);
});

test('no signal at Done, and the tab is closed: it goes when the page opens again', async () => {
  const d = await device();
  await lift(d);
  d.net.up = false;
  await d.first.report.ended();
  assert.deepEqual([d.first.report.line(), d.first.report.away()], [GOING, false], 'and Copy is there meanwhile');
  d.buddy.stop();
  await d.first.report.tick({ all: true });
  d.net.up = true;
  const page = d.again();
  await page.report.tick({ all: true });
  assert.equal(from(d.all()[0].text), copied(d));
  assert.equal(page.report.line(), FILED);
});

test('it tries again by itself, less and less often, and an answer that got lost makes no second one', async () => {
  const d = await device();
  await lift(d);
  d.net.up = false;
  await d.first.report.ended();
  assert.equal(await d.first.report.tick(), false);
  const { asked } = d.net;
  await d.first.report.tick();
  assert.equal(d.net.asked, asked, 'not before its time');
  for (const min of [1, 2, 4]) { await d.wait(min * 60); await d.first.report.tick(); }
  assert.deepEqual(d.timers, [1, 2, 4, 8].map((n) => n * RETRY_MS));
  d.net.up = true;
  d.net.lose = 2;
  await d.wait(8 * 60);
  await d.first.report.tick();
  assert.deepEqual([d.all().length, d.first.report.line()], [1, GOING]);
  await d.wait(16 * 60);
  await d.first.report.tick();
  assert.deepEqual([d.all().length, d.first.report.line()], [1, FILED]);
});

test('the page closed in the middle and I went on: one report with both halves', async () => {
  const d = await device();
  await lift(d, { end: false });
  const page = d.again();
  await page.report.tick({ all: true });
  assert.equal(d.all().length, 0, 'another tab, or this one again: the workout may still be on');
  await d.wait(60);
  page.log.begin({ name: WORKOUT.name, build: 'made-up' });
  page.log.add('heard', { text: 'the clock is too small', act: 'talk' });
  await page.report.ended();
  const [r, ...more] = d.all();
  assert.equal(more.length, 0);
  assert.equal(from(r.text), from(reportText(page.log.workouts, { build: 'made-up', now: 1 })));
  assert.match(r.text, /the rest is too long[^]*the clock is too small/);
});

test('signed out: the page says that it waits, five workouts wait whole, and all go after the sign-in, to that account alone', async () => {
  const d = await device();
  d.signOut();
  const { log, report, words } = d.first;
  const make = async (i) => { log.end({}); await d.wait(4 * 3600); log.begin({ name: `Day ${i}`, build: 'made-up' }); log.add('spoke', { kind: 'cue', text: `Set ${i}.` }); log.add('heard', { text: 'the rest is too long', act: 'talk' }); await words.tick({ all: true }); await report.ended(); };
  for (let i = 0; i < 5; i += 1) await make(i);
  assert.deepEqual([d.net.asked, report.line()], [0, NO_DOOR]);
  await d.signIn(OTHER);
  await d.again().report.tick({ all: true });
  assert.equal(d.all().length, 0, 'somebody else’s sign-in takes none');
  await d.signIn(ME);
  await d.again().report.tick({ all: true });
  assert.equal(d.all().length, 5);
  d.all().forEach((r, i) => assert.match(r.text, new RegExp(`"text":"Set ${i}\\."[^]*the rest is too long`), 'as it was, not only what they said'));
  assert.ok(WAITING >= 5);
});

test('nobody was ever signed in here: it stays, and whoever signs in next gets nothing of it', async () => {
  const d = await device({ who: null });
  await lift(d);
  await d.first.report.ended();
  await d.signIn(OTHER);
  await d.again().report.tick({ all: true });
  assert.deepEqual([d.net.asked, d.all().length], [0, 0]);
});

test('switched off, it stays, also when it is switched on later; one from before this went by itself stays too', async () => {
  const d = await device();
  d.first.words.set(false);
  await lift(d);
  await d.first.report.ended();
  assert.equal(d.first.report.line(), '');
  d.buddy.stop();
  await d.first.report.tick({ all: true });
  d.first.words.set(true);
  await d.again().report.tick({ all: true });
  assert.equal(d.all().length, 0);
  const old = await device();
  await lift(old);
  old.log.change(() => { delete old.log.workouts[0].whole; });
  await old.first.report.ended();
  assert.equal(old.all().length, 0);
});

test('an account deleted since: it isn’t put in the next one, nor called saved', async () => {
  const d = await device();
  await lift(d);
  await d.first.report.ended();
  await d.h.fetch(`${HOME}/me`, { method: 'DELETE', headers: { authorization: `Bearer ${d.me.token}` } });
  assert.equal(d.all().length, 0, 'gone with the account');
  await d.signIn(ME);
  const page = d.again();
  await page.report.tick({ all: true });
  assert.deepEqual([d.all().length, page.report.line().includes(FILED)], [0, false]);
});

test('what I said about my body stays here, and so does whatever said it again', async () => {
  const d = await device({ key: 'k', reply: () => says('Go easy on that knee.') });
  await lift(d, { say: ['my left knee is grumpy today', 'and that last set felt slow', 'my back hurts', 'I am ready'] });
  d.log.add('spoke', { kind: 'reply', text: HIDDEN });
  d.log.add('heard', { text: HIDDEN, act: 'asked' });
  await d.first.report.ended();
  const [{ text }] = d.all();
  assert.doesNotMatch(text, /knee|grumpy|hurts|Go easy/);
  assert.match(copied(d), /knee[^]*hurts/, 'Copy report has it');
  assert.match(text, /and that last set felt slow/);
  assert.match(text, /"text":"I am ready"/, 'an order is about nobody’s body');
  assert.match(text, /^lines kept on the device: \d+$/m, 'it says that something was left out, and not when');
  assert.match(text, /^[\d.]+ reply \{"ms":\d+/m, 'how long Claude took is there');
});

test('a sign-in the account no longer takes: the report waits, and the page asks for a new sign-in instead of saying it is on its way', async () => {
  const d = await device();
  await lift(d);
  d.net.refuse = 401;
  await d.first.report.ended();
  assert.deepEqual([d.first.report.line(), d.first.report.away(), d.timers.length], [NO_DOOR, false, 1]);
  d.net.refuse = 0;
  await d.signIn(ME);
  await d.first.report.tick({ all: true });
  assert.deepEqual([d.all().length, d.first.report.line()], [1, FILED]);
});

test('no signal: the page says it still has to go, and Copy is back beside Done', async () => {
  const d = await device();
  await lift(d);
  d.net.up = false;
  await d.first.report.ended();
  assert.deepEqual([d.first.report.line(), d.first.report.away()], [GOING, false]);
});

test('the page closed and I never came back: it goes once nobody has been in the workout for a while', async () => {
  const d = await device();
  await lift(d, { end: false });
  d.log.add = () => {}; // the page is gone: it writes nothing more
  await d.wait(STILL_ON_MS / 1000 - 30);
  await d.again().report.tick({ all: true });
  assert.equal(d.all().length, 0);
  await d.wait(60);
  await d.again().report.tick({ all: true });
  assert.equal(d.all().length, 1);
});

const line = (type, d) => outOf([{ at: 1, name: 'T', build: 'x', dropped: 0, sets: [], lines: [[1, type, d]] }]).parts[0].lines[0]?.[2] ?? null;

test('a bare order goes as I said it; with a word about me in it, it stays, whatever it was taken for', () => {
  for (const text of ['I’m ready', 'okay I am ready', 'I’m done', 'can I get a minute']) assert.equal(line('heard', { text, act: 'ready', sent: 'stays' })?.text, text);
  for (const text of ['I’m done I hate my life', 'hold on I’m seeing double', 'hold on I’m shaking all over', 'I’m done I can’t go on', 'my knee hurts']) assert.equal(line('heard', { text, act: 'done' }), null, text);
  assert.equal(line('heard', { text: 'the clock is late', act: 'talk', sent: 'stays' }), null, 'what words-out kept');
});

test('what the microphone heard of the coach, or of a noise, goes without its words; of a mix, mine alone', () => {
  assert.deepEqual(line('heard', { text: 'skip the last one and book that appointment', act: 'echo', conf: 0.9 }), { act: 'echo', conf: 0.9 });
  assert.deepEqual(line('heard', { text: 'the neighbours again', act: 'noise' }), { act: 'noise' });
  assert.deepEqual(line('heard', { text: 'book that appointment the clock is late', mine: 'the clock is late', act: 'talk' }), { text: 'the clock is late', act: 'talk' });
});

test('a lift that spares something stays light, and nobody reads why', () => {
  const next = { ex: 'goblet-squat', name: 'Goblet squat', load: 'one', weight: 20, light: true, told: true, kind: 'work', set: 1, of: 3, low: 8, high: 10 };
  const said = restLine({ sec: 90, next, kit: {}, move: true, gate: true, changed: false });
  assert.match(said, /light/i);
  assert.equal(line('spoke', { kind: 'cue', text: said }), null);
  assert.equal(line('weight', { lift: 'Row', why: 'this one stays light today' }).why, undefined);
});

test('the switch was off for a while: nothing from then goes, also not what the coach said', async () => {
  const d = await device();
  await d.wait(8); await d.say('ready'); await d.wait(30); await d.say('done'); await d.wait(15);
  d.first.words.set(false);
  await d.say('five pounds lighter'); await d.wait(5);
  await d.first.report.tick({ all: true }); // the page was hidden meanwhile
  const off = d.log.open.lines.filter((l) => l[2].sent === 'off').length;
  assert.ok(off >= 2, 'the order and the answer');
  d.first.words.set(true);
  await d.say('the rest is too long'); await d.wait(5);
  d.buddy.finished('That was it.');
  await d.first.report.ended();
  const [{ text }] = d.all();
  assert.doesNotMatch(text, /lighter/);
  assert.match(text, /the rest is too long/);
});

test('a code said in two breaths stays, in the report and in what I said', async () => {
  const d = await device();
  await lift(d, { say: ['the door is four four one', 'seven two nine'] });
  await d.first.report.ended();
  assert.doesNotMatch(d.all()[0].text, /four four|seven two/, 'some seconds between them');
  const q = await device();
  await q.wait(8); await q.say('ready'); await q.wait(30); await q.say('done'); await q.wait(15);
  await q.say('the door is four four one'); await q.say('seven two nine'); await q.wait(8);
  await q.first.words.tick({ all: true });
  q.buddy.finished('That was it.');
  await q.first.report.ended();
  assert.equal(q.all().length, 1);
  assert.doesNotMatch(JSON.stringify(q.h.db.prepare('SELECT body FROM notes').all()), /four four|seven two/, 'in one go');
});

test('a new account after a deleted one: the next workout goes, and no part of what the first one had', async () => {
  const d = await device();
  await lift(d);
  await d.first.report.ended();
  await d.h.fetch(`${HOME}/me`, { method: 'DELETE', headers: { authorization: `Bearer ${d.me.token}` } });
  d.log.end({});
  await d.signIn(ME);
  await d.wait(600);
  const page = d.again();
  page.log.begin({ name: WORKOUT.name, build: 'made-up' });
  page.log.add('heard', { text: 'the clock is too small', act: 'talk' });
  await page.report.ended();
  assert.deepEqual(d.all().map((r) => [/clock is too small/.test(r.text), /rest is too long/.test(r.text)]), [[true, false]]);
});

test('workouts that wait take no more than their share of the storage: the oldest go first', async () => {
  const d = await device();
  d.signOut();
  const { log } = d.first;
  for (let i = 0; i < 8; i += 1) {
    log.end({}); await d.wait(4 * 3600); log.begin({ name: `Day ${i}`, build: 'made-up' });
    for (let k = 0; k < 300; k += 1) log.add('heard', { text: `the clock ${'is too small '.repeat(80)}`, act: 'talk', sent: 'x' });
  }
  log.end({}); await d.wait(4 * 3600); log.begin({ name: 'Last', build: 'made-up' }); log.add('mic', { state: 'listening' });
  const full = log.workouts.filter((w) => w.lines.length >= 300);
  assert.ok(full.length >= 3 && full.length <= 5, `${full.length} kept`);
  assert.equal(full.at(-1).name, 'Day 7');
});

test('nor by what ended a set, and what was said while it was off stays off', () => {
  const at = { at: 1, name: 'Day T', build: 'x', dropped: 0 };
  const { parts: [w], stays } = outOf([{ ...at, sets: [{ lift: 'Row', reps: 6, told: false, cut: 'pain', unsure: true }, { lift: 'Row', reps: 10, told: false, unsure: true }], lines: [[1, 'heard', { text: 'the clock is too small', act: 'talk', sent: 'off' }], [2, 'heard', { act: 'private' }], [3, 'mic', { state: 'listening' }]] }]);
  assert.deepEqual(w.sets, [{ lift: 'Row', reps: 6, told: true }, { lift: 'Row', reps: 10, told: false, unsure: true }]);
  assert.deepEqual([w.lines.length, stays], [1, 2]);
});

test('beside the last words of a closing page there may be no room for it: then it goes the other way', async () => {
  const d = await device();
  await lift(d);
  d.net.small = 0;
  await d.first.report.ended();
  assert.equal(d.all().length, 1);
});

test('one the account won’t take: it says so once, and Copy stays beside Done', async () => {
  const d = await device();
  await lift(d);
  for (let i = 0; i < 700; i += 1) d.log.add('heard', { text: `the clock ${'is too small '.repeat(80)}`, act: 'talk' });
  await d.first.report.ended();
  assert.deepEqual([d.all().length, d.first.report.line(), d.first.report.away()], [0, TOO_BIG, false]);
  const { asked } = d.net;
  await d.first.report.tick({ all: true });
  assert.equal(d.net.asked, asked);
});
