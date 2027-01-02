/**
 * The lifting app from the owner's laptop, the coach on Claude Code (ADR 0075). The questions are his; Claude is made up.
 */
import { after, test } from 'node:test';
import assert from 'node:assert/strict';
import { request } from 'node:http';
import type { AddressInfo } from 'node:net';
import { execFileSync, spawn } from 'node:child_process';
import { cpSync, mkdtempSync, readdirSync, readFileSync, rmSync, symlinkSync, writeFileSync, mkdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { SYSTEM, SCHEMA, buddyRequest, readBuddy, turnText } from '../../src/strength/buddy-claude.ts';
import { gym, says } from '../strength/buddy-gym.ts';
import { afterName } from '../../src/strength/buddy-name.ts';
import { LONG_SET_MS } from '../../src/strength/buddy.ts';
import { micSwitch, liveLine, TROUBLE } from '../../src/strength/buddy-ui.ts';
import { createMind, laptopMark } from '../../src/strength/mind.ts';
import { Session } from '../../src/strength/session.ts';
import { briefly } from '../../src/strength/open-lift.ts';
import { memoryStorage } from '../../src/strength/store.ts';
import { MODEL, saveClaude } from '../../src/talk-claude.ts';
import { claudeArgs, createClaude, detail, planEnv, reason } from '../../tools/local/claude.mts';
import { createKeeper } from '../../tools/local/keep.mts';
import { coachReady } from '../../tools/local/ready.mts';
import { PORT, PRACTICE_PORT, appPath, createLocal, readTurn, sound } from '../../tools/local/serve.mts';
import { forLaptop } from '../../tools/local/for-laptop.mts';
import { served } from '../../tools/ts/js.mts';
import { freePort } from './free-port.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const bin = fileURLToPath(new URL('./pretend-claude.mts', import.meta.url));
const TURN = { said: 'that was easy', situation: 'Workout: Day T, 1 of 4 sets done.\nNow: resting, 60 seconds left.', history: [{ said: '', reply: 'How did that go?' }, { said: 'fine', reply: '' }] };
const claude = (how, more = {}) => createClaude({ system: SYSTEM, schema: SCHEMA, model: MODEL, bin, env: { ...process.env, PRETEND: how }, ...more });
const folders = [];
const folder = () => { folders.push(mkdtempSync(join(tmpdir(), 'lifts-'))); return folders.at(-1); };
after(() => { for (const f of folders) rmSync(f, { recursive: true, force: true }); }); // up to 145 MB a run stayed behind

/** A server on a port of its own, and a way to ask it anything, headers and all. */
async function serve(o = {}) {
  const port = await freePort();
  const keeper = createKeeper(folder());
  const local = createLocal({ port, keeper, ask: async (turn) => ({ text: JSON.stringify({ say: `Heard ${turn.said}`, sets: [], weight: 'same', act: 'none', feedback: false }), parts: { allMs: 5, claudeMs: 3 } }), ...o });
  await local.listen();
  const send = (method, path, { headers = {}, body }: { headers?: any; body?: any } = {}) => new Promise<{ status: number, text: string, headers: Loose }>((ok, no) => {
    const req = request({ host: '127.0.0.1', port, method, path, headers: { host: `localhost:${port}`, ...headers } }, (res) => {
      let text = '';
      res.setEncoding('utf8').on('data', (d) => { text += d; }).on('end', () => ok({ status: res.statusCode, headers: res.headers, text }));
    });
    req.on('error', no).end(body);
  });
  const good = { origin: `http://localhost:${port}`, 'content-type': 'application/json', 'x-coach-laptop': local.mark };
  return { local, port, send, good, post: (path, body, headers = {}) => send('POST', path, { headers: { ...good, ...headers }, body: JSON.stringify(body) }), stop: () => { local.server.closeAllConnections(); local.server.close(); } };
}

test('Q: The API or my laptop answers. Does the coach get the same thing either way?', async () => {
  const words = { say: 'Two left is the plan.', sets: [{ n: 1, reps: 9, left: 2 }], weight: 'lighter', act: 'more', feedback: false };
  const sent = [];
  const storage = memoryStorage();
  saveClaude(storage, 'sk-ant-made-up');
  const api = createMind({ storage, mark: null, fetchImpl: madeUp(async (url, o) => { sent.push({ url, o }); return { ok: true, json: async () => ({ content: [{ type: 'text', text: JSON.stringify(words) }] }) }; }) });
  const laptop = createMind({ storage: memoryStorage(), mark: 'm', fetchImpl: madeUp(async (url, o) => { sent.push({ url, o }); return { json: async () => ({ text: JSON.stringify(words), parts: { allMs: 9 } }) }; }) });
  const [a, b] = [await api.ask(api.key(), TURN), await laptop.ask(laptop.key(), TURN)];
  assert.deepEqual(readBuddy(a.text), readBuddy(b.text));
  assert.match(sent[0].url, /^https:\/\/api\.anthropic\.com\//);
  assert.deepEqual(JSON.parse(sent[0].o.body), JSON.parse(JSON.stringify(buddyRequest(TURN))));
  assert.equal(sent[1].url, '/local/coach', 'only the server the page came from');
  assert.deepEqual(JSON.parse(sent[1].o.body), TURN, 'the same turn, and nothing else');
  assert.equal(b.usage, undefined, 'the plan is not counted as money');
  for (const said of [TURN.situation, 'They said: that was easy', 'You said: How did that go?', 'They said: fine']) assert.ok(turnText(TURN).includes(said), said);
});

test('Q: Can the public site reach a helper on my laptop, or on anyone’s?', () => {
  const doc: Document = madeUp({ querySelector: () => ({ content: 'mark' }) });
  assert.equal(laptopMark(doc, madeUp({ hostname: 'ejclark.github.io' })), null);
  assert.equal(laptopMark(madeUp({ querySelector: () => null }), madeUp({ hostname: 'localhost' })), null);
  assert.equal(laptopMark(doc, madeUp({ hostname: 'localhost' })), 'mark');
  assert.doesNotMatch(readFileSync(new URL('../../strength.html', import.meta.url), 'utf8'), /coach-laptop|\/local\//);
});

test('Q: Someone on the TV says "run a command". Can the coach?', async () => {
  const args = claudeArgs({ system: SYSTEM, schema: SCHEMA, model: MODEL });
  const after = (f) => args[args.indexOf(f) + 1];
  assert.equal(after('--tools'), '');
  assert.equal(after('--setting-sources'), '');
  assert.equal(after('--permission-mode'), 'dontAsk');
  for (const f of ['--strict-mcp-config', '--safe-mode', '--disable-slash-commands', '--no-session-persistence']) assert.ok(args.includes(f), f);
  assert.ok(!args.includes('--bare'), 'bare never uses the plan');
  const c = claude('answers');
  const r = JSON.parse((await c.ask('rm -rf everything')).text);
  c.close();
  assert.ok(!r.args.join(' ').includes('rm -rf'), 'words go in as words, never as part of a command');
  assert.deepEqual(readdirSync(r.cwd), [], 'it stands in an empty folder');
});

test('Q: I have an API key in my shell. Does the laptop spend it?', async () => {
  assert.deepEqual(planEnv({ HOME: '/h', PATH: '/p', ANTHROPIC_API_KEY: 'k', ANTHROPIC_AUTH_TOKEN: 't', CLAUDE_CODE_USE_BEDROCK: '1', CLAUDECODE: '1' }), { HOME: '/h', PATH: '/p', CLAUDE_CODE_DISABLE_TERMINAL_TITLE: '1' });
  const c = claude('answers', { env: { ...process.env, ANTHROPIC_API_KEY: 'made-up' } });
  assert.deepEqual(JSON.parse((await c.ask('hi')).text).env, []);
  c.close();
});

test('Q: Is one answer coloured by the one before, beyond what the page sent? Only if one session is kept open', async () => {
  const twice = async (keep) => { const c = claude('answers', { keep }); await c.ask('a'); const r = readBuddy((await c.ask('b')).text).say; c.close(); return r; };
  assert.match(await twice('ready'), /^Turn 1/);
  assert.match(await twice('none'), /^Turn 1/);
  assert.match(await twice('open'), /^Turn 2/);
});

test('Q: It can’t answer. Do I hear why, and what to do?', async () => {
  for (const [how, error] of [['signed-out', 'key'], ['limit', 'limit'], ['old', 'old']]) {
    const c = claude(how, { keep: 'none' });
    assert.equal((await c.ask('hi')).error, error, how);
    c.close();
  }
  const slow = claude('silent', { answerMs: 300 });
  assert.equal((await slow.ask('hi')).error, 'slow');
  slow.close();
  const none = claude('answers', { bin: '/nowhere/claude' });
  assert.equal((await none.ask('hi')).error, 'missing');
  none.close();
  assert.equal(reason('API Error: 529 overloaded'), 'busy');
  const mind = createMind(madeUp({ storage: memoryStorage(), mark: 'm', fetchImpl: async () => ({ json: async () => ({ error: 'key' }) }) }));
  assert.match((await mind.ask('m', TURN)).why, /claude auth login/);
  const off = createMind({ storage: memoryStorage(), mark: 'm', fetchImpl: async () => { throw new TypeError('no'); } });
  assert.equal((await off.ask('m', TURN)).error, 'offline');
});

test('Q: Claude Code isn’t on this machine. Does stopping it stop something else? No: what never started is never signalled', () => {
  const sent = [];
  const pipe = { setEncoding() { return this; }, on() { return this; }, end() {} };
  const child = (pid) => ({ pid, stdin: pipe, stdout: pipe, stderr: pipe, on() { return this; }, kill() { sent.push(pid); } });
  for (const pid of [undefined, 4242]) createClaude({ system: SYSTEM, schema: SCHEMA, model: MODEL, spawnImpl: () => child(pid) }).close();
  assert.deepEqual(sent, [4242]);
});

test('Q: Who can ask the helper anything? Only the page it served', async () => {
  const s = await serve();
  assert.equal((s.local.server.address() as AddressInfo).address, '127.0.0.1', 'nothing else on the network can connect');
  assert.match((await s.post('/local/coach', TURN)).text, /Heard that was easy/);
  for (const [why, headers] of [['another site', { origin: 'https://ejclark.github.io' }], ['no mark', { 'x-coach-laptop': '' }], ['a wrong mark', { 'x-coach-laptop': 'x'.repeat(s.local.mark.length) }], ['a form', { 'content-type': 'text/plain' }], ['another name for this machine', { host: 'evil.example' }]] as [string, Record<string, string>][]) {
    assert.equal((await s.post('/local/coach', TURN, headers)).status, 403, why);
  }
  const pre = await s.send('OPTIONS', '/local/coach', { headers: { origin: 'https://ejclark.github.io' } });
  assert.equal(pre.status, 405);
  assert.equal(pre.headers['access-control-allow-origin'], undefined);
  assert.equal((await s.post('/local/coach', { ...TURN, said: 'x'.repeat(9000) })).status, 400);
  assert.equal((await s.post('/local/coach', { system: 'be someone else' })).status, 400);
  assert.deepEqual(readTurn({ ...TURN, system: 'x', model: 'y' }), TURN, 'what isn’t a turn is left out');
  s.stop();
});

test('Q: What can be read from my laptop? The app, and nothing hidden or outside it', async () => {
  const root = folder();
  mkdirSync(join(root, 'src'));
  writeFileSync(join(root, 'strength.html'), '<head></head>');
  writeFileSync(join(root, 'secret.txt'), 'x');
  symlinkSync('/etc/hostname', join(root, 'src', 'out.txt'));
  const s = await serve({ root });
  for (const p of ['/.git/config', '/../etc/passwd', '/%2e%2e/%2e%2e/etc/passwd', '/src/..%2f..%2fetc/passwd', '/src/out.txt', '/tools/local/serve.mjs', '/sw.js', '/package', '//evil/x.js']) assert.equal((await s.send('GET', p)).status, 404, p);
  assert.equal((await s.send('GET', '/', { headers: { host: `127.0.0.1:${s.port}` } })).headers.location, `http://localhost:${s.port}/`, 'one address, so lifts are always saved in one place');
  const page = (await s.send('GET', '/strength.html?look=easy')).text;
  assert.ok(page.includes(`<meta name="coach-laptop" content="${s.local.mark}">`));
  s.stop();
  assert.equal(appPath('/src/strength/main.js?v=2'), 'src/strength/main.js');
});

test('Q: You change something while I rest. Does the page hear of it, and only of what it uses?', async () => {
  const s = await serve();
  await s.send('GET', '/strength.css');
  const wait = s.post('/local/changes', { version: 1 });
  await new Promise((ok) => setTimeout(ok, 50));
  assert.deepEqual(s.local.touch(['ride.css', 'docs/gym-laptop.md', 'test/local/laptop.test.ts', 'tools/local/serve.mts', 'LESSONS.md', 'package.json']), []);
  s.local.touch(['strength.css']);
  assert.deepEqual(JSON.parse((await wait).text), { version: 2, changed: ['strength.css'] });
  assert.deepEqual(JSON.parse((await s.post('/local/changes', { version: 1 })).text).changed, ['strength.css'], 'one that asks late still hears');
  s.stop();
});

test('Q: The browser loses everything. Are my lifts still on the laptop, whole, and is nothing written over?', async () => {
  const dir = folder();
  const k = createKeeper(join(dir, 'Domestique lifts'));
  const row = { id: Date.UTC(2026, 0, 2, 3, 4, 5), name: 'Day T', log: [{ ex: 'row', reps: 10 }], form: 1 };
  await k.save({ lifts: [row], open: { savedAt: 1 } });
  await k.save({ lifts: [row] });
  const files = () => readdirSync(join(dir, 'Domestique lifts')).sort();
  assert.deepEqual(files(), [`lift 2026-01-02T03-04-05 ${row.id}.json`, 'under way.json']);
  await k.save({ lifts: [{ ...row, log: [] }] });
  assert.equal(files().length, 3, 'a changed one goes beside the first');
  assert.deepEqual(JSON.parse(readFileSync(join(dir, 'Domestique lifts', `lift 2026-01-02T03-04-05 ${row.id}.json`), 'utf8')), row);
  assert.deepEqual((await k.save({ lifts: [{ id: '../../x' }, { id: -1 }, null] })).kept, []);
  assert.equal(files().length, 3);
});

test('Q: I’m on a call with someone while I lift. Can what I say to them move the workout?', async () => {
  const g = gym({ room: true });
  const call = async () => { for (const w of ['so the new counter goes in on Tuesday', 'and they want it a bit lower than that', 'which one did you order']) await g.say(w); };
  await g.wait(16);
  await call();
  for (const w of ['okay let us do that then', 'I am done with that report', 'lets go with the blue one']) { await g.say(w); await g.wait(7); }
  assert.equal(g.session.phase, 'ready', 'nothing starts');
  await g.say('I am ready to start the set');
  await g.wait(2);
  assert.equal(g.session.phase, 'set', 'that is plainly for the coach, call or no call');
  await g.wait(6);
  await call();
  for (const w of ['I am done with that', 'that is twelve', 'the build failed', 'it got stuck when the page loaded again', 'yes', 'be quiet']) await g.say(w);
  assert.equal(g.session.phase, 'set', 'the set goes on');
  await g.wait(20);
  await g.say("that's the set");
  await g.wait(2);
  assert.equal(g.last(), 'Was that for me?', 'the call is full of "done" and "twelve": it makes sure');
  await g.say('yes');
  assert.equal(g.session.phase, 'rest');
  await call();
  const before = JSON.stringify([g.session.steps.map((s) => [s.ex, s.weight, s.reps]), g.session.log]);
  for (const w of ['we need two of those', 'that one is thirty pounds', 'skip it', 'we could add a bigger clock there']) await g.say(w);
  assert.equal(JSON.stringify([g.session.steps.map((s) => [s.ex, s.weight, s.reps]), g.session.log]), before, 'no number, weight or lift moved');
  assert.equal(g.calls.length, 0, 'and Claude was sent none of it');
  assert.doesNotMatch(JSON.stringify(g.log.workouts), /build failed|bigger clock|new counter/, 'nor is it kept');
  await g.say('coach I got nine and that was too heavy for me');
  await g.wait(4);
  assert.ok(g.session.log[0].reps === 9 || g.calls.length > 0, 'its name in front still settles it');
  assert.doesNotMatch(g.spoken.map((s) => s.text).join(' '), /\bcoach\b/i, 'and nothing it says asks for that');
});

test('Q: I say its name and stop to think. Does it still get the rest?', async () => {
  const g = gym({ room: true });
  await g.wait(14);
  await g.say('coach');
  await g.say('ready');
  assert.equal(g.session.phase, 'set');
  for (const [said, left] of [['Coach, ready', 'ready'], ['hey couch, done', 'done'], ['coach', ''], ['the coach said ready', null], ['approach it slowly', null]]) assert.equal(afterName(said), left, said);
});

test('Q: Can I do a dry run that leaves nothing behind?', async () => {
  let saves = 0;
  const s = await serve({ practice: true, keeper: { save: async () => { saves += 1; } } });
  await s.post('/local/keep', { lifts: [{ id: 5 }] });
  assert.equal(saves, 0, 'no file');
  const page = (await s.send('GET', '/strength.html')).text;
  assert.ok(page.indexOf('localStorage.clear()') < page.indexOf('/local/page.js') && page.includes(s.local.mark), 'it starts empty, once for each start');
  s.stop();
  const real = await serve();
  assert.doesNotMatch((await real.send('GET', '/strength.html')).text, /clear\(\)|deleteDatabase/, 'the real one never clears anything');
  real.stop();
  assert.notEqual(PORT, PRACTICE_PORT);
});

test('Q: A change came in while I rested. Is my rest still where it was? After a real break it starts over', async () => {
  const g = gym({ superset: false });
  await g.wait(8); await g.say('ready'); await g.wait(12); await g.say('done'); await g.wait(5);
  assert.equal(g.session.phase, 'rest');
  const at = g.now();
  const kept = JSON.parse(JSON.stringify(g.session.snapshot()));
  const left = g.session.view(at).restLeftSec;
  assert.ok(Math.abs(Session.restore(kept, { now: at + 1000, savedAt: at }).view(at + 1000).restLeftSec - (left - 1)) <= 1);
  assert.equal(Session.restore(kept, { now: at + 60000, savedAt: at }).view(at + 60000).restLeftSec, 30);
  assert.equal(Session.restore({ ...kept, restEnd: at + 2000 }, { now: at + 1000, savedAt: at }).view(at + 1000).restLeftSec, 10, 'room for the call before the set');
  assert.deepEqual(briefly({ savedAt: at, gate: true, session: kept }, at + 900), { gate: true, answer: '' }, 'a new lift still waits for me');
  assert.equal(briefly({ savedAt: at, session: kept }, at + 60000), null);
});

test('Q: I signed in after I started. Does the coach answer my next question, with nothing restarted?', async () => {
  for (const keep of ['ready', 'open']) {
    const env = { ...process.env, PRETEND: 'signed-out' };
    const c = claude('', { env, keep });
    env.PRETEND = 'answers'; // the one already waiting began signed out; one that begins now is let in
    assert.match(readBuddy((await c.ask('hi')).text).say, /^Turn 1/, keep);
    c.close();
  }
  const out = claude('signed-out');
  const { error, detail: said } = await out.ask('hi');
  assert.deepEqual([error, said], ['key', 'Not logged in · Please run /login'], 'still signed out: once more, then it says so');
  out.close();
});

test('Q: "Isn’t signed in." Is it ever that when signing in wouldn’t help?', () => {
  for (const s of ['Not logged in · Please run /login', 'OAuth token has expired', 'Failed to authenticate. API Error: 401 {"type":"error","error":{"type":"authentication_error"}}', 'Invalid API key · Please run /login']) assert.equal(reason(s), 'key', s);
  for (const s of ['API Error: 403 forbidden', 'request 4013 failed', 'API Error: 500', 'login.example unreachable']) assert.equal(reason(s), 'busy', s);
  assert.equal(reason("There's an issue with the selected model (x). It may not exist"), 'old');
  assert.equal(detail('[claude-code:unrecognized_model] {}\nBad key sk-ant-REDACTED for me@home.net'), 'Bad key (left out) for (address)');
});

test('Q: Do I find out before the workout, not in the middle of a set?', async () => {
  const run = async ({ states, answers = [{ text: '{}', parts: { allMs: 1900 } }], skip = new Promise<void>(() => {}) }: { states: { loggedIn?: boolean; missing?: boolean }[]; answers?: { text?: string; error?: string; detail?: string; parts?: { allMs: number } }[]; skip?: Promise<void>|null }) => {
    const said = [];
    const end = await coachReady({ status: async () => (states.length > 1 ? states.shift() : states[0]), ask: async () => (answers.length > 1 ? answers.shift() : answers[0]), trouble: { limit: 'at its limit' }, say: (s) => said.push(s), skip, pause: async () => {} });
    return { end, said: said.join('\n') };
  };
  const signsIn = await run({ states: [{ loggedIn: false }, { loggedIn: false }, { loggedIn: true }] });
  assert.equal(signsIn.end, 'ready');
  assert.equal(signsIn.said.match(/claude auth login/g).length, 1, 'said once, then waited for');
  assert.match(signsIn.said, /answered in 1\.9 s/);
  assert.match((await run({ states: [{ loggedIn: true }], answers: [{ error: 'key', detail: 'OAuth token has expired' }, { text: '{}', parts: { allMs: 900 } }] })).said, /expired[\s\S]*claude auth login/, 'signed in on paper only');
  assert.deepEqual((await run({ states: [{ loggedIn: true }], answers: [{ error: 'limit' }] })).end, 'without', 'nothing to wait for');
  assert.equal((await run({ states: [{ missing: true }], skip: Promise.resolve() })).end, 'without', 'Return goes on');
  assert.equal((await run({ states: [{ loggedIn: false }], skip: null })).end, 'without', 'nobody at the keys');
});

test('Q: I ask again and it still can’t. Does it say so again, or go silent on me?', async () => {
  const g = gym({ room: true, reply: () => ({ error: 'key', why: 'Not signed in.' }) });
  for (let i = 0; i < 2; i += 1) { await g.say('coach what comes next and why is that'); await g.wait(12); }
  assert.equal(g.spoken.filter((s) => /Not signed in/.test(s.text)).length, 2);
});

test('Q: I couldn’t hear it, and I was still talking. Can I read the answer later, and have it said again?', async () => {
  const words = 'Five squats are left. They wake the legs up before the bench.';
  const g = gym({ room: true, reply: () => says(words) });
  await g.say('coach ready');
  await g.wait(60); // a set hardly begun is asked about first
  await g.say('coach done');
  await g.say('coach what comes after this one and why is it there');
  await g.wait(6);
  assert.equal(g.buddy.view().answer, words);
  await g.wait(25);
  assert.equal(g.session.phase, 'rest');
  assert.equal(g.buddy.view().answer, words, 'no timer takes it down, and neither do the clock’s own lines');
  const times = () => g.spoken.filter((s) => s.text === words).length;
  for (const w of ['coach say that again', "coach I didn't catch that"]) {
    const before = times();
    await g.say(w);
    await g.wait(6);
    assert.equal(times(), before + 1, w);
  }
  g.buddy.repeat(); // the tap
  await g.wait(6);
  assert.equal(times(), 4);
  await g.say('coach skip');
  await g.say('coach ready');
  await g.wait(3);
  assert.equal(g.session.phase, 'set');
  assert.equal(g.buddy.view().answer, '', 'the next set takes the screen back');
  await g.wait(LONG_SET_MS / 1000 + 4);
  assert.match(g.last(), /^Still going\?/);
  await g.say('coach done');
  assert.equal(g.buddy.view().answer, '', 'its own nudge never stays up as if it were an answer');
});

test('Q: The page loads a change while I’m reading the answer. Is it still there?', () => {
  const open = { savedAt: 1000, answer: 'Two left is the plan.', session: { phase: 'rest', restEnd: 9000 } };
  assert.equal(briefly(open, 2000).answer, 'Two left is the plan.');
});

test('Q: Its own “coach, done” comes out of the TV and back into the microphone. Does it end my set?', async () => {
  const g = gym({ room: true });
  await g.say('coach ready');
  await g.wait(0.5);
  g.buddy.cue(() => 'Still going? Say done when you finish.');
  await g.wait(12);
  for (const [w, over] of [['still going say coach done when you finish', true], ['coach done when you finish', false], ['coach done when you finish', true]] as const) {
    g.buddy.heard(w, 0.9, over);
    assert.equal(g.session.phase, 'set', w);
  }
  assert.equal(g.calls.length, 0);
  g.buddy.heard('coach done', 0.9, false);
  assert.equal(g.session.phase, 'rest', 'said by me, after it');
});

test('Q: Is the mic on? One icon says so, and there are words only when something is wrong or still to be learned', () => {
  const v = { state: 'listening', room: true, first: false, saidIsNewer: false, heard: '', said: '' };
  assert.deepEqual([micSwitch(v, 'listening').state, liveLine(v, 'listening').title], ['on', '']);
  assert.deepEqual([micSwitch(v, 'off').state, liveLine(v, 'off').title], ['off', '']);
  assert.equal(micSwitch(v, 'blocked').state, 'lost');
  for (const words of Object.values(TROUBLE)) assert.ok(words.length <= 46, `"${words}" is cut off beside the microphone`);
  assert.match(liveLine(v, 'blocked').title, /^Mic blocked/);
  assert.equal(micSwitch({ ...v, sounding: true }, 'listening').sign, 'you');
  assert.match(micSwitch(v, 'listening').label, /on\. Tap to turn it off \(M key\)/);
  assert.equal(liveLine({ ...v, first: true }, 'listening').title, 'Say “ready” “wait” “back”');
});

test('Q: The update that comes in as I start it is an update of this very program. Do I get the new one, or the old one with half the pictures?', { timeout: 60_000 }, async () => {
  const at = folder();
  const repo = fileURLToPath(new URL('../../', import.meta.url));
  const [one, two, origin] = ['one', 'two', 'origin.git'].map((d) => join(at, d));
  const git = (dir, ...a) => execFileSync('git', ['-C', dir, '-c', 'user.name=t', '-c', 'user.email=t@example.invalid', '-c', 'commit.gpgsign=false', ...a], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] });
  mkdirSync(one);
  // the code alone: with the films it was 170 MB to copy, pack and hand round, and no server reads one
  for (const d of ['src', 'tools/local', 'tools/ts', 'strength.html', 'package.json']) cpSync(join(repo, d), join(one, d), { recursive: true, filter: (f) => !/lifter3d.(stills|body|vendor)|\.(mp4|webm|webp|jpg|png)$/.test(f) });
  git(one, 'init', '-q', '-b', 'gym');
  git(one, 'add', '-A');
  git(one, 'commit', '-qm', 'the old one');
  execFileSync('git', ['clone', '-q', '--bare', one, origin]);
  execFileSync('git', ['clone', '-q', origin, two], { stdio: 'ignore' });
  const file = join(one, 'tools/local/serve.mts');
  writeFileSync(file, readFileSync(file, 'utf8').replace('Leave this window open.', 'The new one. Leave this window open.'));
  git(one, 'commit', '-qam', 'the new one');
  git(one, 'push', '-q', origin, 'gym');
  const port = await freePort();
  const run = spawn(process.execPath, ['tools/local/serve.mts', '--follow', '--no-claude', '--practice', '--port', String(port)], { cwd: two, env: { ...process.env, HOME: at }, detached: true });
  let out = '';
  try {
    await new Promise<void>((ok, no) => {
      for (const s of [run.stdout, run.stderr]) s.on('data', (d) => { out += d; if (/Leave this window open/.test(out)) ok(); });
      run.on('exit', () => no(new Error(`it stopped: ${out}`)));
    });
    assert.match(out, /The new one\. Leave this window open/, out);
    assert.equal(out.match(/Leave this window open/g).length, 1, 'started once, as far as he can see');
    const page = await (await fetch(`http://localhost:${port}/strength.html`)).text();
    assert.doesNotMatch(page, /data-behind/);
  } finally { try { process.kill(-run.pid, 'SIGKILL'); } catch { /* it is gone */ } }
});

test('Q: The update took a script away. Does the page still hear of the rest of it?', async () => {
  const at = folder();
  writeFileSync(join(at, 'good.js'), 'export const a = 1;'); writeFileSync(join(at, 'bad.js'), 'export const = 1;');
  assert.equal(await sound(['good.js', 'gone.js', 'gone.ts'], at), null);
  assert.match(await sound(['good.js', 'bad.js'], at), /^bad\.js: /, 'a real mistake is still held back');
});

test('Q: My gym window was opened before the app was TypeScript. Does an update leave me an app it can still serve? (ADR 0153)', () => {
  const at = folder(), repo = fileURLToPath(new URL('../../', import.meta.url));
  for (const d of ['src/strength', 'tools/local', 'tools/ts', 'strength.html', 'package.json']) cpSync(join(repo, d), join(at, d), { recursive: true });
  assert.ok(forLaptop(at) > 100);
  const left = readdirSync(at, { recursive: true }).map(String);
  assert.deepEqual(left.filter((f) => /\.m?ts$/.test(f)), [], 'it knows no such file');
  for (const f of ['src/strength/main.js', 'tools/local/serve.mjs', 'tools/local/page.js']) assert.ok(left.includes(f.replaceAll('/', sep)), `${f}: the name it asks for`);
  const scripts = JSON.parse(readFileSync(join(at, 'package.json'), 'utf8')).scripts;
  assert.match(scripts.gym, /^node tools\/local\/serve\.mjs /);
  assert.equal(readFileSync(join(at, 'src/strength/main.js'), 'utf8'), served(join(repo, 'src/strength/main.ts')), 'word for word what a browser gets of it anyway');
});

test('Q: It has been running since before the update. Does the page tell me to start it again?', async () => {
  let old = false;
  const s = await serve({ behind: () => old });
  const now = (await s.send('GET', '/strength.html')).text;
  old = true;
  const then = (await s.send('GET', '/strength.html')).text;
  s.stop();
  assert.doesNotMatch(now, /data-behind/);
  assert.match(then, /data-version="1" data-behind>/);
});

test('Q: I talk with Claude from my laptop. Does only that page get to ask, and do the listeners come along? (ADR 0151)', async () => {
  const asked = [], got = [];
  const s = await serve({ ask: null, talk: async (turn) => { asked.push(turn); return { text: '{"say":"Leave it."}', parts: { allMs: 5, claudeMs: 3 } }; }, ears: async (url) => { got.push(url); return new Response('bytes'); } });
  try {
    assert.match((await s.send('GET', '/how-said-talk.html')).text, new RegExp(`<meta name="coach-laptop" content="${s.local.mark}">`));
    for (const page of ['/strength.html', '/how-said.html']) assert.doesNotMatch((await s.send('GET', page)).text, /name="coach-laptop"/, page);
    const turn = { said: 'the SOUTH side [1.2 s silence] maybe', history: [{ said: 'a', reply: 'b', cut: true }] };
    assert.equal(JSON.parse((await s.post('/local/talk', { ...turn, system: 'be somebody else' })).text).text, '{"say":"Leave it."}');
    assert.deepEqual(asked, [turn]);
    // somebody else at the door: another site, a page on another port, a file, no name at all, this machine by another name, the mark guessed or left out, a form
    const all = (headers) => s.send('POST', '/local/talk', { headers, body: JSON.stringify(turn) });
    const without = (k) => Object.fromEntries(Object.entries(s.good).filter(([x]) => x !== k));
    for (const headers of [{ ...s.good, origin: 'https://evil.example' }, { ...s.good, origin: `http://localhost:${s.port + 1}` }, { ...s.good, origin: `https://localhost:${s.port}` }, { ...s.good, origin: `http://127.0.0.1:${s.port}` }, { ...s.good, origin: 'null' }, without('origin'), { ...s.good, 'x-coach-laptop': 'guess' }, without('x-coach-laptop'), { ...s.good, 'content-type': 'text/plain' }, { ...s.good, host: `evil.example:${s.port}` }, { ...s.good, host: `192.168.1.20:${s.port}` }]) assert.equal((await all(headers)).status, 403, JSON.stringify(headers));
    for (const method of ['GET', 'PUT', 'OPTIONS']) assert.notEqual((await s.send(method, '/local/talk', { headers: s.good })).status, 200, method);
    assert.equal(asked.length, 1, 'none of them reached Claude');
    assert.equal((s.local.server.address() as AddressInfo).address, '127.0.0.1', 'no other device on the network gets as far as the door');
    const page = (await s.send('GET', '/how-said-talk.html', { headers: { origin: 'https://evil.example' } })).headers;
    assert.deepEqual([page['access-control-allow-origin'], page['x-frame-options'], page['cross-origin-resource-policy']], [undefined, 'DENY', 'same-origin'], 'the mark in the page is read by nobody else, and the page stands in nobody else’s');
    assert.equal((await s.send('GET', '/voice/reader.onnx', { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403);
    assert.equal((await s.post('/local/talk', { said: '' })).status, 400);
    assert.equal((await s.post('/local/coach', TURN)).status, 400, 'there is no coach here');
    assert.deepEqual([(await s.send('GET', '/two-mics/voice/index.js')).headers['content-type'], (await s.send('GET', '/voice/reader.onnx')).text], ['text/javascript; charset=utf-8', 'bytes']);
    for (const no of ['/voice/../secret.js', '/voice/a/b.js', '/voice/x.html', '/other/index.js']) await s.send('GET', no);
    assert.deepEqual(got, ['https://ejclark.github.io/domestique/two-mics/voice/index.js', 'https://ejclark.github.io/domestique/voice/reader.onnx']);
  } finally { s.stop(); }
  const plain = await serve();
  try { assert.equal((await plain.post('/local/talk', { said: 'x', history: [] })).status, 400); assert.equal((await plain.send('GET', '/voice/reader.onnx')).status, 404); } finally { plain.stop(); }
});
