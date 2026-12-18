import { test } from 'node:test';
import assert from 'node:assert/strict';
import { tempo, iconUrl, ICONS, ICON_OF } from '../src/icons.js';

test('The heart beats once per heartbeat and the crank turns once per pedal stroke', () => {
  assert.deepEqual(tempo(120, 90), { beat: '0.500', spin: '0.667' });
  assert.deepEqual(tempo(151, 91), { beat: '0.395', spin: '0.652' }, 'rounded to 2 so a wobble does not restart it');
  assert.equal(tempo(152, 90).beat, tempo(151, 90).beat);
});

test('No reading, no motion', () => {
  assert.deepEqual(tempo(null, null), { beat: null, spin: null });
  assert.deepEqual(tempo(0, 0), { beat: null, spin: null });
  assert.equal(tempo(400, 90).beat, null, 'a sensor glitch does not make the heart race');
});

test('Each pillar has an icon that becomes a CSS mask', () => {
  for (const k of ['hr', 'power', 'cadence']) assert.ok(ICONS[ICON_OF[k]], k);
  const url = iconUrl('heart');
  assert.match(url, /^url\("data:image\/svg\+xml,%3Csvg/);
  assert.ok(!/[<>"]/.test(url.slice(5, -2)), 'nothing in the data URL breaks the CSS');
});
