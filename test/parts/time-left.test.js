/**
 * F-60 (round 10, held-out hv3-live-01): in a cool-down, warm-up, rest or long
 * steady hold, riders without glasses asked how long was left and saw watts
 * as the biggest reading. On target in a hold, time left leads the row.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { zoneBarsSvg, STEADY_MS } from '../../src/zone-bars.js';

const sizeOf = (svg, cls) => Math.max(...[...svg.matchAll(new RegExp(`class="${cls}"[^>]*font-size="([\\d.]+)"`, 'g'))].map((m) => Number(m[1])));
const row = (stepKind, leftMs, watts = 110) => zoneBarsSvg({ live: { watts, hr: 130, rpm: 85 }, ftp: 200, maxHr: 190, band: { power: [90, 130] }, lead: 'power', leftMs, stepKind }).svg;

test('on target in a cool-down: "3:40 left" is the biggest text on the coached row, bigger than watts', () => {
  const svg = row('cooldown', 220000);
  assert.match(svg, /data-left="true"[^>]*>3:40 left</);
  const left = Number(svg.match(/data-left="true"[^>]*font-size="([\d.]+)"/)[1]);
  assert.ok(left > sizeOf(svg, 'tr-num'), `time ${left} vs number`);
  assert.match(svg, />on target: hold it</);
  assert.equal((svg.match(/3:40 left/g) ?? []).length, 1, 'said once, not again in the zone line');
  assert.match(svg, /zones 1 to 7/, 'the zone strip and its caption stay');
});

test('a long steady block leads with time left too; a short work interval on target does not', () => {
  assert.match(row('work', STEADY_MS + 60000), /data-left="true"/);
  assert.doesNotMatch(row('work', 120000), /data-left="true"/);
});

test('an action due still leads with the action, not the time', () => {
  const svg = row('cooldown', 220000, 160);
  assert.doesNotMatch(svg, /data-left="true"/);
  assert.match(svg, /class="tr-act"/);
});
