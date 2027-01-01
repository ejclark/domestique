/** "I said end workout as it counted me in, and it let it go." The microphone was between two of its sessions, so only the last word came in. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.ts';

const BENCH = { name: 'S', items: [{ ex: 'db-bench', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] };
const ASKED = 'End the workout here?';
/** In a set, or counted in to one. The microphone opens again, and then `heard` is all that comes in. */
async function cutShort(heard, { after = 0, room = true, into = 1 }: { after?: number; room?: boolean; into?: number } = {}) {
  const g = gym({ workout: BENCH, room, key: null });
  await g.wait(22);
  await g.say('ready');
  await g.wait(into);
  g.b.mic('listening');
  if (after) await g.wait(after);
  await g.say(heard);
  await g.wait(3);
  return g;
}

test('Q: "I say end workout as it counts me in. Is it taken the first time?" Yes, also when the microphone missed the "end"', async () => {
  for (const room of [true, false]) for (const said of ['workout', 'the workout', 'this workout', 'end workout']) {
    const g = await cutShort(said, { room });
    assert.equal(g.last(), ASKED, `${said}, ${room ? 'others about' : 'alone'}`);
    assert.notEqual(g.session.phase, 'done', 'it asks, as it always does: nothing ends by itself');
  }
  const g = await cutShort('workout');
  await g.say('yes');
  await g.wait(1);
  assert.equal(g.session.phase, 'done');
});

test('Q: "Somebody says workout, in the middle of my set." The microphone was open all along, so nothing was cut off, and nothing is asked', async () => {
  const g = await cutShort('workout', { after: 4 });
  assert.notEqual(g.last(), ASKED);
  for (const said of ['nice workout', 'workout music', 'good workout today']) assert.notEqual((await cutShort(said)).last(), ASKED, said);
});
