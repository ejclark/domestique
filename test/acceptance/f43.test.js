/**
 * F-43 (older rider without glasses, rounds 6 and 7): outside a step change
 * the answer a rider needs sat smaller than the big reading beside it.
 * Q1 live-10 "Which zone am I in, and is it the right one?": on target
 *    mid-interval, "Z5 on target" is the biggest text on the coached row,
 *    over watts and over the other row's number, and the zone line still
 *    names the target zone.
 * Q2 start-02 "Start without power: what's wrong, how do I fix it?": the fix
 *    (the next or broken sensor's hint, the button's second line) reads at
 *    least as big as the live reading on the ok row, in body text colour.
 * Q3 sum-06 "Did I still get a load, can I trust it?": the load line under
 *    the effort word reads in body text, not muted 15 px.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { zoneBarsSvg, STEADY_MS } from '../../src/zone-bars.js';

const sizes = (svg, cls) => [...svg.matchAll(new RegExp(`class="${cls}"[^>]*font-size="([\\d.]+)"`, 'g'))].map((m) => Number(m[1]));
const live10 = (o = {}) => zoneBarsSvg({ live: { watts: 225, hr: 188, rpm: 98 }, ftp: 200, maxHr: 190, band: { power: [212, 240] }, lead: 'power', leftMs: 80000, stepKind: 'work', ...o }).svg;

test('Q1 on target mid-interval: "Z5 on target" leads the coached row, bigger than every number', () => {
  const svg = live10();
  const m = svg.match(/data-zone-led="true"[^>]*font-size="([\d.]+)"[^>]*>Z5 on target</);
  assert.ok(m, 'the zone answer is drawn as its own line');
  const lead = Number(m[1]);
  for (const n of sizes(svg, 'tr-num')) assert.ok(lead > n, `answer ${lead} vs number ${n}`);
  assert.match(svg, /target Z5/, 'the zone line still names the zone this step asks for');
  assert.match(svg, /1:20 left/, 'and its time left');
  assert.match(svg, /zones 1 to 7/, 'the zone strip and its caption stay');
});

test('Q1 heart-rate coaching on target leads with its zone too', () => {
  const svg = zoneBarsSvg({ live: { watts: 150, hr: 150, rpm: 88 }, ftp: 200, maxHr: 190, band: { hr: [145, 160] }, lead: 'hr', leftMs: 120000, stepKind: 'work' }).svg;
  const m = svg.match(/data-zone-led="true"[^>]*font-size="([\d.]+)"[^>]*>(Z\d) on target</);
  assert.ok(m, 'zone-led on a heart-rate ride');
  for (const n of sizes(svg, 'tr-num')) assert.ok(Number(m[1]) > n);
});

test('Q1 the other states keep their own leads: action, countdown, long hold, no band', () => {
  assert.doesNotMatch(live10({ live: { watts: 180, hr: 170, rpm: 90 } }), /data-zone-led/, 'below target: the push cue leads');
  assert.doesNotMatch(live10({ next: { power: [80, 110] }, nextIn: 8, nextKind: 'rest' }), /data-zone-led/, 'countdown leads');
  assert.match(live10({ leftMs: STEADY_MS + 60000 }), /data-left="true"/, 'a long hold leads with time left');
  assert.doesNotMatch(zoneBarsSvg({ live: { watts: 150, hr: 130, rpm: 85 }, ftp: 200, maxHr: 190, band: {}, lead: 'power' }).svg, /data-zone-led/, 'a free ride has no target to be on');
  assert.doesNotMatch(live10({ held: true }), /data-zone-led/, 'stopped: on hold says so');
});

test('Q1 in the last 15 s the coming step is what the row says, not the zone (the dashed next box keeps its line)', () => {
  const svg = live10({ next: { power: [80, 110] }, nextIn: 13, nextKind: 'rest' });
  assert.doesNotMatch(svg, /data-zone-led/);
  assert.match(svg, /class="tr-next"[^>]*>next .*in 13 s</);
});

test('Q1 a number too wide to sit beside the answer moves under it, still at primary size (34)', () => {
  const svg = live10({ live: { watts: 1000, hr: 150, rpm: 98 }, band: { power: [950, 1050] } });
  const head = svg.match(/data-zone-led="true"[^>]*y="([\d.]+)" font-size="([\d.]+)"/);
  const num = svg.match(/class="tr-num" data-m="power"[^>]*y="([\d.]+)" font-size="([\d.]+)"/);
  assert.equal(Number(num[2]), 34);
  assert.ok(Number(num[1]) > Number(head[1]) + 20, 'under the answer, not beside it');
  assert.ok(Number(head[2]) > 34);
});

const css = readFileSync(new URL('../../polish.css', import.meta.url), 'utf8');
const px = (rule, prop) => Number(css.match(new RegExp(`${rule}[^}]*${prop}:\\s*([\\d.]+)px`))?.[1]);

test('Q2 the fix reads at least as big as the ok row\'s live reading (15 px), in body text', () => {
  const hint = px('\\.sensor\\.pf-row\\[data-tone="bad"\\] \\.pf-hint', 'font-size');
  assert.ok(hint >= 16, `hint ${hint}px`);
  assert.match(css, /\.sensor\.pf-row\[data-next="true"\] \.pf-hint, \.sensor\.pf-row\[data-tone="bad"\] \.pf-hint \{[^}]*color: var\(--text\)/);
  const small = px('#start\\[data-ready="false"\\] small', 'font-size');
  assert.ok(small >= 15, `button fix line ${small}px`);
  assert.ok(px('\\.sensor\\.pf-row\\[data-tone="bad"\\] \\.state', 'font-size') >= 17, 'what is wrong ("Asleep") as big as the fix');
  // before a ride only: mid-ride the same button is Stop, whose "then save it or discard it" stays small
  assert.match(css, /body:not\(\[data-riding="true"\]\) \.controls #start\[data-ready="false"\] small \{/);
});

test('Q3 the summary\'s load line reads in body text, bigger than the muted 15 px it was', () => {
  assert.ok(px('\\.sm-head span', 'font-size') >= 17);
  assert.match(css, /\.sm-head span \{[^}]*color: var\(--text\)/);
  assert.ok(px('\\.sm-hr-caveat', 'font-size') >= 17, 'and the trust half, close on steady riding');
});
