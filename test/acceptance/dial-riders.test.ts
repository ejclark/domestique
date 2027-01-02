// Dial with the Power view's gauge, and riders in a view of their own (Eric, Dec 22: the gauge with "a long, elongated
// triangular shape. To give it more granular definition"; multiple riders "that's its own view to have separate").
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { VIEWS, neighbor } from '../../src/views.ts';
import { CHARTERS } from '../../src/view-charters.ts';
import { Ride, powerCluster, hrCluster } from '../../src/clusters.ts';
import { powerClusterSvg, hrClusterSvg } from '../../src/cluster-draw.ts';
import { dialClusterSvg, DIAL_FULL } from '../../src/dial-draw.ts';
import { ridersSvg, apart } from '../../src/riders-draw.ts';
import { makePacket, readPacket, createRoom, rows, STALE_MS } from '../../src/duo.ts';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const ride = (watts, hr) => { const r = new Ride({ ftp: 200, maxHr: 190, smoothSec: 1 }); for (let i = 0; i < 10; i++) r.add({ watts, hr, rpm: 90, mph: 20 }); return r; };
const facts = { leftMs: 87000, ms: 180000, name: 'Interval 1 of 5', next: { name: 'rest', ms: 180000, target: 'under 110 W' } };
const other = { text: '187 bpm', rpm: '96 rpm' };
const texts = (svg) => [...svg.matchAll(/<text[^>]*>(.*?)<\/text>/g)].map((m) => m[1].replace(/<[^>]+>/g, ' ').trim()).filter(Boolean);
const tags = (svg) => [...svg.matchAll(/<(\w+)/g)].map((m) => m[1]).join(' ');
const needle = (svg) => /<g class="cl-needle"[^>]*>(<path [^>]*>)/.exec(svg)[1];
const angle = (svg) => Number(/class="cl-needle"[^>]*rotate\((-?[\d.]+)deg/.exec(svg)[1]);

test('Q: Is Dial\'s gauge the very one I liked in Power? Same tapered needle, same zones, same place on them', () => {
  const m = powerCluster(ride(204, 170), -1, { lo: 212, hi: 240 });
  const dial = dialClusterSvg(m, { facts, other });
  const power = powerClusterSvg(m, true);
  assert.equal(needle(dial), needle(power));
  assert.equal(angle(dial), angle(power));
  const zones = (svg) => svg.match(/<path class="cl-zone"[^>]*>/g);
  assert.deepEqual(zones(dial), zones(power));
  assert.equal(zones(dial).length, 7);
});

test('Q: Coached by heart rate, does the gauge show my heart rate zones, and where 187 of 190 sits?', () => {
  const m = hrCluster(ride(230, 187), -1, { band: { lo: 174, hi: 183 } });
  const svg = dialClusterSvg(m, { facts, other: { text: '230 W', rpm: '96 rpm' } });
  assert.equal(svg.match(/class="cl-zone"/g).length, 5);
  // 50% of max is the left end, 100% the right: 98.4% is near the right end
  assert.ok(angle(svg) > 80 && angle(svg) < 90, String(angle(svg)));
  assert.ok(texts(svg).includes('187'), 'the digits alone, so nothing pushes them off the centre');
  assert.match(svg, /aria-label="[^"]*187 bpm/, 'the unit is said');
  assert.ok(texts(svg).some((t) => /^Ease -4 bpm/.test(t)), texts(svg).join('|'));
});

test('Q: What am I aiming for, how long is left, and what comes next?', () => {
  const svg = dialClusterSvg(powerCluster(ride(204, 170), -1, { lo: 212, hi: 240 }), { facts, other });
  const t = texts(svg);
  for (const want of ['212', '240', 'Interval 1 of 5 · time left', 'Rest', '3 min under 110 W', '187 bpm', '96 rpm']) assert.ok(t.includes(want), `${want} in ${t.join('|')}`);
  assert.ok(t.includes('1:27'), 'the digits stand alone, so they stand in the middle (test/lessons)');
  assert.ok(t.some((x) => /^Push \+8 W/.test(x)));
});

test('a rest is a ceiling: only its upper edge is named', () => {
  const t = texts(dialClusterSvg(powerCluster(ride(96, 140), -1, { lo: 0, hi: 110 }), { facts, other }));
  assert.ok(t.includes('110') && !t.includes('0'));
});

test('Q: Short on room, does Dial keep the gauge and the act? The clock and what is next move to the step row', () => {
  const m = powerCluster(ride(204, 170), -1, { lo: 212, hi: 240 });
  const svg = dialClusterSvg(m, { facts: null, other });
  assert.equal(needle(svg), needle(dialClusterSvg(m, { facts, other })));
  assert.ok(!texts(svg).some((t) => /left/.test(t)));
  assert.ok(texts(svg).some((t) => /^Push \+8 W/.test(t)));
});

