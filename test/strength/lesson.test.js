/** What a lift that is new to them teaches (src/strength/lesson/): which one cue, for how long, in what words. */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FELT, ON, TEACHES, GAP_DAYS, askedFor, daysWith, feltLesson, lessonFor, mainLesson } from '../../src/strength/lesson/index.js';
import { LESSONS } from '../../src/strength/lesson/lines.js';
import { lessonFilm, lessonFor as filmFor, wrongAt } from '../../src/strength/lesson/film.js';
import { REPS_AFTER_SEC } from '../../src/strength/film.js';
import { fromStart } from '../../src/strength/leadin.js';
import { MOVES, moveFor } from '../../src/strength/technique.js';
import { AREAS } from '../../src/strength/areas.js';
import { SOURCES as SHEET_SOURCES } from '../../src/strength/technique-sheets/index.js';
import { SOURCES as CUE_SOURCES } from '../../src/strength/teaching/index.js';

const DAY = 86400000;
const NOW = new Date(2030, 0, 11, 8).getTime();
const day = (ago, done = 3, ex = 'reverse-lunge') => ({ at: NOW - ago * DAY, lifts: [{ ex, done }] });
const sources = new Set([...Object.keys(SHEET_SOURCES), ...Object.keys(CUE_SOURCES)]);
const words = (s) => s.trim().split(/\s+/).length;

test('Q: "Have I done this before?" New until two workouts with a finished set; then nothing by itself', () => {
  const of = (...sessions) => lessonFor('reverse-lunge', sessions, NOW);
  assert.equal(TEACHES, 2);
  assert.deepEqual([of().first, of().lesson.right], [true, 'Step back long, front heel down']);
  assert.equal(of(day(7, 0)).first, true, 'a lift skipped, or stopped before a whole set, is still new');
  assert.deepEqual([of(day(7)).first, Boolean(of(day(7)).lesson)], [false, true], 'the second time: the cue, not the way in');
  assert.equal(of(day(7), day(7)).lesson !== null, true, 'two workouts on one day are one');
  assert.equal(of(day(7), day(4)).lesson, null);
  assert.equal(of(day(7, 1)).first, false, 'one whole set is having done it');
  assert.equal(of(day(40), day(GAP_DAYS + 1)).lesson !== null, true, 'away for four weeks: once more');
  assert.equal(askedFor('reverse-lunge', [day(7), day(4)], NOW).right, 'Step back long, front heel down', 'asked for, it always comes back');
  assert.equal(daysWith('reverse-lunge', [day(7), day(4), day(1, 3, 'row')]).length, 2);
  assert.equal(lessonFor('leg-extension', [], NOW), null, 'a lift nobody has read a lesson of teaches the way it did');
});

test('Q: "I felt it somewhere else." The next workout says what moves it there, never the same cue again', () => {
  const felt = (where, ...sessions) => lessonFor('db-hip-thrust', sessions.length ? sessions : [day(7, 3, 'db-hip-thrust')], NOW, { felt: { at: 1, where } }).lesson;
  assert.equal(felt('back-thigh').right, 'Bring your feet closer');
  assert.equal(felt('front-thigh').right, 'Move your feet farther out');
  assert.equal(felt('glutes').right, mainLesson('db-hip-thrust').right);
  assert.equal(felt('back-thigh', day(7, 3, 'db-hip-thrust'), day(4, 3, 'db-hip-thrust')).right, 'Bring your feet closer', 'and once more after the second');
  assert.equal(felt('back-thigh', ...[9, 7, 4].map((d) => day(d, 3, 'db-hip-thrust'))), null);
  assert.equal(feltLesson('db-hip-thrust', 'low-back'), null, 'a joint has no cue: it is the pain question');
});

