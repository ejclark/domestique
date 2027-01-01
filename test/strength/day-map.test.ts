/** The start screen's day at a glance (src/strength/day-map.ts): what today works, every lift, and the next seven days. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';
import { areasOf, benchIcon, dayBodyHtml, liftRowsOf } from '../../src/strength/day-map.ts';
import { DAYS, EASY, SPLITS } from '../../src/strength/program.ts';
import { programView } from '../../src/strength/render.ts';
import { DEFAULT_KIT } from '../../src/strength/library.ts';
import { pickLine } from '../../src/strength/buddy-ui.ts';

const easy = DAYS[EASY];
const SATURDAY = new Date(2026, 11, 26, 9).getTime();
const state = (over = {}) => ({ days: 4, sessions: [], planAt: new Date(2026, 11, 28).getTime(), now: SATURDAY, ...over });

test('Q: "What gets worked today?" The areas in sets, most first, and they add up to the day', () => {
  assert.deepEqual(areasOf(easy).map((a) => [a.name, a.sets]), [['Chest', 6], ['Legs', 3], ['Back', 2], ['Arms', 2]]);
  const squat = { items: [{ ex: 'bodyweight-squat', sets: 3 }] };
  assert.deepEqual(areasOf(squat).map((a) => [a.name, a.sets]), [['Legs', 3]], 'three sets of squats are three sets of legs, not six');
  assert.equal(areasOf(easy)[0].of, 1);
  for (const day of Object.values(DAYS)) assert.equal(areasOf(day).reduce((t, a) => t + a.sets, 0), day.items.reduce((t, it) => t + it.sets, 0), `${day.name}: no set twice`);
});

test('Q: "Why is he two colors?" The start screen shows one man in one skin: two plain pictures, nothing laid over him', () => {
  for (const day of Object.values(DAYS)) {
    const html = dayBodyHtml(day), files = [...html.matchAll(/file:\/\/[^")]+\.webp/g)].map((m) => new URL(m[0]));
    assert.equal(files.length, 2, day.name); for (const f of files) assert.ok(existsSync(f), f.pathname);
    assert.doesNotMatch(html, /<i[ >]|style=|mask|data-m/, `${day.name}: nothing colors or lights a muscle`);
    for (const a of areasOf(day)) assert.ok(html.includes(a.name.toLowerCase()), `${day.name}: ${a.name} is said in words`);
  }
  const css = readFileSync(new URL('../../strength-start.css', import.meta.url), 'utf8'); assert.doesNotMatch(css, /\.st-day-fig[^{]*\{[^}]*(filter|brightness|opacity|mask|blend)/);
});

test('Q: "What do I do, and what do I get out?" Every lift on its own row: short name, muscle, sets, weight, and the bench as it stands', () => {
  const rows = liftRowsOf(easy);
  assert.equal(rows.length, easy.items.length);
  assert.deepEqual(rows[1], { id: 'db-bench', name: 'Bench press', area: 'chest', sets: '3 × 8-12', weight: { n: '20', unit: 'lb', of: 'each hand' }, bench: 0 });
  assert.deepEqual(rows[0].weight, { n: '', unit: '', of: 'no weight' }, 'said, not left blank');
  assert.deepEqual([rows[2].sets, rows[2].weight.of], ['2 × 8-12 each side', ''], 'one side at a time is said once');
  assert.deepEqual(rows.map((r) => r.bench), [null, 0, 0, 30, null], 'the bench goes up once, for the incline');
  assert.match(benchIcon(0), /bench flat/);
  assert.match(benchIcon(30), /bench up to 30 degrees/);
  for (const day of Object.values(DAYS)) for (const r of liftRowsOf(day)) assert.ok(r.weight.n || r.weight.of, `${day.name}, ${r.name}: a weight or a word for none`);
});

test('Q: "What is next?" Today first, then the six days after it, for every split', () => {
  const seven = (o?) => programView({ phase: 'build', short: false, superset: true, kit: DEFAULT_KIT, lifts: {}, startAt: SATURDAY, ...state(o) }).seven;
  assert.deepEqual(seven().map((d) => d.day), ['Today', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  assert.deepEqual(seven().map((d) => d.id), [EASY, null, 'u4a', 'l4a', null, 'u4b', 'l4b']);
  assert.equal(seven({ now: new Date(2026, 11, 28, 9).getTime() })[0].id, 'u4a');
  const did = (dayId) => [{ dayId, name: dayId, at: SATURDAY, lifts: [] }];
  assert.deepEqual(seven({ days: 3 }).filter((d) => d.id).map((d) => d.id), ['f3a', 'f3b', 'f3c', 'f3a'], 'a split without days of its own goes on in turn after today\'s');
  assert.deepEqual(seven({ days: 3, sessions: did('f3a') }).filter((d) => d.id).map((d) => [d.id, d.state]), [['f3a', 'done'], ['f3b', 'plan'], ['f3c', 'plan'], ['f3a', 'plan']]);
  for (const days of Object.keys(SPLITS)) assert.equal(seven({ days: Number(days) }).length, 7);
});

test('Q: "Gym buddy on? It is always on." Nothing on the glance while it works, a line that says what to do when it does not', () => {
  const css = readFileSync(new URL('../../strength-start.css', import.meta.url), 'utf8');
  assert.match(css, /#buddy-row:not\(\[data-tone="on"\]\)/);
  assert.equal(pickLine({ on: true, key: 'k', ears: true }).tone, 'on');
  for (const s of [{ on: true, key: '', ears: true }, { on: false, key: 'k', ears: true }, { on: true, key: 'k', ears: false }]) {
    const l = pickLine(s);
    assert.notEqual(l.tone, 'on');
    assert.ok(l.sub.length > 10 && l.sub.length < 80, l.sub);
  }
});
