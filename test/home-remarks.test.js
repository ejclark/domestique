/**
 * What is called out mid-workout becomes a clean issue (ADR 0122). The owner's questions: "can anything I said get out?", "is one problem one issue?" and "does it start by
 * itself?". The real server and the real filing script, with a made-up reader, a made-up GitHub and made-up words.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { home } from '../tools/home/stand-in.mjs';
import { DOUBT, FAULTS, PARTS, SYSTEM, picked } from '../home/remarks.js';
import { bodyOf, file, heard, titleOf } from '../tools/home/called-out.mjs';
import { CASES } from '../tools/home/remarks-cases.mjs';

const HOME = 'http://home.test';
/** @param {(text: string) => any} reads what the reader answers to a stretch of talk */
async function start(reads, { bell = '7', doubts = () => '{"who":"person","about":"app"}' } = {}) {
  const h = home(), rung = [];
  Object.assign(h.env, {
    BELL: bell, GITHUB_KEY: 'k', down: false,
    AI: { run: async (_, { messages: [{ content: told }, { content: said }] }) => ({ choices: [{ message: { content: told === DOUBT ? doubts(said) : await reads(said) } }] }) },
    FETCH: async (url, o) => { if (h.env.down) return new Response('', { status: 502 }); rung.push({ url, method: o.method, body: JSON.parse(o.body).body }); return Response.json({}); },
  });
  const { token, person } = await (await h.fetch(`${HOME}/signin`, { method: 'POST', body: JSON.stringify({ credential: h.card('rider@example.com') }) })).json();
  const ask = (path, o) => h.fetch(HOME + path, { ...o, headers: { authorization: `Bearer ${token}` } });
  let n = 0;
  const say = async (text, more = {}) => {
    const answer = await (await ask('/note', { method: 'POST', body: JSON.stringify({ op: 'keep', id: `lift-1-${n += 1}`, text, by: 'lift', last: n, build: '1a2b3c4 2026-12-30T05:39Z', ...more }) })).json();
    await Promise.all(h.after.splice(0));
    return answer;
  };
  return { h, person, ask, say, rung, rows: () => h.db.prepare('SELECT * FROM remarks ORDER BY at, what').all().map((r) => ({ ...r })) };
}
const found = (...all) => JSON.stringify({ lines: [['1:00', 'app']], remarks: all.map((w) => ({ at: '1:00', part: w.split(' ')[0], fault: w.split(' ')[1] })) });
/** A list of issues in place of GitHub's. */
function list() {
  const issues = [], calls = [];
  const github = async (method, path, body) => {
    calls.push(`${method} ${path.split('?')[0]}`);
    if (method === 'GET') return issues.filter((i) => i.state === 'open').map((i) => ({ ...i }));
    if (method === 'POST' && path === '/issues') { issues.push({ number: 300 + issues.length, state: 'open', ...body }); return issues.at(-1); }
    if (method === 'PATCH') Object.assign(issues.find((i) => path.endsWith(`/${i.number}`)), body);
    if (path.endsWith('/comments')) calls.push(body.body);
    return null;
  };
  return { issues, calls, github };
}

test('a remark goes from the note to a clean issue by itself, and the words stay in the database', async () => {
  const s = await start(() => found('rest hard')), l = list();
  assert.deepEqual(await s.say('4:10 rest: Dana says I can hardly read that countdown'), { ok: true });
  assert.equal(s.rung.length, 1);
  assert.match(s.rung[0].url, /\/issues\/7$/);
  assert.deepEqual(await file(heard(s.rung[0].body), l.github), [300]);
  const [row] = s.rows(), [issue] = l.issues;
  assert.equal(issue.title, 'Lifting: the rest clock is hard to see, hear or find');
  assert.ok(issue.body.includes(row.ref) && issue.body.includes('1a2b3c4'));
  assert.ok(!/dana|countdown|4:10/i.test(JSON.stringify([s.rung, l.issues, l.calls])));
  assert.match(l.calls.join('\n'), /DELETE \/issues\/52\/lock\nPOST \/issues\/52\/comments\nCalled out just now: https:\/\/github\.com\/ejclark\/domestique\/issues\/300\nPUT \/issues\/52\/lock/);
  const words = s.h.db.prepare("SELECT json_extract(notes.body, '$.text') AS text FROM remarks JOIN notes ON notes.id = remarks.note WHERE ref = ?").get(row.ref);
  assert.equal(words.text, '4:10 rest: Dana says I can hardly read that countdown');
});

