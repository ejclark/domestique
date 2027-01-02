// Settings → Copy diagnostics (src/diag.ts): the blob gives an agent what it
// needs (build, browser, features, settings, intervals.icu calls and field
// shapes) and never a key, athlete id, name or e-mail.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { diagnostics, observeFetch, scrubPath } from '../src/diag.ts';
import { findSecrets } from '../src/shape.ts';
import { madeUp } from '../tools/types/made-up.mts';

const KEY = '3f9a8b7c6d5e4f3a2b1c0d9e8';
const store = (o) => ({ getItem: (k) => (k in o ? o[k] : null), setItem() {} });
const storage = store({
  'ride-coach:coach': JSON.stringify({ mode: 'power', anchors: { power: 231, hr: 188, lthr: 168 }, anchorsAt: { power: 1 } }),
  'ride-coach:icu': JSON.stringify({ athlete: 'i987654', key: KEY }),
  'ride-coach:icu-last': JSON.stringify({ read: { ok: true, at: 0, ftp: 231, lthr: 168, ftpSince: '2026-11-10', curve: { window: '42d', bests: [{ sec: 10, w: 600 }] }, rides: { recent: 4, strava: 1, power: 3, dupes: 1 } } }),
  'ride-coach:cue-sec': '60',
});
const nav = { userAgent: 'Mozilla/5.0 (Linux; Android 14) Chrome/131.0 Mobile', platform: 'Linux', bluetooth: {}, wakeLock: {}, serviceWorker: {} };
const win = { speechSynthesis: {}, webkitSpeechRecognition: function () {}, screen: { width: 412, height: 915 }, devicePixelRatio: 2.6 };

test('intervals.icu paths hide the athlete and the dates', () => {
  assert.equal(scrubPath('https://intervals.icu/api/v1/athlete/i987654/activities?oldest=2025-12-01&newest=2026-12-01'), '/athlete/{id}/activities');
  assert.equal(scrubPath('https://intervals.icu/api/v1/athlete/i987654/power-curves.json?type=Ride&curves=42d'), '/athlete/{id}/power-curves.json?type=Ride&curves=42d');
  assert.equal(scrubPath('https://intervals.icu/api/v1/athlete/0'), '/athlete/{id}');
  assert.equal(scrubPath('https://example.com/x'), null);
});

test('the call observer notes status and field shapes, never values, and returns the same answer', async () => {
  const log = [];
  const w = { fetch: (async () => new Response(JSON.stringify({ sportSettings: [{ ftp: 231, types: ['Ride'] }], name: 'Real Name', email: 'rider@example.com' }), { status: 200 })) as typeof fetch };
  observeFetch(w, log, () => 0);
  const res = await w.fetch('https://intervals.icu/api/v1/athlete/i987654', { headers: { Authorization: `Basic ${btoa(`API_KEY:${KEY}`)}` } });
  assert.equal((await res.json()).sportSettings[0].ftp, 231); // the app still gets its answer
  await new Promise((r) => setTimeout(r, 10));
  assert.equal(log.length, 1);
  assert.equal(log[0].path, '/athlete/{id}');
  assert.equal(log[0].status, 200);
  assert.ok(log[0].shape.includes('sportSettings[].ftp:number'));
  const text = JSON.stringify(log);
  assert.doesNotMatch(text, /231|Real Name|rider@|i987654/);
  await w.fetch('https://example.com/other');
  assert.equal(log.length, 1); // other addresses aren't noted
});

test('the blob holds what an agent needs and nothing secret', async () => {
  const log = [{ path: '/athlete/{id}', ms: 120, status: 200, ok: true, shape: ['sportSettings:array'] }];
  const blob = diagnostics(madeUp({ nav, win, storage, version: 'abc1234 2026-12-19T16:00Z', log, now: 600000 }));
  assert.equal(blob.build, 'abc1234 2026-12-19T16:00Z');
  assert.match(blob.browser.userAgent, /Android 14/);
  assert.deepEqual(blob.features, { bluetooth: true, speechOut: true, speechIn: true, wakeLock: true, vibrate: false, serviceWorker: true, installed: false });
  assert.deepEqual({ ...blob.settings }, { mode: 'power', ftp: 231, maxHr: 188, lthr: 168, ftpSetOn: true, cueSec: '60', mock: null });
  assert.equal(blob.icu.keySaved, true);
  assert.deepEqual({ ...blob.icu.lastRead, rides: undefined }, { ok: true, minutesAgo: 10, error: null, ftp: true, lthr: true, ftpSince: true, curveWindow: '42d', curveLengths: 1, rides: undefined });
  assert.equal(blob.icu.calls[0].status, 200);
  const text = JSON.stringify(blob);
  assert.deepEqual(findSecrets(text), []);
  assert.ok(!text.includes(KEY) && !text.includes('i987654') && !text.includes('2026-11-10'));
});

test('a secret that slips into any string is redacted as a last guard', () => {
  const log = [{ path: `/athlete/{id}?k=${KEY}`, status: 500, error: 'mail rider@example.com' }];
  const text = JSON.stringify(diagnostics({ nav: madeUp({ userAgent: 'x' }), win: {}, storage: store({}), version: 'dev', log, now: 0 }));
  assert.deepEqual(findSecrets(text), []);
  assert.match(text, /\[redacted\]/);
});
