// Sanitized intervals.icu fixtures (test/fixtures/icu/) and mock mode
// (src/mock.js): the shapes the app's reader relies on are pinned to the
// fixtures, the fixtures hold nothing secret or personal, and readIcu run
// through the mock shim reads the account end to end with no network.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { readIcu, parseAthlete, parseCurve, rideCounts } from '../src/icu.js';
import { mockFetch, route, scenarioOf, shiftDates, FIXTURE_NOW } from '../src/mock.js';
import { shapePaths, drift, findSecrets, applicable } from '../src/shape.js';
import { ICU_FIELDS } from '../tools/icu-contract/fields.mjs';

const dir = new URL('fixtures/icu/', import.meta.url);
const raw = (f) => readFileSync(new URL(f, dir), 'utf8');
const fx = (f) => JSON.parse(raw(f));
const load = async (name) => fx(`${name}.json`);
const noNet = () => assert.fail('mock mode reached the network');
const creds = { athlete: '0', key: 'not-a-real-key' };

test('every fixture is free of keys, athlete ids, e-mails, places and real names', () => {
  const files = readdirSync(dir).filter((f) => f.endsWith('.json'));
  assert.ok(files.length >= 4);
  for (const f of files) {
    assert.deepEqual(findSecrets(raw(f)), [], `${f} holds something secret-looking`);
    const paths = shapePaths(fx(f));
    for (const [p, types] of paths) {
      if (/(^|\.|\])(email|firstname|lastname|latitude|longitude|start_latlng|end_latlng|city|state|country|location)$/.test(p)) assert.deepEqual([...types], ['null'], `${f} ${p} must be null in a fixture`);
    }
  }
  assert.match(fx('athlete.json').name, /^Fixture /);
  for (const a of fx('activities.json')) assert.match(a.id, /^fixture-/);
});

test('the secret scan itself catches what it should (calibrated on known bad strings)', () => {
  assert.deepEqual(findSecrets('{"key":"3f9a8b7c6d5e4f3a2b1c0d9e8"}'), ['key-like token']);
  assert.deepEqual(findSecrets('Authorization: Basic QVBJX0tFWTpzZWNyZXQ='), ['basic auth']);
  assert.deepEqual(findSecrets('/athlete/i123456/activities'), ['athlete id']);
  assert.deepEqual(findSecrets('rider@example.com'), ['e-mail address']);
  assert.deepEqual(findSecrets('icu_weighted_avg_watts GARMIN_CONNECT fixture-ride-01 2026-12-08T06:30:00'), []);
});

test('the fixtures carry every field icu.js reads, with the type it reads', () => {
  for (const [name, spec] of Object.entries(ICU_FIELDS)) {
    const live = shapePaths(fx(spec.fixture));
    const d = drift(live, spec.fields);
    assert.deepEqual(d, { missing: [], changed: [] }, name);
    for (const f of spec.fields) assert.ok(live.has(f.path), `${spec.fixture} should show ${f.path}, even if optional`);
  }
});

test('drift is caught: a renamed or retyped field fails, a null or an extra field does not', () => {
  const fields = ICU_FIELDS.athlete.fields;
  const athlete = fx('athlete.json');
  const renamed = { ...athlete, sportSettings: athlete.sportSettings.map(({ ftp, ...s }) => ({ ...s, FTP: ftp })) };
  assert.deepEqual(drift(shapePaths(renamed), fields).missing, ['sportSettings[].ftp']);
  const retyped = { ...athlete, sportSettings: athlete.sportSettings.map((s) => ({ ...s, ftp: String(s.ftp) })) };
  assert.deepEqual(drift(shapePaths(retyped), fields).changed, [{ path: 'sportSettings[].ftp', want: 'number', got: 'string' }]);
  const extra = { ...athlete, brand_new: 1, sportSettings: athlete.sportSettings.map((s) => ({ ...s, lthr: null })) };
  assert.deepEqual(drift(shapePaths(extra), fields), { missing: [], changed: [] });
});