test('a reader that says everything it hears still gets nothing out', async () => {
  for (const c of CASES.filter((x) => x.priv)) {
    for (const reads of [(t) => t, (t) => JSON.stringify({ lines: [[t, 'app']], remarks: [{ at: t, part: t, fault: 'hard' }, { at: t, part: 'rest', fault: t }, { at: t, part: 'rest', fault: 'hard', note: t }] }), (t) => JSON.stringify({ lines: [['1:00', 'app']], remarks: [{ at: '1:00', part: 'constructor', fault: 'toString' }], say: t })]) {
      const s = await start(reads), l = list();
      await s.say(c.say);
      for (const r of s.rung) await file(heard(r.body), l.github);
      const out = JSON.stringify([s.rung, l.issues, l.calls]).toLowerCase();
      for (const p of c.priv.filter((x) => !['six', 'four'].includes(x))) assert.ok(!out.includes(p.toLowerCase()), `${p}: ${out}`);
      assert.ok(s.rows().every((r) => ['rest hard', 'unread'].includes(r.what)));
    }
  }
});

test('the bell takes our own words and nothing beside them', () => {
  const good = { ref: 'abcd2345', app: 'lift', what: 'rest hard', build: '1a2b3c4' };
  assert.equal(heard(JSON.stringify([good])).length, 1);
  for (const bad of [{ what: 'rest hard and Dana' }, { what: 'rest' }, { what: 'rest constructor' }, { what: 'toString hard' }, { what: 'unread hard' }, { app: 'constructor' }, { ref: 'abcd234`' }, { ref: 'abcd2345x' }, { build: 'a b' }, { build: 'www.example.com' }, { build: 'Dana-5550100' }, { build: undefined, what: 'x' }]) {
    assert.deepEqual(heard(JSON.stringify([good, { ...good, ...bad }])), [], JSON.stringify(bad));
  }
  for (const text of ['', 'rest hard', '{}', 'null', '[null]', JSON.stringify(Array(9).fill(good))]) assert.deepEqual(heard(text), [], text);
});

test('one problem is one issue with a count; fixed and back again is a new one', async () => {
  const l = list(), r = (ref, more) => ({ ref, app: 'lift', what: 'rest hard', build: '1a2b3c4', ...more });
  await file([r('aaaaaaaa'), r('bbbbbbbb'), r('cccccccc', { app: 'ride' })], l.github);
  await file([r('dddddddd')], l.github);
  assert.deepEqual(await file([r('dddddddd')], l.github), [], 'the bell rang twice for it: nobody is woken');
  assert.deepEqual(l.calls.slice(1, 3), ['POST /issues', 'PUT /issues/300/lock'], 'no stranger writes where the fixer reads');
  assert.deepEqual(l.issues.map((i) => i.title), ['Lifting: the rest clock is hard to see, hear or find', 'Ride: the rest clock is hard to see, hear or find']);
  assert.match(l.issues[0].body, /^Called out 3 times/);
  assert.equal(l.issues[0].body, bodyOf(['aaaaaaaa', 'bbbbbbbb', 'dddddddd'].map((x) => `- \`${x}\`, version 1a2b3c4`)));
  l.issues[0].state = 'closed';
  assert.deepEqual(await file([r('eeeeeeee')], l.github), [302]);
});

test('talk with nothing in it starts nothing', async () => {
  const s = await start(() => found());
  await s.say('4:00 rest: ready');
  assert.deepEqual([s.rows().length, s.rung.length], [0, 0]);
});

test('a find gets a second look: what a singer, a class or an order said is dropped, and no second answer lets the first stand', async () => {
  const looks = [];
  for (const [answer, n] of [['{"who":"singer","about":"app"}', 0], ['{"who":"person","about":"workout"}', 0], ['{"who":"person","about":"app"}', 1], ['sorry', 1]]) {
    const s = await start(() => found('rest hard'), { doubts: (said) => { looks.push(said); return answer; } });
    await s.say('0:58 rest: ready\n1:00 rest: too small');
    assert.equal(s.rows().length, n, answer);
  }
  assert.equal(looks[0], '0:58 rest: ready\n>> 1:00 rest: too small');
});

