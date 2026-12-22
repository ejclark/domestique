/**
 * Talking with the coach (ADR 0036). Eric, Dec 21: "I would like to focus on getting integration with the GitHub
 * page and Claude ... that's essentially the interface with voice". The rider's questions first, each with the
 * answer it should hear. No test calls the real API, and no real key goes in a test.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { understand, answer, powerLine, talkFacts } from '../../src/talk.js';
import { listenOnce, deafLine } from '../../src/talk-ui.js';
import { Talk, ANSWER_WAIT_MS, MAX_CALLS } from '../../src/talk-session.js';
import { MODEL, SYSTEM, WHY, askRequest, readReply, askClaude, testClaude, tryClaude, costUsd, costSaid, loadClaude, saveClaude, forgetClaude, CLAUDE_KEY } from '../../src/talk-claude.js';
import { Director } from '../../src/director.js';
import { Reserve } from '../../src/zones.js';
import { Plan } from '../../src/plan.js';
import { diagnostics } from '../../src/diag.js';
import { redact } from '../../src/shape.js';

const FAKE_KEY = 'sk-ant-fake-not-a-real-key-0000'; // made up; no real key ever goes in a test

/** A steady free ride: 182 W on an FTP of 200, heart rate 151 of 190. */
const steady = (over = {}) => talkFacts({
  live: { watts: 182, hr: 151, rpm: 88, ...over.live }, watts5: over.watts5 ?? null, ftp: over.ftp ?? 200, maxHr: 190,
  reserve: new Reserve(200), snap: { elapsedMs: 12 * 60000, avgWatts: 170, avgHr: 140 }, coach: { mode: 'power', low: 155, high: 180, hot: over.hot ?? null },
  plan: over.plan ?? null, lost: over.lost ?? [], paused: over.paused ?? false,
});

test('the ways a rider asks for power all reach the power answer', () => {
  for (const q of ["What's my power?", 'power', 'Power update', 'how many watts am I doing', 'uh, what is my wattage', 'coach, give me my power please', 'watts?']) {
    assert.equal(understand(q), 'power', q);
  }
});

test('each other question the ride can answer by itself is understood', () => {
  const qs = {
    hold: ['how long can I hold this', 'how long could I keep this up', 'how long can I sustain this pace'],
    zone: ['what zone am I in', 'which zone is this', "what's my zone"],
    hr: ["what's my heart rate", 'heart rate', "how's my heart rate"],
    cadence: ["what's my cadence", 'cadence'],
    left: ['how much time is left', 'how long do I have left', 'time left', 'how much longer'],
    next: ["what's next", 'what comes next', "what's the next interval"],
    target: ['what should I do', "what's my target", 'am I on target', 'what power should I be at'],
    average: ["what's my average power", 'average'],
    status: ['how am I doing', 'give me an update', 'update'],
    unwell: ['my chest hurts', 'I have chest pain', 'I feel dizzy', 'I think I might faint'],
  };
  for (const [want, list] of Object.entries(qs)) for (const q of list) assert.equal(understand(q), want, q);
});

test("the instructor's own talk doesn't set off an answer", () => {
  for (const line of [
    'add some power to that flywheel', 'I want your cadence at eighty to ninety', 'we are going to hold this for one minute',
    'find your power within', "let's push the watts on this one", 'recover, bring your heart rate down', 'next up is a climb',
    'you have thirty seconds left', 'take it to zone four', 'quiet your mind and ride',
  ]) assert.equal(understand(line), null, line);
});

test('the power answer gives watts, zone in words and share of FTP', () => {
  assert.equal(answer('power', steady()), '182 watts. Zone 4, threshold. 91 percent of FTP.');
});

test('how long can I hold this: an estimate, and never a made-up minute count under FTP', () => {
  assert.equal(answer('hold', steady()), 'An hour or more at this power, by estimate.');
  assert.equal(answer('hold', steady({ live: { watts: 300 } })), 'About 3 minutes at this power, by estimate.');
  assert.equal(answer('hold', steady({ live: { watts: 600 } })), 'About 50 seconds at this power, by estimate.');
  assert.match(answer('hold', steady({ live: { watts: 40 } })), /spinning easy/i);
});

test('a missing sensor is said as missing, never as zero', () => {
  const f = steady({ live: { watts: null, hr: null, rpm: null } });
  assert.match(answer('power', f), /No power reading/);
  assert.match(answer('hold', f), /No power reading/);
  assert.match(answer('zone', f), /No power reading/);
  assert.match(answer('hr', f), /No heart rate reading/);
  assert.match(answer('cadence', f), /No cadence reading/);
  assert.equal(powerLine(f), 'No power reading right now.');
});

