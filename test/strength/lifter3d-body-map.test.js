/** The day on the body: what does the lift counts whole, what helps half, and bracing alone never looks like work. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { dayLevels, MAP } from '../../tools/lifter3d/body-map.js';

const LIFTS = { press: { shades: { chest: 1, triceps: 0.5, erectors: 0.2 } }, row: { shades: { lats: 1, biceps: 0.5, erectors: 0.2 } }, curl: { shades: { biceps: 1 } } };
test('the part that gets most is full, a helper counts half its sets, and what only braces keeps a trace', () => {
  const l = dayLevels([['press', 6], ['row', 2], ['curl', 2]], LIFTS);
  assert.equal(l.chest, 1); assert.equal(l.triceps, 0.5); assert.equal(l.biceps, 0.5); assert.ok(Math.abs(l.lats - 1 / 3) < 1e-9); assert.ok(l.erectors > 0 && l.erectors < 0.1);
});
test('a lift nobody knows, or a day with none, lights nothing', () => { assert.deepEqual(dayLevels([['no-such-lift', 3]], LIFTS), {}); assert.deepEqual(dayLevels([], LIFTS), {}); });
test('the hue of work is one setting, and neither the red nor the green that mean form', () => { const [r, g, b] = [16, 8, 0].map((s) => (MAP.hue >> s) & 255); assert.ok(b > r && r > g, 'violet'); assert.equal((readFileSync(new URL('../../tools/lifter3d/body-map.js', import.meta.url), 'utf8').match(/0x9a6cff/g) ?? []).length, 1); });
