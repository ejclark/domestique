/** The kit's clock (src/kit/time, ADR 0148): one format and one writer, a clock that goes on right after a sleeping phone, and no minutes and seconds written any other way. */
import test from 'node:test';
import assert from 'node:assert/strict';
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { gone, left, length, lengthSaid, ran, rideLength, secondsLeft } from '../../src/kit/time/clock.js';

test('one format: seconds always in two figures, hours only from an hour on, never below nought', () => {
  assert.deepEqual([0, 42000, 60000, 725000, 3599000, 3600000, 5370000].map(gone), ['0:00', '0:42', '1:00', '12:05', '59:59', '1:00:00', '1:29:30']);
  assert.deepEqual([gone(-4000), left(-4000), rideLength(-4000), secondsLeft(-4000)], ['0:00', '0:00', '0:00', 0]);
  assert.equal(rideLength(5400000), '90:00');
});

test('a second gone counts once it is over; time left goes by the nearest second, as the ticks do, so a look a little early or late neither skips one nor holds one', () => {
  assert.deepEqual([999, 1000, 1999].map(gone), ['0:00', '0:01', '0:01']);
  const looks = [3004, 1998, 1003].map((ms) => [left(ms), secondsLeft(ms)]);
  assert.deepEqual(looks, [['0:03', 3], ['0:02', 2], ['0:01', 1]]);
});

test('a length is never read as a clock that runs, and is said the same way', () => {
  assert.deepEqual([30000, 59700, 60000, 90000, 119000, 120000, 150000, 180000].map(length), ['30 s', '1 min', '1 min', '90 s', '119 s', '2 min', '2:30', '3 min']);
  assert.deepEqual([0, 1000, 30000, 60000, 90000, 120000, 180000].map(lengthSaid), ['0 seconds', '1 second', '30 seconds', '1 minute', '90 seconds', '2 minutes', '3 minutes']);
});

test('the phone\'s own clock: late looks lose nothing, a sleep gives five seconds, a clock that went back takes nothing away', () => {
  assert.deepEqual([ran(1000, null), ran(1000, undefined), ran(2400, 1000), ran(6000, 1000), ran(600000, 1000), ran(1000, 90000)], [0, 0, 1400, 5000, 5000, 0]);
});

