/**
 * "I was talking to what felt like myself, and I want voice confirmation before we start on a real ride" (Eric, Dec 21).
 * The rider's question: will it hear me and talk back once I'm riding? The check answers it aloud, through the same
 * voice, microphone, words and key the ride uses, and names the link that broke.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { VoiceCheck, voiceRow, checkRequest, heardBack, ASK, AGAIN, READY, SILENT, NO_VOICE, VOICE_MS } from '../../src/voice-check.ts';
import { DEAF_SAID, MicWatch } from '../../src/mic-watch.ts';
import { Listener } from '../../src/talk-listen.ts';
import { WHY } from '../../src/talk-claude.ts';

/** A phone whose lines take 2 s, or never start. */
function rig({ reply = { text: 'Good, we can start gently.' }, voice = true }: { reply?: any; voice?: boolean } = {}) {
  let t = 0; let until = 0; const said = []; const asked = []; let end = null; const shown = [];
  const c = new VoiceCheck({
    now: () => t, talking: () => t < until, show: (x) => shown.push(x), done: (r) => { end = r; },
    say: (x) => { if (t < until) return false; said.push(x); if (voice) { until = t + 2000; queueMicrotask(() => c.voice('start')); } return true; },
    ask: async (w) => { asked.push(w); return reply; },
  });
  const run = async (ms, at: (...a: any[]) => any = () => {}) => { for (const stop = t + ms; t < stop;) { t += 250; at(t); c.tick(); await null; await null; await null; } };
  return { c, said, asked, shown, run, get end() { return end; } };
}

test('it asks aloud, hears the answer, says it back with Claude\'s reply, and passes', async () => {
  const r = rig(); r.c.start(); r.c.tick(); await null; r.c.mic('listening'); await r.run(3000);
  assert.deepEqual(r.said, [ASK]); assert.equal(r.end, null);
  r.c.heard('a bit heavy today', false); await r.run(4000);
  assert.deepEqual(r.asked, ['a bit heavy today']);
  assert.equal(r.said[1], `I heard: a bit heavy today. Good, we can start gently. ${READY}`);
  assert.equal(r.end.result, 'pass');
});

test('one word is an answer; the coach\'s own voice is not; a class running on is cut short', async () => {
  const r = rig(); r.c.start(); r.c.tick(); await null; r.c.mic('listening');
  r.c.heard('how are your legs today', true); r.c.heard('voice check how are your legs today', false); await r.run(3000);
  assert.deepEqual(r.asked, []); r.c.heard('fresh', false); await r.run(4000); assert.equal(r.end.result, 'pass');
  assert.equal(heardBack('one two three four five six seven eight nine ten eleven twelve thirteen'), 'I heard: one two three four five six seven eight nine ten eleven twelve.');
});

test('silence is asked about once more, then said aloud with what to check', async () => {
  const r = rig(); r.c.start(); r.c.tick(); await null; r.c.mic('listening'); await r.run(30000);
  assert.deepEqual(r.said, [ASK, AGAIN, SILENT]); assert.equal(r.end.result, 'silent'); assert.match(SILENT, /Claude voice call/);
  const n = r.said.length; await r.run(20000); assert.equal(r.said.length, n, 'it ends');
});

test('a microphone another app holds is named within seconds, not taken for a quiet rider', async () => {
  const r = rig(); r.c.start(); r.c.tick(); await null;
  await r.run(9000, (t) => { if (t % 1000 === 0) { r.c.mic('listening'); r.c.mic('no-mic'); } });
  assert.equal(r.said.length, 2); assert.ok(r.said[1].startsWith(DEAF_SAID['no-mic'])); assert.equal(r.end.result, 'mic');
});

test('Claude not answering is told apart from not hearing', async () => {
  const r = rig({ reply: { error: 'key' } }); r.c.start(); r.c.tick(); await null; r.c.mic('listening'); await r.run(3000); r.c.heard('fresh', false); await r.run(4000);
  assert.equal(r.said[1], `I heard: fresh. So I can hear you, but Claude didn't answer. ${WHY.key}`); assert.equal(r.end.result, 'claude');
});

test('a voice that never plays, or gives up, says so on screen', async () => {
  const r = rig({ voice: false }); r.c.start(); r.c.tick(); await r.run(VOICE_MS + 500); assert.deepEqual(r.end, { result: 'voice', text: NO_VOICE });
  const g = rig({ voice: false }); g.c.start(); g.c.tick(); g.c.voice('gave-up'); assert.equal(g.end.result, 'voice');
});

test('stopping it drops a late reply', async () => {
  const r = rig(); r.c.start(); r.c.tick(); await null; await r.run(3000); r.c.heard('fresh', false); r.c.stop(); await r.run(4000);
  assert.equal(r.said.length, 1); assert.equal(r.end, null);
});

test('its one call says there is no ride yet, so no number is made up', () => {
  const q = checkRequest('fresh'); assert.match(q.system, /no ride yet and no live numbers/); assert.equal(q.messages.length, 1); assert.doesNotMatch(JSON.stringify(q.messages), /power|watts/);
});

test('a microphone that stops for a moment is fine; one that never answers, or keeps dying, is not', () => {
  const m = new MicWatch({ deafMs: 6000 }); m.start(0); m.state('listening', 500); assert.equal(m.deaf(4500), null);
  m.state('offline', 20000); m.state('listening', 21000); assert.equal(m.deaf(26000), null);
  const none = new MicWatch({ deafMs: 6000 }); none.start(0); assert.equal(none.deaf(5999), null); assert.equal(none.deaf(6000), DEAF_SAID['no-mic']);
  let t = 0; const q = []; const states = []; let rec;
  const l = new Listener({ Recognition: class { declare onstart: () => void; start() { rec = this; this.onstart(); } abort() {} }, onHeard() {}, onState: (s) => states.push(s), now: () => t, setTimer: (f, ms) => { q.push(f); return ms; }, clearTimer() {} });
  l.start(); for (let i = 0; i < 4; i++) { t += 60; rec.onerror({ error: 'aborted' }); rec.onend(); q.pop()(); }
  assert.ok(states.includes('no-mic'));
  states.length = 0; t += 9000; rec.onerror({ error: 'no-speech' }); rec.onend(); q.pop()(); assert.deepEqual(states, ['listening'], 'a silence is no trouble');
});

test('Preflight says whether the voice is ready, and what is missing, never nothing', () => {
  const o = { key: true, on: true, canHear: true };
  assert.equal(voiceRow(o)[0], 'Tap to check');
  assert.deepEqual(voiceRow({ ...o, key: false }).slice(0, 1), ['Optional, add a key']); assert.match(voiceRow({ ...o, key: false })[1], /Tap to add your Claude key/);
  assert.equal(voiceRow({ ...o, on: false })[0], 'Mic off'); assert.equal(voiceRow({ ...o, canHear: false, key: false })[0], "Can't listen");
});
