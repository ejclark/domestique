/**
 * Bars is sketch E2 by construction (src/glance-sketch.js). Eric, Dec 21, on views rebuilt in the
 * component kit: "the sketches are still better across the board". Rider question: the same as the
 * sketch's ("am I where I should be, how long, what's next?"), answered by the very picture he chose.
 * Each test draws the sketch's own moment and checks every shape and number of the sketch
 * (test/fixtures/sketches/E2-*.svg) is drawn at the same place and size; only the instruction words
 * may be missing (off by default, Eric: text "take[s] away from the visual").
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { barsSvg, timeParts, nextText } from '../../src/glance-sketch.js';
import { glanceModel } from '../../src/glance.js';

const WORDS = ['Push above 212 W', '8 W short', 'Easy, under 110 W'];
const num = (s) => (s === undefined ? undefined : Number(s));
const attrs = (tag) => Object.fromEntries([...tag.matchAll(/([\w-]+)="([^"]*)"/g)].map((m) => [m[1], m[2]]));

/** Rects and texts of a drawing, with style widths read as widths. */
function shapes(svg) {
  const rects = [...svg.matchAll(/<rect\b[^>]*>/g)].map(([t]) => {
    const a = attrs(t);
    const sw = /width:([\d.]+)px/.exec(a.style ?? '');
    return { x: num(a.x), y: num(a.y), w: sw ? Number(sw[1]) : num(a.width), h: num(a.height) };
  });
  const texts = [...svg.matchAll(/<text\b([^>]*)>(.*?)<\/text>/g)].map(([, a, body]) => {
    const at = attrs(a);
    return { x: num(at.x), y: num(at.y), size: num(at['font-size']), text: body.replace(/<[^>]+>.*$/, '').replace(/&lt;/g, '<').replace(/&amp;/g, '&') };
  });
  return { rects, texts };
}
const design = (file) => readFileSync(new URL(`../fixtures/sketches/${file}`, import.meta.url), 'utf8').match(/<g id="design">([\s\S]*?)<\/g>/)[1];
const near = (a, b, tol) => a === undefined || b === undefined || Math.abs(a - b) <= tol;

function sameAsSketch(file, m, { skip = [] } = {}) {
  const sk = shapes(design(file));
  const live = shapes(barsSvg({ ...m, words: false }));
  for (const r of sk.rects) {
    const hit = live.rects.find((l) => near(l.x, r.x, 1.5) && near(l.y, r.y, 1) && near(l.w, r.w, 2) && near(l.h, r.h, 1));
    assert.ok(hit, `${file}: sketch rect ${JSON.stringify(r)} is drawn`);
  }
  for (const t of sk.texts) {
    if (WORDS.includes(t.text) || skip.some((s) => t.text.startsWith(s))) continue;
    const hit = live.texts.find((l) => l.y === t.y && l.size === t.size && l.text === t.text && near(l.x, t.x, 2));
    assert.ok(hit, `${file}: sketch text "${t.text}" at y ${t.y}, ${t.size}px, is drawn`);
  }
}

// the sketch's moment: 1:30 into a 3:00 VO2 interval, 204 W against 212-240 W (sketch scale 150-270 W)
const active = {
  title: 'Interval 1 of 5 · VO2', leftMs: 90000, stepMs: 180000, frac: 0.5, value: 204, unit: 'W', zone: { key: 'Z4', name: 'Threshold' },
  state: 'under', rest: false, kind: 'work', band: [212, 240], scale: [150, 270], bandText: '212–240 W',
  say: 'Push above 212 W', gap: '8 W short', next: { text: 'Rest · 3 min under 110 W', name: 'Rest' },
};
const rest = {
  title: 'Rest after interval 1 of 5', leftMs: 90000, stepMs: 180000, frac: 0.5, value: 96, unit: 'W', zone: { key: 'Z1', name: 'Recovery' },
  state: 'on', rest: true, kind: 'rest', band: [0, 110], scale: [0, 160], bandText: 'under 110 W',
  say: 'Easy, under 110 W', gap: '', next: { text: 'Interval 2 of 5 · 3 min at 212-240 W', name: 'Interval 2 of 5' },
};

