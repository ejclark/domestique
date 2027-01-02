/** A change of gear by voice in the middle of a workout, and taken back (ADR 0161), on the page itself. Made-up numbers and lines. */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readyWhenTaught, storage } from './page-dom.ts';
import { $, advance, said, say } from './page-voice.ts';
import { K } from '../../src/saved-keys.ts';

const open = (): { workout: { items: Loose[] }, session: { i: number, steps: Loose[], log: Loose[] } } => JSON.parse(storage.get(K.liftOpen));
/** Every set still to come: the lift, its weight and its reps. */
const ahead = () => { const { session: s } = open(); return s.steps.slice(s.i + 1).filter((x) => x.kind === 'work').map((x) => `${x.ex} ${x.weight}x${x.reps}`); };
const last = () => said.slice(-4).join('\n');

test('Q: "No bench today", said after my first set, and then it was free again. Do I get my own lifts back, at my own weights?', async () => {
  $('start').click(); await advance(1000);
  readyWhenTaught(mock); await advance(12000);
  if (!$('ask-box').hidden) { await say('nothing hurts'); await advance(12000); }
  await say('not sure'); await advance(15000);
  for (let n = 0; n < 20 && !(storage.has(K.liftOpen) && open().session.log.some((l) => l.kind === 'work')); n += 1) {
    if ($('done').hidden) { $('skip').click(); await advance(1000); } else { await advance(30000); if (!$('done').hidden) $('done').click(); await advance(1000); }
  }
  const was = ahead(), log = open().session.log.length, sets = was.length;
  assert.ok(was.some((x) => x.startsWith('close-press')) && log, was.join());

  await say('no bench today'); await advance(12000);
  await say('yes'); await advance(12000);
  assert.ok(!ahead().some((x) => x.startsWith('close-press')), `${ahead().join()}\n${last()}`);
  assert.equal(ahead().length, sets, 'as many sets as before');

  await say('undo the gear change'); await advance(12000);
  assert.deepEqual(ahead(), was, last());
  assert.equal(open().session.log.length, log, 'and what was done stays done');
});

test('Q: "No adjustable dumbbells today": a lighter pair, with the reps that make up for it, and no news about my number', async () => {
  const was = ahead();
  await say('no adjustable dumbbells today'); await advance(12000);
  await say('yes'); await advance(12000);
  const light = open().workout.items.filter((it) => it.made);
  assert.ok(light.length, `${ahead().join()}\n${last()}`);
  for (const it of light) {
    assert.ok(it.weight < it.made.weight && it.reps > it.made.reps && it.asIs, JSON.stringify(it));
    assert.ok(ahead().filter((x) => x.startsWith(`${it.ex} `)).every((x) => x === `${it.ex} ${it.weight}x${it.reps}`), ahead().join());
  }
  await say('undo the gear change'); await advance(12000);
  assert.deepEqual(ahead(), was, last());
});
