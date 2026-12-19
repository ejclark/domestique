// intervals.icu status in Settings (Eric, Dec 19: "the ui feedback in this
// area is deficient"). Rider questions, each answered in words:
// Am I connected, and when was it last read? Which FTP and threshold heart
// rate does Domestique coach with, and how do they compare with intervals.icu,
// with dates? Why is there no power curve, and what can I do about it?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { icuStatus } from '../src/icu-status.js';
import { rideCounts, parseCurve, viaStrava } from '../src/icu.js';

const TZ = 'America/Chicago';
const NOW = Date.UTC(2026, 11, 19, 15, 1); // 9:01 AM in Chicago
const read = (over = {}) => ({ ok: true, at: NOW, ftp: 200, lthr: 168, ftpSince: null, ftpAtLeast: false, lthrSince: null, curve: { bests: [] }, rides: { recent: 0, strava: 0, power: 0 }, ...over });
const here = (over = {}) => ({ ftp: 200, ftpAt: Date.UTC(2026, 11, 18, 18), lthr: 173, lthrAt: Date.UTC(2026, 11, 18, 18), ...over });

test('not connected says so and says the next step', () => {
  const s = icuStatus(null, here(), { now: NOW, timeZone: TZ, kept: false });
  assert.equal(s.state, 'none');
  assert.equal(s.head, 'Not connected. Paste your athlete ID and key, then tap Connect.');
  assert.equal(s.rows, null);
  assert.equal(icuStatus(null, here(), { now: NOW, timeZone: TZ, kept: true }).head, 'Key saved, not read yet. Tap Read again to see your numbers.');
});

test('connected: state and the time it was read, today or another day', () => {
  assert.equal(icuStatus(read(), here(), { now: NOW, timeZone: TZ, kept: true }).head, 'Connected. Read today at 9:01 AM.');
  assert.equal(icuStatus(read({ at: Date.UTC(2026, 11, 17, 15, 1) }), here(), { now: NOW, timeZone: TZ, kept: true }).head, 'Connected. Last read Dec 17 at 9:01 AM.');
});

test('a failed read names the failure and keeps the last good read', () => {
  const s = icuStatus({ ok: false, at: NOW, error: 'intervals.icu turned the key down. Check the key and athlete ID in its Developer Settings.' }, here(), { now: NOW, timeZone: TZ, kept: true, lastGood: read({ at: Date.UTC(2026, 11, 18, 15) }) });
  assert.equal(s.state, 'error');
  assert.equal(s.head, "Couldn't read today at 9:01 AM. intervals.icu turned the key down. Check the key and athlete ID in its Developer Settings.");
  assert.ok(s.rows, 'the last good values still show');
});

test('side by side with dates: the same FTP, a threshold heart rate 5 bpm apart, and which one coaches', () => {
  const s = icuStatus(read(), here(), { now: NOW, timeZone: TZ, kept: true });
  assert.deepEqual(s.rows, [
    { label: 'FTP', icu: '200 W', icuWhen: 'date unknown', here: '200 W', hereWhen: 'set Dec 18' },
    { label: 'Threshold heart rate', icu: '168 bpm', icuWhen: 'date unknown', here: '173 bpm', hereWhen: 'set Dec 18' },
  ]);
  assert.equal(s.compare, 'FTP matches. Threshold heart rate is 5 bpm lower on intervals.icu; neither says when it was set, so check Garmin Connect, your source of truth, and use the one that matches it.');
  assert.equal(s.inUse, 'Domestique coaches with FTP 200 W and threshold heart rate 173 bpm.');
  assert.deepEqual(s.use, { label: 'Use 168 bpm from intervals.icu', ftp: null, lthr: 168 });
});

test('dates on both sides name the newer number', () => {
  const s = icuStatus(read({ lthrSince: '2026-12-10' }), here({ lthrAt: Date.UTC(2026, 10, 1, 18) }), { now: NOW, timeZone: TZ, kept: true });
  assert.equal(s.rows[1].icuWhen, 'since Dec 10');
  assert.match(s.compare, /Threshold heart rate is 5 bpm lower on intervals\.icu, and newer there \(Dec 10 vs Nov 1\)\./);
});

test('a guess here is called a guess, and an FTP that goes back past the rides read says at least', () => {
  const s = icuStatus(read({ ftp: 212, ftpSince: '2026-06-22', ftpAtLeast: true }), { ftp: 200, ftpAt: null, lthr: null, lthrAt: null }, { now: NOW, timeZone: TZ, kept: true });
  assert.deepEqual(s.rows[0], { label: 'FTP', icu: '212 W', icuWhen: 'since at least Jun 22', here: '200 W', hereWhen: 'a starting guess' });
  assert.deepEqual(s.rows[1], { label: 'Threshold heart rate', icu: '168 bpm', icuWhen: 'date unknown', here: 'not set', hereWhen: '' });
  assert.equal(s.inUse, 'Domestique coaches with FTP 200 W, a starting guess. Heart-rate zones come from max heart rate.');
  assert.deepEqual(s.use, { label: 'Use 212 W and 168 bpm from intervals.icu', ftp: 212, lthr: 168 });
});

