/** Tests for the headwind cost model (src/wind.js). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { speedFor, stillAirMph, windCost } from '../src/wind.js';

test('still air: 200 W is a typical road speed', () => {
  const mph = stillAirMph(200);
  assert.ok(mph > 19 && mph < 23, `got ${mph}`);
});

test('a headwind slows you and a tailwind speeds you up', () => {
  assert.ok(speedFor(200, 10) < stillAirMph(200));
  assert.ok(speedFor(200, -10) > stillAirMph(200));
});

test('windCost recovers the wind that produced the speed', () => {
  const c = windCost(200, speedFor(200, 10));
  assert.ok(Math.abs(c.headwindMph - 10) < 0.05, `got ${c.headwindMph}`);
  assert.ok(c.deltaMph < -3, `got ${c.deltaMph}`);
  assert.ok(c.wattsToWind > 30, `got ${c.wattsToWind}`);
});

test('still air costs nothing', () => {
  const c = windCost(200, stillAirMph(200));
  assert.ok(Math.abs(c.headwindMph) < 0.05);
  assert.ok(Math.abs(c.wattsToWind) < 0.5);
});

test('no power or no speed gives no reading', () => {
  assert.equal(windCost(0, 20), null);
  assert.equal(windCost(200, 0), null);
  assert.equal(speedFor(0), 0);
});

test('Lab wind readout: Simulate pretends a headwind; indoors without a wheel it says so', async () => {
  const { windReadout, SIM_WIND_MPH } = await import('../src/lab.js');
  const sim = windReadout({ watts: 200, mph: 20, speedSource: 'power' }, true);
  assert.match(sim.text, /^Wind −\d+\.\d mph · costs \d+ W$/);
  assert.equal(sim.note, `pretend ${SIM_WIND_MPH} mph headwind`);
  assert.equal(windReadout({ watts: 200, mph: 20, speedSource: 'power' }, false).text, 'Wind: needs a wheel sensor');
  const out = windReadout({ watts: 200, mph: speedFor(200, -6), speedSource: 'wheel' }, false);
  assert.match(out.text, /^Wind \+.* gives \d+ W$/);
  assert.match(out.note, /tailwind/);
});

test('Lab switches load off by default and ignore junk', async () => {
  const { loadLab } = await import('../src/lab.js');
  const mem = (v) => ({ getItem: () => v });
  assert.deepEqual(loadLab(mem(null)), { wind: false, partner: false, stroke: false, ghost: false, drift: false, lanes: false, facts: false, records: false, pivots: false, carry: false, link: false });
  assert.deepEqual(loadLab(mem('{"wind":true}')), { wind: true, partner: false, stroke: false, ghost: false, drift: false, lanes: false, facts: false, records: false, pivots: false, carry: false, link: false });
  assert.deepEqual(loadLab(mem('nope')), { wind: false, partner: false, stroke: false, ghost: false, drift: false, lanes: false, facts: false, records: false, pivots: false, carry: false, link: false });
});
