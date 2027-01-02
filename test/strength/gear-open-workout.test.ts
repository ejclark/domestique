/** A change of gear and a workout that waits (ADR 0161): it goes on as it was begun, and only the next one is made for the new gear. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from './page-dom.ts';
import { back, later, open, seen } from './address-bar.ts';
import { KEY } from '../../src/strength/store.ts';
import { K } from '../../src/saved-keys.ts';

globalThis.fetch = (async () => ({ ok: false })) as unknown as typeof fetch;
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: new Date(2026, 11, 28, 17, 57).getTime() });
const $ = (id: string) => byId[id];
const lift = () => JSON.parse(storage.get(K.liftOpen) ?? 'null');
const pass = (sec: number) => { for (let t = 0; t < sec * 2; t += 1) mock.timers.tick(500); };
/** What was done, and every set still to come with its weight. */
const whole = (o: { workout: { items: object[] }, session: { i: number, log: object[], steps: { ex: string, kind: string, weight: number, reps: number }[] } }) => ({ at: o.session.i, log: o.session.log, ahead: o.session.steps.map((s) => [s.ex, s.kind, s.weight, s.reps]), lifts: o.workout.items });

test('Q: I stopped after five sets and sold the bench over breakfast. Is my workout still the one I began?', async () => {
  storage.clear();
  storage.set(KEY, JSON.stringify({ startAt: 1, buddy: false, gearSeen: true, usual: { at: 0, weights: {} }, sessions: [{ name: 'Day A', at: 5, minutes: 30 }] }));
  await open(mock);
  startWell(mock); pass(5); $('done').click(); pass(3);
  while (lift().session.log.length < 5) { $('skip').click(); pass(60); $('done').click(); pass(3); }
  back();
  const was = whole(lift());
  assert.ok(was.ahead.some(([ex]) => ex === 'db-bench'), 'there is a lift in it that needs the bench');

  assert.ok(new Date().getHours() === 18, 'begun before six, and still at it after');
  mock.timers.setTime(new Date(2026, 11, 29, 7, 30).getTime()); // the next morning, the page opened anew
  await open(mock);
  assert.deepEqual(whole(lift()), was, 'opened again, nothing is lost');
  $('gear-row').click();
  const bench = $('gear-list').children.find((li) => li.dataset.piece === 'bench').children[0].control;
  bench.checked = false; bench.change();
  const press = (words: string) => { const b = ['gear-when', 'gear-do'].flatMap((id) => $(id).all()).find((e) => ['BUTTON', 'LABEL'].includes(e.tagName) && e.textContent.includes(words)); (b.control ?? b).click(); };
  press('Until I change it'); press('Do it');
  $('gear-close').click(); await later(mock);
  assert.equal(JSON.parse(storage.get(KEY)).kit.bench, false);
  assert.deepEqual(whole(lift()), was, 'the gear changed, the workout that waits did not');

  assert.equal($('open-go').hidden, false, 'paused in the evening, it can be gone on with at breakfast');
  $('open-go').click(); await later(mock);
  assert.deepEqual([location.hash, seen()], ['#workout', ['live']]);
  assert.deepEqual(whole(lift()), was, 'and it goes on as it was begun');
});