for (const ex of Object.keys(LESSONS)) {
  const l = LESSONS[ex];
  test(`${ex}: few plain words, a source for each, nothing said to have been seen`, () => {
    const m = mainLesson(ex);
    assert.ok(MOVES[ex] ?? moveFor(ex));
    if (m.wrong) assert.ok(words(m.wrong) <= 6, m.wrong);
    assert.ok(words(m.right) <= 6, m.right);
    assert.ok(words(m.why) <= 10, m.why);
    const all = [m.wrong, m.right, m.why, ...l.felt.flatMap((f) => [f.name, f.next?.right, f.next?.why])].filter(Boolean).join(' ');
    assert.doesNotMatch(all, /tuck|good form|perfect|correct|proper|injur|danger|spine|scapula|lumbar|neutral|hinge/i);
    assert.ok(l.src.length && l.src.every((id) => sources.has(id)), `${l.src}`);
    for (const f of l.felt) {
      assert.equal([f.hit, f.next, f.joint].filter(Boolean).length, 1, f.id);
      if (f.joint) assert.ok(AREAS[f.joint]);
      if (f.next) { assert.ok(words(f.next.right) <= 7 && words(f.next.why) <= 10, f.next.right); assert.ok(f.next.src.length && f.next.src.every((id) => sources.has(id)), `${f.next.src}`); }
    }
    assert.equal(l.felt.filter((f) => f.hit).length, 1);
    assert.ok(l.felt.length <= 4, 'with "Not sure", five buttons at most');
  });

  if (FELT.includes(ex)) continue; // only its question is asked: no film of it plays

  test(`${ex}: the mistake, put right on the spot, then why; short, and nothing jumps`, () => {
    const film = lessonFilm(mainLesson(ex));
    const inSec = lessonFilm(mainLesson(ex), { lead: true }).sec - film.sec;
    assert.ok(film.sec < 20, `${film.sec} s`);
    assert.equal(inSec > 0, Boolean(fromStart(moveFor(ex))), 'the first time it gets into place first, where a way in is drawn');
    const tones = [];
    let was = null;
    let worst = [0, 0];
    for (let t = 0; t < film.sec + 6; t += 1 / 30) {
      const { tone } = film.line(t) ?? {};
      if (tone && tone !== tones.at(-1)) tones.push(tone);
      const j = film.joints(t);
      const now = [j.head, j.shoulder, j.hip, ...['near', 'far'].flatMap((s) => [j[s].elbow, j[s].wrist, j[s].knee, j[s].ankle])];
      if (was) now.forEach((p, i) => { const d = Math.hypot(p[0] - was[i][0], p[1] - was[i][1]); if (d > worst[0]) worst = [d, t]; });
      was = now;
    }
    assert.deepEqual(tones, l.shown === false ? ['right', 'why', 'right'] : ['wrong', 'right', 'why', 'right'], 'and the cue stays up to the set');
    assert.ok(worst[0] <= 9, `a joint moves ${worst[0].toFixed(1)} between two pictures at ${worst[1].toFixed(2)} s`);
  });
}

test('Five cues, word for word: the ones the readers read', () => {
  assert.deepEqual(ON.slice(0, 5).map((ex) => mainLesson(ex).right), ['Stop flat like a table', 'Step back long, front heel down', 'Hips back, stop before back rounds', 'Hips curl off the floor', 'Knee straight, then rise high']);
});

test('red is one small spot on the joint at risk, only in the mistake; a ring only ever means "like this"', () => {
  for (const ex of ON) {
    const film = lessonFilm(mainLesson(ex));
    for (let t = 0; t < film.sec + 4; t += 0.1) {
      const svg = film.svg(t);
      const tone = film.line(t)?.tone ?? null;
      const red = (svg.match(/var\(--bad/g) ?? []).length;
      if (tone === 'right' || tone === 'why') assert.equal(red, 0, `${ex} at ${t.toFixed(1)}`);
      if (tone === 'wrong') assert.ok(red <= (mainLesson(ex).risk ? 1 : 0), `${ex}: ${red} red marks`);
      if (tone === 'wrong') assert.doesNotMatch(svg.slice(svg.lastIndexOf('</g>')), /fill="none" stroke="var\(--(mark-)?cyan/, `${ex}: a ring in the mistake`);
    }
    if (!mainLesson(ex).wrong) continue;
    const mid = film.svg(film.says[1].t - 1.2);
    assert.match(mid, /<g opacity="0\.\d+">/, 'the wrong way is faint');
  }
});

test('sent away halfway: a mistake is put right first, and no more words', () => {
  for (const ex of ON) {
    const film = lessonFilm(mainLesson(ex), { lead: true });
    for (let cut = 0; cut < film.sec; cut += 0.9) {
      const short = film.without(cut);
      assert.ok(short.sec <= film.sec + 0.01);
      const a = film.joints(cut);
      const b = short.joints(cut);
      assert.ok(Math.hypot(a.hip[0] - b.hip[0], a.hip[1] - b.hip[1]) < 0.01, `${ex} at ${cut.toFixed(1)}`);
      assert.ok(short.says.every((s) => s.t <= cut));
    }
  }
});

test('the rest it has decides how much: with the way in, without it, or the page makes the rest long enough', () => {
  const l = mainLesson('reverse-lunge');
  const whole = filmFor(l, { first: true, room: 90 });
  const [short] = [filmFor(l, { first: true, room: whole.sec + REPS_AFTER_SEC - 1 })];
  assert.ok(whole.sec > short.sec);
  assert.equal(filmFor(l, { first: true, room: 15 }), null);
});

test('every mistake shown can be seen from the side it is drawn from', () => {
  for (const ex of Object.keys(LESSONS)) if (LESSONS[ex].shown !== false) assert.notEqual(wrongAt(moveFor(ex)), null, ex);
});

test('the readers were given a key for every lift that is on, before any of them read it', () => {
  const key = JSON.parse(readFileSync(new URL('./lesson/readers.json', import.meta.url)));
  for (const ex of ON) assert.ok(key.lifts[ex] ?? key.lifts[ex.replace('-bw', '')], ex);
});