test('all the same: nothing to use', () => {
  const s = icuStatus(read(), here({ lthr: 168 }), { now: NOW, timeZone: TZ, kept: true });
  assert.equal(s.compare, 'FTP and threshold heart rate match.');
  assert.equal(s.use, null);
});

test('no power curve says why, from the rides intervals.icu shared, and what to do', () => {
  const why = (rides, bests = []) => icuStatus(read({ rides, curve: { bests } }), here(), { now: NOW, timeZone: TZ, kept: true }).curve;
  const strava = why({ recent: 9, strava: 9, power: 0 });
  assert.equal(strava.text, 'No power curve: intervals.icu has 9 rides from the last 6 weeks, but all 9 came in through Strava, and Strava doesn\'t let intervals.icu pass those on to other apps.');
  assert.match(strava.next, /Garmin|upload/);
  const none = why({ recent: 0, strava: 0, power: 0 });
  assert.equal(none.text, 'No power curve: intervals.icu shared no rides from the last 6 weeks.');
  assert.match(none.next, /Strava/);
  assert.match(none.next, /Activities/);
  assert.equal(why({ recent: 3, strava: 0, power: 0 }).text, 'No power curve: none of the 3 rides from the last 6 weeks has power.');
  assert.equal(why({ recent: 3, strava: 0, power: 2 }).text, "No power curve, though 2 rides have power: Domestique couldn't read the curve intervals.icu sent. That one is ours to fix.");
  assert.equal(why({ recent: 3, strava: 1, power: 2 }, [{ sec: 1200, w: 215 }, { sec: 3600, w: 195 }]).text, 'Last 6 weeks: best 20 minutes 215 W, best hour 195 W, from 2 rides with power. 1 ride came through Strava only and is left out.');
});

test('ride counts: last 6 weeks only, rides only, Strava by source or note, power only on readable rides', () => {
  const now = Date.UTC(2026, 11, 19);
  const acts = [
    { start_date_local: '2026-12-10T07:00:00', type: 'VirtualRide', source: 'GARMIN_CONNECT', icu_average_watts: 150 },
    { start_date_local: '2026-12-11T07:00:00', type: 'Ride', source: 'STRAVA', _note: 'STRAVA activities are not available via the API' },
    { start_date_local: '2026-12-12T07:00:00', id: 'x', _note: 'Strava activity, not available via API' },
    { start_date_local: '2026-12-13T07:00:00', type: 'Run', source: 'GARMIN_CONNECT', icu_average_watts: 300 },
    { start_date_local: '2026-10-01T07:00:00', type: 'Ride', source: 'UPLOAD', icu_average_watts: 150 },
    { start_date_local: '2026-12-14T07:00:00', type: 'Ride', source: 'UPLOAD' },
  ];
  assert.deepEqual(rideCounts(acts, now), { recent: 4, strava: 2, power: 1, dupes: 0 });
  assert.equal(viaStrava({ source: 'GARMIN_CONNECT' }), false);
});

test('a curve sent at the top level, not inside a list, is still read', () => {
  assert.deepEqual(parseCurve({ secs: [1200, 3600], watts: [215, 195] }).bests, [{ sec: 1200, w: 215 }, { sec: 3600, w: 195 }]);
});

test('compare wording: a guess here, a newer number here, a value missing on intervals.icu, a guess that matches', () => {
  const opts = { now: NOW, timeZone: TZ, kept: true };
  const guess = icuStatus(read({ ftp: 212, lthr: null }), { ftp: 200, ftpAt: null, lthr: null }, opts);
  assert.equal(guess.compare, 'FTP here is a starting guess; intervals.icu has 212 W.');
  const sameGuess = icuStatus(read({ ftp: 200, lthr: null }), { ftp: 200, ftpAt: null, lthr: null }, opts);
  assert.equal(sameGuess.compare, 'FTP matches.');
  assert.equal(sameGuess.rows[1].icu, 'not set');
  const newerHere = icuStatus(read({ ftp: 210, ftpSince: '2026-11-01' }), here({ ftpAt: Date.UTC(2026, 11, 5, 18), lthr: 168 }), opts);
  assert.equal(newerHere.compare, 'FTP is 10 W higher on intervals.icu, and newer here (Dec 5 vs Nov 1). Threshold heart rate matches.');
  const atLeast = icuStatus(read({ ftp: 210, ftpSince: '2026-11-01', ftpAtLeast: true }), here({ lthr: 168 }), opts);
  assert.match(atLeast.compare, /neither says when/); // "at least" is not a date to compare
  const noFtpThere = icuStatus(read({ ftp: null }), here(), opts);
  assert.equal(noFtpThere.rows[0].icu, 'not set');
  assert.equal(noFtpThere.rows[0].icuWhen, '');
});

