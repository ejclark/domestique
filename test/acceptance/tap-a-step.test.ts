/**
 * The steps are the control (Eric, Dec 26: "having the ability to see and target the individual steps would be adequate to advance the video as needed ... the handful of
 * sections of the lift technique and or what to avoid"). Tap a step, or name it: the walk goes there, plays it, and carries on. No other button, no other page.
 */
import { test, mock } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { byId } from '../strength/page-dom.ts';
import { partFilm, partsOf, AVOID_AT } from '../../src/strength/part-film.ts';
import { PACE_IN } from '../../src/strength/rounds-film.ts';
import { UNDER } from '../../src/strength/teaching/under.ts';
import { PACE, ROUNDS, roundsOf } from '../../src/lifter3d/rounds.ts';
import { tourOf } from '../../src/lifter3d/tour.ts';
import { MOVES } from '../../src/strength/technique.ts';
import { filmFor } from '../../src/strength/film.ts';
import { parseHeard } from '../../src/strength/heard.ts';
import { madeUp } from '../../tools/types/made-up.mts';

const FLAT = { rounds: () => null, lesson: () => null }, SOLID = { rounds: roundsOf, lesson: tourOf }, LIFTS = Object.keys(MOVES);
const css = (f) => readFileSync(new URL(`../../${f}.css`, import.meta.url), 'utf8');
/** The lines a film goes through from where it begins, and the largest move from one picture to the next. */
const walk = (f, dt = 1 / 30) => {
  const seen = [], kOf = (t) => (f.rounds ? (f.solid(t).sec === undefined ? f.solid(t).k : 0) : f.at(t)); let was = kOf(f.begins ?? 0), jump = 0;
  for (let t = f.begins ?? 0; t < f.sec + 1; t += dt) { const n = f.rounds ? f.moment(t).step : f.part(t); if (n >= 0 && seen.at(-1) !== n) seen.push(n); jump = Math.max(jump, Math.abs(kOf(t) - was)); was = kOf(t); }
  return { seen, jump };
};

test('Q: "Show me just that part." On every one of the lifts each step and the mistake can be gone to, drawn in 3D or flat, and the figure never jumps there', () => {
  assert.ok(LIFTS.length >= 48);
  for (const [name, ask] of [['3D', SOLID], ['flat', FLAT]] as const) for (const ex of LIFTS) {
    const { steps, avoid } = partsOf(ex, ask); assert.equal(steps.length, 3, ex);
    assert.ok(avoid && avoid.length <= 22, `${ex}: "Avoid: ${avoid}" stands on one line`);
    for (const n of [0, 1, 2, AVOID_AT]) {
      const now = ask === FLAT ? filmFor(ex, { level: 3, room: 60 }) : null, { seen, jump } = walk(partFilm(ex, n, { now, t: 1.3, room: 50, ask }));
      assert.equal(seen[0], n, `${name} ${ex}: line ${n} comes first, not ${seen}`); if (n !== AVOID_AT || ask === SOLID && roundsOf(ex, {})) assert.ok(jump < 0.09, `${name} ${ex} ${n}: jumps ${jump.toFixed(2)}`); // flat, the mistake bends the body itself, not the rep (lesson/film.ts, tested there)
    }
  }
});

test('Q: "And then?" It carries on from there: after step two comes step three, and it ends with the rest', () => {
  for (const ex of Object.keys(ROUNDS)) {
    const f = partFilm(ex, 1, { room: 60, ask: SOLID }); assert.deepEqual(walk(f).seen.slice(0, 2), [1, 2], ex); assert.equal(walk(partFilm(ex, AVOID_AT, { room: 60, ask: SOLID })).seen[0], AVOID_AT);
    for (const room of [50, 30, 14]) { const g = partFilm(ex, 0, { room, ask: SOLID }); assert.ok(g.solid(g.sec + 30).k !== undefined || g.solid(g.sec + 30).sec !== undefined, 'something to see to the end'); }
  }
  assert.equal(PACE_IN, PACE.swing, 'the camera goes to a step they asked for as steadily as to any other');
});

test('Q: "Where did the old page\'s words go?" Under the step they belong to, one short line each; what every lift says is said once', () => {
  assert.deepEqual(Object.keys(UNDER).sort(), [...LIFTS].sort());
  for (const ex of LIFTS) { assert.equal(UNDER[ex].length, 4, ex); for (const line of UNDER[ex]) assert.ok(line.length >= 8 && line.length <= 44, `${ex}: "${line}"`); }
});