test('time left comes from the workout; a free ride says it has no end', () => {
  const plan = new Plan([{ kind: 'warmup', sec: 300 }, { kind: 'work', sec: 180, rep: 1 }, { kind: 'cooldown', sec: 120 }]);
  plan.tick(120000, true);
  assert.equal(answer('left', steady({ plan })), '3 minutes left in this step, 8 minutes in the workout.');
  assert.equal(answer('next', steady({ plan })), 'Next: Interval 1 of 1, 3 minutes, 212 to 240 watts.');
  assert.equal(answer('left', steady()), 'No workout is set, so nothing is counting down. You have ridden 12 minutes.');
  assert.match(answer('next', steady()), /No workout is set/);
});

test('near max heart rate, every answer leads with easing off', () => {
  const f = steady({ hot: { kind: 'ease', hr: 186, over: false, to: { say: 'ease under 150 watts' } } });
  for (const i of ['power', 'hold', 'status', 'target']) assert.match(answer(i, f), /^Heart rate 186, near your max\. Ease under 150 watts\./, i);
});

test('feeling unwell stops the ride talk and points to help, with no call to Claude', () => {
  assert.match(answer('unwell', steady()), /^Stop pedaling.*911/);
});

/** A clock the test winds by hand. */
function handClock() {
  let t = 0; let id = 0; let q = [];
  return {
    now: () => t,
    setTimer: (fn, ms) => { q.push({ id: ++id, at: t + ms, fn }); return id; },
    clearTimer: (h) => { q = q.filter((x) => x.id !== h); },
    wind(ms) {
      const end = t + ms;
      for (;;) {
        const n = q.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0];
        if (!n) break;
        t = n.at; q = q.filter((x) => x !== n); n.fn();
      }
      t = end;
    },
  };
}

// ---- the session: when the coach talks back ----

function rig({ key = null, facts = steady(), reply = { text: 'Hold it there.', usage: { input_tokens: 500, output_tokens: 40 } } } = {}) {
  const c = handClock(); const spoken = []; const calls = []; const shown = [];
  const director = new Director({ speak: (s) => spoken.push(s), chime: () => {}, now: c.now });
  const state = { facts, reply };
  const talk = new Talk({
    director, facts: () => state.facts, getKey: () => key, busy: () => false,
    show: (t, st) => shown.push([st, t]),
    ask: async (k, req) => { calls.push(req); return typeof state.reply === 'function' ? state.reply() : state.reply; }, ...c,
  });
  talk.start();
  return { talk, c, spoken, calls, director, state, shown };
}
const flush = () => new Promise((r) => setImmediate(r));

test('ask, and the answer comes at once with no key and no call', () => {
  const { talk, spoken, calls } = rig();
  talk.said("what's my power");
  assert.deepEqual(spoken, ['182 watts. Zone 4, threshold. 91 percent of FTP.']);
  assert.equal(calls.length, 0);
});

test('asking the same thing twice is answered twice', () => {
  const { talk, spoken, c } = rig();
  talk.said('power'); c.wind(9000); talk.said('power');
  assert.equal(spoken.length, 2);
});

test('an answer never cuts off the coach; it waits its turn, then is dropped if too late', () => {
  const { talk, spoken, c, director } = rig();
  director.say('Go. 212 to 240 watts.', 'step'); // under 3 s long
  talk.said('power');
  assert.equal(spoken.length, 1);
  c.wind(4000);
  assert.equal(spoken.length, 2);
  for (let i = 0; i < 12; i++) { director.say(`Step ${i} is now starting for you, go go go.`, 'step'); if (!i) talk.said('cadence'); c.wind(1000); }
  c.wind(ANSWER_WAIT_MS);
  assert.ok(!spoken.some((s) => /Cadence 88/.test(s)), 'stale answers are not said');
});

test('a warning cuts in on an answer, and an answer never holds a warning back', () => {
  const { talk, spoken, c, director } = rig();
  c.wind(60000);
  talk.said('power'); c.wind(500);
  assert.equal(director.say('Heart rate near your max. Ease off.', 'warn'), true);
  c.wind(20000); talk.said('power'); c.wind(500);
  assert.equal(director.say('Ease under 180 watts.', 'nudge'), true);
  assert.equal(spoken.length, 4);
});

