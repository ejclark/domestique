/** Lab: Focus as zones in one dimension (zone-bars.ts). */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { barPos, heading, zoneBarsSvg } from '../src/zone-bars.ts';
import { layoutChecks, sizeChecks } from '../tools/audit/page.mts';

test('zones get equal room on the bar, whatever their width in watts', () => {
  assert.equal(barPos('power', 0, 200), 0);
  assert.ok(Math.abs(barPos('power', 110, 200) - 1 / 7) < 1e-9); // top of Z1 (55%)
  assert.ok(Math.abs(barPos('power', 212, 200) - 4 / 7) < 1e-9); // bottom of Z5 (106%)
  assert.equal(barPos('power', 900, 200), 1); // clamped
  assert.ok(Math.abs(barPos('hr', 171, 190) - 4 / 5) < 1e-9); // 90% of max starts Z5
});

test('heart rate heading follows the last 30 s slope', () => {
  const rising = Array.from({ length: 30 }, (_, i) => ({ t: i * 1000, hr: 150 + i * 0.5 }));
  assert.ok(Math.abs(heading(rising) - (164.5 + 10)) < 0.5);
  assert.equal(heading(rising.slice(0, 5)), null);
});

test('the layout says zone, meaning and which way, with a story line, and passes the page audit', () => {
  const { svg } = zoneBarsSvg({ live: { watts: 198, hr: 168, rpm: 92 }, ftp: 200, maxHr: 190, band: { power: [212, 240] }, lead: 'power', hrHeading: 178, zoneMs: { power: [0, 0, 0, 720000, 180000, 0, 0], hr: [0, 0, 0, 0, 0] } });
  assert.match(svg, />below target: go harder</); // the direction first (F-40)
  assert.match(svg, />now Z4 Threshold · target Z5</); // the zones under it
  assert.match(svg, />▲ 14 W more</);
  assert.doesNotMatch(svg, /class="zb-heading"/); // heart rate isn't coached: no bar, so no heading arrow (r5-b)
  assert.match(svg, />This ride: Z4 12 min · Z5 3 min</);
  for (const r of [...layoutChecks(svg, { power: 198, hr: 168, rpm: 92 }), ...sizeChecks(svg)]) assert.ok(r.ok, `${r.what}: ${r.value}`);
});

test('current speed sits beside cadence, marked est. when it comes from power', () => {
  const { svg } = zoneBarsSvg({ live: { watts: 200, hr: 150, rpm: 90, mph: 18.44, speedSource: 'power' }, ftp: 200, maxHr: 190 });
  assert.match(svg, />18\.4</);
  assert.match(svg, />mph est\.</);
  for (const r of layoutChecks(svg, { power: 200, hr: 150, rpm: 90 })) assert.ok(r.ok, `${r.what}: ${r.value}`);
});

test('the ride story counts a first short hard interval at once', () => {
  const base = { live: { watts: 100, hr: 120, rpm: 90 }, ftp: 200, maxHr: 190 };
  const zoneMs = (p5) => ({ power: [0, 0, 0, 0, p5, 0, 0], hr: [0, 0, 0, 0, 0] });
  assert.match(zoneBarsSvg({ ...base, zoneMs: zoneMs(35000) }).svg, /This ride: Z5 35 s/);
  assert.match(zoneBarsSvg({ ...base, zoneMs: zoneMs(180000) }).svg, /This ride: Z5 3 min/);
  assert.match(zoneBarsSvg({ ...base, zoneMs: zoneMs(2000) }).svg, /no time in Z4 or harder yet/);
});

test('on a heart rate ride the story counts heart rate zones', () => {
  const zoneMs = { power: [0, 0, 0, 0, 0, 0, 0], hr: [0, 0, 0, 5100000, 180000] };
  const { svg } = zoneBarsSvg({ live: { watts: 180, hr: 174, rpm: 88 }, ftp: 200, maxHr: 190, lead: 'hr', zoneMs });
  assert.match(svg, /Heart rate this ride: Z4 85 min · Z5 3 min/);
});

test('where to be next: the next target shows dashed on the coached bar in a step\'s last 15 s', async () => {
  const { bandsNext } = await import('../src/trace.ts');
  const ahead = { power: [{ s0: 0, s1: 12, lo: 80, hi: 110 }, { s0: 12, s1: 47, lo: 212, hi: 240 }], hr: [{ s0: 0, s1: 12, lo: 100, hi: 140 }, { s0: 12, s1: 47, lo: 160, hi: 175 }] };
  assert.deepEqual(bandsNext(ahead), { power: [212, 240], hr: [160, 175] });
  assert.equal(bandsNext({ power: [{ s0: 0, s1: 30, lo: 80, hi: 110 }, { s0: 30, s1: 60, lo: 212, hi: 240 }] }), null);
  assert.equal(bandsNext({ power: [{ s0: 0, s1: 60, lo: 140, hi: 170 }] }), null); // a free ride has no next
  const base = { live: { watts: 100, hr: 120, rpm: 90 }, ftp: 200, maxHr: 190, band: { power: [80, 110] satisfies [number, number] } };
  const svg = zoneBarsSvg({ ...base, next: bandsNext(ahead) }).svg;
  assert.equal((svg.match(/class="zb-next"/g) ?? []).length, 1);
  assert.match(svg, /zb-next" data-m="power"/);
});
