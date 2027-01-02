/**
 * What is my FTP? One sum (ADR 0150). An hour at 195 W read 185 W from the ride's own file in Settings, and 195 W from the same ride
 * kept in the app: every target 5% apart. Made-up rides.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { baselines, baselineText } from '../../src/baselines.ts';
import { baselineCheck } from '../../src/baseline.ts';

const now = new Date(2027, 0, 7, 12).getTime(), start = now - 3 * 86400000;
/** One ride of minutes at watts, as a file and as the app keeps it. */
function ride(...parts) {
  const records = parts.flatMap(([min, w]) => Array(min * 60).fill(w)).map((watts, t) => ({ t, watts, hr: 150 }));
  const best = (sec) => { let top = 0; for (let i = 0; i + sec <= records.length; i += 60) top = Math.max(top, records.slice(i, i + sec).reduce((n, r) => n + r.watts, 0) / sec); return Math.round(top); };
  const bests = [1200, 3600].filter((sec) => records.length >= sec).map((sec) => ({ sec, w: best(sec) }));
  return { file: [{ records, settings: { ftp: 230, maxHr: 185 }, start }], kept: [{ at: start, bests }] };
}

test('a ride from its file and the same ride kept in the app give one FTP', () => {
  for (const [parts, want] of [[[[60, 195]], 195], [[[20, 240], [45, 120]], 228], [[[10, 100], [20, 200], [40, 190]], 193], [[[20, 200]], 190]] as const) {
    const r = ride(...parts);
    assert.equal(baselines(r.file).suggest.ftp, want, JSON.stringify(parts));
    assert.equal(baselineCheck({ ftp: 180, rides: r.kept, now }).ftp.estimate, want, JSON.stringify(parts));
  }
  assert.match(baselineText(baselines(ride([60, 195]).file)), /^Best hour in 1 ride: 195 W, so FTP about 195 W\./);
});

test('the value on intervals.icu, from Garmin, goes before any sum, and the line says so', () => {
  const b = baselines(ride([60, 195]).file, 205);
  assert.equal(b.suggest.ftp, 205);
  assert.match(baselineText(b), /intervals\.icu has your FTP at 205 W, and that one goes first\.$/);
  assert.doesNotMatch(baselineText(baselines(ride([60, 195]).file, 195)), /goes first/, 'nothing to say when they agree');
  assert.equal(baselines(ride([10, 150]).file).suggest.ftp, 230, 'with neither, the head unit’s own setting');
});
