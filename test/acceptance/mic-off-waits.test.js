/**
 * The microphone turned off, or off and on again, by a tap while a rest waits for "ready". It used to end the wait: a set began by itself seconds later, whoever had
 * muted for a phone call standing beside the bench. A tap on the microphone changes who answers, a word or a button, and nothing else.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { heldWord } from '../../src/strength/buddy-ui.js';

/** Off, as the page's switch does it. */
const off = (g) => { g.b.mic('off'); g.b.queue = []; };
const on = (g) => g.b.mic('listening');
const waits = (g) => g.session.phase === 'rest' && g.b.view().waiting && g.b.view().gate;
/** Until a rest stands still for them; the sets on the way are said done. */
async function toWait(g) {
  for (let i = 0; i < 3000 && !waits(g); i += 1) { if (g.session.phase === 'ready') await g.say('ready'); else if (g.session.phase === 'set') { await g.wait(20); await g.say('done'); } else await g.wait(0.25); }
  assert.ok(waits(g), 'a rest that waits');
}
/** The rest before the first set of another lift. */
const newLift = async () => { const g = gym({}); await toWait(g); return g; };
/** The rest before a set at another weight, of a lift they have done: hands on the dials. */
const newWeight = async () => {
  const g = gym({ workout: { name: 'W', items: [{ ex: 'curl', sets: 3, low: 8, high: 12, reps: 10, weight: 20 }] } });
  await g.wait(12); await g.say('ready'); await g.wait(30); await g.say('done'); await g.wait(8);
  await g.say('make it lighter');
  await toWait(g);
  assert.ok(g.b.view().dial, 'it waits for the dials');
  return g;
};

for (const [what, make] of [['the first set of a lift', newLift], ['new weights', newWeight]]) {
  test(`Q: A rest waits for ${what}, and I turn the microphone off. Does the set start without me?`, async () => {
    for (const after of [0, 0.5, 3, 30, 61]) {
      const g = await make();
      await g.wait(after); off(g);
      await g.wait(180);
      assert.ok(waits(g), `off ${after} s into the wait: still waiting three minutes later`);
      assert.equal(heldWord(g.b.view()), 'Tap “ready”', 'and the screen says how to go on');
      g.play(g.session.skipRest(g.now(), true)); // "I'm ready", as the page presses it
      assert.equal(g.session.phase, 'set');
    }
  });

  test(`Q: Off by mistake and on again, while it waits for ${what}?`, async () => {
    for (const between of [0.25, 0.75, 5, 40]) {
      const g = await make();
      off(g); await g.wait(between); on(g);
      await g.wait(120);
      assert.ok(waits(g), `on again after ${between} s: it waits as before`);
      assert.equal(heldWord(g.b.view()), 'Say “ready”');
      await g.say('ready'); await g.wait(3);
      assert.equal(g.session.phase, 'set', 'and hears "ready" again');
    }
  });
}

test('Q: It was off before the rest began. Does a new lift still wait for me, and does it tell me to press?', async () => {
  const g = gym({});
  await g.wait(12); await g.say('ready'); await g.wait(30); off(g);
  const at = g.now();
  for (let i = 0; i < 40 && !waits(g); i += 1) { if (g.session.phase === 'set') { g.play(g.session.done(g.now())); } await g.wait(5); }
  assert.ok(waits(g));
  await g.wait(90);
  assert.ok(waits(g));
  assert.doesNotMatch(g.since(at).join('\n'), /Say ready/, 'nobody is told to say a word that nothing hears');
  assert.match(g.since(at).join('\n'), /Press ready/);
});

test('Q: The microphone breaks by itself while it waits. As before: the clock goes on, and nothing asks for a word', async () => {
  const g = await newLift();
  g.b.mic('blocked');
  await g.wait(1);
  assert.equal(g.b.view().gate, false);
  assert.equal(heldWord(g.b.view()), '', 'the clock is back in its place, and Ready and Wait 30 s are under it');
  assert.ok(g.b.view().byTap);
  await g.wait(20);
  assert.equal(g.session.phase, 'set');
  assert.equal(g.b.sayDone(), 'Press Done.');
});

test('Q: Does turning it off change anything else: a pause for pain, a faint, "help", or a question about pain?', async () => {
  /** What stands over two minutes, second by second, with nobody saying a word. */
  const story = async (said, mute, where) => {
    const g = gym({ room: where === 'room' });
    await g.wait(12); g.b.onStart(); await g.wait(14);
    assert.equal(g.session.phase, 'set');
    await g.say(said); await g.wait(3);
    if (mute) { off(g); if (mute === 'on again') { await g.wait(1); on(g); } }
    const line = [];
    const from = mute === 'on again' ? 1 : 0;
    for (let i = from; i < 120; i += 1) { await g.wait(1); line.push(`${g.session.phase}${g.session.i}${g.session.stillFrom !== null ? ' still' : ''}${g.b.view().paused ? ` paused ${g.b.view().paused}` : ''}`); }
    return [line[60], line.at(-1)].join(', then ');
  };
  for (const said of ['my shoulder hurts', 'i feel faint', 'help', 'i am stuck', 'i felt a pop in my elbow', 'stop', 'it hurts', 'ow', 'that hurt a bit']) for (const where of ['phone', 'room']) {
    const plain = await story(said, '', where);
    for (const mute of ['off', 'on again']) assert.equal(await story(said, mute, where), plain, `"${said}" (${where}), then the microphone ${mute}`);
  }
});

