/**
 * Notes about the app that the home online keeps, private (ADR 0116). A lifter's questions: "is it there once, and all of it?", "who can read it?" and "is it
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

test('it is kept once, whole, and a plain query reads it; nothing goes to GitHub', async () => {
  const h = home(), p = await person(h, 'rider@example.com');
  const note = keep('the clock is hard to read', 20, { where: 'after Row, set 2 of 3', by: 'note', unsure: true, said: 1_000, workout: 900, build: 'x', other: 'not on the list' });
  assert.deepEqual(await p.post(note), { ok: true });
  assert.deepEqual(await p.post(note), { ok: true });
  const [r, ...more] = rows(h);
  assert.equal(more.length, 0);
  assert.deepEqual([r.person, r.issue, r.text, r.where, r.by, r.unsure, r.said, r.workout, r.build, r.other], [p.person, null, 'the clock is hard to read', 'after Row, set 2 of 3', 'note', true, '1970-01-01T00:00:01.000Z', 900, 'x', undefined]);
  assert.equal(h.github.calls.length, 0);
  h.env.GITHUB_KEY = '';
  assert.deepEqual(await p.post(keep('the clock is hard to read from here', 30)), { ok: true }, 'it needs no key');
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

test('they take none of the public list’s twenty a day, and a page gone wrong can’t fill the database', async () => {
  const h = home(), p = await person(h, 'rider@example.com');
  for (let i = 0; i < 500; i += 1) assert.equal((await p.post(keep('a', 1, { id: `lift-1-${i}x` }))).ok, true);
  assert.deepEqual(await p.post(keep('a', 1, { id: 'lift-1-more' })), { ok: false, why: 'full' });
  assert.equal((await p.post(keep('a longer one', 2, { id: 'lift-1-3x' }))).ok, true);
  assert.ok(rows(h).some((r) => r.text === 'a longer one'));
  assert.equal((await p.post({ op: 'add', id: 'ride-note-1', line: 'Bigger text' })).ok, true);
});

test('what isn’t a note is turned down', async () => {
  const h = home(), p = await person(h, 'rider@example.com');
  for (const m of [{}, { text: ' ', last: 1 }, { text: 'a' }, { text: 'a', last: 1, id: '1:lift-1-1' }, { text: { a: 1 }, last: 1 }]) assert.deepEqual(await p.post({ op: 'keep', id: 'lift-1-1', ...m }), { ok: false, why: 'bad' });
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
