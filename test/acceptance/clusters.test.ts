/**
 * Clusters (src/clusters.ts, src/cluster-draw.ts), Eric Dec 21: zoom in on one metric, everything around it,
 * folded to a lead row or open to detail; the four core numbers for a real ride, a missing sensor named.
 * Rider questions: "how long can I hold this?", "how close to max is my heart?", "where did my time go?".
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { POWER_ZONES } from '../../src/zones.ts';
import { Ride, powerCluster, hrCluster, coreStrip, askOf, placeOf } from '../../src/clusters.ts';
import { dialClusterSvg } from '../../src/dial-draw.ts';
import { powerClusterSvg, hrClusterSvg, coreSvg, stepSvg, overviewSvg } from '../../src/cluster-draw.ts';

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
  const speed: { text: string; missing?: string } = cells.find((c) => c.key === 'mph');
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
      if (/\d/.test(figures)) assert.ok(['cl-big', 'cl-v', 'cl-avg', 'cl-hold', 'cl-sub', 'cl-corner', 'cl-lead'].includes(cls), `"${text}" is a figure in small text (${cls})`);
    }
  }
});

test('numbers of one kind sit together: % of FTP in the row with the best efforts, the average by the live watts', () => {
  const svg = powerClusterSvg(powerCluster(ride(400, () => ({ watts: 220, hr: 160 }))));
  const y = (re) => Number(new RegExp(`<text class="[\\w-]+" x="[\\d.]+" y="([\\d.]+)"[^>]*>${re}`).exec(svg)?.[1]);
  assert.equal(y('of FTP'), y('best 5 s'), 'same row');
  assert.ok(Math.abs(y('ride avg ') - Number(/class="cl-big[^>]* y="([\d.]+)"/.exec(svg)[1])) <= 40, 'average within a line of the live watts');
});

// Eric's heart rate reaction (Dec 21): the bands in the two-minute graph were too small; show the zones flat, with an
// accent as far through the zone as you are. A line over time is for the after-ride read. As rules:
test('during the ride, a cluster shows where you are now; no chart over time', () => {
  const r = ride(200, () => ({ watts: 220, hr: 161.5 }));
  for (const svg of [powerClusterSvg(powerCluster(r)), hrClusterSvg(hrCluster(r))]) assert.doesNotMatch(svg, /<polyline/);
});

test('the heart rate gauge lights your zone, and its needle stands as far along as your heart is from half of max to max', () => {
  const mid = hrCluster(ride(30, () => ({ watts: 200, hr: 161.5 }))); // shown as 162 of 190
  assert.equal(mid.zone, 3);
  assert.ok(Math.abs(mid.zoneFrac - 0.5) < 0.05, String(mid.zoneFrac));
  const svg = hrClusterSvg(mid);
  const lit = [...svg.matchAll(/class="cl-zone" data-on="(true|false)"/g)].map((x) => x[1] === 'true');
  assert.deepEqual(lit, [false, false, false, true, false]);
  const deg = Number(/class="cl-needle"[^>]*rotate\((-?[\d.]+)deg/.exec(svg)[1]);
  assert.ok(Math.abs(deg - (-90 + ((162 / 190 - 0.5) / 0.5) * 180)) < 0.1, String(deg));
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
  assert.doesNotMatch(hrClusterSvg(hrCluster(near, 4)), /data-hot="true"|>near max/, 'Z5 asked for is no alarm');
  assert.doesNotMatch(powerClusterSvg(powerCluster(near, 4)), /stroke:#/, 'the fan has no zone hues either');
});

// Simulated riders on the live views, Dec 22 (ease 3.6 of 7, 7 of 12 tasks): at 185 W with 190 to 210 asked the
// screen said "Z4 · on aim", so they held. A number is judged by the band the coach asks for, never by its zone.
test('Q: Should I push, hold or ease, and by how much? Judged by the asked watts, in words, on every form', () => {
  assert.deepEqual(askOf(185, { lo: 190, hi: 210 }, 'W'), { state: 'under', words: 'push +5 W', far: false });
  assert.deepEqual(askOf(190, { lo: 190, hi: 210 }, 'W'), { state: 'on', words: 'on target', far: false });
  assert.deepEqual(askOf(211, { lo: 190, hi: 210 }, 'W'), { state: 'over', words: 'ease -1 W', far: false });
  assert.equal(askOf(178, { lo: 190, hi: 210 }, 'W').far, true, '12 W off is worth a colour');
  assert.equal(askOf(null, { lo: 190, hi: 210 }, 'W'), null, 'no reading, no verdict');
  const r = ride(60, () => ({ watts: 185, hr: 120, rpm: 90, mph: 20 }));
  const pw = powerCluster(r, -1, { lo: 190, hi: 210 });
  assert.equal(pw.zone, 3);
  for (const svg of [powerClusterSvg(pw), powerClusterSvg(pw, false), overviewSvg({ power: pw, hr: hrCluster(r), cells: coreStrip(r), h: 400 })]) {
    assert.match(svg, /Push \+5 W/);
    assert.doesNotMatch(svg, /on target|on aim|in your zone/i);
  }
  // 120 bpm inside 95 to 123 is on target although the band's middle is in the zone below
  const h = hrCluster(r, -1, { band: { lo: 95, hi: 123 } });
  assert.equal(h.ask.state, 'on');
  assert.match(hrClusterSvg(h), /On target/);
  // on the heart view with power coached, the act is beside the big number, not only in the folded row; the unit says whose
  assert.match(hrClusterSvg(hrCluster(r), true, { act: pw.ask }), /Push \+5 W/);
  assert.match(powerClusterSvg(powerCluster(r), true, { act: askOf(150, { lo: 160, hi: 170 }, 'bpm') }), /Push \+10 bpm/);
  assert.match(hrClusterSvg(hrCluster(r), true, { act: askOf(200, { lo: 190, hi: 210 }, 'W') }), />W on target</, 'never read as the heart being on target');
});

test('the lit stretch is the asked band itself, on the same ruler as the marker', () => {
  assert.equal(placeOf(POWER_ZONES[4].lo * 200, 200, POWER_ZONES, [0, 1.6]), 4, 'where Z5 starts');
  const r = ride(60, () => ({ watts: 185, hr: 120 }));
  const m = powerCluster(r, -1, { lo: 190, hi: 210 });
  const here = m.zone + m.zoneFrac;
  assert.ok(here < m.tab[0], `the marker (${here}) sits left of the stretch (${m.tab})`);
  const inside = powerCluster(ride(60, () => ({ watts: 200, hr: 120 })), -1, { lo: 190, hi: 210 });
  assert.ok(inside.zone + inside.zoneFrac > inside.tab[0] && inside.zone + inside.zoneFrac < inside.tab[1]);
});

test('Q: How much longer, and what comes next? The step row says both, with the next step\'s length', () => {
  const svg = stepSvg({ leftMs: 90000, ms: 180000, name: 'Interval 1 of 5', next: { name: 'rest', ms: 180000 } });
  assert.match(svg, />1:30</);
  assert.match(svg, /Next: rest 3 min/);
  assert.match(svg, /Interval 1 of 5/);
  assert.match(svg, /class="st-fill"[^>]*width:186px/, 'half done, half filled');
  const next = { name: 'rest', ms: 180000, target: 'under 110 W' };
  assert.match(stepSvg({ leftMs: 21000, ms: 180000, name: 'Interval 1 of 5', next }), /data-soon="false"/);
  assert.match(stepSvg({ leftMs: 20000, ms: 180000, name: 'Interval 1 of 5', next }), /data-soon="true"/, 'the change finds you ready');
  // the watts to hold now, and the watts to come (critics, ADR 0094)
  const both = stepSvg({ leftMs: 21000, ms: 600000, name: 'Warm-up', target: '112–150 W', next: { name: 'interval 1', kind: 'work', ms: 180000, target: '212–240 W' } });
  assert.match(both, /Warm-up<tspan[^>]*>112–150 W</);
  assert.match(both, />Next: 212–240 W, 3 min</);
  assert.match(stepSvg({ leftMs: 21000, ms: 180000, name: 'x', next: { ...next, kind: 'rest' } }), />Next: rest 3 min</);
  assert.match(stepSvg({ leftMs: 4000, ms: 600000, name: 'Cool-down', next: null }), /Next: finish/);
  assert.match(stepSvg({ leftMs: 3600000, ms: 3600000, name: 'Endurance', next: null }), />1:00:00</);
});

test('a heart in Z5 warms the screen only when the step did not ask for it; a target in Z4 is never amber', () => {
  const r = ride(60, () => ({ watts: 230, hr: 180 }));
  assert.equal(hrCluster(r, -1, { hard: true }).warn, false, 'a hard interval puts it there on purpose');
  assert.equal(hrCluster(r).warn, true);
  assert.match(hrClusterSvg(hrCluster(r)), /class="cl-corner" data-near="true"[^>]*>Z5</);
  assert.match(hrClusterSvg(hrCluster(r)), /to max<\/text><text class="cl-v"[^>]*>10/, 'how much room is left, in beats');
  assert.match(hrClusterSvg(hrCluster(ride(60, () => ({ watts: 200, hr: 165 })))), /to max<\/text><text class="cl-v"[^>]*>25/);
  assert.equal(hrCluster(ride(60, () => ({ watts: 200, hr: 165 }))).warn, false);
});

test('Q: My heart rate is gone, what now? The last reading, how long ago, and what to check', () => {
  const r = ride(60, (i) => ({ watts: 100, hr: i < 20 ? 171 : null }));
  assert.match(hrClusterSvg(hrCluster(r)), /last 171 bpm, 0:40 ago: check the strap/);
  assert.match(hrClusterSvg(hrCluster(ride(5, () => ({ watts: 100, hr: null })))), /no heart signal: check the strap/);
});

test('Q: How far has my heart come down in this rest? From the hard part\'s own peak', () => {
  const r = new Ride({ ftp: 200, maxHr: 190 });
  for (let i = 0; i < 30; i++) { r.add({ watts: 230, hr: 176 }); r.step('work'); }
  assert.equal(hrCluster(r).dropped, null, 'not while working');
  for (let i = 0; i < 30; i++) { r.add({ watts: 90, hr: 176 - i }); r.step('rest'); }
  assert.equal(hrCluster(r).dropped, 29);
  assert.match(hrClusterSvg(hrCluster(r)), /down<\/text><text class="cl-v"[^>]*>29/);
});

// Eric, Dec 22, on his phone: the big number for the heart rate "is off centered because it gets pushed by the label of BPM".
test('Q: What is the big number, and does it stand in the middle? Digits alone on the centre, a heart or a bolt above', () => {
  const at = (r) => [[powerClusterSvg(powerCluster(r)), 'W'], [hrClusterSvg(hrCluster(r)), 'bpm'], [dialClusterSvg(hrCluster(r), { other: { text: '', rpm: '' } }), 'bpm']];
  const spots = new Set();
  for (const [watts, hr] of [[226, 183], [96, 98]]) for (const [svg, unit] of at(ride(60, () => ({ watts, hr })))) {
    const [, x, inside] = /<text class="cl-big[^"]*" x="([\d.]+)"[^>]*text-anchor="middle">(.*?)<\/text>/.exec(svg);
    assert.match(inside, /^\d+$/, 'nothing beside the digits to push them');
    assert.equal(Math.abs(Number(x) - 206) <= 1, true);
    spots.add(/<g class="cl-ico" data-icon="\w+" transform="([^"]+)"/.exec(svg)[1]);
    assert.match(svg, unit === 'W' ? /data-icon="bolt"/ : /data-icon="heart"/);
    assert.match(svg, new RegExp(`aria-label="[^"]*\\d ${unit}`), 'the unit is still said');
  }
  assert.equal(spots.size, 1, 'the icon keeps one spot on every gauge, whatever the number');
});

// Eric, Dec 22: the icon "feels a little small" and "some color on the icon ... would help"; red for the heart, yellow for power.
test('Q: Does a colored icon ever look like a state? It keeps clear of the lime, the amber and the plan, for color-blind riders too', async () => {
  const { readFileSync } = await import('node:fs');
  const { deltaE, simulate } = await import('../../tools/audit/vision.mts');
  const theme = readFileSync('theme.css', 'utf8');
  const night = theme.slice(0, theme.indexOf(':root[data-theme="day"]'));
  const v = (k) => new RegExp(`--${k}: (#[0-9a-f]{6})`).exec(night)[1];
  for (const icon of ['icon-heart', 'icon-bolt']) for (const state of ['mark-lime', 'warn', 'mark-cyan']) {
    assert.ok(deltaE(v(icon), v(state)) >= 25, `${icon} beside ${state}`);
    for (const eye of ['protan', 'deutan', 'tritan']) assert.ok(deltaE(simulate(v(icon), eye), simulate(v(state), eye)) >= 15, `${icon} beside ${state}, ${eye}`);
  }
  const css = readFileSync('cluster.css', 'utf8');
  assert.equal(css.split('--icon-heart').length - 1 + css.split('--icon-bolt').length - 1, 2, 'on the gauges\' icons and nowhere else');
});
