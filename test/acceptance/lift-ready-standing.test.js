/**
 * "Say ready", and the picture shows a man already lying under the weights: a fresh reader didn't know whether to say it standing or once
 * down (K-55), and the wrong guess holds both dumbbells up for fifteen seconds. The seconds after "ready" are for getting down. Numbers are made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';

const lift = (ex, weight, more) => ({ ex, sets: 2, low: 8, high: 12, reps: 10, weight, ...more });
const told = (g) => g.spoken.filter((s) => /Stay standing\./.test(s.text)).map((s) => s.text);
async function through(g) {
  await g.wait(16);
  for (let i = 0; i < 60 && g.b.mode === 'lift'; i++) {
    if (g.session.phase === 'set') { await g.wait(45); await g.say('done'); } else if (g.session.phase === 'ready' || g.b.view().gate) { while (g.b.view().gate && !g.b.view().waiting) await g.wait(1); await g.wait(8); await g.say('ready'); } // once it is asked for
    else await g.wait(6);
  }
}

test('Q: Do I say ready standing, or lying down with the weights up?', async () => {
  const g = gym({ workout: { name: 'S', items: [lift('db-bench', 20)] }, named: false, key: null });
  await g.wait(16);
  assert.match(g.all(), /Stay standing\. Say ready\./);
  await g.say('ready');
  assert.equal(g.session.phase, 'set', 'and the word is still taken');
});

test('Q: Do I hear that before every lift? Once a workout, at the first one that goes over me', async () => {
  const g = gym({ workout: { name: 'S', items: [lift('curl', 8), lift('db-bench', 20), lift('incline-press', 15)] }, named: false, key: null });
  await through(g);
  assert.equal(told(g).length, 1, told(g).join(' | '));
  assert.doesNotMatch(g.spoken.find((s) => /Say ready\./.test(s.text)).text, /Stay standing/, 'a curl is done standing: nothing to say');
  assert.equal(g.session.log.length, 6, 'a whole workout');
});
