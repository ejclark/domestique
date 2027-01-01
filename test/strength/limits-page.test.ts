/**
 * The limits on the page itself, buttons only and no signal: one more tap on an ordinary day, the question over the rest
 * with its two ways on, the sets added at the end and saved, and a weight typed on the edit screen. Made-up lifter.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readyWhenTaught, byId, extra, storage } from './page-dom.ts';
import { KEY } from '../../src/strength/store.ts';

globalThis.fetch = async () => { throw new Error('offline'); };
const MON = new Date(2030, 0, 7, 7).getTime();
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: MON });
storage.set(KEY, JSON.stringify({ startAt: MON - 20 * 86400000, planAt: MON, days: 4, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, superset: false, lifts: { 'db-bench': { weight: 20, reps: 10, guess: false }, row: { weight: 20, reps: 10, guess: false }, 'leg-curl': { weight: 20, reps: 12, guess: false } }, sessions: [] }));
await import('../../src/strength/main.ts');
const $ = (id) => byId[id];
const saved = () => JSON.parse(storage.get(KEY));
const advance = (ms) => { for (let t = 0; t < ms; t += 250) mock.timers.tick(250); };
const box = () => $('ask-box');
const buttons = () => box().all().filter((e) => e.tagName === 'BUTTON');
const tap = (label) => { advance(750); const b = buttons().find((e) => e.textContent.includes(label)); assert.ok(b, `no "${label}" in ${buttons().map((e) => e.textContent)}`); b.click(); };
/** A set done, with this many left. */
const set = (left, { heavier = 0 }: { heavier?: number } = {}) => {
  while ($('done').hidden) { $('skip').click(); advance(750); }
  $('done').click();
  advance(750);
  if ($('ask').hidden && !$('set-was').hidden) $('set-was').click(); // a set that went to plan is not asked about: they open it to put it right
  advance(750);
  for (let n = 0; n < heavier; n++) extra.find((e) => e.dataset.adj === 'weight' && e.dataset.by === '1').click();
  if (!$('ask').hidden) $('rir-row').children[left].click();
  advance(750);
};

test('Start, "No", and it is on: one tap more than before', () => {
  $('start').click();
  advance(750);
  assert.match(box().textContent, /^Anything hurting, not just tired\?NoBackupper, lowerShouldersneckChestribsArmselbow, wristCorestomach, sideLegship, knee, ankle$/);
  assert.equal($('done').hidden, true, 'one question at a time');
  advance(20000);
  assert.equal($('live').dataset.screen, 'ready', 'nothing starts by itself behind the question');
  tap('No');
  readyWhenTaught(mock); // the bench is new to them: its lesson, then a tap (lesson/)
  advance(3000);
  assert.equal($('live').dataset.screen, 'set');
  assert.equal(box().hidden, true);
});

test('40 put in with the buttons: it says what that is, keeps the weight, and "anyway" is his call', () => {
  set(3); set(3); // two to warm up
  set(0, { heavier: 5 }); // 20 to 40
  assert.match(box().textContent, /^40 is a big jump from 20\. Take 22\.5\?/);
  assert.deepEqual(buttons().map((b) => b.textContent), ['22.5', '40 anyway']);
  assert.equal($('load-pick').hidden, true, 'not two ways to pick a weight at once');
  assert.match($('next').textContent, /20 lb each hand/, 'nothing has changed yet');
  tap('22.5');
  assert.deepEqual(buttons().map((b) => b.textContent), ['Add 2 sets of calves', 'No thanks'], 'the weight is settled; now somewhere for what is left');
  tap('calves');
  assert.equal(box().hidden, true);
  assert.match($('next').textContent, /22\.5 lb each hand/);
  set(0, { heavier: 5 }); // 22.5 to 45
  assert.match(box().textContent, /Two all-out sets for your chest\. Go back to 22\.5\?/, 'the second set near the end says more than the size of the step');
  assert.doesNotMatch(box().textContent, /calves/, 'the offer was taken: not made again');
  tap('anyway');
  assert.match($('next').textContent, /45 lb each hand/, 'what was really lifted, on his word');
});

test('the two easy sets come last, and are saved with the workout', () => {
  for (let guard = 0; guard < 60 && $('summary').hidden; guard++) set(3);
  const s = saved().sessions[0];
  assert.deepEqual([s.lifts.at(-1).ex, s.lifts.at(-1).done, s.setsDone], ['calf-raise-bw', 2, s.setsPlanned]);
  assert.equal(s.lifts[0].past, true, 'and the day remembers it went past the plan');
});

test('a weight typed before Start is kept at once when it is near, and asked about when it is far', () => {
  $('again').click();
  const row = () => $('edit-body').all().find((e) => e.className === 'st-edit-row' && /leg curl/i.test(e.textContent));
  const type = (n) => { const i = row().all().filter((e) => e.tagName === 'INPUT').at(-1); i.value = String(n); i.change(); };
  const was = saved().lifts['leg-curl']?.weight ?? null;
  assert.ok(row(), $('edit-body').textContent);
  type(50);
  assert.equal(saved().lifts['leg-curl']?.weight ?? null, was, 'not kept yet');
  assert.match(row().textContent, /50 is a big jump from/);
  row().all().find((e) => e.tagName === 'BUTTON' && /anyway/.test(e.textContent)).click();
  assert.equal(saved().lifts['leg-curl'].weight, 50);
});

test('an answer still fresh is not asked for again; hours later it is', () => {
  $('start').click();
  readyWhenTaught(mock);
  advance(3000);
  assert.equal($('live').dataset.screen, 'set', 'straight on');
  $('finish').click(); $('finish').click();
  $('again').click();
  mock.timers.tick(4 * 3600000);
  $('start').click();
  advance(3000);
  assert.equal($('live').dataset.screen, 'ready');
  assert.match(box().textContent, /^Anything hurting/);
});
