/** The limits on what the coach teaches: few words, a still for each cue, a source for each line. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { SOURCES } from '../../tools/strength/teaching-sources.ts';
import { LIFTS, FAMILIES, ROLES, teachingFor, pictureAt } from '../../src/strength/teaching/index.ts';
import { EVERY } from '../../src/strength/teaching/every.ts';
import { MOVES, moveFor } from '../../src/strength/technique.ts';
import { cardsOf, scene } from '../../src/strength/card.ts';

const words = (s) => s.trim().split(/\s+/).length;
const sentences = (s) => s.split(/(?<=[.!?])\s+/).filter(Boolean).length;
const own = (lift) => [...Object.values(lift.cues), ...(lift.also?.say ? [lift.also] : [])];
type Line = { say: string, src?: string[] };
const everyLine: [string, Line][] = [
  ...Object.entries(EVERY.gear).map(([k, l]): [string, Line] => [k, l]),
  ...[...EVERY.lines, ...Object.values(EVERY.breath)].map((l): [string, Line] => ['every lift', l]),
  ...Object.entries<{ cues: Record<string, Line>, also?: Line }>(FAMILIES).flatMap(([k, f]) => [...Object.values(f.cues), ...(f.also ? [f.also] : [])].map((c): [string, Line] => [k, c])),
  ...Object.entries(LIFTS).flatMap(([k, l]) => own(l).map((c): [string, Line] => [k, c])),
];

test('every drawn lift is taught, and nothing else is', () => {
  assert.deepEqual(Object.keys(LIFTS).sort(), Object.keys(MOVES).sort());
});

test('a line is three to five words a voice can say', () => {
  for (const [who, { say }] of everyLine) {
    assert.ok(words(say) >= 3 && words(say) <= 5, `${who}: "${say}" is ${words(say)} words`);
    assert.ok(say.length <= 32, `${who}: "${say}" won't fit under a still`);
    assert.match(say, /^[A-Z][A-Za-z', -]+$/, `${who}: "${say}" has something a voice stumbles on`);
  }
});

test('a line names a source we list, or says it is common practice', () => {
  const ok = (who, src) => {
    assert.ok(src?.length, `${who} names no source`);
    for (const s of src) assert.ok(s === 'common' || SOURCES[s], `${who}: no source ${s}`);
  };
  for (const [who, l] of everyLine) ok(`${who}: ${l.say}`, l.src);
  for (const [id, l] of Object.entries(LIFTS)) ok(`${id}: more`, l.moreSrc);
  ok('every lift: more', EVERY.more.src);
});

test('a source has a name, a link and what it says, and some line uses it', () => {
  const used = new Set([...everyLine.flatMap(([, l]) => l.src), ...Object.values(LIFTS).flatMap((l) => l.moreSrc)]);
  for (const [id, s] of Object.entries(SOURCES)) {
    assert.ok(s.who.length > 10 && s.says.length > 40, id);
    assert.match(s.url, /^https:\/\//, id);
    assert.ok(used.has(id), `${id} is never used`);
  }
});

for (const id of Object.keys(LIFTS)) {
  test(`${id}: two to four stills, at most three cues, one still each`, () => {
    const t = teachingFor(id);
    const move = moveFor(id);
    assert.ok(t.cues.length >= 2 && t.cues.length <= 3, `${t.cues.length} cues`);
    assert.ok(t.stills.length >= 2 && t.stills.length <= 4, `${t.stills.length} stills`);
    assert.equal(new Set(t.stills.map((s) => s.at)).size, t.stills.length, 'two stills of one moment');
    for (const end of ['start', 'far']) assert.ok(t.stills.some((s) => s.at === end), `no still of the ${end}: how far to go can't be seen`);
    for (const s of t.stills) {
      if (typeof s.at === 'number') assert.ok(s.at > 0 && s.at < 1, `${s.at} is an end of the rep`);
      else assert.ok(cardsOf(move).includes(pictureAt(move, s.at)), `the figure has no picture ${s.at}`);
      assert.ok(scene(move, s.picture, { mode: 'demo' }).length > 5);
    }
  });

  test(`${id}: the cue that comes first, the hold and the longer words`, () => {
    const lift = LIFTS[id];
    const t = teachingFor(id);
    assert.ok(FAMILIES[lift.family], lift.family);
    for (const role of Object.keys(lift.cues)) assert.ok(ROLES.includes(role), role);
    assert.ok(t.first, 'no first cue');
    if (t.cues.some((c) => c.safety)) assert.ok(t.first.safety, 'a safety cue comes first');
    assert.ok(words(lift.grip) <= 12, `grip is ${words(lift.grip)} words`);
    if (moveFor(id).bail) assert.ok(lift.down, 'a lift with a way to get stuck says how the weight gets down');
    if (lift.down) assert.ok(words(lift.down) <= 12, `down is ${words(lift.down)} words`);
    assert.ok(sentences(lift.more) <= 2 && words(lift.more) <= 40, `more: ${sentences(lift.more)} sentences, ${words(lift.more)} words`);
    for (const s of t.stills) assert.ok(!lift.grip.toLowerCase().includes(s.say.toLowerCase()), `the grip already says "${s.say}"`);
    for (const c of t.cues) assert.ok(!lift.more.toLowerCase().includes(c.say.toLowerCase()), `more repeats "${c.say}"`);
  });
}

test('three short steps a lift, the breath one of them, in the order of the rep; no safety cue gives way to it', () => {
  for (const id of Object.keys(LIFTS)) {
    const t = teachingFor(id);
    assert.equal(t.taught.length, 3, id);
    assert.equal(t.taught.filter((s) => /breathe/i.test(s.say)).length, 1, `${id}: the breath, once`);
    assert.ok(t.taught.some((s) => s.role === t.first.role), `${id}: its most important cue stays`);
    for (const c of t.cues.filter((x) => x.safety)) assert.ok(t.taught.some((s) => s.role === c.role), `${id}: "${c.say}" stays`);
    const hard = moveFor(id).starts === 'bottom' ? 'out' : 'back';
    assert.equal(t.breath.hold.way, hard, `${id}: out on the hard half`);
  }
  const say = (id) => teachingFor(id).breath.say.split(' ').at(-1);
  assert.deepEqual(['db-bench', 'row', 'curl', 'lateral-raise', 'bodyweight-squat', 'rdl', 'reverse-lunge', 'ez-hip-thrust'].map(say), ['push', 'pull', 'curl', 'lift', 'stand', 'stand', 'stand', 'push']);
  assert.deepEqual(teachingFor('db-bench').taught.map((s) => s.say), ['Shoulders back and down', 'Breathe out as you push', 'Finish over your shoulders']);
});

test('a line sits in the highest layer where it is true', () => {
  const inFamily = (f) => Object.values(LIFTS).filter((l) => l.family === f);
  for (const [key, fam] of Object.entries(FAMILIES)) {
    const members = inFamily(key);
    assert.ok(members.length, `${key} has no lifts`);
    const count: Loose = {};
    for (const l of members) for (const c of own(l)) count[c.say] = (count[c.say] ?? 0) + 1;
    for (const [say, n] of Object.entries(count)) {
      assert.ok(n < 2 || n * 2 <= members.length, `"${say}" is on ${n} of ${members.length} ${key} lifts: move it to the family`);
      assert.ok(!Object.values(fam.cues).some((c) => c.say === say), `"${say}" repeats the ${key} family's`);
    }
  }
  const top = new Set([...EVERY.lines, ...Object.values(EVERY.breath)].map((l) => l.say));
  for (const [who, l] of everyLine) if (who !== 'every lift') assert.ok(!top.has(l.say), `${who} repeats "${l.say}"`);
});

test('the band lifts ask for a look at the band; the others do not', () => {
  assert.deepEqual(teachingFor('band-row').gear, ['Check the band for cuts']);
  assert.deepEqual(teachingFor('row').gear, []);
});

test('a moment of the rep is a picture to draw and a place to pause', () => {
  const at = (id) => teachingFor(id).stills.map((s) => [s.at, s.picture, s.hold]);
  // starts at the top: the far end is the bottom, the way back is up
  assert.deepEqual(at('bodyweight-squat'), [
    ['start', 'start', { t: 0, way: 'out' }], [0.5, 0.5, { t: 0.5, way: 'out' }],
    ['far', 'bottom', { t: 1, way: 'out' }], ['back', 'up', { t: 0.45, way: 'back' }]]);
  // starts at the bottom: the far end is the top, the way back is down; a set-up still comes first and is no pause
  assert.deepEqual(at('row'), [
    ['setup', 'setup', null], ['start', 'start', { t: 0, way: 'out' }],
    ['far', 'top', { t: 1, way: 'out' }], ['back', 'down', { t: 0.45, way: 'back' }]]);
});

test('a lift nobody has taught gives null, not half an answer', () => {
  assert.equal(teachingFor('no-such-lift'), null);
});
