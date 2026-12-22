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

// Eric's first reaction (Dec 21, on his phone): % of FTP was small, sat apart, read hard while bouncing around;
// it belongs with the label-and-number row, and the average belongs near the live watts. As rules for every cluster:
test('readable while moving: every number in an open cluster is drawn large (a value class), small text holds no figures', () => {
  const r = ride(400, (i) => ({ watts: i < 300 ? 150 : 260, hr: 160 }));
  for (const svg of [powerClusterSvg(powerCluster(r)), hrClusterSvg(hrCluster(r))]) {
    for (const [, cls, body] of svg.matchAll(/<text class="([\w-]+)"[^>]*>(.*?)<\/text>/g)) {
      const text = body.replace(/<[^>]+>/g, '');
      // labels may name a fixed mark (Z3, best 5 s, of FTP 200, the 90%-of-max line); live figures may not be small
      const figures = text.replace(/90% of max|2 min ago/g, '').replace(/\bZ\d\b/g, '').replace(/\b(best \d+ (s|min)|of FTP \d+)/g, '');
      if (/\d/.test(figures)) assert.ok(['cl-big', 'cl-v', 'cl-avg', 'cl-hold', 'cl-sub', 'cl-lead'].includes(cls), `"${text}" is a figure in small text (${cls})`);
    }
  }
});

test('numbers of one kind sit together: % of FTP in the row with the best efforts, the average by the live watts', () => {
  const svg = powerClusterSvg(powerCluster(ride(400, () => ({ watts: 220, hr: 160 }))));
  const y = (re) => Number(new RegExp(`<text class="[\\w-]+" x="[\\d.]+" y="([\\d.]+)"[^>]*>${re}`).exec(svg)?.[1]);
  assert.equal(y('of FTP 200'), y('best 5 s'), 'same row');
  assert.ok(Math.abs(y('avg ') - y('\\d+<tspan class="cl-unit"')) <= 40, 'average within a line of the live watts');
});

// Eric's heart rate reaction (Dec 21): the bands in the two-minute graph were too small; show the zones flat, with an
// accent as far through the zone as you are. A line over time is for the after-ride read. As rules:
test('during the ride, a cluster shows where you are now; no chart over time', () => {
  const r = ride(200, () => ({ watts: 220, hr: 161.5 }));
  for (const svg of [powerClusterSvg(powerCluster(r)), hrClusterSvg(hrCluster(r))]) assert.doesNotMatch(svg, /<polyline/);
});

test('the heart rate strip lights your zone and fills its accent as far through the zone as you are', () => {
  const mid = hrCluster(ride(30, () => ({ watts: 200, hr: 161.5 }))); // 85% of 190: halfway through Z4 (80-90%)
  assert.equal(mid.zone, 3);
  assert.ok(Math.abs(mid.zoneFrac - 0.5) < 0.05, String(mid.zoneFrac)); // shown rounded to 162 bpm
  const svg = hrClusterSvg(mid);
  assert.match(svg, /class="cl-seg" data-on="true"/);
  const w = [...svg.matchAll(/class="cl-acc"[^>]*width:([\d.]+)px/g)].map((x) => Number(x[1]));
  assert.equal(w.filter((v) => v > 0).length, 1, 'one accent, in your zone');
  assert.ok(Math.abs(w[3] - 69.8 * mid.zoneFrac) < 1, String(w[3]));
});

// Eric (Dec 21, on the strip at Z3 Tempo): Z3 and Z4 looked alike, and "where should I be versus where I'm at" was
// unclear. Rule: where you are and where you should be never look alike, and colour is never the only signal.
test('the aim zone is an outline with the word "aim"; your zone is the filled one; the header says which in words', () => {
  const r = ride(60, () => ({ watts: 170, hr: 150 })); // Z3 power, Z3 heart
  const hrOff = hrClusterSvg(hrCluster(r, 3));
  assert.match(hrOff, /class="cl-tab"/, "a lit tab over the zone to chase");
  assert.match(hrOff, /data-aim="true"/);
  assert.match(hrOff, /aim Z4, you're in Z3/);
  assert.match(hrClusterSvg(hrCluster(r, 2)), /in your zone, Z3/);
  const pwOn = powerClusterSvg(powerCluster(r, 2));
  assert.match(pwOn, /class="cl-tab"/);
  assert.match(pwOn, /in your zone, Z3/);
  assert.doesNotMatch(hrClusterSvg(hrCluster(r)), /cl-tab|aim Z/, "a free ride shows no aim");
});

// Eric (Dec 21): a colour per zone was taxing; the dotted 90% line read like an oil gauge with no action.
test('zones are quiet: no per-zone colours, no dotted near-max line; Z5 warms only near max when it is not the aim', () => {
  const near = ride(60, () => ({ watts: 260, hr: 176 })); // 93% of max
  const free = hrClusterSvg(hrCluster(near));
  assert.doesNotMatch(free, /style="fill:#/, 'no zone hue');
  assert.doesNotMatch(free, /cl-near"/, 'no dotted line');
  assert.match(free, /data-hot="true"/);
  assert.doesNotMatch(hrClusterSvg(hrCluster(near, 4)), /data-hot="true"|near max/, 'Z5 asked for is no alarm');
  assert.doesNotMatch(powerClusterSvg(powerCluster(near, 4)), /stroke:#/, 'the fan has no zone hues either');
});
