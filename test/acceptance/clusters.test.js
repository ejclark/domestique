/**
 * Clusters (src/clusters.js, src/cluster-draw.js), Eric Dec 21: zoom in on one metric, everything around it,
 * folded to a lead row or open to detail; the four core numbers for a real ride, a missing sensor named.
 * Rider questions: "how long can I hold this?", "how close to max is my heart?", "where did my time go?".
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { Ride, powerCluster, hrCluster, coreStrip } from '../../src/clusters.js';
import { powerClusterSvg, hrClusterSvg, coreSvg } from '../../src/cluster-draw.js';

const ride = (secs, reading) => { const r = new Ride({ ftp: 200, maxHr: 190 }); for (let i = 0; i < secs; i++) r.add(reading(i)); return r; };

test('power: averages only while pedalling, best efforts by window, time in zones, hold time', () => {
  const r = ride(400, (i) => ({ watts: i < 300 ? 150 : i < 360 ? 300 : 0, hr: 150 }));
  const m = powerCluster(r);
  assert.equal(m.best.find((b) => b.s === 60).w, 300);
  assert.ok(m.best.find((b) => b.s === 5).w === 300);
  assert.equal(m.avg, Math.round((300 * 150 + 60 * 300) / 360));
  assert.equal(m.zonesMs[1], 300000, 'five minutes at 150 W is Z2 at FTP 200');
  assert.equal(m.hold.state, 'rest', 'stopped now');
});

test('heart rate: near max from 90% of max, a two-minute trace, peak rounded', () => {
  const r = ride(200, (i) => ({ watts: 250, hr: 150 + i * 0.12 }));
  const m = hrCluster(r);
  assert.equal(m.trace.length, 120);
  assert.equal(m.nearMax, m.pctMax >= 90);
  assert.equal(m.peak, Math.round(150 + 199 * 0.12));
});

test('an indoor ride with no speed sensor says "no sensor", never a made-up 0', () => {
  const cells = coreStrip(ride(5, () => ({ watts: 180, hr: 140, rpm: 88, mph: null })));
  const speed = cells.find((c) => c.key === 'mph');
  assert.equal(speed.text, '--');
  assert.equal(speed.missing, 'no sensor');
  assert.match(coreSvg(cells), /no sensor/);
});

test('folded, each cluster is one row with its lead; open, it keeps one shape second to second', () => {
  const r = ride(100, () => ({ watts: 240, hr: 172 }));
  assert.match(powerClusterSvg(powerCluster(r), false), /240 W · Z5 VO2 max · holds/);
  assert.match(hrClusterSvg(hrCluster(r), false), /172 bpm · Z5 Max · 91% of max/);
  const tags = (s) => [...s.matchAll(/<(\w+)/g)].map((x) => x[1]).join(' ');
  const a = powerClusterSvg(powerCluster(r));
  r.add({ watts: 260, hr: 173 });
  assert.equal(tags(powerClusterSvg(powerCluster(r))), tags(a), 'the needle and rims glide instead of the picture being rebuilt');
});