test('mid-interval Bars draws every shape and number of sketch E2 where the sketch has it', () => {
  // "left" rides on the time as a tspan
  sameAsSketch('E2-active.svg', active, { skip: ['left'] });
  assert.equal(nextText('Interval 2 of 5', '3 min at 212–240 W'), 'Next: interval 2 of 5, 3 min at 212–240 W');
});

test('rest Bars draws every shape and number of sketch E2-rest', () => {
  sameAsSketch('E2-rest.svg', rest, { skip: ['left'] });
});

test('the words come back where the sketch had them when words are on', () => {
  const on = shapes(barsSvg({ ...active, words: true })).texts;
  assert.ok(on.find((t) => t.text === 'Push above 212 W' && t.y === 418 && t.size === 34));
  assert.ok(on.find((t) => t.text === '8 W short' && t.y === 562));
  assert.ok(shapes(barsSvg({ ...rest, words: true })).texts.find((t) => t.text === 'Easy, under 110 W' && t.y === 548));
});

test('long steps keep the time inside the screen and the ticks readable', () => {
  assert.equal(timeParts(180000), 6, 'the sketch: 3:00 in 30 s parts');
  assert.equal(timeParts(600000), 10, '10 min: a tick a minute');
  assert.equal(timeParts(3600000), 4);
  const big = shapes(barsSvg({ ...active, leftMs: 754000, stepMs: 1200000 })).texts.find((t) => t.text === '12:34');
  assert.ok(big.size < 124, 'five characters shrink to fit');
});

test('a short bar puts its number beside the fill, not on the dark track', () => {
  const low = barsSvg({ ...active, value: 160, scale: [150, 270] });
  assert.match(low, /class="sk-pv" data-in="false"/);
  assert.match(barsSvg(active), /class="sk-pv" data-in="true" x="40"/);
});

test('Settings has the words switch, off by default, saved on this phone', () => {
  const html = readFileSync(new URL('../../index.html', import.meta.url), 'utf8');
  assert.match(html, /<input id="glance-words" type="checkbox">/, 'unchecked by default');
  const app = readFileSync(new URL('../../src/app.js', import.meta.url), 'utf8');
  assert.match(app, /localStorage\.setItem\(WORDS_KEY, wordsBox\.checked \? 'on' : 'off'\)/);
});

// F-75, Eric Dec 21 ("Add the zone"): "which zone am I in?", answered beside the number it names.
const POWER = { hr: 185, power: 200 };
const chip = (svg) => {
  const r = attrs(/<rect class="sk-zc"[^>]*>/.exec(svg)[0]);
  const t = /<text class="sk-z"([^>]*)>([^<]*)<\/text>/.exec(svg);
  return { shown: /opacity:1/.test(r.style), x: num(r.x), right: num(r.x) + num(r.width), at: attrs(t[1]), text: t[2].trim() };
};

/** Inter 800 at 30px, measured widest: a digit 21 px, " W" 37 px, " bpm" 73 px (review, Dec 21). */
const realWidth = (m) => String(m.value).length * 19.7 + (m.unit === 'bpm' ? 73 : 37);

test('F-75: Bars names the zone of the number it shows, by power and by heart rate', () => {
  const step = { kind: 'work', rep: 1, ms: 180000, power: [1.06, 1.2], hr: [0.86, 0.92] };
  const plan = { done: false, steps: [step], current: () => step, reps: () => 5, left: () => 90000, next: () => null };
  const at = (mode, live) => glanceModel({ plan, live, mode, anchors: POWER });
  for (const [mode, live, key, name] of [['power', { watts: 176 }, 'Z3', 'Tempo'], ['power', { watts: 204 }, 'Z4', 'Threshold'], ['hr', { hr: 152 }, 'Z4', 'Threshold']]) {
    const m = at(mode, live);
    assert.equal(m.zone.key, key);
    const svg = barsSvg(m);
    assert.equal(chip(svg).text, key);
    assert.match(svg, new RegExp(`aria-label="[^"]*Zone ${key[1]}, ${name}`), 'read aloud with its name');
  }
  const gone = barsSvg(at('power', { watts: null }));
  assert.equal(chip(gone).text, '', 'no reading, no zone');
  assert.equal(chip(gone).shown, false);
});

