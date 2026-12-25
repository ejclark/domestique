/** Friday's new lifts in the page itself, by voice: the lesson in the rest before each, "show me again", and where they felt it. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { $, FRI, open, said, say, screen, shown, start, wait } from './lesson/walk.js';
import { storage } from './page-dom.js';
import { stepsOf } from '../../src/strength/teach.js';
import { KEY } from '../../src/strength/store.js';
import { BUDDY_LOG } from '../../src/strength/buddy-log.js';
import { K } from '../../src/saved.js';

await open({ voice: true });
await start();
const kept = () => JSON.parse(storage.get(KEY));
const heardSaid = (re, from = 0) => said.slice(from).filter((s) => re.test(s.text));
/** One whole set, and "done". */
const set = async () => { await wait(/lunge|Single|One-leg|each side/i.test($('exercise').textContent) ? 125 : 62); await say('done'); for (let n = 0; n < 3 && screen() === 'set'; n++) { await wait(15); await say('done'); } }; // "Over so soon?" is asked of a set that has hardly begun

test('before the first set: into place, the mistake, the fix, the reason, one line at a time and the same out loud', async () => {
  await wait(30);
  assert.equal(screen(), 'ready');
  assert.deepEqual(shown.filter((s) => s.tone).map((s) => [s.tone, s.text]), [['wrong', 'Low back arches'], ['right', 'Stop flat like a table'], ['why', 'Then your glutes lift it, not your lower back.']]);
  assert.deepEqual([...$('steps').children].map((li) => li.textContent), stepsOf('db-hip-thrust'), 'then its three short steps to read, with clean reps');
  for (const s of shown.filter((x) => x.tone)) assert.ok(said.some((x) => Math.abs(x.at - s.at) < 0.6 && x.text.toLowerCase().includes(s.text.toLowerCase())), `${s.text} is up when it is said`);
});

test('"show me again" plays it once more, and "ready" still starts the set, with nothing to read in it', async () => {
  const from = said.length;
  await say('show me again');
  await wait(16);
  assert.equal(heardSaid(/^Not this: low back/, from).length, 1);
  await wait(4);
  assert.equal($('live').dataset.lesson, 'false', 'then back to where they were');
  await say('ready');
  assert.equal(screen(), 'set');
  assert.equal($('steps').hidden, true);
});

test('between two sets of a lift nothing is taught; the partner lift gets its own lesson, and no set begins over it', async () => {
  const from = shown.length;
  await set(); // warm-up 1
  await wait(3);
  await say('ready');
  await say('ready');
  await set(); // warm-up 2
  await wait(3);
  await say('ready');
  await say('ready');
  assert.equal(shown.slice(from).some((s) => s.tone), false);
  await set(); // hip thrust 1: the calf raise is next, after 18 seconds
  await wait(34);
  assert.equal(screen(), 'rest', 'a lift to set up waits for them');
  assert.deepEqual(shown.slice(from).filter((s) => s.tone).map((s) => s.tone), ['wrong', 'right', 'why']);
  await say('ready');
  assert.equal(screen(), 'set');
});

test('after its last set: where they felt it, by voice; the answer comes back in a few words and nowhere else', async () => {
  await set(); // calf raise 1
  await wait(5);
  await say('ready');
  await say('ready');
  await set(); // hip thrust 2
  await wait(20);
  if (screen() === 'rest') await say('ready');
  await set(); // calf raise 2: the last
  await wait(9);
  assert.match($('ask-box').textContent, /^One-leg calf raise: felt where\?CalfThighHeel or ankleNot sure$/);
  await say('mostly my thigh');
  await wait(4);
  assert.equal($('ask-box').hidden, true);
  assert.equal(heardSaid(/^One-leg calf raise, next time: only your ankle moves\.$/).length, 1);
  assert.deepEqual(JSON.parse(storage.get(K.liftBody)).felt, [{ at: FRI + JSON.parse(storage.get(K.liftBody)).felt[0].at - FRI, ex: 'calf-raise', where: 'thigh' }]);
});

test('the lower back: the pain question with the place filled in, then the day fits it', async () => {
  for (let k = 0; k < 2; k++) { if (screen() === 'rest') { await say('ready'); if (screen() === 'rest') await say('ready'); } await set(); await wait(2); }
  await wait(8);
  assert.match($('ask-box').textContent, /^Hip thrust: felt where\?/);
  await say('in my lower back');
  await wait(3);
  assert.match($('ask-box').textContent, /^Does it hurt to move your back\?/);
  await say('only with weight');
  await wait(9);
  assert.equal($('ask-box').hidden, true);
  assert.equal(heardSaid(/^Lighter: .*tomorrow, get it looked at\.$/).length, 1);
});

test('nothing said about how it felt is in the workout, in the report that can be shared, or anywhere but the one value that never travels', async () => {
  const LEAK = /thigh|lower back|only with|looked at|"where"|"felt"|low-back/i;
  const report = JSON.stringify(JSON.parse(storage.get(BUDDY_LOG))).replace(/Then your glutes lift it, not your lower back\./g, '').replace(/Then the stretch is in your thigh, not your back\./g, '');
  assert.match(report, /what hurts: kept out of the report/);
  assert.doesNotMatch(report, LEAK);
  for (const [k, v] of storage) if (![K.liftBody, BUDDY_LOG].includes(k)) assert.doesNotMatch(String(v), LEAK, k);
  assert.match(JSON.stringify(storage.get(K.liftBody)), LEAK, 'the search can find it');
  assert.equal(kept().sessions.length, 3, 'and the workouts saved before are as they were');
});
