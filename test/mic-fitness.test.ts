/**
 * The microphone's fitness test (ADR 0133). One workout of talk, and only what a lifter would notice: is what he says heard, how soon, and does it ever go deaf
 * without saying so. Chrome is a copy with the timing measured in the real one; tools/mic/run.mts plays the same talk to Chrome itself.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { Listener } from '../src/talk-listen.ts';
import { play, timed } from '../tools/mic/chrome.mts';
import { WORKOUT, fared, fitness, lines, unfit, written } from '../tools/mic/talk.mts';
import { madeUp } from '../tools/types/made-up.mts';

/** Eight made-up workouts: one alone let a listener through that waits on a slow connection (the eighth is the one that catches it). */
const DAYS = [1, 2, 3, 4, 5, 6, 7, 8].map((seed) => timed(lines(madeUp(WORKOUT), seed)));
const bad = (chrome, more: (...a: any[]) => any = () => null) => DAYS.flatMap(({ said, end }, i) => {
  const events = play({ Listener, said, end, ...chrome, noise: chrome.noise?.(said, end) });
  return [...unfit(fitness(said, events)), more(events)].filter(Boolean).map((x) => `workout ${i + 1}: ${x}`);
});

const starts = (events) => events.filter((e) => e.k === 'start').length;
const often = (most) => (events) => starts(events) > most && `it started again ${starts(events)} times`;

test('whole workouts on good connections: heard, at once, never deaf', () => {
  assert.deepEqual(bad({}, often(130)), []); // about 90 today, 54 of them by Chrome itself
});

// The workout of Dec 30. The listener of that night fails every one of these: words 9 s late, and deaf for a minute and more while the page said it was listening.
test('whole workouts with one connection in three slow: still heard, still soon, never deaf in silence', () => {
  assert.deepEqual(bad({ slow: (session) => session % 3 === 1 }), []);
});

// Real Chrome, Dec 31, once in 510 sessions: it says somebody speaks and writes nothing. The listener before this waited 25 s for it, five lines long.
test('whole workouts with a connection now and then that hears him and never writes a word', () => {
  assert.deepEqual(bad({ mute: (session) => session % 25 === 4 }), []);
});

// Breath, grunts, iron and music sound like speech to Chrome, and there no word is the right answer: it may not go looking for a better connection all the time.
test('whole workouts with noise in every pause: heard all the same, and it doesn\'t start over and over', () => {
  const pauses = (said, end) => [...said, { from: end }].map((l, i) => [said[i - 1]?.to ?? 0, l.from]).filter(([a, b]) => b - a > 1).map(([a, b]) => [a + 0.3, b - 0.1]);
  const crowd = (events) => { const t = events.filter((e) => e.k === 'start').map((e) => e.t), most = Math.max(...t.map((a) => t.filter((b) => b >= a && b < a + 60).length)); return most > 8 && `${most} times in one minute`; };
  assert.deepEqual(bad({ noise: pauses }, (e) => often(150)(e) || crowd(e)), []); // a quiet workout has about 100
  for (const { said, end } of DAYS) { // an old connection that has listened to noise loses the first words after it, one in three of them
    const f = fitness(said, play({ Listener, said, end, noise: madeUp(pauses(said, end)), stale: (session) => session % 3 === 1 }));
    assert.ok(f.heard >= 0.99, `${f.heard} of his lines: the next remark needs a connection of its own`);
  }
  const n = starts(play({ Listener, said: [], end: 600, noise: [[1, 600]] }));
  assert.ok(n > 10 && n < 40, `ten minutes of nothing but music: ${n} starts`);
});

test('after minutes of noise he says something just as the connection is changed: at most a word of it is lost', () => {
  for (let s = 0; s < 30; s += 0.1) {
    const said = [{ text: 'the garage fan is a little too loud today', from: 200 + s, to: 203 + s }], [line] = fared(said, written(madeUp(play({ Listener, said, end: 260, noise: [[1, 260]] })), 'heard'));
    assert.ok(line.right >= 8 / 9, `${said[0].from} s: ${line.right}`);
  }
});
