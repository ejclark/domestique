/**
 * The phone's voice fails and nobody knows (Eric's Pixel, Dec 21: 60 of 159 lines, each in about 0.1 s, and the kind of
 * error was never kept). Hands-free, a silent coach is no coach. The rider's question: "did it say something, or
 * did it break?" And: "am I even on the new version?" (he tested one three versions old).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSpeaker, PRIORITY, RETRY_MS, otherVoice } from '../../src/voice.js';
import { voiceErrors, keepVoiceError, VOICE_KEY } from '../../src/voice-errors.js';
import { diagnostics } from '../../src/diag.js';
import { updateReady, setupUpdateNote } from '../../src/update-note.js';

const LOCAL = { name: 'B', lang: 'en-GB', localService: true, default: false };
/** An engine whose next tries fail or play as told. */
function rig(plan, voices = []) {
  let t = 0; let q = []; const tried = []; const errors = []; const gone = []; const health = [];
  const synth = {
    cancel() {}, getVoices: () => voices,
    speak(u) { tried.push(u); const how = plan.shift() ?? 'ok'; if (how === 'ok') { u.onstart(); u.onend(); } else if (how === 'half') { u.onstart(); t += 4000; u.onerror({ error: 'synthesis-failed' }); } else u.onerror({ error: how }); },
  };
  const speaker = createSpeaker({ synth, Utterance: class { constructor(text) { this.text = text; } }, now: () => t, setTimer: (fn, ms) => { const h = { at: t + ms, fn }; q.push(h); return h; }, clearTimer: (h) => { q = q.filter((x) => x !== h); }, onGone: (w, r) => gone.push(r), onError: (e) => errors.push(e), onHealth: (h) => health.push(h) });
  const wind = (ms) => { const end = t + ms; for (;;) { const n = q.filter((x) => x.at <= end).sort((a, b) => a.at - b.at)[0]; if (!n) break; q = q.filter((x) => x !== n); t = n.at; n.fn(); } t = end; };
  return { speaker, tried, errors, gone, health, wind };
}

test('a line the engine fails is said a moment later, and the note goes away', () => {
  const r = rig(['synthesis-failed']); r.speaker.say('Ease to 150.', PRIORITY.nudge); r.wind(RETRY_MS[0]);
  assert.deepEqual(r.tried.map((u) => u.text), ['Ease to 150.', 'Ease to 150.']);
  assert.deepEqual(r.gone, ['finished']); assert.deepEqual(r.health, ['failed', 'ok']); assert.equal(r.errors[0].last, false);
});

test('the last try uses another voice on the phone; then it gives up once and says so', () => {
  const r = rig(['synthesis-failed', 'synthesis-failed', 'synthesis-failed'], [{ ...LOCAL, name: 'A', default: true }, { ...LOCAL, name: 'N', localService: false }, LOCAL]);
  r.speaker.say('x', PRIORITY.step); r.wind(5000);
  assert.deepEqual(r.tried.map((u) => u.voice?.name), [undefined, undefined, 'B']);
  assert.deepEqual(r.errors.map((e) => [e.tries, e.last]), [[0, false], [1, false], [2, true]]); assert.deepEqual(r.gone, ['error']);
  assert.equal(otherVoice({ getVoices: () => [{ ...LOCAL, lang: 'de-DE' }] }), null); assert.equal(otherVoice({}), null);
});

test('what needs a tap, or was half said, is not said again', () => {
  for (const why of ['not-allowed', 'half']) { const r = rig([why]); r.speaker.say('x', PRIORITY.step); r.wind(5000); assert.equal(r.tried.length, 1, why); assert.equal(r.errors[0].last, true); }
});

test('a line waiting behind a failing one still gets its turn, and a higher one cuts in on the retry', () => {
  const r = rig(['synthesis-failed']); r.speaker.say('a', PRIORITY.nudge); r.speaker.say('b', PRIORITY.nudge); r.wind(5000);
  assert.deepEqual(r.tried.map((u) => u.text), ['a', 'a', 'b']);
  const c = rig(['synthesis-failed']); c.speaker.say('a', PRIORITY.nudge); c.speaker.say('step', PRIORITY.step); c.wind(5000);
  assert.deepEqual(c.tried.map((u) => u.text), ['a', 'step']); assert.deepEqual(c.gone, ['replaced', 'finished']);
});

test('diagnostics say what kind of error it was, and which voices the phone has, never the words', () => {
  const m = new Map(); const storage = { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  for (let i = 0; i < 25; i++) keepVoiceError(storage, { error: 'synthesis-failed', tries: 0, last: false }, { hidden: false, mic: true, now: i });
  assert.equal(voiceErrors(storage).length, 20);
  const blob = diagnostics({ nav: { userAgent: 'x' }, win: { speechSynthesis: { getVoices: () => [LOCAL] } }, storage, version: 'v', log: [], now: 0 });
  assert.deepEqual(blob.voice.errors.at(-1), { error: 'synthesis-failed', tries: 0, last: false, at: 24, hidden: false, mic: true });
  assert.deepEqual(blob.voice.voices, ['en-GB local']);
  m.set(VOICE_KEY, '{bad'); assert.deepEqual(voiceErrors(storage), []);
});

test('the start screen says when a newer version is out, never on a ride, and updates only on a tap', async () => {
  const s = { running: 'a', live: 'b', riding: false };
  assert.equal(updateReady(s), true);
  for (const no of [{ riding: true }, { live: 'a' }, { live: null }, { running: 'dev' }]) assert.equal(updateReady({ ...s, ...no }), false);
  const on = {}; const btn = { hidden: true, addEventListener: (k, f) => { on[k] = f; } }; let reloads = 0; let live = 'a'; let riding = false;
  const real = globalThis.setInterval; globalThis.setInterval = () => 0;
  const look = setupUpdateNote({ running: () => 'a', isRiding: () => riding, fetchImpl: async () => ({ ok: true, json: async () => ({ version: live }) }), doc: { hidden: false, getElementById: () => btn, addEventListener() {} }, reload: () => { reloads += 1; } });
  globalThis.setInterval = real;
  await look(); assert.equal(btn.hidden, true); live = 'b'; await look(); assert.equal(btn.hidden, false); assert.equal(reloads, 0);
  riding = true; await look(); assert.equal(btn.hidden, true); on.click(); assert.equal(reloads, 1);
});
