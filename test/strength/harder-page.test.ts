/** A lift at the top of its steps, finished on the lifting page itself: the harder one it leads to keeps the weight it had there. Made-up numbers. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { byId, startWell, storage } from './page-dom.ts';
import { KEY } from '../../src/strength/store.ts';

globalThis.fetch = async () => new Response(null, { status: 503 });
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: Date.parse('2026-01-05T10:00:00') });
const his = { weight: 15, reps: 9, tempo: false, guess: false, last: 'up' };
storage.set(KEY, JSON.stringify({ startAt: Date.now() - 86400000, planAt: 1, days: 3, buddy: false, count: false, gearSeen: true, usual: { at: 0, weights: {} }, sessions: [], lifts: { 'split-squat': { weight: 52.5, reps: 20, high: 20, tempo: true, guess: false, last: 'hold' }, 'rfe-split-squat': his } }));
await import('../../src/strength/main.ts');

test('Q: "I moved up. Where did my weight go?" The workout is ended on the page, and the harder lift still has it', () => {
  startWell(mock);
  const wait = (sec) => { for (let t = 0; t < sec; t += 1) mock.timers.tick(1000); };
  for (let i = 0; i < 14 && byId.summary.hidden; i += 1) { // rest cut short, and each set given the time that 20 slow ones a side take
    if (byId.live.dataset.screen === 'rest') { byId.skip.click(); wait(5); } else { wait(260); byId.done.click(); wait(2); }
  }
  if (byId.summary.hidden) { byId.finish.click(); byId.finish.click(); }
  const { lifts } = JSON.parse(storage.get(KEY));
  assert.equal(lifts['split-squat'].to, 'rfe-split-squat', 'it did move up');
  assert.deepEqual(lifts['rfe-split-squat'], { ...his, start: 52.5 }, 'and is begun at the lighter of the two');
  assert.match(byId['sum-lifts'].textContent, /next time move to /); assert.doesNotMatch(byId['sum-lifts'].textContent, /start at/, 'and no other weight is named for it');
});
