/**
 * Stamina, a trial view (src/power-view.js). Eric, Dec 21: "knowing our FTP and current power, we know how long we can
 * sustain"; zones as a graphic, time in zones. Rider question: "how long could I hold this, and where am I?"
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { sustain, Smooth, powerModel, powerSvg } from '../../src/power-view.js';
import { Reserve } from '../../src/zones.js';
import { VIEWS } from '../../src/views.js';
import { CHARTERS } from '../../src/view-charters.js';

test('hold time: easy at rest, 60+ min at or under FTP, the reserve over the watts above FTP', () => {
  const r = new Reserve(200);
  assert.equal(sustain(0, 200, r).state, 'rest');
  assert.equal(sustain(40, 200, r).state, 'rest');
  assert.deepEqual([sustain(190, 200, r).text, sustain(190, 200, r).unit], ['60+', 'min']);
  assert.deepEqual([sustain(240, 200, r).text, sustain(240, 200, r).unit], ['8', 'min'], '20 kJ / 40 W = 500 s');
  assert.deepEqual([sustain(400, 200, r).text, sustain(400, 200, r).unit], ['100', 's']);
  r.left = 0;
  assert.equal(sustain(300, 200, r).state, 'empty');
});

test('the number breathes: a one-second spike moves the smoothed power a little, not all the way', () => {
  const s = new Smooth(5);
  s.add(200, 1);
  for (let i = 0; i < 20; i++) s.add(200, 1);
  const v = s.add(400, 1);
  assert.ok(v > 200 && v < 250, String(v));
});

test('Stamina is a one-screen trial view in the switcher, right after the Power view it is a trial of', () => {
  assert.ok(VIEWS.indexOf('power') === VIEWS.indexOf('pwr') + 1);
  assert.equal(CHARTERS.power.pill, 'Stamina');
  assert.ok(CHARTERS.power.focus && CHARTERS.power.pilot);
});

test('the drawing names the estimate and its FTP, shows the zone you are in and time in zones', () => {
  const svg = powerSvg(powerModel({ watts: 240, ftp: 200, reserve: new Reserve(200), zonesMs: [60000, 0, 0, 120000, 30000, 0, 0] }));
  assert.match(svg, /estimate from FTP 200 W/);
  assert.match(svg, />minutes you could hold this</);
  assert.match(svg, />8<\/text>/, 'the digits stand alone, so they stand in the middle (test/lessons)');
  assert.match(svg, /data-on="true"/);
  assert.match(svg, /Z4 2:00/);
});
