/**
 * Whatever goes wrong on a ride, a few plain things hold (ADR 0098). A small fixed set, each ride made of trouble that once
 * broke the page, is ridden here in a real Chrome where there is one; new ones are made up by hand (run.mts --night).
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { findChrome } from '../../tools/e2e/run.mts';
import { rideOf, TROUBLE } from '../../tools/chaos/ride/seed.mts';
import { RULES, KNOWN, known } from '../../tools/chaos/ride/rules.mts';
import { causes, report } from '../../tools/chaos/ride/shrink.mts';
import { FIXED, PLANTS, hold } from '../../tools/chaos/ride/fixed.mts';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');

test('the ride keeps its rules through each trouble that once broke it', { skip: findChrome() ? false : 'no Chrome here' }, async () => {
  assert.deepEqual(await hold(), []);
});

test('one number is one ride: the same trouble at the same second, whenever it is played', () => {
  assert.deepEqual(rideOf(9058), rideOf(9058));
  assert.notDeepEqual(rideOf(9058).trouble, rideOf(9059).trouble);
  assert.deepEqual(rideOf(7, { clean: true }).trouble, []);
  assert.ok(rideOf(7004, { only: ['full'] }).trouble.every((t) => t.kind === 'full'));
});

test('a break is cut down to the trouble it takes, the same cause is counted once, and one that doesn\'t repeat is set apart', async () => {
  const t = (at, kind) => ({ id: at, at, kind, of: null, sec: 10 });
  const rides = [[t(5, 'drop'), t(9, 'voice'), t(20, 'music')], [t(3, 'pause'), t(8, 'voice')], [t(4, 'lock')], [t(6, 'offline')]].map((trouble, seed) => ({ seed, trouble }));
  const rule = (ride) => (ride.trouble.some((x) => x.kind === 'voice') ? 'unheard' : ride.trouble.some((x) => x.kind === 'lock') ? 'clock-wrong' : null);
  const play = async (ride) => (rule(ride) ? [{ rule: rule(ride) }] : []);
  const list = await causes(rides.map((ride) => ({ ride, found: [{ rule: rule(ride) ?? 'lost-ride', sec: 15, why: 'made up' }] })), play);
  assert.deepEqual(list.map((c) => [c.rule, c.kinds.join(), c.times, c.repeats, Boolean(c.known)] as const).sort((a, b) => Number(b[2]) - Number(a[2]) || Number(b[3]) - Number(a[3])), [['unheard', 'voice', 2, true, false], ['clock-wrong', 'lock', 1, true, true], ['lost-ride', 'offline', 1, false, false]]);
  assert.match(report(list, { rides: 4, hours: 0.1, withTrouble: 4 }), /1 new cause\n[\s\S]*### New\n- \*\*unheard\*\*[\s\S]*### Known[\s\S]*### Did not repeat/);
});

test('every known break names a rule and trouble that exist, and says why it stands', () => {
  for (const k of KNOWN) { assert.ok(RULES[k.rule], k.rule); assert.ok(k.needs.length && k.needs.every((n) => TROUBLE[n]), k.rule); assert.ok(k.why.length > 20); }
  assert.equal(known('lost-ride', Object.keys(TROUBLE)), null, 'a lost ride is never something we live with');
  assert.equal(known('stop-fails', Object.keys(TROUBLE)), null);
});

test('each old bug the proof puts back still fits the code it undoes', () => {
  for (const p of PLANTS) { assert.match(read(p.file), p.fix, p.bug); assert.ok(FIXED[p.ride] && RULES[p.rule], p.bug); }
});