/** "Help" or "I'm stuck" in the first set, and the rest it leaves them in. */
const called = async (said, o = {}) => {
  const g = gym(o);
  await g.wait(12); g.b.onStart(); await g.wait(14);
  assert.equal(g.session.phase, 'set');
  await g.say(said); await g.wait(3);
  return g;
};

test('Q: I called for help, and then the microphone breaks or goes on and off. Does a set ever start without me?', async () => {
  const ways = { 'breaks': ['blocked'], 'is gone': ['no-mic'], 'off, then it breaks': ['off', 'no-mic'], 'off, on, then it breaks': ['off', 'listening', 'blocked'], 'breaks, then on again': ['no-mic', 'listening'], 'off, on, off': ['off', 'listening', 'off'] };
  for (const said of ['help', 'i am stuck']) for (const room of [false, true]) for (const [what, states] of Object.entries(ways)) {
    const g = await called(said, { room });
    for (const s of states) { g.b.mic(s); await g.wait(1.5); }
    await g.wait(240);
    assert.equal(`${g.session.phase}${g.session.i}`, 'rest0', `"${said}", ${room ? 'room' : 'phone'}, the microphone ${what}`);
    assert.match(heldWord(g.b.view()), /ready|Waiting/);
    g.play(g.session.skipRest(g.now(), true));
    assert.equal(g.session.phase, 'set', 'and "I\'m ready" goes on');
  }
});

test('Q: I said "help", and then "I failed that one". Is the first still in its mind?', async () => {
  const g = await called('help');
  await g.say('i failed that one'); await g.wait(3); g.b.mic('no-mic');
  await g.wait(240);
  assert.equal(g.session.phase, 'rest');
});

test('Q: I called for help in a lift with no weight to change. Does the next set of it wait for me too, microphone or not?', async () => {
  const workout = { name: 'W', items: [{ ex: 'bodyweight-squat', sets: 3, low: 8, high: 15, reps: 13 }] };
  for (const room of [false, true]) for (const state of ['', 'off', 'no-mic']) {
    const g = await called('help', { workout, room });
    if (state) g.b.mic(state);
    await g.wait(240);
    assert.equal(`${g.session.phase}${g.session.i}`, 'rest0', `${room ? 'room' : 'phone'} ${state}`);
    assert.ok(waits(g));
  }
  const g = await called('help', { workout });
  await g.say('ten'); await g.wait(6); await g.say("i'm fine"); await g.wait(4);
  assert.equal(g.session.phase, 'rest', '"I\'m fine" is no "ready"');
  await g.say('ready'); await g.wait(5); await g.say('ready'); await g.wait(5); // the rest still runs, so it is said again to go now
  assert.equal(g.session.phase, 'set');
});

test('Q: I turn it off in a rest that waits, and it does not come back on. Does the set start?', async () => {
  for (const make of [newLift, newWeight]) for (const back of [['no-mic', 'no-mic'], ['blocked'], ['listening', 'blocked']]) {
    const g = await make();
    off(g); await g.wait(20); for (const s of back) { g.b.mic(s); await g.wait(1); }
    await g.wait(120);
    assert.ok(waits(g), back.join(', '));
    assert.equal(heldWord(g.b.view()), 'Tap “ready”');
  }
  const g = gym({}); // off in the set before, so the rest began to wait with it off
  await g.wait(12); await g.say('ready'); await g.wait(30); off(g);
  for (let i = 0; i < 60 && !waits(g); i += 1) { if (g.session.phase === 'set') { await g.wait(20); g.play(g.session.done(g.now())); } await g.wait(5); }
  g.b.mic('no-mic'); await g.wait(120);
  assert.ok(waits(g), 'off before the rest');
});

test('Q: The coach already doubts the microphone ("I haven\'t heard you yet"), and I turn it off. Does a new lift wait for me?', async () => {
  const g = gym({});
  await g.wait(60);
  assert.equal(g.b.deaf.why, 'quiet');
  off(g);
  g.play(g.session.skipRest?.(g.now(), true) ?? []); if (g.session.phase === 'ready') g.b.onStart();
  for (let i = 0; i < 60 && !waits(g); i += 1) { if (g.session.phase === 'set') { await g.wait(20); g.play(g.session.done(g.now())); } await g.wait(5); }
  assert.ok(waits(g));
  await g.wait(180);
  assert.ok(waits(g), 'three minutes later still');
});

test('Q: No internet, and I turn it off. Does it think it hears me?', async () => {
  const g = await newLift();
  g.b.mic('offline'); await g.wait(12);
  assert.equal(g.b.deaf.why, 'offline');
  off(g); await g.wait(5);
  assert.equal(g.b.canHear, false);
  assert.ok(g.b.view().byTap);
});

test('Q: On the laptop, with it off, does the coach ever ask me to tell it something?', async () => {
  const g = gym({ room: true });
  await toWait(g); off(g); const at = g.now();
  for (let i = 0; i < 5; i += 1) { await g.wait(100); g.play(g.session.skipRest(g.now(), true)); await g.wait(30); if (g.session.phase === 'set') g.play(g.session.done(g.now())); }
  assert.doesNotMatch(g.since(at).join('\n'), /Tell me when|Say ready/);
  assert.match(g.since(at).join('\n'), /Press ready/);
});
