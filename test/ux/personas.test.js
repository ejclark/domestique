/**
 * The blind-rider panel: the persona library (tools/ux-eval/personas.mjs),
 * rendering one task for several personas, and the default mixed batches.
 * A persona may never change what a task assumes the rider knows, and no
 * prompt may carry its key.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PERSONAS, MIX, personaText, fits, mixFor } from '../../tools/ux-eval/personas.mjs';
import { promptFor, riderPairs, batchHead, BATCH_HEAD } from '../../tools/ux-eval/render.mjs';

const bank = JSON.parse(readFileSync(new URL('./tasks.json', import.meta.url), 'utf8'));

test('the library covers the panel the owner asked for, each a role-playable profile', () => {
  for (const id of ['beginner', 'returning', 'owner', 'pro', 'tech-averse', 'older', 'ux-expert']) {
    const p = PERSONAS[id];
    assert.ok(p, id);
    assert.ok(p.profile.length > 80 && /annoy|impatient|worry|hard|distrust|notice/i.test(p.profile), `${id} says what bothers them`);
    assert.ok(p.fits.every((k) => bank.personas[k]), `${id} fits known bank personas`);
    assert.ok(p.replay.ftp > 0 && p.replay.maxHr > 0 && p.replay.habit, `${id} has replay settings`);
  }
  assert.deepEqual([...MIX].sort(), Object.keys(PERSONAS).sort());
});

test('a persona rides only tasks whose assumed knowledge it has, and gets the numbers a task assumes', () => {
  assert.ok(!fits('pro', 'new'), 'a pro would make a new-rider task look easy');
  assert.ok(!fits('beginner', 'owner'), 'a beginner lacks what an owner task assumes');
  assert.ok(fits('beginner', 'fader') && fits('pro', 'fader'), 'fading is a moment anyone can be in');
  assert.match(personaText('owner', 'pro', bank.personas), /FTP is 200 W/);
  assert.match(personaText('fader', 'older', bank.personas), /^You are 68.*Right now: You are partway/);
  assert.equal(personaText('new', null, bank.personas), bank.personas.new);
  assert.throws(() => personaText('new', 'nobody', bank.personas), /Unknown persona/);
});

test('--personas rides one task as each fitting persona, with no key in any prompt', () => {
  const t = bank.tasks.find((x) => x.persona === 'new');
  const pairs = riderPairs([t], { personas: ['beginner', 'tech-averse', 'older', 'pro'] });
  assert.deepEqual(pairs.map(([, p]) => p), ['beginner', 'tech-averse', 'older']);
  const prompts = pairs.map(([x, as]) => promptFor(x, bank.personas, { as }));
  assert.equal(new Set(prompts).size, 3);
  for (const p of prompts) {
    assert.ok(p.includes(t.question) && !p.includes(t.key));
    assert.match(p, /^# Task \S+ \(rider: [\w-]+\)/);
  }
});

test('batches mix personas by default: every batch of 10 meets at least 4 people, all of whom fit', () => {
  const mix = mixFor(bank.tasks);
  mix.forEach((p, i) => assert.ok(fits(p, bank.tasks[i].persona), `${bank.tasks[i].id} as ${p}`));
  for (let i = 0; i < mix.length; i += 10) assert.ok(new Set(mix.slice(i, i + 10)).size >= 4, `batch ${i / 10 + 1}`);
  assert.deepEqual(riderPairs(bank.tasks.slice(0, 2)).map(([, p]) => p), [null, null], 'no mix asked: bank personas');
});

test('the batch head asks for the persona when riders are named, and is unchanged otherwise', () => {
  assert.equal(batchHead(), BATCH_HEAD);
  assert.match(batchHead({ ask: true }), /more useful right now/);
  assert.match(batchHead({ ask: true }), /"idea": "\.\.\."/);
  assert.match(batchHead({ mode: 'expert', ask: true }), /more useful[\s\S]*Nielsen/);
  assert.match(batchHead({ riders: true }), /"persona": "<rider>"/);
  assert.doesNotMatch(batchHead({ riders: true }), /friction/);
});