test('Q: "Step two." It can be asked for from across the room, in a few ways', () => {
  const heard = (t) => { const h = parseHeard(t); return JSON.stringify(h); };
  for (const [words, what] of [['step two', 'step2'], ['show me step three', 'step3'], ['step 1', 'step1'], ['what should I avoid', 'avoid'], ['show me that again', 'that']]) assert.match(heard(words), new RegExp(`"${what}"`), words);
});

test('Q: "Can I hit it with my thumb?" On a phone each is as large as a finger; the one that plays is the lit one, the others only have a quiet ground', () => {
  const sheet = css('strength');
  assert.match(sheet, /\.st-steps-3\[data-list="true"\] li \{[^}]*height: 48px/);
  assert.match(sheet, /li\[data-part\] \{[^}]*cursor: pointer/); assert.match(sheet, /li\[data-part\]:focus-visible/);
  assert.match(css('lift-rest'), /li\.st-avoid\[data-on="true"\] \{ color: color-mix\(in srgb, var\(--bad\)/, 'the mistake is never in the technique\'s own light');
});

// The page itself, with the flat figure: a made-up lifter in the first rest of the easy day
globalThis.fetch = madeUp(async () => ({ ok: false }));
mock.timers.enable({ apis: ['setInterval', 'setTimeout', 'Date'], now: 1_000_000 });
const { startWell, storage } = await import('../strength/page-dom.ts');
storage.set('domestique:strength:v2', JSON.stringify({ usual: { at: 0, weights: {} } }));
await import('../../src/strength/main.ts');
const $ = (id) => byId[id], live = () => $('live').dataset, advance = async (ms) => { for (let t = 0; t < ms; t += 250) { mock.timers.tick(250); await new Promise((ok) => setImmediate(ok)); } };
const lines = () => $('steps').children, lit = () => lines().findIndex((li) => li.dataset.on === 'true');
const tap = (n) => { const li = lines()[n]; for (const fn of $('steps').listeners.click) fn({ target: { closest: () => li } }); };
const left = () => { const [m, s] = $('clock').textContent.split(':').map(Number); return m * 60 + s; };

test('Q: "Does tapping cost me rest?" The tapped step lights up at once, with its words under it; the clock runs on as if nothing happened, and "ready" still starts the set', async () => {
  $('week').children.find((b) => /Easy day/.test(b.textContent)).click();
  startWell(mock);
  for (let set = 0; set < 3; set += 1) {
    for (let k = 0; k < 60 && live().screen !== 'set'; k += 1) { if (live().screen === 'ready' && !$('done').hidden) $('done').click(); if (live().screen === 'rest') $('skip').click(); await advance(1000); }
    await advance(20000); $('done').click(); await advance(1000); assert.equal(live().screen, 'rest');
  }
  for (let k = 0; k < 60 && lines().length !== 4; k += 1) await advance(1000);
  assert.equal(lines().length, 4, 'three steps and what to avoid'); assert.match(lines()[3].textContent, /^Avoid: /);
  assert.equal(live().parts, 'true', 'and no other button to see it');
  for (const n of [2, 0, 3, 1]) {
    const was = left(); tap(n); assert.equal(left(), was, 'the clock');
    await advance(2000);
    assert.deepEqual($('pair-over').children.map((c) => [c.attrs.lift, c.attrs.view]), n === AVOID_AT ? [['db-bench', 'pair']] : [], 'what to avoid, on a lift that has the film: right beside wrong in his place, and he is back with the next line');
    assert.equal(lit(), n); assert.ok(lines()[n].dataset.under, 'a little more under it'); assert.equal(lines().filter((li) => li.dataset.under).length, 1); assert.equal(was - left(), 2);
  }
  $('skip').click(); await advance(500);
  assert.notEqual(live().screen, 'rest', 'they are ready: nothing they asked to see is in the way');
});

test('Q: "Is that a burn on his shoulder?" The mistake is said by the line, the cross and the words, or by his own picture of it: no color lands on the body, and no drawing', async () => {
  const { wrongIn } = await import('../../src/strength/how-pics.ts'), { moveFor } = await import('../../src/strength/technique.ts');
  for (const ex of LIFTS) {
    const f = partFilm(ex, AVOID_AT, { room: 50, ask: FLAT }), pic = wrongIn(moveFor(ex)); let shown = 0; assert.equal(f.svg, undefined, `${ex}: no drawing to show`);
    for (let t = 0; t < f.sec; t += 0.1) { if (f.card(t) === 'mistake') shown += 0.1; assert.ok(f.solid(t), 'he stands there for a lift with no picture of it'); }
    assert.ok(shown > 4, ex); if (pic) assert.match(pic, /^<svg [^>]*><image href="[^"]*-mistake\.webp"[^>]*\/><\/svg>$/, ex);
  }
  const from = (f) => readFileSync(new URL(`../../src/${f}.ts`, import.meta.url), 'utf8');
  assert.doesNotMatch(from('lifter3d/live'), /sore/, 'the 3D lifter has no red spot'); assert.match(from('lifter3d/tour-marks'), /fills: \[\]/, 'nor a red patch over him');
  // the light itself: with the mistake on, nothing is filled and nothing glows where it lies over him
  const { drawWire, drawLanding, route } = await import('../../src/wire.ts'); const drawn = [];
  const pen = new Proxy({} as { globalCompositeOperation?: string }, { get: (o, k) => (k in o ? o[k] : k === 'createRadialGradient' ? () => { drawn.push('glow'); return { addColorStop() {} }; } : (...a) => { if (k === 'stroke') drawn.push(o.globalCompositeOperation); return a; }), set: (o, k, v) => { o[k] = v; return true; } });
  drawWire(pen, route([[0, 0], [100, 0]]), { color: [255, 0, 0], bare: Infinity }); assert.ok(!drawn.includes('lighter')); drawLanding(pen, [5, 5], { color: [255, 0, 0], bare: true }); assert.ok(!drawn.includes('glow'));
});
test('Q: "Where did his head go?" Seen from near, he is still whole under the lift\'s name; and where no wire says it (a phone), a cross in no color of its own marks the mistake', async () => {
  const { underWords } = await import('../../src/lifter3d/live.ts'), { drawCross } = await import('../../src/lifter3d/tour-marks.ts');
  const feet = [[0, 0, 0], [0.2, 0.5, 0]], crown = [0, 1.8, 0];
  assert.ok(underWords(feet, crown, [0, 0, 0.05, 0.3]).some((p) => p[1] >= 1.8), 'words over him: his head is in the picture'); assert.equal(underWords(feet, crown, [0, 0, 0.05, 0.05]), feet, 'nothing over him: as near as before');
  const inks = [], pen = new Proxy({}, { get: (o, k) => o[k] ?? (() => {}), set: (o, k, v) => { if (k === 'strokeStyle') inks.push(v); o[k] = v; return true; } });
  drawCross(pen, [50, 50], 10, 1); assert.equal(inks.length, 2);
  for (const ink of inks) { const [r, g, b] = [1, 3, 5].map((i) => parseInt(ink.slice(i, i + 2), 16)); assert.ok(r <= g && g <= b, `${ink} is not red`); }
});
test('Q: "I asked what to avoid, why is he doing it right?" On every lift the mistake is on within five seconds of the tap', () => {
  for (const ex of LIFTS) {
    const t3: ReturnType<typeof tourOf> & { wrongStep?: number } = tourOf(ex, {}); if (!t3 || t3.wrongStep < 0 || roundsOf(ex, {})) continue;
    const f = partFilm(ex, AVOID_AT, { room: 50, ask: { rounds: () => null, lesson: tourOf } }); let on = 0; while (on < f.sec && !(f.solid(on).look?.drift > 0.5)) on += 0.05;
    assert.ok(on < 5, `${ex}: ${on.toFixed(1)} s`); assert.ok(walk(f).jump < 0.09, `${ex} never jumps`);
  }
});
test('Q: "Is the bench flat for the row?" With "each side" on the line there is still room for the bench: "10 each side", then "bench flat"', () => {
  assert.match(css('lift-rest'), /:has\(\.st-bench-say\)[^{]*\.st-cell:first-child:has\(> \.st-per\) > \.st-u \{[^}]*clip-path/, '"reps" is left for a voice to read');
});
test('Q: "It was gone before I saw it." What to avoid stays up for a whole round of right beside wrong, drawn in 3D or flat', async () => {
  const { HOW } = await import('../../src/lifter3d/how/index.ts'); let n = 0;
  for (const ex of Object.keys(HOW).filter((id) => HOW[id].pair)) {
    const { sec } = JSON.parse(readFileSync(new URL(`../../src/lifter3d/how/${ex}-pair.json`, import.meta.url), 'utf8')); n += 1;
    for (const ask of [FLAT, SOLID]) { const f = partFilm(ex, AVOID_AT, { room: 60, ask }); let up = 0; while (up < f.sec && (f.rounds ? f.moment(up).step : f.part(up)) === AVOID_AT) up += 0.05; assert.ok(up >= sec + 1, `${ex}: up for ${up.toFixed(1)} s, a round takes ${sec}`); }
  }
  assert.ok(n >= 3);
});