test('anything else goes to Claude with the live numbers, and the reply is spoken', async () => {
  const { talk, spoken, calls } = rig({ key: FAKE_KEY });
  talk.said('do you think I went out too hard today');
  await flush();
  assert.equal(calls.length, 1);
  assert.match(calls[0].messages.at(-1).content, /182 W/);
  assert.match(calls[0].messages.at(-1).content, /went out too hard/);
  assert.equal(spoken.at(-1), 'Hold it there.');
  assert.ok(talk.spend.usd > 0);
});

test('near max heart rate there is no chat: no call goes out, and a late reply is dropped', async () => {
  const hot = steady({ hot: { kind: 'ease', hr: 186, over: false, to: { say: 'ease under 150 watts' } } });
  const a = rig({ key: FAKE_KEY, facts: hot });
  a.talk.said('do you think I went out too hard today'); await flush();
  assert.equal(a.calls.length, 0); assert.match(a.spoken.at(-1), /^Heart rate 186, near your max/);
  let land; const b = rig({ key: FAKE_KEY, reply: () => new Promise((r) => { land = r; }) });
  b.talk.said('do you think I went out too hard today');
  b.state.facts = hot; land({ text: 'Push harder.', usage: {} }); await flush(); await flush();
  assert.ok(!b.spoken.includes('Push harder.')); assert.match(b.spoken.at(-1), /^Heart rate 186, near your max/);
});

test('one call at a time and a ceiling per ride', async () => {
  let land; const r = rig({ key: FAKE_KEY, reply: () => new Promise((x) => { land = x; }) });
  r.talk.said('do you think I went out too hard'); r.talk.said('am I going to make it to the end');
  assert.equal(r.calls.length, 1); land({ text: 'Yes.', usage: {} }); await flush(); await flush();
  r.state.reply = { text: 'Yes.', usage: {} };
  for (let i = 0; i < MAX_CALLS + 10; i++) { r.c.wind(30000); r.talk.said(`do you think I can do ${i} more`); await flush(); }
  assert.equal(r.calls.length, MAX_CALLS);
});

test('trouble with Claude is said in words with what to do, and the ride numbers still work', async () => {
  for (const error of ['key', 'limit', 'offline', 'slow', 'busy']) {
    const r = rig({ key: FAKE_KEY, reply: { error } });
    r.talk.said('do you think I went out too hard'); await flush();
    assert.equal(r.spoken.at(-1), WHY[error]); assert.equal(r.shown.at(-1)[0], 'error');
    r.c.wind(30000); r.talk.said('power'); assert.match(r.spoken.at(-1), /182 watts/);
  }
});

test('the answer is on screen too, in case the voice is lost on a call', async () => {
  const r = rig({ key: FAKE_KEY });
  r.talk.said('do you think I went out too hard'); assert.deepEqual(r.shown.at(-1), ['thinking', 'Thinking…']);
  await flush(); assert.deepEqual(r.shown.at(-1), ['answer', 'Hold it there.']);
});

test('after the ride stops nothing is answered, not even a reply still on its way', async () => {
  let land; const r = rig({ key: FAKE_KEY, reply: () => new Promise((x) => { land = x; }) });
  r.talk.said('do you think I went out too hard'); r.talk.stop(); land({ text: 'Late.', usage: {} }); await flush(); await flush();
  r.talk.said('power');
  assert.equal(r.spoken.length, 0);
});

// ---- hearing one line ----

/** A stand-in for the browser's recogniser: plays a script on start. */
const ears = (script) => class { start() { queueMicrotask(() => script(this)); } stop() { this.onend?.(); } };
const line = (...texts) => ({ results: texts.map((t) => Object.assign([{ transcript: t }], { isFinal: true })) });

test('one tap, one line heard, even when Android repeats it as it grows or never marks it final', async () => {
  const grow = ears((r) => { r.onresult(line('what')); r.onresult(line('what', "what's my", "what's my power")); r.onend(); r.onend(); });
  assert.deepEqual(await listenOnce({ Recognition: grow }).done, { text: "what's my power" });
  const split = ears((r) => { r.onresult(line('how long', 'can I hold this')); r.onend(); });
  assert.deepEqual(await listenOnce({ Recognition: split }).done, { text: 'how long can I hold this' });
});