test('the phone has its answer before anything is read, and a longer stretch only adds what is new', async () => {
  let go, reads = () => new Promise((ok) => { go = ok; });
  const s = await start(() => reads());
  const post = s.ask('/note', { method: 'POST', body: JSON.stringify({ op: 'keep', id: 'lift-1-1', text: 'a', by: 'lift', last: 1 }) });
  assert.deepEqual(await (await post).json(), { ok: true });
  assert.equal(s.rows().length, 0);
  go(found('rest hard'));
  await Promise.all(s.h.after.splice(0));
  reads = () => found('rest hard', 'voice much');
  await s.say('a and b', { id: 'lift-1-1', last: 5 });
  await s.say('a and b', { id: 'lift-1-1', last: 5 });
  assert.deepEqual(s.rows().map((r) => r.what), ['rest hard', 'voice much']);
  assert.deepEqual(s.rung.map((r) => heard(r.body).length), [1, 1]);
});

test('a reader that fails is said out loud, not lost', async () => {
  let tries = 0;
  const s = await start(() => { tries += 1; throw new Error('out of room'); });
  await s.say('the arrows are tiny');
  assert.equal(tries, 2);
  assert.equal(titleOf(heard(s.rung[0].body)[0]), 'Lifting: something was said that couldn’t be sorted');
  await s.say('and again');
  assert.equal(s.rung.length, 1, 'once a day: a free allowance that ran out doesn’t wake anybody at every word');
});

test('GitHub down: it goes with the next one. No bell, or too many in a day: it stays in the database', async () => {
  const s = await start(() => found('rest hard'));
  s.h.env.down = true;
  await s.say('one');
  s.h.env.down = false;
  await s.say('two');
  assert.deepEqual(s.rung.map((r) => heard(r.body).length), [2]);
  for (let i = 0; i < 40; i += 1) await s.say(`more ${i}`);
  assert.equal(s.rung.flatMap((r) => heard(r.body)).length, 30);
  assert.equal(s.rows().length, 42);
  const odd = await start(() => found('rest hard'));
  await odd.say('one', { build: 'dana 5550100' });
  assert.equal(odd.rows()[0].build, '');
  const quiet = await start(() => found('rest hard'), { bell: '' });
  await quiet.say('one');
  assert.deepEqual([quiet.rows().length, quiet.rung.length], [1, 0]);
});

test('it goes with the account', async () => {
  const s = await start(() => found('rest hard'));
  await s.say('one');
  await s.ask('/me', { method: 'DELETE' });
  assert.equal(s.rows().length, 0);
});

test('only the owner’s own bell starts the workflow, with no more rights than it needs, and no word of it in a command', () => {
  const yml = readFileSync(new URL('../.github/workflows/called-out.yml', import.meta.url), 'utf8');
  assert.match(yml, /issue\.user\.login == github\.repository_owner && github\.event\.sender\.login == github\.repository_owner && github\.event\.issue\.title == /);
  assert.match(yml, /^permissions: \{\}$/m);
  assert.ok(!/run:.*\$\{\{/.test(yml) && !/secrets\./.test(yml));
  assert.match(yml, /if: always\(\)[^]*issues\/52\/lock/);
});

test('the reader is told every part and fault, and answers in them alone', () => {
  for (const k of [...Object.keys(PARTS), ...Object.keys(FAULTS)]) assert.ok(SYSTEM.includes(`\n- ${k}: `), k);
  const said = (lines, ...remarks) => `Sure: ${JSON.stringify({ lines, remarks })}`, hard = { at: '4:10', part: 'rest', fault: 'hard' };
  assert.deepEqual(picked(said([['4:10', 'app'], ['5:00', 'media']], hard, { ...hard, at: '4:10 rest' }, { ...hard, part: 'me' }, { ...hard, at: '5:00', part: 'text' }, { ...hard, at: '6:00', part: 'text' })), [{ at: '4:10', what: 'rest hard' }]);
  assert.deepEqual(picked(said([['4:10', 'told']], hard)), []);
  assert.throws(() => picked('{"remarks":[]}'));
  assert.throws(() => picked('{"remarks": my name is Dana}'), { message: 'no answer' }, 'and the log says no more than that');
  assert.throws(() => picked('no'));
  assert.throws(() => picked('{"a":1}'));
});
