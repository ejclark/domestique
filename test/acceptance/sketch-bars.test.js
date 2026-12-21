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
  title: 'Interval 1 of 5 · VO2', leftMs: 90000, stepMs: 180000, frac: 0.5, value: 204, unit: 'W',
  state: 'under', rest: false, kind: 'work', band: [212, 240], scale: [150, 270], bandText: '212–240 W',
  say: 'Push above 212 W', gap: '8 W short', next: { text: 'Rest · 3 min under 110 W', name: 'Rest' },
};
const rest = {
  title: 'Rest after interval 1 of 5', leftMs: 90000, stepMs: 180000, frac: 0.5, value: 96, unit: 'W',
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