test('when the phone hears nothing it says why and points to the tap questions', async () => {
  assert.equal((await listenOnce({ Recognition: ears((r) => { r.onerror({ error: 'not-allowed' }); r.onend(); }) }).done).error, 'not-allowed');
  assert.equal((await listenOnce({ Recognition: ears((r) => r.onend()) }).done).error, 'no-speech');
  assert.equal((await listenOnce({ Recognition: null }).done).error, 'unsupported');
  for (const e of ['not-allowed', 'no-speech', 'unsupported', 'network', 'audio-capture']) assert.match(deafLine(e), /Tap a question instead/, e);
  assert.match(deafLine('no-speech'), /on a call/);
});

// ---- the Claude request ----

test('the request is what the API docs show for this model: no thinking off, no sampling settings', () => {
  const r = askRequest({ said: 'am I going too hard', facts: steady(), history: [] });
  assert.equal(MODEL, 'claude-sonnet-5-6'); assert.equal(r.model, MODEL);
  assert.deepEqual(r.output_config, { effort: 'low' });
  for (const k of ['temperature', 'top_p', 'top_k', 'thinking', 'tool_choice']) assert.ok(!(k in r), k);
  assert.ok(r.max_tokens >= 1000, 'room for thinking, which counts');
  assert.equal(r.messages.at(-1).role, 'user');
});

test('history stays short and carries only words, never thinking blocks', () => {
  const history = Array.from({ length: 40 }, (_, i) => ({ said: `q${i}`, reply: `a${i}` }));
  const r = askRequest({ said: 'and now', facts: steady(), history });
  assert.ok(r.messages.length <= 25);
  for (const m of r.messages) assert.equal(typeof m.content, 'string');
});

test('the call goes only to Anthropic, with the browser header and the key in a header, not the address', async () => {
  let seen; const fetchImpl = async (url, init) => { seen = { url, init }; return { ok: true, status: 200, json: async () => ({ stop_reason: 'end_turn', content: [{ type: 'thinking', thinking: '' }, { type: 'text', text: 'Good.' }], usage: { input_tokens: 10, output_tokens: 5 } }) }; };
  const out = await askClaude(FAKE_KEY, askRequest({ said: 'hi coach', facts: steady(), history: [] }), { fetchImpl });
  assert.equal(seen.url, 'https://api.anthropic.com/v1/messages');
  assert.equal(seen.init.headers['x-api-key'], FAKE_KEY);
  assert.equal(seen.init.headers['anthropic-dangerous-direct-browser-access'], 'true');
  assert.ok(seen.init.headers['anthropic-version']);
  assert.ok(!seen.init.body.includes(FAKE_KEY));
  assert.equal(out.text, 'Good.');
});

test('replies: refusals, cut-off answers, errors and timeouts are never read out as answers', async () => {
  assert.equal(readReply({ stop_reason: 'refusal', content: [] }).error, 'declined');
  assert.equal(readReply({ stop_reason: 'max_tokens', content: [{ type: 'text', text: 'You should' }] }).error, 'cut');
  assert.equal(readReply({ stop_reason: 'end_turn', content: [] }).error, 'empty');
  const at = (status) => askClaude(FAKE_KEY, {}, { fetchImpl: async () => ({ ok: false, status, json: async () => ({}) }) });
  assert.equal((await at(401)).error, 'key'); assert.equal((await at(403)).error, 'key');
  assert.equal((await at(429)).error, 'limit'); assert.equal((await at(529)).error, 'busy'); assert.equal((await at(400)).error, 'request');
  assert.equal((await askClaude(FAKE_KEY, {}, { fetchImpl: async () => { throw new TypeError('x'); } })).error, 'offline');
});

test('an empty balance arrives as a 400 and is said as money, not as a bug', async () => {
  const r = await askClaude(FAKE_KEY, {}, { fetchImpl: async () => ({ ok: false, status: 400, json: async () => ({ error: { message: 'Your credit balance is too low to access the Claude API.' } }) }) });
  assert.equal(r.error, 'limit');
});

test('Test the connection says plainly that it worked, or what to do', async () => {
  const good = { ok: true, status: 200, json: async () => ({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'ready' }], usage: { input_tokens: 15, output_tokens: 20 } }) };
  const ok = await testClaude(FAKE_KEY, { fetchImpl: async () => good });
  assert.equal(ok.ok, true); assert.match(ok.text, /^Connected/);
  const bad = await testClaude(FAKE_KEY, { fetchImpl: async () => ({ ok: false, status: 401, json: async () => ({}) }) });
  assert.equal(bad.ok, false); assert.match(bad.text, /turned this key down/);
  assert.equal(costSaid(0.0002), 'under 1 cent'); assert.equal(costSaid(0.034), 'about 3 cents');
});

