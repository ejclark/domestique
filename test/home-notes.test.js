/**
 * Ride feedback through the home online (ADR 0053, 0067). A rider's questions: "Did it go by itself?", "Can I take it back?",
 * "What if there's no signal?". The owner's: "Does it look like every other one, and who can file?" Made-up people and words.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { K } from '../src/saved.js';
import { memoryStorage } from '../src/strength/store.js';
import { AUTO_KEY, Outbox, doorOf, saveInvite, stateLine } from '../src/send-note.js';
import { Filing, HOLD_MS } from '../src/note-filing.js';
import { takeCard } from '../src/home/page.js';
import { issueOf } from '../home/notes.js';
import { home } from '../tools/home/stand-in.mjs';

const HOME = 'http://home.test';
const AT = { home: HOME, google: 'x', notes: true };

async function phone({ h = home(), who = 'rider@example.com', auto = true } = {}) {
  const storage = memoryStorage();
  const net = { on: true };
  const get = async (url, o) => { if (!net.on) throw new TypeError('Failed to fetch'); return h.fetch(url, o); };
  assert.equal(await takeCard(h.card(who), { home: HOME, storage, get }), '');
  if (auto) storage.setItem(AUTO_KEY, 'on');
  const later = [];
  let i = 0;
  const box = new Outbox({ storage, at: AT, build: () => 'abc1234 x', fetchImpl: get, makeId: () => `${who.split('@')[0]}-note-${i += 1}`, setTimer: (f) => later.push(f) });
  return { h, storage, net, box, later, gh: h.github };
}

test('"Did it go by itself?" One line becomes one issue, opened with the title that wakes the chat', async () => {
  const { box, gh, h } = await phone();
  assert.ok(box.auto());
  const n = box.add('The beeps are too loud over the class', { state: 'ready' });
  await box.flush();
  assert.equal(stateLine(box.find(n.id)), 'Sent, number 41 on the list.');
  assert.equal(gh.calls.length, 1);
  assert.equal(gh.calls[0].url, 'https://api.github.com/repos/ejclark/domestique/issues');
  assert.equal(gh.calls[0].headers.authorization, 'Bearer made-up');
  assert.ok(gh.calls[0].headers['user-agent'], 'GitHub refuses a call without one');
  const wakes = readFileSync(new URL('../.github/workflows/ride-note.yml', import.meta.url), 'utf8');
  for (const lines of [['a b'], ['aa', 'bb']]) assert.ok(wakes.includes(`'${/^[^:]+: /.exec(issueOf(lines, 'x').title)[0]}'`), 'ride-note.yml looks for it');
  // the words are on the public list and nowhere else
  assert.doesNotMatch(JSON.stringify(h.db.prepare('SELECT * FROM notes').all()), /beeps/);
});

test('a whole ride goes as one issue, and reads the same as the Google relay’s, word for word', async () => {
  const { box, gh } = await phone({ auto: false });
  box.add('Bigger text'); box.add('Text `too` <b>small</b> @everyone');
  box.bundle();
  await box.flush();
  const mine = gh.calls[0].body;
  const ctx = vm.createContext({});
  vm.runInContext(readFileSync(new URL('../tools/feedback/relay.gs', import.meta.url), 'utf8'), ctx);
  const lines = box.notes.map((n) => n.line);
  assert.equal(mine.body, ctx.bodyOf(lines.map(ctx.tidy), { build: 'abc1234' }));
  assert.equal(mine.title, 'Ride feedback: 2 comments');
  for (const l of ['one\u202e two <img> `x`', 'a'.repeat(300), 'x\ny']) assert.equal(issueOf([ctx.tidy(l)], '$(x)').body, ctx.bodyOf([ctx.tidy(l)], { build: '$(x)' }));
  assert.deepEqual([...mine.labels], ['feedback']);
});

test('"Can I take it back?" It closes the issue; only the one who sent it can', async () => {
  const { box, gh, h } = await phone();
  const n = box.add('Bigger text', { state: 'ready' });
  await box.flush();
  const other = await phone({ h, who: 'partner@example.com' });
  const res = await other.box.post(other.box.door(), { op: 'back', id: n.id });
  assert.deepEqual(res, { ok: false, why: 'bad' });
  assert.equal(await box.takeBack(n.id), true);
  assert.deepEqual(gh.calls.at(-1).body, { state: 'closed', state_reason: 'not_planned' });
  assert.match(gh.calls.at(-1).url, /\/issues\/41$/);
});

test('no signal: it waits on the phone and goes once, also when the answer was lost', async () => {
  const { box, net, later, gh, h } = await phone();
  net.on = false;
  const n = box.add('Bigger text', { state: 'ready' });
  await box.flush();
  assert.equal(stateLine(box.find(n.id)), 'Waiting for signal. It goes by itself.');
  assert.equal(later.length, 1);
  net.on = true;
  await box.flush();
  assert.equal(box.find(n.id).state, 'sent');
  box.set(n.id, { state: 'ready' });
  await box.flush();
  assert.equal(gh.calls.length, 1, 'a repeat files nothing');
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM notes').get().n, 1);
});

test('two tries at the same moment file one issue; a try cut off halfway can be made again later', async () => {
  const { box, h, gh } = await phone();
  const body = { op: 'add', id: 'note-id-1', line: 'Bigger text' };
  gh.slow = 20;
  const both = await Promise.all([box.post(box.door(), body), box.post(box.door(), body)]);
  assert.equal(gh.calls.length, 1);
  assert.deepEqual(both.map((r) => r.ok || r.why).sort(), ['later', true]);
  gh.down = true;
  assert.equal((await box.post(box.door(), { ...body, id: 'note-id-2' })).why, 'later');
  gh.down = false;
  assert.equal((await box.post(box.door(), { ...body, id: 'note-id-2' })).why, 'later', 'it may have been filed');
  h.db.exec('UPDATE notes SET at = 0 WHERE issue IS NULL');
  assert.equal((await box.post(box.door(), { ...body, id: 'note-id-2' })).ok, true);
});

test('GitHub says no, or the server has no key: the note stays the phone’s and the day’s count is untouched', async () => {
  const { box, h, gh } = await phone();
  gh.status = 401;
  const n = box.add('Bigger text', { state: 'ready' });
  await box.flush();
  assert.match(stateLine(box.find(n.id)), /can't be reached just now/);
  assert.equal(h.db.prepare('SELECT count(*) AS n FROM notes').get().n, 0);
  h.env.GITHUB_KEY = '';
  await box.flush();
  assert.equal(box.find(n.id).state, 'ready');
});

test('twenty a day from everyone together, then it waits for tomorrow', async () => {
  const { box, gh, h } = await phone();
  const p = await phone({ h, who: 'partner@example.com' });
  for (let i = 0; i < 22; i++) (i % 2 ? box : p.box).add(`Bigger text ${i}`, { state: 'ready' });
  await box.flush(); await p.box.flush();
  assert.equal(gh.calls.length, 20);
  assert.ok(p.box.notes.some((n) => /list is full/.test(stateLine(n))));
  h.db.exec("UPDATE notes SET day = '2020-01-01'");
  await p.box.flush();
  assert.ok([...box.notes, ...p.box.notes].every((n) => n.state === 'sent'));
});

test('what isn’t a note is turned down before it reaches GitHub', async () => {
  const { box, gh, h, storage } = await phone();
  const { token } = JSON.parse(storage.getItem(K.homeSignIn));
  const post = async (body, t = token) => { const r = await h.fetch(`${HOME}/note`, { method: 'POST', body, headers: { authorization: `Bearer ${t}` } }); return [r.status, (await r.json()).why]; };
  for (const m of ['no', 'null', '{}', JSON.stringify({ op: 'add', id: 'x', line: 'Hi there' }), JSON.stringify({ op: 'add', id: 'note-id-1', line: '1 2' }), JSON.stringify({ op: 'add', id: 'note-id-1', lines: [] }), JSON.stringify({ op: 'add', id: 'note-id-1', lines: Array(41).fill('Hi there') }), JSON.stringify({ op: 'add', id: 'note-id-1', lines: ['Hi there', ''] }), JSON.stringify({ op: 'drop', id: 'note-id-1' }), 'x'.repeat(70_000)]) assert.deepEqual(await post(m), [200, 'bad'], m.slice(0, 60));
  assert.equal((await post(JSON.stringify({ op: 'add', id: 'note-id-1', line: 'Hi there' }), 'nobody'))[0], 401);
  assert.equal(gh.calls.length, 0);
  assert.ok(box.door());
});

test('signed out since: it says so, nothing is lost, and the next Send opens GitHub instead', async () => {
  const { box, h, storage } = await phone();
  const n = box.add('Bigger text', { state: 'ready' });
  h.env.INVITED = '';
  await box.flush();
  assert.match(stateLine(box.find(n.id)), /signed out/);
  assert.equal(box.door(), null);
  assert.equal(box.toReview().length, 1);
  assert.equal(box.bundle().lines[0], 'Bigger text');
  // signed out on the page while one was waiting: it is the rider's again
  const m = box.add('Louder', { state: 'ready' });
  storage.removeItem(K.homeSignIn);
  await box.flush();
  assert.equal(box.find(m.id).state, 'review');
});

test('which way it goes: signed in first, then an invite, else by hand; never through a home that takes no notes', async () => {
  const { storage, box } = await phone();
  const invite = { relay: 'AKfycbMADEUPMADEUPMADEUP', code: 'abc123def456' };
  saveInvite(storage, invite);
  assert.equal(box.door().home, HOME);
  assert.deepEqual(doorOf(storage, { ...AT, notes: false }), invite);
  assert.deepEqual(doorOf(storage, { home: null, google: null, notes: false }), invite, 'with no home yet, as before');
  storage.removeItem(K.homeSignIn);
  assert.deepEqual(box.door(), invite);
  storage.removeItem(AUTO_KEY);
  assert.equal(box.auto(), false, 'signed in alone sends nothing by itself');
});

test('a note heard to its end goes by itself after an update mid-ride, and can still be scrapped; one not heard waits for a look', async () => {
  for (const [heard, said, want] of [[true, null, 'sent'], [true, 'scrap that', undefined], [false, null, 'review']]) {
    const { storage, box, h } = await phone();
    const spoken = (outbox) => {
      const w = { timers: [] };
      w.filing = new Filing({ outbox, shorten: async () => ({ text: 'SHORT: The beeps are too loud. ASK: none' }), say: (t, after) => after(heard), setTimer: (f, ms) => { const t = { f, ms }; w.timers.push(t); return t; }, clearTimer: (t) => { w.timers = w.timers.filter((x) => x !== t); } });
      w.filing.start();
      return w;
    };
    const before = spoken(box);
    await before.filing.take('the beeps are too loud');
    const kept = JSON.parse(JSON.stringify(before.filing.carry())); // as swap.js writes it down
    // the page loads again: a new outbox over the same phone
    const again = new Outbox({ storage, at: AT, build: () => 'def5678', fetchImpl: h.fetch });
    assert.equal(again.notes[0].state, 'review');
    const after = spoken(again);
    after.filing.start(kept);
    if (said) after.filing.heard(said);
    for (const t of after.timers.filter((x) => x.ms === HOLD_MS)) t.f();
    for (let i = 0; i < 100 && (i === 0 || again.notes[0]?.state !== want); i++) await new Promise((r) => setTimeout(r, 20)); // a busy machine is slower than 20 ms
    assert.equal(again.notes[0]?.state, want, `${heard} ${said}`);
    assert.equal(h.github.calls.length, want === 'sent' ? 1 : 0);
  }
});