test('F-75: the zone sits beside the number and never covers the target box or its arrow', () => {
  const near = chip(barsSvg({ ...active, zone: { key: 'Z4', name: 'Threshold' } }));
  assert.ok(near.shown && near.x > 140 && near.right < 192, 'beside "204 W", clear of the arrow head at 198');
  const cases = [
    { ...active, value: 226, state: 'on' }, { ...active, value: 252, state: 'over' }, { ...active, value: 190 },
    { ...active, value: 153, unit: 'bpm', band: [160, 170], scale: [136, 184] },
    { ...active, value: 110, state: 'on', kind: 'warmup', band: [90, 150], scale: [0, 234] },
    { ...rest, value: 60 }, { ...rest, value: 40 }, { ...rest, value: 98, unit: 'bpm', band: [70, 115], scale: [70, 145] }, { ...rest, value: 118, unit: 'bpm', band: [90, 130], scale: [90, 157] },
  ];
  for (const m of cases) {
    const svg = barsSvg({ ...m, zone: { key: 'Z4', name: 'Threshold' } });
    const c = chip(svg);
    const box = attrs(/<rect class="sk-box"[^>]*>/.exec(svg)[0]);
    const edges = m.rest ? [num(box.x) + num(box.width)] : [num(box.x) - 6, num(box.x) + num(box.width)];
    if (c.shown) for (const e of edges) assert.ok(c.right < e || c.x > e, `${m.value} ${m.unit}: the label covers x ${e}`);
    else assert.ok(num(c.at.x) < 100 || m.value < 170, `${m.value} ${m.unit}: tucked under its number`);
    assert.equal(c.text, 'Z4', 'always drawn');
    const [y, h] = m.rest ? [604, 60] : [458, 76];
    assert.ok(num(c.at.y) > y + 15 && num(c.at.y) < y + h - 3, `${m.value} ${m.unit}: inside the bar`);
    const numberAt = attrs(/<text class="sk-pv"([^>]*)>/.exec(svg)[1]);
    if (c.shown) assert.ok(c.x >= num(numberAt.x) + realWidth(m) + 3, `${m.value} ${m.unit}: clear of its number`);
    else assert.equal(c.at.x, numberAt.x, 'under its number');
    assert.equal(c.at['data-on'], c.shown ? 'chip' : numberAt['data-in'] === 'true' ? 'fill' : 'track', 'coloured for what it sits on');
  }
  assert.ok(chip(barsSvg({ ...active, zone: { key: 'Z4', name: 'Threshold' } })).at['data-on'] === 'chip');
});

test('F-75: each place the zone can sit has its own ink, day and night', () => {
  const css = readFileSync(new URL('../../glance.css', import.meta.url), 'utf8');
  for (const rule of ['.sk-zc { fill: var(--bg); }', '.sk-z { fill: var(--text); }', '.sk-z[data-on="fill"] { fill: var(--bg); }', ':root[data-theme="day"] .sk-z[data-on="fill"] { fill: #ffffff; }']) assert.ok(css.includes(rule), rule);
});

test('F-75: the drawing keeps one element tree wherever the zone sits, so the bars still glide', () => {
  // text nodes count too: an empty <text> has none, which made a coast to 0 W rebuild the drawing
  const tags = (m) => [...barsSvg({ ...m, words: true }).matchAll(/<(\w+)|>([^<]+)(?=<)/g)].map((t) => t[1] ?? '#text').join();
  const zone = { key: 'Z4', name: 'Threshold' };
  assert.equal(tags({ ...active, zone }), tags({ ...active, zone, value: 160 }));
  assert.equal(tags({ ...active, zone }), tags({ ...active, zone: null, value: null, state: 'missing' }));
});