/** Times that aren't this part: in which file, a piece of the line, and why. */
const OTHERS = [
  ['src/format.js', 'min % 60', 'hours and minutes of a night or a month, no seconds'], ['src/format.js', 'minute: ', 'a time of day'], ['src/part-gauges.js', 'min % 60', 'hours of sleep short of a goal'], ['src/summary.js', '(sec % 3600) / 60', 'a total told in a sentence, rounded: "1 h 20 min"'],
  ['src/today/day.js', 'Math.round(m) % 60', 'a time of day'], ['src/dinner/words.js', 'm % 60', 'how long a dish takes, in minutes'],
  ['src/says.js', 'sec % 60', 'how often: "every 90 seconds"'], ['src/quiz-words.js', 'ms % 60000', 'answers to pick from, with half minutes'],
  ['src/zone-bars.js', 'ms < 60000', 'a total so far, rounded'], ['src/app.js', 's kept', 'how many seconds a pause gave back'],
  ['src/strength/words.js', 'restWords', 'a rest said to the second: "150 seconds"'], ['src/strength/gentle.js', '(at / 1000) % 3600', 'a clock for a picture, nobody reads it'],
];
/** Lifting's own two: the second commit of this move takes them out. */
const LATER = ['src/strength/words.js', 'src/strength/gentle.js'];
const BY_HAND = [
  /%\s*(60|3600|60000|3600000|6e4|60_000)\b/, /-\s*[\w.]+\s*\*\s*60\b/, // the seconds or minutes left over
  /\/ ?(1000|1e3)\)\}? ?(s|sec|seconds?)\b/, // whole seconds put into words
  /toISOString\(\)\s*\.(slice|substring|substr)\(1[1-9]/, /minute: ?['"][^}]*second: ?['"]/, /DurationFormat/, // a date dressed as a clock
  /Math\.min\([^;\n]*?-[^;\n]*?,\s*(5000|5_000|5e3)\)/, /Math\.min\((5000|5_000|5e3|5),[^;\n]*-/, // a sleeping phone, capped by hand
];
const bare = (t) => t.replace(/\/\*[^]*?\*\/|(?<=^|\s)\/\/.*$/gm, '');
const byHand = (f, t) => bare(t).split('\n').filter((l) => BY_HAND.some((re) => re.test(l)) && !OTHERS.some(([file, piece]) => file === f && l.includes(piece)) && !LATER.some((x) => f.startsWith(x)));
const SRC = new URL('../../', import.meta.url);
const scripts = execFileSync('git', ['ls-files', '--cached', '--others', '--exclude-standard', 'src'], { cwd: SRC, encoding: 'utf8' }).split('\n').filter((f) => /\.m?js$/.test(f) && !/\/vendor\/|^src\/(lifter3d|kit\/time)\//.test(f)).map((f) => [f, readFileSync(new URL(f, SRC), 'utf8')]);
const HOW = `A clock or a length of time comes from the kit, src/kit/time/clock.js: left() for time to go, gone() for time that has passed, length() for how long something lasts, lengthSaid() for a voice, ran() for a clock that is fed once a second.
None of them fits? Name the line in OTHERS in test/kit/time.test.js, with why, in a few words.`;

test('no script writes minutes and seconds by hand: the library does', () => {
  assert.deepEqual(scripts.flatMap(([f, t]) => byHand(f, t).map((l) => `${f}: ${l.trim().slice(0, 140)}`)), [], HOW);
  for (const [f, piece, why] of OTHERS) assert.ok(scripts.find(([n]) => n === f)?.[1].includes(piece), `${f} no longer has "${piece}" (${why}): take it out of OTHERS`);
});

test('a way round it is refused, and what only looks like one is let through', () => {
  const ways = [
    "const c = (s) => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;", "const c = (s) => Math.floor(s / 60) + ':' + (s % 60 < 10 ? '0' : '') + s % 60;", 'const s = Math.floor(ms / 1000)%60;',
    "const c = (ms) => `${ms / 6e4 | 0}:${('0' + Math.floor(ms % 6e4 / 1000)).slice(-2)}`;", 'const m = Math.floor(s / 60), r = s - m * 60;', 'const c = (ms) => new Date(ms).toISOString().slice(14, 19);', 'const c = new Date(ms).toISOString().substring(11, 19);',
    "el.textContent = new Date(ms).toLocaleTimeString('en', { minute: 'numeric', second: '2-digit' });", "new Intl.DurationFormat('en', { style: 'digital' })", 'el.textContent = `${Math.ceil((end - now) / 1000)} s`;', 'say(`Rest in ${Math.round(ms / 1000)} seconds`);',
    'const dt = Math.min(now - last, 5000);', 'this.ms += Math.min(5000, now - this.at);', 'const dt = Math.min(Math.max(t - last, 0), 5_000);', 'const dt = Math.min(5, (now - last) / 1000);',
  ];
  for (const w of ways) assert.equal(byHand('src/new.js', w).length, 1, w);
  assert.equal(byHand('src/format.js', ways[0]).length, 1, 'a second one in a file that is excused for another');
  const fine = ['// 90 % 60 is 30', '/** s % 60 */', "import { left } from './kit/time/clock.js'; el.textContent = left(ms);", 'const width = share * 60;', "`${Math.round(w / 1000)} kJ`", 'setTimeout(go, 5000);', 'const t = Math.min(a, 5000);', "at.toLocaleTimeString('en-US', { hour: 'numeric', minute: '2-digit' })", 'const deg = a % 360;', 'if (ms > 60000) go();'];
  for (const w of fine) assert.equal(byHand('src/new.js', w).length, 0, w);
});
