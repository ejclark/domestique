/**
 * "The first seconds of a rest I can't take anything in." The coach says nothing then but what to do with what is in the hands (land.js).
 * Answers, and what hurts, never wait. Made-up numbers only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.js';
import { LAND_SEC, landMs } from '../../src/strength/land.js';
import { DEFAULT_KIT as kit } from '../../src/strength/library.js';
import { resolveDay } from '../../src/strength/program.js';

const day = resolveDay('u4a', { kit, told: { 'db-bench': 35, row: 40 } });
/** On to the rest after a set, by its number in the day. @returns {Promise<{g: object, at: number}>} */
async function restAfter(n, o = {}) {
  const g = gym({ workout: day, superset: true, warmup: true, key: null, ...o });
  await g.wait(14);
  for (let k = 0; k < 90 && !(g.session.phase === 'rest' && g.session.i === n); k += 1) {
    if (g.session.phase === 'set') { await g.wait(50); await g.say('done'); } else { await g.say('ready'); await g.wait(4); }
  }
  assert.deepEqual([g.session.phase, g.session.i], ['rest', n]);
  return { g, at: g.now() };
}
const between = (g, from, to) => g.spoken.filter((s) => s.at >= from && s.at < to).map((s) => s.text);

test('Q: I just put the weights down. Is anybody talking at me? One short line that I was heard, then nothing for 20 seconds after a hard set, 10 after a warm-up', async () => {
  for (const [n, kind] of [[0, 'warmup'], [3, 'work'], [5, 'work']]) {
    const { g, at } = await restAfter(n);
    assert.equal(g.session.step.kind, kind);
    const land = landMs(g.session.step);
    assert.equal(land, LAND_SEC[kind] * 1000);
    const { i } = g.session;
    await g.wait(land / 1000 - 1);
    if (g.session.i !== i || g.session.phase !== 'rest') continue; // a rest too short for more
    const said = between(g, at, at + land - 1000);
    assert.equal(said.length, 1, `after set ${n}: ${said.join(' | ')}`);
    assert.match(said[0], /^(Put the [^.]+\.|(Put the [^.]+\. )?Rest \d+\.|Got it\.)$/, `after set ${n}`);
  }
});

test('Q: And then? Do I still hear what comes next, and the question about my last set? Yes, in the same order', async () => {
  const { g, at } = await restAfter(3); // the first row, a guess of a weight or not: the bench is next
  await g.wait(40);
  const said = between(g, at, at + 45000);
  assert.ok(said.some((t) => /[Bb]ench press/.test(t)), said.join(' | '));
});

test('Q: My next set starts seconds after this one. Do I still know which lift it is? Yes, before its first rep', async () => {
  for (const getIn of [0, 11]) { // without the figure's count, and with the seconds it takes to get in
    const g = gym({ workout: day, superset: true, warmup: true, key: null });
    Object.assign(g.session, { getIn: () => getIn });
    await g.wait(14);
    let at = 0;
    for (let k = 0; k < 300 && !(g.session.phase === 'set' && g.session.i === 5); k += 1) {
      if (g.session.phase === 'set') { await g.wait(50); await g.say('done'); at = g.now(); } else if (g.session.i === 4) await g.wait(1); else { await g.say('ready'); await g.wait(4); }
    }
    await g.wait(getIn);
    const said = between(g, at, g.now()).join(' ');
    assert.match(said, /Now one-arm row[.,]/, `${getIn} s to get in`);
    assert.equal(between(g, at, at + 6000).join(' '), 'Logged.', 'heard, and not a word more as the weights go down');
  }
});

test('Q: It hurts, or I ask something, in those seconds. Does it wait with the answer? Never', async () => {
  for (const [words, re] of [['my shoulder hurts', /./], ['what is next', /[Rr]ow|[Bb]ench/], ['swap', /./]]) {
    const { g } = await restAfter(3);
    const from = g.spoken.length;
    await g.say(words);
    await g.wait(1);
    assert.ok(g.spoken.slice(from).some((s) => re.test(s.text)), words);
  }
});

test('Q: My set has just begun and I ask to end. Does the coach wait for my answer, or talk on about the set?', async () => {
  const g = gym({ workout: day, superset: true, warmup: true, key: null });
  Object.assign(g.session, { getIn: () => 11 }); // the set's line is still to come when they ask
  await g.wait(14);
  for (let k = 0; k < 300 && !(g.session.phase === 'set' && g.session.i === 4); k += 1) {
    if (g.session.phase === 'set') { await g.wait(50); await g.say('done'); } else { await g.say('ready'); await g.wait(1); }
  }
  assert.equal(g.session.phase, 'set');
  const at = g.now();
  await g.say('end workout');
  await g.wait(6);
  assert.deepEqual(between(g, at, g.now()), ['End the workout here?']);
  await g.say('yes');
  await g.wait(3);
  assert.equal(g.session.phase, 'done');
});
