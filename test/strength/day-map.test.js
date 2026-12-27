/** The start screen's day at a glance (src/strength/day-map.js): what today works, every lift, and the next seven days. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { areasOf, benchIcon, dayBodyHtml, liftRowsOf, sevenDays, shadesOf } from '../../src/strength/day-map.js';
import { DAYS, EASY, SPLITS, weeklySets } from '../../src/strength/program.js';
import { EXERCISES } from '../../src/strength/library.js';
import { pickLine } from '../../src/strength/buddy-ui.js';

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

test('Q: "Where on me?" Every muscle of an area on the list is lit, deeper with more sets, and what has no name on the list stays dark', () => {
  for (const day of Object.values(DAYS)) {
    const html = dayBodyHtml(day);
    const lit = new Set([...html.matchAll(/data-m="([\w-]+)"/g)].map((m) => m[1]));
    const named = new Set(liftRowsOf(day).map((r) => r.area));
    const area = (m) => ({ chest: 'chest', back: 'back', core: 'core', biceps: 'arms', triceps: 'arms', shoulders: 'shoulders', 'rear-delts': 'shoulders' }[m] ?? 'legs');
    assert.deepEqual([...lit].sort(), Object.keys(weeklySets([day])).filter((m) => named.has(area(m))).sort(), day.name);
    assert.deepEqual([...new Set([...lit].map(area))].sort(), [...named].sort(), `${day.name}: every name on the list has its light`);
  }
  const deep = shadesOf(easy);
  assert.equal(deep.chest, 1);
  assert.ok(deep.chest > deep.quads && deep.quads > deep.back && deep.back > deep['rear-delts'], 'one step deeper each');
});

test('Q: "Is he sunburned?" No color on his skin, only light: the muscle is his own picture, brighter, and his face stays lit', () => {
  const css = readFileSync(new URL('../../strength-start.css', import.meta.url), 'utf8'), rule = (of) => new RegExp(`\\.st-day-fig ${of} \\{([^}]*)\\}`).exec(css)[1];
  assert.match(rule('i'), /background: var\(--lit\)/); assert.doesNotMatch(rule('i'), /#[0-9a-f]{3,6}|rgb|background-color|--work/);
  assert.ok(+/brightness\(([\d.]+)\)/.exec(rule('img'))[1] < 0.75 && +/brightness\(([\d.]+)\)/.exec(rule('i'))[1] >= 1, 'what works is the brighter one');
  for (const side of dayBodyHtml(easy).split('</span>').slice(0, 2)) {
    const own = /img src="([^"]+)"/.exec(side)[1], lit = [...side.matchAll(/--lit:url\(([^)]+)\)/g)].map((m) => m[1]);
    assert.ok(lit.length > 1 && lit.every((u) => u === own), 'the light shows the very picture under it'); assert.match(side, /class="st-day-head"/);
  }
});

test('a mask lies on the picture dot for dot', () => {
  const wide = (f) => { const b = readFileSync(new URL(`../../src/strength/day-body/${f}.webp`, import.meta.url)); assert.equal(b.toString('latin1', 12, 16), 'VP8X', f); return [1 + b.readUIntLE(24, 3), 1 + b.readUIntLE(27, 3)]; };
  const files = readdirSync(new URL('../../src/strength/day-body/', import.meta.url)).filter((f) => f.endsWith('.webp')).map((f) => f.slice(0, -5)); assert.equal(files.length, 14);
  for (const f of files) assert.deepEqual(wide(f), [536, 1155], f); assert.match(dayBodyHtml(easy), /width="536" height="1155"/);
});

test('the body has a picture for every muscle in the library, and each is there', () => {
  const all = { items: Object.values(EXERCISES).map((e) => ({ ex: e.id, sets: 1 })) };
  const files = [...new Set([...dayBodyHtml(all).matchAll(/file:\/\/[^")]+\.webp/g)].map((m) => m[0]))].map((u) => new URL(u));
  assert.equal(files.length, 14);
  for (const f of files) assert.ok(existsSync(f), f.pathname);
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

test('Q: "What is next?" Today first, then the six days after it', () => {
  const week = sevenDays(state(), EASY);
  assert.deepEqual(week.map((d) => d.day), ['Today', 'Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri']);
  assert.deepEqual(week.map((d) => d.id), [EASY, null, 'u4a', 'l4a', null, 'u4b', 'l4b']);
  const monday = sevenDays(state({ now: new Date(2026, 11, 28, 9).getTime() }), 'u4a');
  assert.equal(monday[0].id, 'u4a');
});

test('a split without fixed days goes on in turn after the one on the screen', () => {
  const week = sevenDays(state({ days: 3 }), 'f3b');
  assert.deepEqual(week.filter((d) => d.id).map((d) => d.id), ['f3b', 'f3c', 'f3a', 'f3b']);
  for (const days of Object.keys(SPLITS)) assert.equal(sevenDays(state({ days: Number(days) })).length, 7);
  assert.equal(sevenDays(state({ days: 3 }), 'only-in-a-newer-version')[0].name, 'Done', 'a workout from a device with a newer version doesn’t stop the page');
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
