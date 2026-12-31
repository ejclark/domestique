/**
 * What is said to the coach, as the home online keeps it, private (ADR 0120). A lifter's questions: "is it there once, and all of it?", "who can read it?" and "is it
 * gone when I delete my account?". The owner's: "does what is saved now stay as it is?". The real server, made-up people and words.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { home } from '../tools/home/stand-in.mjs';

const HOME = 'http://home.test';
async function person(h, who) {
  const card = await (await h.fetch(`${HOME}/signin`, { method: 'POST', body: JSON.stringify({ credential: h.card(who) }) })).json();
  const ask = (path, o) => h.fetch(HOME + path, { ...o, headers: { authorization: `Bearer ${card.token}` } });
  return { ...card, ask, post: async (m) => (await ask('/note', { method: 'POST', body: JSON.stringify(m) })).json() };
}
const rows = (h) => h.db.prepare('SELECT * FROM notes WHERE body IS NOT NULL ORDER BY id').all().map((r) => ({ ...r, ...JSON.parse(r.body) }));
const keep = (text, last, more = {}) => ({ op: 'keep', id: 'lift-1-1', text, last, ...more });

test('it is kept once, whole, and a plain query reads it', async () => {
  const h = home(), p = await person(h, 'rider@example.com');
  const note = keep('the clock is hard to read', 20, { by: 'lift', said: 1_000, workout: 900, build: 'x', other: 'not on the list' });
  assert.deepEqual(await p.post(note), { ok: true });
  assert.deepEqual(await p.post(note), { ok: true });
  const [r, ...more] = rows(h);
  assert.equal(more.length, 0);
  assert.deepEqual([r.person, r.issue, r.text, r.by, r.said, r.workout, r.build, r.other], [p.person, null, 'the clock is hard to read', 'lift', '1970-01-01T00:00:01.000Z', 900, 'x', undefined]);
  assert.deepEqual(await p.post(keep('the clock is hard to read from here', 30)), { ok: true });
});

test('the longer thought takes the place of its first half, and never the other way round', async () => {
  const h = home(), p = await person(h, 'rider@example.com');
  for (const [text, last] of [['the clock', 1], ['the clock is hard to read', 3], ['the clock is', 2]]) assert.deepEqual(await p.post(keep(text, last)), { ok: true });
  assert.deepEqual(rows(h).map((r) => r.text), ['the clock is hard to read']);
});

test('two people’s never meet, and one person’s go with their account', async () => {
  const h = home(), a = await person(h, 'rider@example.com'), b = await person(h, 'partner@example.com');
  await a.post(keep('mine', 1)); await b.post(keep('theirs', 9));
  assert.deepEqual(await b.post(keep('x', 99, { id: `${a.person}:lift-1-1` })), { ok: false, why: 'bad' });
  assert.deepEqual(await a.post({ op: 'back', id: 'lift-1-1' }), { ok: false, why: 'bad' });
  assert.deepEqual(rows(h).map((r) => [r.person, r.text]), [[a.person, 'mine'], [b.person, 'theirs']]);
  await a.ask('/me', { method: 'DELETE' });
  assert.deepEqual(rows(h).map((r) => r.text), ['theirs']);
});

test('a page gone wrong can’t fill the database', async () => {
  const h = home(), p = await person(h, 'rider@example.com');
  for (let i = 0; i < 500; i += 1) assert.equal((await p.post(keep('a', 1, { id: `lift-1-${i}x` }))).ok, true);
  assert.deepEqual(await p.post(keep('a', 1, { id: 'lift-1-more' })), { ok: false, why: 'full' });
  assert.equal((await p.post(keep('a longer one', 2, { id: 'lift-1-3x' }))).ok, true);
  assert.ok(rows(h).some((r) => r.text === 'a longer one'));
});

test('an older page that still asks for the public list is turned down, and so is what isn’t a note', async () => {
  const h = home(), p = await person(h, 'rider@example.com');
  for (const m of [{}, { text: ' ', last: 1 }, { text: 'a' }, { text: 'a', last: 1, id: '1:lift-1-1' }, { text: { a: 1 }, last: 1 }]) assert.deepEqual(await p.post({ op: 'keep', id: 'lift-1-1', ...m }), { ok: false, why: 'bad' });
  for (const m of [{ op: 'add', id: 'ride-note-1', line: 'Bigger text' }, { op: 'back', id: 'ride-note-1' }]) assert.deepEqual(await p.post(m), { ok: false, why: 'bad' });
  assert.equal((await h.fetch(`${HOME}/note`, { method: 'POST', body: JSON.stringify(keep('a', 1)) })).status, 401);
  assert.equal(rows(h).length, 0);
});

test('the new column changes nothing that was saved before it', () => {
  const sql = (f) => readFileSync(new URL(`../home/migrations/${f}`, import.meta.url), 'utf8');
  const db = new DatabaseSync(':memory:');
  db.exec(sql('0001-start.sql')); db.exec(sql('0002-notes.sql'));
  db.exec("INSERT INTO notes VALUES ('ride-note-1', 1, '2026-12-01', 5, 41); INSERT INTO rows VALUES (1, 'lift', '7', 9, 1, NULL, x'0102')");
  const all = () => ['id, person, day, at, issue FROM notes', '* FROM rows'].map((q) => db.prepare(`SELECT ${q}`).all());
  const before = all();
  db.exec(sql('0003-private-notes.sql'));
  assert.deepEqual(all(), before);
  assert.equal(db.prepare('SELECT body FROM notes').get().body, null);
});

// ---- the report of a whole workout (ADR 0134) ----
const report = (text, last, more = {}) => ({ op: 'report', id: 'report-lift-900', by: 'lift', text, last, workout: 900, ...more });

test('a report is one row a workout: made again it takes the place of the last, and an older, shorter copy doesn’t', async () => {
  const h = home(), p = await person(h, 'rider@example.com');
  for (const [text, last] of [['half of it', 4], ['all of it', 9], ['all of it, made again', 9], ['half of it', 4]]) assert.deepEqual(await p.post(report(text, last)), { ok: true });
  assert.deepEqual(rows(h).map((r) => [r.text, r.by, r.workout]), [['all of it, made again', 'report', 900]]);
});

test('a report has room that a remark has not, and neither can take the other’s place', async () => {
  const h = home(), p = await person(h, 'rider@example.com'), long = 'x'.repeat(300_000);
  assert.deepEqual(await p.post(report(long, 1)), { ok: true });
  assert.deepEqual(await p.post(keep(long, 1)), { ok: false, why: 'bad' });
  assert.deepEqual(await p.post(keep('x', Date.now(), { id: 'report-lift-901' })), { ok: false, why: 'bad' });
  for (const id of ['lift-1-1', 'report-lift-', 'report-other-1', '1:report-lift-900']) assert.deepEqual(await p.post(report('x', 1, { id })), { ok: false, why: 'bad' });
  assert.equal(rows(h)[0].text.length, long.length);
});

test('too long is said as that, in bytes and not in letters, so the page stops asking', async () => {
  const h = home(), p = await person(h, 'rider@example.com');
  for (const text of ['x'.repeat(600_001), '語'.repeat(200_001), 'x'.repeat(2_000_000)]) assert.deepEqual(await p.post(report(text, 1)), { ok: false, why: 'big' });
  assert.equal(rows(h).length, 0);
});

test('a page gone wrong can’t fill the database with reports, and they take no room from what is said', async () => {
  const h = home(), p = await person(h, 'rider@example.com');
  for (let i = 0; i < 12; i += 1) assert.equal((await p.post(report('a', 1, { id: `report-lift-${i}` }))).ok, true);
  assert.deepEqual(await p.post(report('a', 1, { id: 'report-lift-99' })), { ok: false, why: 'full' });
  assert.equal((await p.post(report('longer', 2, { id: 'report-lift-3' }))).ok, true);
  assert.equal((await p.post(keep('a', 1))).ok, true);
});

test('nobody reads another’s report or writes over it; signed out it is turned away; it goes with the account', async () => {
  const h = home(), a = await person(h, 'rider@example.com'), b = await person(h, 'partner@example.com');
  await a.post(report('mine', 1)); await b.post(report('theirs', 99));
  assert.deepEqual(rows(h).map((r) => [r.person, r.text]), [[a.person, 'mine'], [b.person, 'theirs']]);
  for (const path of ['/note', '/note/report-lift-900', '/row/lift/report-lift-900', '/since/0']) assert.doesNotMatch(await (await b.ask(path)).text(), /mine/);
  assert.equal((await h.fetch(`${HOME}/note`, { method: 'POST', body: JSON.stringify(report('x', 100)) })).status, 401);
  await a.ask('/me', { method: 'DELETE' });
  assert.deepEqual(rows(h).map((r) => r.text), ['theirs']);
});
