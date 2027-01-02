/**
 * "The coach asks me something and the screen shows nothing I can press." Whatever it asks out loud stands on the screen too, big, with
 * a tap for each answer, and the tap ends the same as the word (buddy-asks.ts). Made-up numbers only.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { gym } from '../strength/buddy-gym.ts';
import { TANK_MS } from '../../src/strength/buddy-asks.ts';
import { likely } from '../../src/strength/short-set.ts';
import { questionOf } from '../../src/strength/ask-ui.ts';
import { endWords } from '../../src/strength/still-ui.ts';
import { handsFree } from '../../src/strength/hands-free.ts';
import { DEFAULT_KIT as kit } from '../../src/strength/library.ts';
import { resolveDay } from '../../src/strength/program.ts';

const known = resolveDay('u4a', { kit, told: { 'db-bench': 35, row: 40 } });
const guessed = resolveDay('u4a', { kit });
/** On to a working set of a workout; quick: how long that set then takes, s. */
async function rested({ workout = known, superset = false, quick = null, n = 0 }: { workout?: any; superset?: boolean; quick?: any; n?: number } = {}) {
  const g = gym({ workout, superset, warmup: true, key: null });
  await g.wait(14);
  let work = -1;
  for (let k = 0; k < 90; k += 1) {
    if (g.session.phase === 'set') {
      const mine = g.session.step.kind === 'work' && (work += 1) === n;
      await g.wait(mine && quick ? quick : 50);
      await g.say('done');
      if (mine) return g;
    } else { await g.say('ready'); await g.wait(4); }
  }
  throw new Error('no such set');
}
const view = (g) => g.buddy.view();
/** Everything that puts a question of the coach's on the screen. */
const shows = (g) => Boolean(view(g).ask || view(g).setAsk || view(g).ending || g.limits.open);
const last = (g) => g.session.log.at(-1);

test('Q: "End the workout here?" Can I see it, and press yes or no?', async () => {
  for (const [id, phase] of [['no', 'rest'], ['yes', 'done']]) {
    const g = await rested();
    await g.say('end workout');
    await g.wait(2);
    assert.equal(g.spoken.at(-1).text, 'End the workout here?');
    assert.ok(view(g).ending);
    assert.ok(g.buddy.tapped(id));
    await g.wait(1);
    assert.equal(g.session.phase, phase);
    assert.ok(!view(g).ending, 'answered: it is off the screen');
  }
  assert.match(endWords({ setsDone: 2, setsTotal: 9 }, '', 'Say “yes” or “no”.').sub, /Say “yes” or “no”\.$/);
});

test('Q: I pressed End workout, and my hands are full again. Can I say yes, no, or what the button says?', async () => {
  for (const [word, phase] of [['yes', 'done'], ['no', 'rest'], ['keep going', 'rest']]) {
    const g = await rested();
    await g.wait(5);
    const lines = g.spoken.length;
    g.buddy.askEnd();
    await g.wait(2);
    assert.ok(!g.spoken.slice(lines).some((s) => /End the workout/.test(s.text)), 'a tap is not read back');
    await g.say(word);
    await g.wait(1);
    assert.equal(g.session.phase, phase, word);
    assert.ok(!view(g).ending, word);
  }
});

test('Q: "Did you get them all?" Can I press it, and how many if not?', async () => {
  const g = await rested({ quick: 4 });
  await g.wait(7);
  const { reps } = last(g);
  assert.ok(g.spoken.some((s) => s.text === 'Did you get them all?'));
  assert.equal(view(g).ask.line, `Last set: all ${reps}?`);
  assert.ok(g.buddy.tapped('no'));
  await g.wait(3);
  assert.equal(g.spoken.at(-1).text, 'How many did you get?');
  const { ask } = view(g);
  assert.deepEqual(ask.buttons.map(([, label]) => label), [...likely(reps, true).map(String), 'Other']);
  assert.ok(g.buddy.tapped(`n${reps - 2}`));
  await g.wait(1);
  assert.equal(last(g).reps, reps - 2);
  assert.equal(view(g).ask, null, 'and nothing is asked any more');

  const all = await rested({ quick: 4 });
  await all.wait(7);
  assert.ok(all.buddy.tapped('yes'));
  await all.wait(1);
  assert.equal(last(all).reps, reps);
  assert.equal(view(all).ask, null);
});

