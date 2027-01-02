/** Practice the position, on the page itself: he opens it from the how-to, goes through it by voice and by tap, and leaves with nothing written down. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, storage } from './page-dom.ts';
import { back, later, open, refresh, seen } from './address-bar.ts';
import { KEY } from '../../src/strength/store.ts';
import { madeUp } from '../../tools/types/made-up.mts';

globalThis.fetch = madeUp(async () => ({ ok: false }));
/** The browser's own ears, by hand: every one that listens now hears hears(text). */
const ears = new Set<{ onresult?: (e: object) => void }>();
globalThis.SpeechRecognition = class { declare onresult: (e: object) => void; declare onend: () => void; declare onstart: () => void; start() { ears.add(this); setTimeout(() => this.onstart?.(), 0); } abort() { ears.delete(this); this.onend?.(); } stop() { this.abort(); } };
const hears = (text, isFinal = true) => { for (const e of ears) e.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence: 0.9 }], { isFinal })] }); };
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: Date.UTC(2026, 11, 28, 15) });
const $ = (id) => byId[id], pass = (ms) => mock.timers.tick(ms), said = () => $('position-say').textContent;
const phone = () => { storage.clear(); storage.set(KEY, JSON.stringify({ startAt: 1, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, sessions: [{ name: 'Day A', at: 5, minutes: 30 }] })); };

test('Q: where do I practice it? A button on the split squat\'s how-to, and only where there is a practice', async () => {
  phone();
  await open(mock, '#how-curl'); assert.equal($('tech-position').hidden, true);
  await open(mock, '#how-split-squat'); assert.deepEqual([seen(), $('tech-position').hidden], [['tech'], false]);
  await open(mock, '#lift-split-squat'); assert.deepEqual([seen(), $('front-position').hidden], [['pick'], false], 'and on the lift itself, large'); $('front-position').click(); pass(10); assert.equal(location.hash, '#position-split-squat'); back(); assert.deepEqual(seen(), ['pick']); await open(mock, '#how-split-squat');
  $('tech-position').click(); pass(10);
  assert.deepEqual([location.hash, seen()], ['#position-split-squat', ['position']]);
  assert.deepEqual([$('position-title').textContent, said(), $('position-round').textContent], ['Split squat', 'Kneel, hands empty', 'Left foot in front, empty hands']);
  back(); assert.deepEqual([location.hash, seen()], ['#how-split-squat', ['tech']], 'Back is the how-to again');
});

test('Q: my hands are on the floor. Can I go through all of it by voice, and does it count?', async () => {
  phone(); await open(mock, '#how-split-squat'); $('tech-position').click(); pass(10);
  const before = JSON.stringify([...storage]);
  assert.equal($('position-ears').textContent, 'Say “next”, “again” or “back”');
  hears('next', false); assert.equal(said(), 'Stand up, both feet stay put', 'on its first word');
  hears('next'); assert.equal(said(), 'Stand up, both feet stay put', 'the finished line is the same word, not another one');
  pass(300); hears('next', false); assert.equal(said(), 'Down, and freeze', 'said again a moment later, it is a second one'); hears('next'); pass(300); hears('back'); 
  pass(3000); hears('okay next'); assert.equal(said(), 'Down, and freeze');
  pass(3000); hears('the next train leaves at nine'); assert.equal(said(), 'Down, and freeze');
  pass(3000); hears('go back'); assert.equal(said(), 'Stand up, both feet stay put');
  for (let i = 0; i < 40 && !$('position').hidden; i += 1) { pass(3000); hears(i % 2 ? 'ready' : 'next'); await later(mock); }
  assert.deepEqual([location.hash, seen(), ears.size], ['#how-split-squat', ['tech'], 0], 'the last next ends it, and nothing listens any more');
  assert.equal(JSON.stringify([...storage]), before, 'nothing written down');
});

test('Q: and by tap? Next, Again, a step by its name, and Close; the dumbbells, then the other foot', async () => {
  phone(); await open(mock, '#position-split-squat');
  assert.deepEqual([seen(), ears.size, $('position-mic').dataset.state], [['position'], 0, 'off'], 'from an address it asks for no microphone by itself');
  assert.deepEqual($('position-steps').children.map((b) => b.textContent), ['Kneel', 'Stand', 'Freeze', 'Knee down', 'Step out']);
  $('position-steps').children[4].click(); assert.deepEqual([said(), $('position-next').textContent], ['Stand, feet together', 'Add dumbbells']);
  $('position-next').click(); assert.equal($('position-round').textContent, 'Left foot in front, with dumbbells');
  assert.deepEqual($('position-steps').children.map((b) => b.textContent), ['Kneel', 'Take', 'Stand', 'Freeze', 'Knee down', 'Step out']);
  $('position-part').click(); assert.deepEqual([said(), $('position-part').textContent], ['Down, and freeze', 'Getting in']);
  $('position-part').click(); assert.deepEqual([said(), $('position-part').textContent], ['Kneel, hands empty', 'Just the rep']);
  $('position-part').click(); $('position-steps').children[5].click(); $('position-next').click(); assert.match($('position-more').textContent, /^Right foot flat in front, left knee/);
  $('position-again').click(); assert.equal(said(), 'Kneel, hands empty');
  $('position-mic').click(); pass(10); assert.equal(ears.size, 1); $('position-mic').click(); assert.equal(ears.size, 0);
  await refresh(mock); assert.deepEqual(seen(), ['position'], 'a refresh keeps the place');
  $('position-close').click(); await later(mock); assert.deepEqual([location.hash, seen()], ['', ['pick']]);
});