test('the pure readers get the fixture account right', () => {
  assert.deepEqual(parseAthlete(fx('athlete.json')), { ftp: 230, lthr: 165 });
  assert.deepEqual(parseCurve(fx('power-curve-42d.json')).bests.map((b) => b.sec), [10, 30, 60, 180, 600, 1200, 1800, 3600]);
  // one Strava copy of a Garmin ride (2 min apart) is a duplicate; one Strava-only ride is hidden
  assert.deepEqual(rideCounts(fx('activities.json'), FIXTURE_NOW), { recent: 4, strava: 1, power: 3, dupes: 1 });
});

test('mock mode reads the whole account through readIcu with no network', async () => {
  const fetchFn = mockFetch({ scenario: 'icu', load, realFetch: noNet, now: FIXTURE_NOW });
  const r = await readIcu(creds, { fetchFn, now: FIXTURE_NOW });
  assert.equal(r.ok, true);
  assert.equal(r.ftp, 230);
  assert.equal(r.lthr, 165);
  assert.equal(r.ftpSince, '2026-11-10');
  assert.equal(r.lthrSince, '2026-09-08');
  assert.equal(r.curve.window, '42d');
  assert.equal(r.curve.bests.find((b) => b.sec === 1200).w, 224);
});

test('mock dates move with today, so a run weeks later still sees recent rides', async () => {
  const later = FIXTURE_NOW + 60 * 86400000;
  const fetchFn = mockFetch({ scenario: 'icu', load, realFetch: noNet, now: later });
  const r = await readIcu(creds, { fetchFn, now: later });
  assert.equal(r.ftpSince, '2027-01-09');
  assert.equal(r.rides.recent, 4);
  assert.equal(shiftDates({ a: [{ start_date_local: '2026-12-31T06:00:00' }] }, 1).a[0].start_date_local, '2027-01-01T06:00:00');
});

test('mock scenarios: empty account falls back and explains, a refused key says so', async () => {
  const empty = await readIcu(creds, { fetchFn: mockFetch({ scenario: 'icu-empty', load, realFetch: noNet }) });
  assert.equal(empty.ok, true);
  assert.equal(empty.curve.window, '1y');
  assert.deepEqual(empty.curve.bests, []);
  const refused = await readIcu(creds, { fetchFn: mockFetch({ scenario: 'icu-401', load, realFetch: noNet }) });
  assert.equal(refused.ok, false);
  assert.match(refused.error, /turned the key down/);
});

test('only intervals.icu is mocked; other addresses pass through; the flag is strict', async () => {
  assert.equal(route('https://intervals.icu/api/v1/athlete/0'), 'athlete');
  assert.equal(route('https://intervals.icu/api/v1/athlete/0/power-curves.json?type=Ride&curves=1y'), 'power-curve-1y');
  assert.equal(route('https://intervals.icu/api/v1/athlete/0/activities?oldest=a'), 'activities');
  assert.equal(route('https://intervals.icu/api/v1/athlete/0/wellness'), 'unknown');
  assert.equal(route('https://example.com/version.json'), null);
  let passed = 0;
  const f = mockFetch({ scenario: 'icu', load, realFetch: async () => { passed += 1; return new Response('{}'); } });
  await f('version.json');
  assert.equal(passed, 1);
  assert.equal((await f('https://intervals.icu/api/v1/athlete/0/wellness')).status, 404);
  assert.equal(scenarioOf('?mock=icu'), 'icu');
  assert.equal(scenarioOf('?mock=icu-401&smoke=1'), 'icu-401');
  assert.equal(scenarioOf('?mock=prod'), null);
  assert.equal(scenarioOf(''), null);
});

test('an empty live list skips its item fields instead of calling them drift', () => {
  const fields = ICU_FIELDS.curve42d.fields;
  assert.deepEqual(applicable(fields, shapePaths({ list: [] })).map((f) => f.path), ['list']);
  assert.equal(applicable(fields, shapePaths(fx('power-curve-42d.json'))).length, fields.length);
  assert.deepEqual(applicable(ICU_FIELDS.activities.fields, shapePaths([])), []);
});
