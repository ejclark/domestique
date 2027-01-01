/**
 * "Say ready", and the picture shows a man already lying under the weights: a fresh reader didn't know whether to say it standing or once
 * down (K-55). Since Dec 30 it is said from under the weights, and the count begins five seconds later: nobody holds them up for fifteen. By tap it is still pressed
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';

const lift = (ex, weight, more ) => ({ ex, sets: 2, low: 8, high: 12, reps: 10, weight, ...more });
const told = (g) => g.spoken.filter((s) => /Get in place, weights up\./.test(s.text)).map((s) => s.text);
async function through(g) {
  await g.wait(16);
  for (let i = 0; i < 60 && g.b.mode === 'lift'; i++) {
    if (g.session.phase === 'set') { await g.wait(45); await g.say('done'); } else if (g.session.phase === 'ready' || g.b.view().gate) { while (g.b.view().gate && !g.b.view().waiting) await g.wait(1); await g.wait(8); await g.say('ready'); } // once it is asked for
    else await g.wait(6);
  }
}

test('Q: Do I say ready standing, or lying down with the weights up?', async () => {
  const g = gym({ workout: { name: 'S', items: [lift('db-bench', 20)] }, key: null });
  await g.wait(16);
  assert.match(g.all(), /Get in place, weights up\. Say ready\./);
  await g.say('ready');
  assert.equal(g.session.phase, 'set', 'and the word is still taken');
});

test('Q: Do I hear that before every lift? Once for each that goes over me: whoever says ready there is counted in at once (Dec 30)', async () => {
  const g = gym({ workout: { name: 'S', items: [lift('curl', 8), lift('db-bench', 20), lift('incline-press', 15)] }, key: null });
  await through(g);
  assert.equal(told(g).length, 2, told(g).join(' | '));
  assert.doesNotMatch(g.spoken.find((s) => /Say ready\./.test(s.text)).text, /Get in place/, 'a curl is done standing: nothing to say');
  assert.equal(g.session.log.length, 6, 'a whole workout');
});

test('Q: The warm-up is done and these are the heavy ones. Up or down, and what if one won’t go up?', async () => {
  const g = gym({ workout: { name: 'S', items: [lift('db-bench', 40), lift('incline-press', 35)] }, key: null, warmup: true, fresh: () => true });
  await through(g);
  const [light, heavy, ...more] = told(g);
  assert.doesNotMatch(light, /Stuck\?/, 'the light ones teach the way up and down');
  assert.match(heavy, /Stuck\? Weights to your chest, knees up, sit up\. Can't\? Let go, one out to each side\. Get in place, weights up\. (Tell me|Say ready)/);
  assert.doesNotMatch(more.join(' '), /Stuck\?/, 'and not again at the next press');
});

test('Q: I have pressed for weeks. Do I still hear how to get out from under it? No', async () => {
  const g = gym({ workout: { name: 'S', items: [lift('db-bench', 40)] }, key: null, warmup: true });
  await through(g);
  assert.doesNotMatch(g.all(), /Stuck\?/);
});

test('Q: My day has hip thrusts before the incline press. Do I still hear the way out before the press?', async () => {
  const g = gym({ workout: { name: 'S', items: [lift('db-hip-thrust', 40), lift('incline-press', 35)] }, key: null, warmup: true, fresh: () => true });
  await through(g);
  const stuck = told(g).filter((x) => /Stuck\?/.test(x));
  assert.equal(stuck.length, 1, told(g).join(' | '));
  assert.match(stuck[0], /Incline|First real set/i);
});
