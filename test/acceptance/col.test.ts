/**
 * col (H1, severity 3): one meaning per colour. A rider mid-ride glances at
 * the screen; each colour must answer one question only.
 *   status (lime on target, amber act now, red danger, cyan the plan)
 *   zones  (where you are on the zone scale, nothing about right or wrong)
 *   metric (which number is power, which is heart rate)
 * Every colour lives in theme.css as a token, so day mode can darken all of it.
 * Written before the build; answer keys in each test name.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { contrast, deltaE, simulate } from '../../tools/audit/vision.mts';
import { zoneTokens } from '../../tools/audit/page.mts';
import { zoneBarsSvg } from '../../src/zone-bars.ts';
import { traceSvg } from '../../src/trace.ts';

const read = (f) => readFileSync(new URL(`../../${f}`, import.meta.url), 'utf8');
const theme = read('theme.css');
const dayAt = theme.indexOf(':root[data-theme="day"]');
const block = { night: theme.slice(0, dayAt), day: theme.slice(dayAt, theme.indexOf('}', dayAt)) };
const tok = (mode, name) => block[mode].match(new RegExp(`--${name}:\\s*(#[0-9a-f]{6})`, 'i'))?.[1];
const STATUS = ['ok', 'warn', 'bad', 'accent'];
const MODES = ['night', 'day'];
const zones = zoneTokens(theme);

test('Q1 "Is that green zone tag telling me I am on target?" No: no zone colour is a status colour, in either theme', () => {
  for (const mode of MODES) {
    const list = mode === 'night' ? zones.night : zones.day;
    assert.equal(list.length, 7, `${mode}: seven zone colours in theme.css`);
    for (const s of STATUS) {
      const c = tok(mode, s);
      assert.ok(c, `${mode} --${s}`);
      for (const [z, zc] of list) assert.ok(deltaE(zc, c) >= 20, `${mode} Z${z} ${zc} too close to --${s} ${c}: ${deltaE(zc, c).toFixed(1)}`);
    }
  }
});

test('Q2 "Is the pink number my heart rate or a warning?" Heart rate and power have their own colours, apart from status and zones, and heart rate is out of the red family', () => {
  const hue = (h) => {
    const [r, g, b] = [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16) / 255);
    const mx = Math.max(r, g, b), mn = Math.min(r, g, b), d = mx - mn;
    const x = mx === r ? ((g - b) / d) % 6 : mx === g ? (b - r) / d + 2 : (r - g) / d + 4;
    return (x * 60 + 360) % 360;
  };
  for (const mode of MODES) {
    const panel = tok(mode, 'panel-solid');
    const zl = (mode === 'night' ? zones.night : zones.day).map(([, c]) => c);
    for (const m of ['power', 'hr']) {
      const c = tok(mode, m);
      assert.ok(c, `${mode} --${m}`);
      assert.ok(contrast(c, panel) >= 4.5, `${mode} --${m} reads on the panel`);
      for (const s of STATUS) assert.ok(deltaE(c, tok(mode, s)) >= 20, `${mode} --${m} vs --${s}`);
      for (const z of zl) assert.ok(deltaE(c, z) >= 15, `${mode} --${m} ${c} vs zone ${z}`);
    }
    assert.ok(deltaE(tok(mode, 'power'), tok(mode, 'hr')) >= 30, `${mode}: power and heart rate apart`);
    const h = hue(tok(mode, 'hr'));
    assert.ok(h > 290 && h < 340, `${mode} heart rate hue ${h.toFixed(0)} is magenta, not red`);
  }
});

test('Q3 "Which zone is lit next to mine?" Neighbouring zones stay apart for every kind of colour vision, and zone words read night and day', () => {
  for (const kind of ['normal', 'protan', 'deutan', 'tritan']) {
    const z = zones.night.map(([, c]) => c);
    for (let i = 1; i < z.length; i++) assert.ok(deltaE(simulate(z[i - 1], kind), simulate(z[i], kind)) >= 10, `${kind} Z${i}↔Z${i + 1}`);
  }
  for (const [, c] of zones.night) assert.ok(contrast(c, tok('night', 'panel-solid')) >= 4.5);
  for (const [, c] of zones.day) assert.ok(contrast(c, tok('day', 'panel-solid')) >= 4.5);
});

test('Q4 "Why did day mode leave that colour bright?" No literal colour outside theme.css in the live-screen sheets and SVG builders', () => {
  const literal = /#[0-9a-f]{3,8}\b|\b(?:rgba?|hsla?)\(/i;
  for (const f of ['styles.css', 'trace.css', 'views.css', 'story.css', 'output.css', 'flair.css']) {
    const bad = read(f).split('\n').map((l, i) => [i + 1, l] as const).filter(([, l]) => literal.test(l.replace(/\/\*.*?\*\//g, '')));
    assert.deepEqual(bad.map(([n, l]) => `${f}:${n} ${l.trim().slice(0, 80)}`), [], `${f} has literal colours`);
  }
  for (const f of ['src/zone-bars.ts', 'src/trace.ts', 'src/zone-style.ts']) assert.doesNotMatch(read(f), /['"`]#[0-9a-f]{6}['"`]/i, `${f} hard-codes a colour`);
  // what the SVG builders draw names a token, so the theme decides
  const bars = zoneBarsSvg({ live: { watts: 207, hr: 150, rpm: 90 }, ftp: 200, maxHr: 190, band: { power: [80, 110] }, lead: 'power' }).svg;
  const trace = traceSvg({ live: { watts: 207, hr: 150, rpm: 90 }, history: [], now: 0, ftp: 200, maxHr: 190, ahead: {} }).svg;
  for (const svg of [bars, trace]) assert.doesNotMatch(svg, /(fill|stroke)="#/);
});

test('Q5 "Is zone 5 for heart rate the same colour as zone 5 for power?" Yes: one zone scale for both, and the legend shows all seven', () => {
  const story = read('story.css');
  assert.doesNotMatch(story, /\[data-m="hr"\]\[data-z="5"\]/, 'no heart-rate-only zone colour');
  const legend = story.match(/\.sy-zone-k \{[^}]*\}/)[0];
  for (let z = 1; z <= 7; z++) assert.match(legend, new RegExp(`var\\(--z${z}\\)`), `legend shows Z${z}`);
});

test('Q6 "Is the old neon palette still hiding under the theme?" styles.css defines no colour tokens of its own', () => {
  const root = read('styles.css').match(/:root \{[^}]*\}/)[0];
  assert.doesNotMatch(root, /--(bg|panel|text|muted|accent|ok|warn|bad|glow)/);
});