test('curve words: one length only, or other lengths when 20 minutes and the hour are missing', () => {
  const words = (bests, rides = { recent: 1, strava: 0, power: 1 }) => icuStatus(read({ rides, curve: { bests } }), here(), { now: NOW, timeZone: TZ, kept: true }).curve.text;
  assert.equal(words([{ sec: 60, w: 330 }, { sec: 1200, w: 215 }]), 'Last 6 weeks: best 20 minutes 215 W, from 1 ride with power.');
  assert.equal(words([{ sec: 10, w: 600 }, { sec: 60, w: 330 }, { sec: 600, w: 240 }]), 'Last 6 weeks: best minute 330 W, best 10 minutes 240 W, from 1 ride with power.');
  assert.equal(words([{ sec: 1200, w: 215 }], undefined), 'Last 6 weeks: best 20 minutes 215 W, from 1 ride with power.');
  assert.equal(icuStatus(read({ rides: undefined }), here(), { now: NOW, timeZone: TZ, kept: true }).curve.text, 'No power curve: intervals.icu shared no rides from the last 6 weeks.');
  assert.equal(words([], { recent: 2, strava: 1, power: 0 }), "No power curve: intervals.icu has 2 rides from the last 6 weeks, but 1 came in through Strava, and Strava doesn't let intervals.icu pass those on to other apps.");
});

test('a ride that reached intervals.icu from both Garmin and Strava counts once, as the readable copy, and the line says so', () => {
  const now = Date.UTC(2026, 11, 19);
  const acts = [
    { start_date_local: '2026-12-10T07:00:12', type: 'VirtualRide', source: 'GARMIN_CONNECT', icu_average_watts: 150 },
    { start_date_local: '2026-12-10T07:01:00', type: 'VirtualRide', source: 'STRAVA' },
    { start_date_local: '2026-12-12T18:00:00', type: 'Ride', source: 'STRAVA' },
  ];
  assert.deepEqual(rideCounts(acts, now), { recent: 2, strava: 1, power: 1, dupes: 1 });
  const s = icuStatus(read({ rides: { recent: 2, strava: 1, power: 1, dupes: 1 }, curve: { bests: [{ sec: 1200, w: 215 }] } }), here(), { now: NOW, timeZone: TZ, kept: true });
  assert.equal(s.curve.text, 'Last 6 weeks: best 20 minutes 215 W, from 1 ride with power. 1 ride came through Strava only and is left out. 1 ride also came through Strava; the Garmin or uploaded copy is used.');
});

test('the year fallback says so in the curve line and in the empty reasons', () => {
  const words = (curve, rides) => icuStatus(read({ curve, rides }), here(), { now: NOW, timeZone: TZ, kept: true }).curve.text;
  assert.equal(words({ bests: [{ sec: 1200, w: 220 }], window: '1y' }, { recent: 5, strava: 0, power: 5, dupes: 0 }), 'Last year (no curve in the last 6 weeks): best 20 minutes 220 W, from 5 rides with power.');
  assert.equal(words({ bests: [], window: '1y' }, { recent: 0, strava: 0, power: 0 }), 'No power curve: intervals.icu shared no rides from the last year.');
  assert.equal(words({ bests: [], window: '1y' }, { recent: 4, strava: 0, power: 0 }), 'No power curve: none of the 4 rides from the last year has power.');
});

test('with a key saved, the block reads by itself when the page opens, at most once an hour', async () => {
  const { shouldAutoRead } = await import('../src/icu-ui.js');
  const kept = { athlete: 'i1', key: 'k' };
  assert.equal(shouldAutoRead(kept, null, NOW), true);
  assert.equal(shouldAutoRead(kept, { at: NOW - 61 * 60000 }, NOW), true);
  assert.equal(shouldAutoRead(kept, { at: NOW - 5 * 60000 }, NOW), false);
  assert.equal(shouldAutoRead(null, null, NOW), false);
});

test('"Your power curve" names intervals.icu as the source, the span, every length read, and what is left out', async () => {
  const { icuBestsLine } = await import('../src/icu-status.js');
  const r = read({ curve: { window: '1y', bests: [{ sec: 10, w: 520 }, { sec: 60, w: 330 }, { sec: 1200, w: 214 }, { sec: 3600, w: 178 }] }, rides: { recent: 37, strava: 20, power: 14, dupes: 6 } });
  assert.equal(icuBestsLine(r), "From intervals.icu (your Garmin and uploaded rides), best power over the last year: 10 s 520 W · 1 min 330 W · 20 min 214 W · 1 hour 178 W. 20 rides that came only through Strava aren't included.");
  assert.equal(icuBestsLine(read({ curve: { window: '42d', bests: [{ sec: 30, w: 400 }] }, rides: { recent: 1, strava: 1, power: 1 } })), "From intervals.icu (your Garmin and uploaded rides), best power over the last 6 weeks: 30 s 400 W. 1 ride that came only through Strava isn't included.");
  assert.equal(icuBestsLine(read()), '');
  assert.equal(icuBestsLine(null), '');
  assert.equal(icuBestsLine({ ok: false, error: 'x' }), '');
});