test('the drawing keeps one shape, so the needle swings instead of jumping', () => {
  const at = (w, b) => tags(dialClusterSvg(powerCluster(ride(w, 150), -1, b), { facts, other }));
  assert.equal(at(204, { lo: 212, hi: 240 }), at(96, { lo: 0, hi: 110 }));
  assert.equal(at(204, { lo: 212, hi: 240 }), at(230, { lo: 228, hi: 232 }));
});

test('a silent strap says so, with a dash for the number', () => {
  const r = ride(200, 150);
  for (let i = 0; i < 8; i++) r.add({ watts: 200, hr: null, rpm: 90, mph: 20 });
  const t = texts(dialClusterSvg(hrCluster(r, -1, { band: { lo: 150, hi: 160 } }), { facts, other }));
  assert.ok(t.some((x) => /^--/.test(x)));
  assert.ok(t.some((x) => /no heart signal/.test(x)), t.join('|'));
});

function room({ you = 208, alex = 299, now = 1000, alexAt = 1000 }: { you?: number; alex?: number; now?: number; alexAt?: number } = {}) {
  const r = createRoom('me');
  r.hear(readPacket(makePacket('alex', 'Alex', { watts: alex, hr: 166, rpm: 87 }, { power: 260, hr: 182 }, alexAt)), alexAt);
  r.hear(makePacket('me', 'You', { watts: you, hr: 171, rpm: 92 }, { power: 200, hr: 190 }, now), now);
  return rows(r, now);
}

type Row = ReturnType<typeof room>[number];

test('Q: Who is working harder, Alex or me, and are we riding together?', () => {
  const list = room();
  const svg = ridersSvg(list, { h: 340 });
  const t = texts(svg);
  for (const want of ['You', 'Alex', '1 zone harder \u00b7 Z5', 'Z4']) assert.ok(t.includes(want), `${want} in ${t.join('|')}`);
  assert.ok(t.some((x) => /^104\s*% FTP$/.test(x)) && t.some((x) => /^115\s*% FTP$/.test(x)), t.join('|'));
  // both strips are the same seven zones, one above the other, so the two marks compare by place
  const marks = [...svg.matchAll(/class="ov-zm" x="([\d.]+)"/g)].map((m) => Number(m[1]));
  assert.equal(marks.length, 2);
  assert.ok(marks[1] > marks[0], marks.join());
  assert.equal(apart(list[1], list[0]), '1 zone harder');
  assert.equal(apart(...room({ alex: 270 }).reverse() as [Row, Row]), 'with you');
});

test('Q: Alex\'s signal dropped. Do I stop? No: your ride carries on (ho-05)', () => {
  const list = room({ now: 1000 + STALE_MS + 10 });
  const t = texts(ridersSvg(list, { h: 340 }));
  assert.ok(t.includes('signal lost \u00b7 your ride carries on'), t.join('|'));
  assert.ok(!t.some((x) => /harder|easier/.test(x)));
});

test('Q: Nobody is with me: the view says so and that my ride carries on', () => {
  const t = texts(ridersSvg(room().slice(0, 1), { h: 340 })).join(' ');
  assert.match(t, /No other riders right now/);
  assert.match(texts(ridersSvg([], { h: 340 })).join(' '), /Your ride carries on/);
});

test('six riders still fit, names are text, never markup', () => {
  const list = Array.from({ length: 6 }, (_, i) => ({ ...room()[1], id: `r${i}`, name: 'A&B' }));
  const svg = ridersSvg(list, { h: 340 });
  assert.equal((svg.match(/>A&amp;B</g) ?? []).length, 6);
  assert.match(svg, /viewBox="0 0 412 340"/);
});

test('Q: Where do I find the others? Riders sits after Dial on a group ride, and riding alone you never swipe past it', () => {
  assert.equal(VIEWS[VIEWS.indexOf('dial') + 1], 'riders');
  assert.equal(neighbor('dial', 1, { group: true }), 'riders');
  assert.equal(neighbor('riders', 1, { group: true }), 'data');
  assert.equal(neighbor('pwr', 1, { group: true }), 'riders', 'with no view added, after Power');
  assert.equal(neighbor('dial', 1), 'data');
  assert.equal(neighbor('riders', -1, { added: ['dial'] }), 'dial', 'a friend who left does not strand you there');
  assert.ok(CHARTERS.riders.focus);
  assert.match(CHARTERS.riders.question, /harder/);
});

test('the riders table is on no other view: one place for it, and the room goes back to the numbers', () => {
  assert.doesNotMatch(read('ride.html'), /id="duo"/);
  for (const f of ['lab.css', 'views.css', 'talk.css', 'trace.css', 'icons.css', 'glance.css']) assert.doesNotMatch(read(f), /duo/, f);
});

// Eric, Dec 22: gauges have "the same exact shape, and the mechanics should be identical ... deviations, I feel like, should be
// something that we can justify", the lab aside; and a theme is "a clean boundary and a clean way to deviate".
const src = Object.fromEntries(readdirSync(new URL('../../src/', import.meta.url)).filter((f) => f.endsWith('.ts')).map((f) => [f, read(`src/${f}`)]));

