/**
 * The copy test (ADR 0087): someone who was told nothing sees only the pictures and says how he would lift. The readers'
 * answers are kept in copy/readings.json; what they must take from it is copy/keys.js. The reading itself is run by hand
 * (tools/strength/copy.mjs), so here: the rule reads answers right, and the readings we lean on are whole and still true.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { CANT, KEYS, READINGS, lookOf, offScreen, open, pictures, verdicts } from './copy/copy.js';
import { SHEETS } from '../../src/strength/technique-sheets/index.js';

const answers = (id, change = {}, how = {}, unclear = []) => ({
  picks: { ...Object.fromEntries(KEYS[id].points.map((p) => [p.id, p.right])), ...change },
  how: { ...Object.fromEntries(KEYS[id].points.map((p) => [p.id, 'saw'])), ...how }, unclear });
const of = (readers, point = 'depth') => verdicts('db-bench', readers).find((v) => v.id === point).verdict;
const good = answers('db-bench');

test('a point is taught when he saw it; a right guess, or a doubt he names himself, is not', () => {
  assert.equal(of([good]), 'taught');
  assert.equal(of([answers('db-bench', {}, { depth: 'guessed' })]), 'hidden');
  assert.equal(of([answers('db-bench', {}, {}, ['depth'])]), 'hidden');
  assert.equal(of([answers('db-bench', { depth: CANT })]), 'hidden');
  assert.equal(of([good, good, answers('db-bench', {}, { depth: 'guessed' })]), 'taught', 'one doubt of three');
  assert.equal(of([good, good, answers('db-bench', { depth: KEYS['db-bench'].points[1].harm[0] })]), 'wrong', 'one who would hurt himself is one too many');
});

test('the view from the feet is caught: right answers, and nobody could see how deep the elbows go; the side view shows it', () => {
  const seen = (view) => verdicts('db-bench', READINGS.find((r) => r.lift === 'db-bench' && String(r.views) === view).readers);
  const depth = (view) => seen(view).find((v) => v.id === 'depth');
  assert.deepEqual([depth('feet').verdict, depth('feet').right, depth('feet').saw], ['hidden', 3, 0]);
  assert.deepEqual([depth('side').verdict, depth('side').saw], ['taught', 3]);
  assert.equal(seen('side').find((v) => v.id === 'elbows').verdict, 'hidden', 'and the side view alone hides how far out they are');
});

test('one unsure reader asks for two more; a changed drawing is read again', () => {
  const look = lookOf('curl'), now = { lift: 'curl', views: KEYS.curl.views, look };
  assert.deepEqual(open('curl', [{ ...now, readers: [answers('curl')] }]), []);
  const shy = answers('curl', {}, { back: 'guessed' });
  assert.deepEqual(open('curl', [{ ...now, readers: [shy] }]).map((w) => w.need), ['more']);
  assert.deepEqual(open('curl', [{ ...now, readers: [shy, shy, shy] }]).map((w) => w.need), ['draw']);
  assert.deepEqual(open('curl', [{ ...now, look: 'older', readers: [answers('curl')] }]).map((w) => w.need), ['read']);
});

test('the pictures carry no words, and the questions rest on the sheet', () => {
  for (const [id, k] of Object.entries(KEYS)) {
    for (const v of k.views) assert.ok(pictures(id, v).length && pictures(id, v).flat().every((p) => p.k !== 'text'), `${id} ${v}`);
    for (const p of k.points) {
      assert.ok(SHEETS[id].checks.some((c) => c.measure === p.sheet) || SHEETS[id].hold?.[p.sheet] || (p.sheet === 'bench' && SHEETS[id].bench) || (p.sheet.startsWith('says ') && Object.values(SHEETS[id].phases).join(' ').includes(p.sheet.slice(5))), `${id}: ${p.id} asks about ${p.sheet}, which its sheet doesn't check`);
      assert.ok(p.wrong.length + p.harm.length >= 1 && new Set([p.right, ...p.wrong, ...p.harm]).size === 1 + p.wrong.length + p.harm.length, `${id}: ${p.id}`);
    }
  }
});

test('every reading is whole: who read it said how he would lift, and answered every question he was asked', () => {
  for (const r of READINGS) for (const x of r.readers) {
    assert.ok(x.says.split(' ').length > 40 && x.hard, r.lift);
    for (const p of KEYS[r.lift].points) assert.ok([p.right, ...p.wrong, ...p.harm, CANT].includes(x.picks[p.id]) && ['saw', 'guessed'].includes(x.how[p.id]), `${r.lift}: ${p.id}`);
  }
});

// Not a red light yet: the drawings are being changed on this very list, and a reading costs money. It says what is open.
const todo = Object.keys(KEYS).flatMap((id) => open(id).map((w) => w.why));
test('every lift with a key can be copied from its pictures', { todo: todo.length ? todo.join('; ') : false }, () => assert.deepEqual(todo, []));

test('the reader is shown the moving figure the app shows: a press the app turns toward the feet is read turned', () => {
  assert.deepEqual(offScreen(), []);
});