test('Q: "How many more could you have done?" Can I press it, and does it go by itself if I don\'t?', async () => {
  const find = async () => {
    const g = await rested({ workout: guessed, n: 0 });
    for (let k = 0; k < 60 && view(g).ask?.id !== 'tank'; k += 1) await g.wait(1);
    return g;
  };
  const g = await find();
  assert.equal(view(g).ask.line, 'How many more could you have done?');
  assert.doesNotMatch(g.spoken.at(-1).text, /How many/, 'on the screen at once');
  const out = await find();
  for (let k = 0; k < 40 && !/How many/.test(out.spoken.at(-1).text); k += 1) await out.wait(1);
  assert.match(out.spoken.at(-1).text, /How many (more could you have done|were left on each)\?/, 'and out loud once they have their breath');
  assert.deepEqual(view(g).ask.buttons.map(([, label]) => label), ['2+ short', '1 short', '0', '1', '2', '3', '4+'], 'a set cut short has an answer too');
  const row = last(g);
  assert.ok(g.buddy.tapped('r2'));
  assert.equal(row.rir, 2);
  const quiet = await find();
  await quiet.wait((2 * TANK_MS) / 1000 + 5); // once on the screen, and once more as it is said
  assert.equal(view(quiet).ask, null);
});

test('Q: It asks about two lifts at once. Can I press both?', async () => {
  const g = await rested({ workout: guessed, superset: true, n: 1 });
  for (let k = 0; k < 60 && view(g).ask?.id !== 'tank'; k += 1) await g.wait(1);
  assert.match(view(g).ask.line, /: how many more\?$/, 'it names the lift');
  const [a, b] = g.session.log.slice(-2);
  const first = view(g).ask.line;
  assert.ok(g.buddy.tapped('r1'));
  assert.deepEqual([a.rir, b.rir], [null, 1], 'the one just done first');
  assert.notEqual(view(g).ask.line, first, 'then the other one');
  assert.ok(g.buddy.tapped('r3'));
  assert.equal(a.rir, 3);
  assert.equal(view(g).ask, null);
});

test('Q: "Pounds or reps?" Can I press it?', async () => {
  const g = await rested();
  await g.wait(25);
  await g.say('fifteen');
  await g.wait(2);
  assert.equal(g.spoken.at(-1).text, 'Pounds or reps?');
  assert.deepEqual(view(g).ask.buttons.map(([, label]) => label), ['15 lb', '15 reps']);
  assert.ok(g.buddy.tapped('reps'));
  assert.notEqual(view(g).ask?.id, 'unit', 'answered, and gone');
});

test('Q: The set is counted through and it asks "Rest now?" Is there a button?', async () => {
  const g = await rested();
  for (let k = 0; k < 40 && g.session.phase !== 'set'; k += 1) { await g.say('ready'); await g.wait(2); }
  await g.wait(30);
  g.buddy.countedOut();
  await g.wait(3);
  assert.match(g.spoken.at(-1).text, /Rest now\?$/);
  assert.equal(view(g).setAsk, 'Rest now?');
  assert.equal(handsFree({ phase: 'set', hears: true, touchedAt: null, now: 0, asks: true }).buttons, true);
  assert.equal(handsFree({ phase: 'set', hears: true, touchedAt: null, now: 0 }).buttons, false, 'and none while nothing is asked');
  await g.say('done');
  assert.equal(view(g).setAsk, '');
});

test('Q: Does the screen say how to answer out loud too?', async () => {
  const g = await rested({ quick: 4 });
  await g.wait(7);
  const q = questionOf({}, { view: { ...view(g) }, hears: true });
  assert.equal(q.say, 'Say “yes” or “I got eight”');
  assert.ok(q.buttons.every(([id]) => id.startsWith('coach:')));
});

test('Q: Is there any question I only hear? Not in a whole workout, answered or not, on pace or in a hurry', async () => {
  const heard = new Set();
  for (const [workout, superset] of [[known, false], [guessed, true], [guessed, false]] as const) {
    const g = gym({ workout, superset, warmup: true, key: null });
    let seen = 0;
    const go = async (sec) => {
      for (let s = 0; s < sec; s += 1) {
        await g.wait(1);
        for (const { text } of g.spoken.slice(seen)) {
          if (!/\?$/.test(text.trim()) || !['set', 'rest'].includes(g.session.phase)) continue;
          heard.add(text);
          assert.ok(shows(g), `only heard: ${text} (${g.session.phase})`);
        }
        seen = g.spoken.length;
      }
    };
    await go(14);
    for (let k = 0; k < 120 && !['done', 'checkin'].includes(g.session.phase); k += 1) {
      if (g.session.phase === 'set') {
        await go(k % 3 ? 48 : 8);
        await g.say('done');
        await go(1);
      } else {
        await go(k % 5 ? 55 : 12);
        if (k % 7 === 0 && g.session.phase === 'rest') { await g.say('seventeen'); await go(3); await g.say('reps'); }
        if (g.session.phase !== 'set') await g.say('ready');
      }
    }
  }
  assert.ok(heard.size >= 4, `it asked only: ${[...heard].join(' | ')}`);
});
