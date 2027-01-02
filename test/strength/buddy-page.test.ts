/**
 * The gym buddy on the page: a real workout driven by a stand-in recogniser and voice, against the page's own wiring
 * (page-dom.ts). The clock is Node's, so a whole session takes milliseconds. The key and the replies are made up.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage, html } from './page-dom.ts';
import { CLAUDE_KEY } from '../../src/talk-claude.ts';
import { BUDDY_LOG } from '../../src/strength/buddy-log.ts';
import { KEY } from '../../src/strength/store.ts';
import { readBody } from '../../src/strength/body-log.ts';
import { stepsOf } from '../../src/strength/teach.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const said = [];
let current = null;
globalThis.speechSynthesis = madeUp({
  speaking: false, pending: false, getVoices: () => [], resume() {},
  speak(u: Spoken) { said.push(u.text); current = u; u.onstart?.(); setTimeout(() => { if (current === u) { current = null; u.onend?.(); } }, 400 + u.text.length * 60); },
  cancel() { const u = current; current = null; u?.onerror?.({ error: 'interrupted' }); },
});
globalThis.SpeechSynthesisUtterance = madeUp(class {
declare text: any; constructor(t) { this.text = t; } });
const recs = [];
globalThis.SpeechRecognition = class extends EventTarget { declare onend: () => void; declare onsoundstart: () => void; declare onstart: () => void;
  declare room: ReturnType<typeof setInterval>; declare aborted: boolean;
  constructor() { super(); recs.push(this); }
  start() { this.onstart?.(); this.room = setInterval(() => this.onsoundstart?.(), 5000); } // a room is never still: a session that hears nothing at all is replaced (talk-listen.ts DEAD_MS)
  abort() { this.aborted = true; clearInterval(this.room); this.onend?.(); }
};
const asked = [];
globalThis.fetch = madeUp(async (url, o: { body: string, headers: Record<string, string> }) => {
  if (!String(url).includes('anthropic')) return { ok: false };
  asked.push({ url, headers: o.headers, body: JSON.parse(o.body) });
  return { ok: true, json: async () => ({ stop_reason: 'end_turn', usage: { input_tokens: 800, output_tokens: 40 }, content: [{ type: 'text', text: JSON.stringify({ say: 'Two left is the plan.', sets: [{ n: 3, reps: null, left: 2 }], weight: 'same', act: 'none', feedback: false }) }] }) };
});
storage.set(CLAUDE_KEY, 'sk-ant-made-up');
storage.set(KEY, JSON.stringify({ usual: { at: 0, weights: {} } })); // asked before: they didn't know
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
await import('../../src/strength/main.ts');

const $ = (id) => byId[id];
const text = (id) => $(id).textContent;
const micro = () => new Promise((ok) => setImmediate(ok));
const advance = async (ms) => { for (let t = 0; t < ms; t += 250) { mock.timers.tick(250); await micro(); } };
const emit = (words, isFinal) => {
  const r = recs.at(-1);
  const e = Object.assign(new Event('result'), { resultIndex: 0, results: [Object.assign([{ transcript: words, confidence: 0.9 }], { isFinal })] });
  r.onresult?.(e);
  r.dispatchEvent(e);
};
const say = async (words) => { emit(words, false); await advance(500); emit(words, true); await advance(1000); };

test('the start screen says the buddy is on and what a tap does; the switch is remembered in both places', () => {
  assert.equal(text('buddy-title'), 'Gym buddy on');
  assert.equal($('listen').checked, true);
  $('buddy-row').click();
  assert.equal(text('buddy-title'), 'Gym buddy off');
  assert.equal(JSON.parse(storage.get(KEY)).buddy, false);
  $('listen').checked = true;
  $('listen').change();
  assert.equal(text('buddy-title'), 'Gym buddy on');
});

test('Start opens the mic, shows the first lift to set up, and waits for "ready"', async () => {
  startWell(mock);
  await advance(24000);
  assert.equal(recs.length, 1);
  assert.equal(said[0], 'Day A.');
  assert.match(said[1], /First up, split squat, 5 pounds each hand\. Dial both ends in the cradle\. Shake it: no plate moves\. A dumbbell in each hand, arms hanging\. Palms face your legs\. Say ready\.$/);
  assert.equal($('buddy-bar').hidden, false);
  assert.equal(text('buddy-state'), 'Say “ready” “wait” “back”', 'the words that always work, before the first set');
  assert.equal($('buddy-mic').dataset.state, 'on');
  assert.equal(text('buddy-mic'), '', 'an icon, not a word');
  assert.equal(text('exercise'), 'Split squat');
  assert.equal(text('done'), "I'm ready");
  await say('ready');
  assert.match(text('label'), /^Warm-up 1 of 2 · start in \d+$/);
  assert.equal(text('done'), 'Set done');
});

test('the taps still work beside the voice, and the clock stands still for a lift that needs setting up', async () => {
  /** A heavier warm-up waits for "I'm ready"; with rest left that only says the weights are set, and the button then skips the rest. */
  const on = async () => { $('done').click(); await advance(750); $('skip').click(); if (text('skip') === 'Ready') { await advance(750); $('skip').click(); } };
  await advance(9000);
  await on(); // warm-up 1
  await advance(9000);
  await on(); // warm-up 2
  await advance(20000);
  await say('done');
  await advance(40000);
  assert.deepEqual([text('clock'), text('wait')], ['Say “ready”', '']);
  assert.equal(text('skip'), "I'm ready");
  await say('two left');
  assert.equal($('ask').hidden, true, 'nothing on the screen waits for an answer');
  await say('okay ready');
  assert.equal(text('exercise'), 'One-arm dumbbell row');
});