test('a pasted key is tested before it is kept: a refused one is not, one with no credit or no signal is', async () => {
  const answer = (status, body = {}) => ({ fetchImpl: async () => ({ ok: status === 200, status, json: async () => body }) });
  const good = answer(200, { stop_reason: 'end_turn', content: [{ type: 'text', text: 'ready' }], usage: { input_tokens: 15, output_tokens: 20 } });
  const s = store();
  let r = await tryClaude(s, ` ${FAKE_KEY} `, good);
  assert.deepEqual([r.ok, r.kept, loadClaude(s)], [true, true, FAKE_KEY]); assert.match(r.text, /^Connected.*under 1 cent/);
  r = await tryClaude(s, 'sk-ant-wrong', answer(401));
  assert.deepEqual([r.ok, r.kept, loadClaude(s)], [false, false, FAKE_KEY], 'the key before it stays'); assert.match(r.text, /turned this key down.*wasn't kept/);
  r = await tryClaude(s, 'sk-ant-empty', answer(400, { error: { message: 'Your credit balance is too low' } }));
  assert.deepEqual([r.ok, r.kept, loadClaude(s)], [false, true, 'sk-ant-empty']); assert.match(r.text, /no credit left/);
  r = await tryClaude(s, FAKE_KEY, { fetchImpl: async () => { throw new TypeError('Failed to fetch'); } });
  assert.deepEqual([r.ok, r.kept, loadClaude(s)], [false, true, FAKE_KEY]); assert.match(r.text, /Couldn't reach Claude/);
  let asked = 0;
  for (const raw of ['', 'madeup0notarealkey']) r = await tryClaude(s, raw, { fetchImpl: async () => { asked += 1; } });
  assert.deepEqual([asked, loadClaude(s)], [0, FAKE_KEY], 'nothing that is no Claude key is sent or kept');
  assert.ok(!r.text.includes('madeup0'));
});

test('the coach is told to stay short, use only the numbers given, and send a rider in trouble for help', () => {
  assert.match(SYSTEM, /under 25 words/); assert.match(SYSTEM, /never make up a reading/); assert.match(SYSTEM, /chest pain/);
});

test('markdown and dashes are cleaned so the voice reads plain words', () => {
  assert.equal(readReply({ stop_reason: 'end_turn', content: [{ type: 'text', text: '**Hold** 180 W — you\'re *fine*.' }] }).text, "Hold 180 watts, you're fine.");
});

test('cost is from the tokens the API counted, at the published prices', () => {
  assert.equal(costUsd({ input_tokens: 1_000_000, output_tokens: 0 }), 2);
  assert.equal(costUsd({ input_tokens: 0, output_tokens: 1_000_000 }), 10);
  assert.equal(costUsd(undefined), 0);
});

// ---- the key ----

const store = () => { const m = new Map(); return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

test('the key is kept in one place, can be forgotten, and never reaches diagnostics', () => {
  const s = store(); saveClaude(s, `  ${FAKE_KEY} `);
  assert.equal(loadClaude(s), FAKE_KEY); assert.deepEqual([...s.m.keys()], [CLAUDE_KEY]);
  const blob = JSON.stringify(diagnostics({ nav: { userAgent: 'x' }, win: {}, storage: s, version: 'dev', log: [], now: 0 }));
  assert.ok(!blob.includes('sk-ant'));
  assert.ok(!redact(`oops ${FAKE_KEY}`).includes('fake'), 'and the last guard knows its shape');
  forgetClaude(s); assert.equal(loadClaude(s), null);
});

// ---- the page ----

test('Settings and the ride page: hidden without a key, plain about where the key and the sound go', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  assert.match(html, /id="talk-bar"[^>]*data-key="false"/); // says the mic needs a key, never hides it (Eric, Dec 21)
  assert.match(html, /id="talk-key" type="password"/);
  const box = html.slice(html.indexOf('id="talk"'), html.indexOf('id="speed-home"'));
  for (const re of [/only on this phone/, /sent only to Anthropic/, /could copy it/, /Google/, /spending limit/, /Remove key/, /Test the connection/, /https:\/\/platform\.claude\.com\/keys\/api-keys/]) assert.match(box, re);
});

test('the one tap question goes to Claude: his power is already the biggest thing on screen, and Hush needed the room', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  const asks = [...html.matchAll(/data-ask="([^"]+)"/g)].map((m) => understand(m[1]));
  assert.deepEqual(asks, [null]);
});
