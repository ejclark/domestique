/**
 * src/format.ts: one way to write dates, times, lengths and durations.
 * Dates follow the time zone they are given, not the machine running them.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dayLabel, isoDayLabel, clockLabel, lengthLabel, hoursMinutes, clockDuration } from '../../src/format.ts';

const lateEvening = Date.UTC(2026, 11, 20, 3, 30); // Dec 19, 9:30 PM in Chicago; Dec 20 in UTC

test('a day follows the time zone it is given', () => {
  assert.equal(dayLabel(lateEvening, 'America/Chicago'), 'Dec 19');
  assert.equal(dayLabel(lateEvening, 'UTC'), 'Dec 20');
  assert.equal(dayLabel(lateEvening, 'America/Chicago', { weekday: true }), 'Sat, Dec 19');
});

test('a calendar day string never shifts a day, in any zone', () => {
  assert.equal(isoDayLabel('2026-12-19'), 'Dec 19');
  assert.equal(isoDayLabel('2026-12-19', { weekday: true }), 'Sat, Dec 19');
});

test('clock times, with and without seconds', () => {
  assert.equal(clockLabel(lateEvening, 'America/Chicago'), '9:30 PM');
  assert.equal(clockLabel(lateEvening + 9000, 'America/Chicago', { seconds: true }), '9:30:09 PM');
});

test('ride lengths say the same thing everywhere, with a short form for chart ticks', () => {
  assert.deepEqual([5, 60, 300, 1200, 3600].map((s) => lengthLabel(s)), ['5 s', '1 min', '5 min', '20 min', '1 hour']);
  assert.equal(lengthLabel(3600, { short: true }), '1 h');
  assert.equal(lengthLabel(300, { adjective: true }), '5-minute');
  assert.equal(lengthLabel(3600, { adjective: true }), '1-hour');
});

test('durations in words and as a clock reading agree to the minute', () => {
  assert.equal(hoursMinutes(7 * 3600 + 25 * 60), '7 h 25 min');
  assert.equal(hoursMinutes(45 * 60), '45 min');
  assert.equal(clockDuration(7 + 25 / 60), '7:25');
});

test('dates and clock times are written only in src/format.ts, so they cannot drift again', async () => {
  const { readdirSync, readFileSync, statSync } = await import('node:fs');
  const { join } = await import('node:path');
  const waiting = new Set(); // empty: the strength page's "Last:" line moved over too
  const walk = (dir) => readdirSync(dir).flatMap((f) => { const p = join(dir, f); return statSync(p).isDirectory() ? walk(p) : p.endsWith('.ts') ? [p] : []; });
  const bad = walk('src').filter((f) => f !== join('src', 'format.ts') && !waiting.has(f) && /toLocale(Date|Time)String\(/.test(readFileSync(f, 'utf8')));
  assert.deepEqual(bad, []);
});

test('the strength page writes its "Last:" session day through dayLabel ("Dec 19"), not the device locale', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync('src/strength/main.ts', 'utf8');
  assert.match(src, /import \{[^}]*\bdayLabel\b[^}]*\} from '\.\.\/format\.[jt]s'/);
  assert.match(src, /Last: \$\{nameNow\(last\)\}, \$\{dayLabel\(liftDay\(last\.at\)\)\}/);
  assert.equal(dayLabel(Date.UTC(2026, 11, 19, 18), 'America/Chicago'), 'Dec 19');
});