test('between sets it asks Claude with the saved key, only at Anthropic, and never puts the key in the words', async () => {
  await advance(20000);
  await say('done');
  await advance(9000);
  await say('that felt heavier than it should have');
  await advance(3000);
  assert.equal(asked.length, 1);
  assert.equal(asked[0].url, 'https://api.anthropic.com/v1/messages');
  assert.equal(asked[0].headers['x-api-key'], 'sk-ant-made-up');
  assert.doesNotMatch(JSON.stringify(asked[0].body), /sk-ant/);
  assert.equal(asked[0].body.output_config.format.type, 'json_schema');
  assert.equal(said.at(-1), 'Two left is the plan.');
});

test('every word is in the record, and in the report under the summary', async () => {
  await advance(6000);
  await say('the picture has the elbow bent the wrong way');
  await advance(6000);
  $('finish').click(); $('finish').click();
  assert.equal($('summary').hidden, false);
  assert.equal($('buddy-bar').hidden, false, 'the mic is still on, and says so');
  assert.equal(text('buddy-mic'), 'Nothing', 'the answer to its question, by tap');
  await advance(15000);
  assert.match(said.at(-1), /How hard was it, 1 to 10\?$/);
  await say('about a seven');
  assert.deepEqual(readBody(globalThis.localStorage).hard.map((e) => e.n), [7], 'said, kept, and lit on the screen');
  assert.ok($('hard').all().some((e) => e.ariaLabel === '7 of 10' && e.attrs['aria-pressed'] === 'true'));
  await advance(6000);
  await say('and I want music under it');
  $('buddy-mic').click(); // stops in the middle of it
  assert.equal($('buddy-bar').hidden, true);
  assert.equal(recs.at(-1).aborted, true, 'the microphone is off');
  const [w] = JSON.parse(storage.get(BUDDY_LOG));
  for (const said of ['the picture has the elbow bent the wrong way', 'and I want music under it']) assert.ok(w.lines.some(([, type, d]) => type === 'heard' && d.text === said), said);
  assert.match(text('buddy-report'), /Everything said in your last workout\./);
  assert.equal($('buddy-reports').hidden, false, 'and on the start screen');
  assert.ok(html.indexOf('id="again"') < html.indexOf('id="buddy-report"') && html.indexOf('id="buddy-report"') < html.indexOf('id="sum-more"'), 'under the way out, never folded away');
});

test('switched off, Start behaves as before: no microphone, no waiting', async () => {
  $('again').click();
  $('buddy-row').click();
  startWell(mock);
  await advance(2000);
  assert.equal(recs.length, 1);
  assert.equal($('buddy-bar').hidden, true);
  assert.match(text('label'), /^Warm-up 1 of 2 · start in \d+$/);
  $('finish').click(); $('finish').click();
});

test('Show me never opens the microphone', async () => {
  $('again').click();
  $('buddy-row').click();
  $('show').click();
  await advance(3000);
  assert.equal(recs.length, 1);
});

test('a set done early, and End workout pressed before "did you get them all?" is answered: it puts no number down by itself, and the last screen asks', async () => {
  $('again').click();
  $('listen').checked = true;
  $('listen').change();
  startWell(mock);
  await advance(19000);
  await say('ready');
  for (let n = 0; n < 12 && !/^Set 1 of/.test(text('label')); n += 1) { $('done').click(); await advance(1000); if ($('live').dataset.screen === 'rest') { $('skip').click(); await advance(1000); if ($('live').dataset.screen === 'rest') $('skip').click(); await advance(1500); } }
  assert.match(text('label'), /^Set 1 of/);
  await advance(30000);
  await say('done');
  const from = said.length;
  $('finish').click();
  $('finish').click();
  await advance(30000);
  assert.equal($('summary').hidden, false);
  assert.doesNotMatch(said.slice(from).join(' '), /I'll (keep|put) \d+ reps/);
  assert.equal($('sum-open').hidden, false, 'it asks how many that was');
});

test('Q: I take two minutes to get ready for a new lift. Is how deep to go still there to read?', async () => {
  $('again').click();
  startWell(mock);
  const lit = () => $('steps').children.filter((li) => li.dataset.on === 'true').map((li) => li.textContent);
  for (let n = 0; n < 40 && !lit().length; n += 1) await advance(500);
  for (let n = 0; n < 80; n += 1) { await advance(1000); assert.equal(lit().length, 1, `second ${n}: one line at a time, never none`); }
  assert.ok(stepsOf('split-squat').includes(lit()[0]));
  for (let n = 0; n < 30; n += 1) { await advance(1000); assert.deepEqual(lit(), ['Knee just above the floor']); }
  assert.equal(text('done'), "I'm ready");
  $('finish').click(); $('finish').click();
});

test('signed out where they were signed in before: the quiet line says so before the workout, and gone with the coach or the switch off (ADR 0116)', () => {
  $('front-line').click(); $('left-end').click(); if (!$('sure').hidden) $('sure-go').click(); // what is left of the last one goes first in that line
  const says = () => !$('front-line').hidden && /^Not signed in/.test($('front-line').textContent);
  const shows = () => { $('buddy-row').click(); $('buddy-row').click(); return says(); }; // drawn anew, the coach as it was
  $('listen').checked = true;
  $('listen').change();
  assert.equal(shows(), false, 'a stranger isn’t told');
  storage.set('domestique:home-was', 'x');
  assert.equal(shows(), true);
  $('buddy-row').click();
  assert.equal(says(), false);
  $('buddy-row').click();
  $('sends').checked = false;
  $('sends').change();
  assert.equal(says(), false);
  $('sends').checked = true;
  $('sends').change();
  assert.equal(says(), true);
  storage.delete('domestique:home-was');
});
