/** Can a rider find it from the front door: tools/loop/doors.mjs, and the lens that asks (ADR 0017). */
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { doors, GOALS, FRONT } from '../tools/loop/doors.mjs';
import { loadLenses, route } from '../tools/loop/reviewers.mjs';

const goal = [{ want: 'sign in', page: 'devices.html', words: ['sign in'] }];
const ok = (src) => doors({ 'x.js': src }, goal)[0].ok;

test('a door that never says the word is a miss, and so is no door', () => {
  assert.equal(ok("a.href = 'devices.html'; a.textContent = 'Only on this device. Keep a copy on all of yours';"), false, 'the line Eric could not find (Dec 22)');
  assert.equal(ok("a.href = 'devices.html'; a.textContent = 'Sign in';"), true);
  assert.equal(ok('<a href="devices.html">Sign in</a>'), true);
  assert.match(doors({ 'x.js': "'Sign in'" }, goal)[0].why, /no door/);
});

test('a word in a comment or an id is not one a rider reads', () => {
  assert.equal(ok("/* once they sign in */ a.href = 'devices.html'; // sign in"), false);
  assert.equal(ok("a.href = 'devices.html'; a.id = 'sign-in';"), false);
});

test('every goal and front-door file is a real one', () => {
  for (const p of [...FRONT, ...GOALS.map((g) => g.page)]) assert.ok(existsSync(new URL(`../${p}`, import.meta.url)), p);
});

test('the lens fires when a screen gains an item, and a new page gets a fresh reader', () => {
  const lens = (files, added = [], created = []) => route(files, added, loadLenses(), created).find((r) => r.id === 'information-architecture');
  assert.ok(lens(['src/lab-state.js']), 'a new experiment');
  assert.ok(lens(['src/strength/render.js'], ['+ `<button type="button">Skip</button>`']), 'a new button anywhere');
  assert.equal(lens(['lab.css', 'src/coach.js'], ['color: red']), undefined, 'a colour or a logic change');
  assert.deepEqual(lens(['ride.html']), undefined, 'a script tag in a page');
  assert.deepEqual(lens(['fuel.html'], [], ['fuel.html']).independent, ['fuel.html']);
});
