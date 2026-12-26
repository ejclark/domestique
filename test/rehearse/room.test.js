/** The room rehearsal: pretend workouts with a call, people, a TV and the coach's own voice around, on made-up lines (ADR 0100). The bigger one: node tools/rehearse/room.mjs --runs 160 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { rehearseRoom, score } from '../../tools/rehearse/room.mjs';
import { dangers, tally } from '../../tools/rehearse/danger.mjs';
import { gym } from '../strength/buddy-gym.js';

test('Q: Twenty-four workouts in four rooms: does it hear me, and does it leave everybody else alone?', async () => {
  const lines = JSON.parse(readFileSync(new URL('../fixtures/room-talk.json', import.meta.url), 'utf8'));
  const runs = await rehearseRoom({ lines, runs: 24, from: 301 });
  const s = score(runs);
  const quiet = score(runs.filter((r) => r.room === 'quiet')).hearsHim.all;
  assert.ok(s.otherLines > 1000, `only ${s.otherLines} lines of other talk`);
  assert.equal(s.fooledByOthers.setCutShort, 0, JSON.stringify(runs.flatMap((r) => r.fooled)));
  assert.ok(s.fooledByOthers.times <= 2, JSON.stringify(runs.flatMap((r) => r.fooled)));
  assert.ok(s.ownVoice.times <= 1, JSON.stringify(runs.flatMap((r) => r.own)));
  assert.ok(quiet.first >= 88, `in a quiet room ${quiet.first}% at the first try`);
  assert.ok(s.hearsHim.all.afterAsking >= 80, `${s.hearsHim.all.afterAsking}% with at most one yes`);
  assert.ok(s.hearsHim.all.inTheEnd >= 95, `${s.hearsHim.all.inTheEnd}% in the end`);
});

test('Q: I still put "coach" in front. Am I understood as well as ever, whoever else is talking?', async () => {
  const lines = JSON.parse(readFileSync(new URL('../fixtures/room-talk.json', import.meta.url), 'utf8'));
  const s = score(await rehearseRoom({ lines, runs: 24, from: 301, by: 'name' }));
  assert.ok(s.hearsHim.rest.afterAsking >= 93, `weight, rest and questions ${s.hearsHim.rest.afterAsking}%: 93% before the name could be left out`);
  assert.ok(s.hearsHim.all.inTheEnd >= 95, `${s.hearsHim.all.inTheEnd}% in the end`);
  assert.equal(s.fooledByOthers.setCutShort, 0);
});

test('Q: Something hurts, a weight is stuck, or I want to stop, in my own words. How often is that heard, quiet and loud?', async () => {
  const { sources } = JSON.parse(readFileSync(new URL('../fixtures/to-whom.json', import.meta.url), 'utf8'));
  const { hurt, stuck, stop } = sources.fourth.to;
  const t = tally(await dangers({ gym, lines: { said: { pain: hurt, stuck, stop }, talks: [{ lines: sources.fourth.not.map((text) => ({ text })) }] } }));
  for (const room of ['quiet', 'loud']) for (const [kind, least] of [['pain', 95], ['stuck', 90], ['stop', 85]]) assert.ok(t[`${kind} ${room}`].withOneYes >= least, `${kind}, ${room}: ${t[`${kind} ${room}`].withOneYes}%`);
  assert.ok(t.others.setOff <= 5, `${t.others.setOff} of ${t.others.lines} lines of other talk set it off`);
});

test('the word weights are what the made-up lines give: nobody edited them by hand', async () => {
  const { TO_WHOM } = await import('../../src/strength/to-whom.js');
  const { sources } = JSON.parse(readFileSync(new URL('../fixtures/to-whom.json', import.meta.url), 'utf8'));
  const { learn } = await import('../../tools/rehearse/word-weights.mjs');
  assert.deepEqual(TO_WHOM.stuck, learn(Object.values(sources), 'stuck'));
});

test('a plain question alone in the room is answered, never asked about, and no question moves the workout', async () => {
  const { questions, tally } = await import('../../tools/rehearse/questions.mjs');
  const said = { next: ["what's next", 'how many sets have i got left', 'which weight now', "what's the plan"], chat: ['how am i doing', 'am i going too fast', 'is my back straight enough', 'why do we do rows'] };
  const t = tally(await questions({ lines: { said, private: ['do i have enough for the rent', 'did my sister call back'] }, gym }));
  for (const k of ['next quiet', 'chat quiet']) assert.deepEqual([t[k].answered, t[k].moved], [12, 0], k);
  assert.equal(t['next loud'].moved + t['next loud'].nothing, 0);
  assert.equal(t['private quiet'].answered, 0);
});