test('Q: Is it the same gauge everywhere? Power, Heart rate and Dial: one shape, one needle, one rail', () => {
  const pw = powerCluster(ride(204, 170), -1, { lo: 212, hi: 240 });
  const hr = hrCluster(ride(204, 170), -1, { band: { lo: 174, hi: 183 } });
  const all = [powerClusterSvg(pw), hrClusterSvg(hr), dialClusterSvg(pw, { facts, other }), dialClusterSvg(hr, { facts, other })];
  const rail = (svg) => /<path class="cl-track"[^>]*>/.exec(svg)[0];
  for (const svg of all) { assert.equal(needle(svg), needle(all[0])); assert.equal(rail(svg), rail(all[0])); }
});

test('no shipped view draws a gauge or a zone strip of its own, and one that differs says why', () => {
  for (const mark of ['cl-zone"', 'cl-needle"', 'cl-track"', 'ov-zs"']) {
    assert.deepEqual(Object.keys(src).filter((f) => src[f].includes(`class="${mark}`)), ['cluster-draw.ts'], mark);
  }
  for (const v of VIEWS.filter((x) => CHARTERS[x].focus)) {
    const { gauge, ownGauge } = CHARTERS[v];
    assert.ok(['fan', 'strip'].includes(gauge) !== Boolean(ownGauge), `${v}: the shared gauge, or the reason for its own`);
  }
});

test('the gauge\'s look lives in the stylesheet: no colour or line weight in the drawing, so a style never touches it', () => {
  const svg = dialClusterSvg(powerCluster(ride(204, 170), -1, { lo: 212, hi: 240 }), { facts, other });
  assert.doesNotMatch(svg, /#[0-9a-f]{3,6}\b|stroke-width|(fill|stroke)="/i);
  const css = read('cluster.css');
  for (const c of ['cl-zone', 'cl-track', 'cl-tab', 'cl-link', 'cl-rider']) {
    const rule = new RegExp(`^\\.${c} \\{([^}]*)\\}`, 'm').exec(css)[1];
    assert.match(rule, /(stroke|fill): var\(--gauge-/, c);
  }
});

test('Dial\'s bar fills to the step\'s end, and spare height goes between the parts, up to a point', () => {
  const m = powerCluster(ride(204, 170), -1, { lo: 212, hi: 240 });
  const fill = (leftMs) => Number(/class="st-fill"[^>]*width:([\d.]+)px/.exec(dialClusterSvg(m, { facts: { ...facts, leftMs }, other }))[1]);
  assert.deepEqual([fill(180000), fill(90000), fill(0)], [0, 186, 372]);
  const high = (h) => Number(/viewBox="0 0 412 ([\d.]+)"/.exec(dialClusterSvg(m, { facts, other, h }))[1]);
  assert.deepEqual([high(100), high(DIAL_FULL + 30), high(2000)], [DIAL_FULL, DIAL_FULL + 30, DIAL_FULL + 60]);
  const y = (h) => Number(/class="dl-next" x="20" y="([\d.]+)"/.exec(dialClusterSvg(m, { facts, other, h }))[1]);
  assert.ok(y(DIAL_FULL + 60) > y(DIAL_FULL));
});

test('two edges too close to stand apart share one label, over the middle of the stretch', () => {
  const t = texts(dialClusterSvg(powerCluster(ride(200, 170), -1, { lo: 198, hi: 204 }), { facts, other }));
  assert.ok(t.includes('198\u2013204') && !t.includes('204'), t.join('|'));
  // a free ride with no target names no edge
  assert.ok(!/class="dl-edge"[^>]*>\d/.test(dialClusterSvg(powerCluster(ride(200, 170)), { other })));
});

test('two riders sit close enough to compare; many riders drop to the share, the zone and the strip', () => {
  const rowsHigh = (n, h) => [...ridersSvg(Array.from({ length: n }, (_, i) => ({ ...room()[i ? 1 : 0], id: `r${i}` })), { h }).matchAll(/class="ov-rule"[^>]*y1="([\d.]+)"/g)].map((m) => Number(m[1]));
  assert.deepEqual(rowsHigh(2, 340), [170]);
  assert.deepEqual(rowsHigh(2, 900), [196], 'a tall screen does not pull them apart');
  assert.deepEqual(rowsHigh(3, 300), [100, 200]);
  assert.match(ridersSvg(room(), { h: 256 }), />cadence</);
  const small = ridersSvg(room(), { h: 254 });
  assert.doesNotMatch(small, />cadence</);
  assert.ok(texts(small).includes('104%'));
});

test('a rider with no reading shows dashes, no zone and no mark', () => {
  const svg = ridersSvg([room()[0], { ...room()[1], zone: -1, zoneFrac: 0, pct: '--', watts: '', hr: '--', rpm: '--' }], { h: 340 });
  assert.equal(texts(svg).filter((x) => x === '--').length, 3, texts(svg).join('|'));
  assert.match(svg, /class="ov-zm"[^>]*opacity:0/);
});
