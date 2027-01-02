// intervals.icu, first slice (Eric, Dec 19: "Intervals.icu is setup"): his own
// athlete ID and personal API key, kept only on his phone and sent only to
// intervals.icu, to read FTP with the day it took effect and his power curve.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ICU_KEY, authHeader, loadIcu, saveIcu, forgetIcu, maskKey, parseAthlete, parseCurve, ftpSince, readIcu } from '../src/icu.ts';
import { madeUp } from '../tools/types/made-up.mts';

const mem = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)), removeItem: (k) => m.delete(k), m }; };

test('the key is stored on this device under one name, shown masked, and forgotten on request', () => {
  const s = mem();
  saveIcu(s, { athlete: ' i12345 ', key: ' abcdef0123456789 ' });
  assert.deepEqual(loadIcu(s), { athlete: 'i12345', key: 'abcdef0123456789' });
  assert.deepEqual([...s.m.keys()], [ICU_KEY]);
  assert.equal(maskKey('abcdef0123456789'), '•••• 6789');
  forgetIcu(s);
  assert.equal(loadIcu(s), null);
  saveIcu(s, { athlete: '', key: 'k1234567' });
  assert.equal(loadIcu(s).athlete, '0'); // 0 means "the athlete this key belongs to"
  saveIcu(s, { athlete: 'i1', key: '  ' });
  assert.equal(loadIcu(s), null); // no key, nothing kept
});

test('basic auth as intervals.icu documents it: user API_KEY, password the key', () => {
  assert.equal(authHeader('secret'), `Basic ${Buffer.from('API_KEY:secret').toString('base64')}`);
});

test('FTP and threshold heart rate come from the cycling sport settings', () => {
  const a = parseAthlete({ name: 'E', sportSettings: [{ types: ['Run'], ftp: 300, lthr: 180 }, { types: ['Ride', 'VirtualRide'], ftp: 212, lthr: 172, max_hr: 190 }] });
  assert.deepEqual(a, { ftp: 212, lthr: 172 });
  assert.deepEqual(parseAthlete({ sportSettings: [{ types: ['Run'], ftp: 300 }] }), { ftp: null, lthr: null });
  assert.deepEqual(parseAthlete(null), { ftp: null, lthr: null });
});

test('the power curve is read at the app\'s own lengths', () => {
  const curve = parseCurve({ list: [{ secs: [1, 10, 30, 60, 180, 600, 1200, 1800, 3600], values: [900, 600, 400, 330, 260, 230, 215, 205, 195], start_date_local: '2026-11-07', end_date_local: '2026-12-19' }] });
  assert.deepEqual(curve.bests, [{ sec: 10, w: 600 }, { sec: 30, w: 400 }, { sec: 60, w: 330 }, { sec: 180, w: 260 }, { sec: 600, w: 230 }, { sec: 1200, w: 215 }, { sec: 1800, w: 205 }, { sec: 3600, w: 195 }]);
  assert.deepEqual(parseCurve({ list: [] }).bests, []);
  assert.deepEqual(parseCurve({ list: [{ secs: [10, 60], watts: [610, 331] }] }).bests, [{ sec: 10, w: 610 }, { sec: 60, w: 331 }]); // either field name
});

test('FTP took effect on the first ride since which every ride carries it', () => {
  const acts = [
    { start_date_local: '2026-11-01T07:00:00', icu_ftp: 200 },
    { start_date_local: '2026-11-20T07:00:00', icu_ftp: 212 },
    { start_date_local: '2026-11-25T07:00:00', icu_ftp: 212 },
    { start_date_local: '2026-12-10T07:00:00', icu_ftp: 212 },
  ];
  assert.equal(ftpSince(acts, 212), '2026-11-20');
  assert.equal(ftpSince([...acts].reverse(), 212), '2026-11-20'); // order does not matter
  assert.equal(ftpSince(acts, 230), null); // no ride carries it yet
  assert.equal(ftpSince([{ start_date_local: '2026-11-20T07:00:00', icu_ftp: 212 }, { start_date_local: '2026-12-01T07:00:00', icu_ftp: 205 }, { start_date_local: '2026-12-10T07:00:00', icu_ftp: 212 }], 212), '2026-12-10');
});

test('reading calls only intervals.icu, with the key in the Authorization header and nowhere in the address', async () => {
  const calls = [];
  const fetchFn = async (url, opts) => {
    calls.push({ url, auth: opts.headers.Authorization });
    if (url.includes('/power-curves')) return { ok: true, status: 200, json: async () => ({ list: [{ secs: [1200, 3600], values: [215, 195] }] }) };
    if (url.includes('/activities')) return { ok: true, status: 200, json: async () => [{ start_date_local: '2026-11-20T07:00:00', icu_ftp: 212 }] };
    return { ok: true, status: 200, json: async () => ({ sportSettings: [{ types: ['Ride'], ftp: 212, lthr: 172 }] }) };
  };
  const r = await readIcu({ athlete: '0', key: 'secret123' }, madeUp({ fetchFn, now: Date.UTC(2026, 11, 19) }));
  assert.equal(r.ok, true);
  assert.deepEqual({ ftp: r.ftp, lthr: r.lthr, ftpSince: r.ftpSince }, { ftp: 212, lthr: 172, ftpSince: '2026-11-20' });
  assert.deepEqual(r.curve.bests, [{ sec: 1200, w: 215 }, { sec: 3600, w: 195 }]);
  for (const c of calls) {
    assert.ok(c.url.startsWith('https://intervals.icu/api/v1/athlete/0'), c.url);
    assert.ok(!c.url.includes('secret123'));
    assert.equal(c.auth, authHeader('secret123'));
  }
  assert.ok(calls.some((c) => /power-curves\.json\?type=Ride&curves=42d/.test(c.url)));
});

test('failures say what happened in plain words, and never repeat the key', async () => {
  const say = async (fetchFn) => (await readIcu({ athlete: '0', key: 'secret123' }, { fetchFn, now: 0 })).error;
  assert.equal(await say(async () => ({ ok: false, status: 401, json: async () => ({}) })), 'intervals.icu turned the key down. Check the key and athlete ID in its Developer Settings.');
  assert.equal(await say(async () => ({ ok: false, status: 429, json: async () => ({}) })), 'intervals.icu asked to slow down. Try again in a minute.');
  assert.equal(await say(async () => { throw new TypeError('Failed to fetch'); }), 'Couldn\'t reach intervals.icu from this page: no connection, or it didn\'t let this page read the answer.');
  assert.equal(await say(async () => ({ ok: false, status: 500, json: async () => ({}) })), 'intervals.icu answered with an error (500). Try again later.');
});

test('details: zero values are no value, the window is the last 365 days, an empty athlete is 0, 403 is a refused key', async () => {
  assert.deepEqual(parseAthlete({ sportSettings: [{ types: ['Ride'], ftp: 0, lthr: -1 }] }), { ftp: null, lthr: null });
  assert.deepEqual(parseCurve({ list: [{ secs: [10, 60], values: [0, 1] }] }).bests, [{ sec: 60, w: 1 }]);
  assert.equal(ftpSince([madeUp({ icu_ftp: 212 }), { start_date_local: '2026-12-01T07:00:00' }], 212), null); // rides missing either field are skipped
  const urls = [];
  const ok = (body) => ({ ok: true, status: 200, json: async () => body });
  const fetchFn = async (url) => {
    urls.push(url);
    if (url.includes('/power-curves')) return ok({ list: [] });
    if (url.includes('/activities')) return ok([{ start_date_local: '2026-11-20T07:00:00', icu_ftp: 212 }, { start_date_local: '2026-12-10T07:00:00', icu_ftp: 212 }]);
    return ok({ sportSettings: [{ types: ['VirtualRide'], ftp: 212 }] });
  };
  const r = await readIcu({ athlete: '', key: 'k' }, madeUp({ fetchFn, now: Date.UTC(2026, 11, 19, 12) }));
  assert.ok(urls.every((u) => u.startsWith('https://intervals.icu/api/v1/athlete/0')));
  assert.ok(urls.some((u) => u.endsWith('/activities?oldest=2025-12-19&newest=2026-12-19')), urls.join(' '));
  assert.equal(r.ftpSince, '2026-11-20');
  assert.equal(r.ftpAtLeast, true); // every ride read carries it: it may go back further
  const mixed = await readIcu({ athlete: 'i9', key: 'k' }, { fetchFn: async (url: string) => (url.includes('/activities') ? ok([{ start_date_local: '2026-11-01T07:00:00', icu_ftp: 200 }, { start_date_local: '2026-11-20T07:00:00', icu_ftp: 212 }]) : url.includes('/power') ? ok({}) : ok({ sportSettings: [{ types: ['Ride'], ftp: 212 }] })), now: Date.UTC(2026, 11, 19) });
  assert.equal(mixed.ftpAtLeast, false);
  const none = await readIcu({ athlete: 'i9', key: 'k' }, { fetchFn: async (url: string) => (url.includes('/activities') ? ok([]) : url.includes('/power') ? ok({}) : ok({ sportSettings: [{ types: ['Ride'], ftp: 212 }] })), now: 0 });
  assert.equal(none.ftpAtLeast, false);
  assert.equal(none.ftpSince, null);
  const refused = await readIcu({ athlete: '0', key: 'k' }, madeUp({ fetchFn: async () => ({ ok: false, status: 403, json: async () => ({}) }), now: 0 }));
  assert.match(refused.error, /turned the key down/);
});

test('the Settings line: since at least, no FTP there, no curve yet, and the same FTP as here', async () => {
  const { icuText } = await import('../src/icu.ts');
  assert.equal(icuText(madeUp({ ok: true, ftp: 212, lthr: null, ftpSince: '2026-06-22', ftpAtLeast: true, curve: { bests: [{ sec: 3600, w: 195 }] } }), 212),
    'intervals.icu: FTP 212 W since at least Jun 22. Best hour in 6 weeks 195 W.');
  assert.equal(icuText(madeUp({ ok: true, ftp: null, lthr: 172, curve: { bests: [] } }), 200), 'intervals.icu: threshold heart rate 172 bpm. No power curve for the last 6 weeks yet.');
  assert.equal(icuText(madeUp({ ok: true, ftp: null, lthr: null, curve: { bests: [] } }), 200), 'intervals.icu: no cycling FTP set there yet. No power curve for the last 6 weeks yet.');
  assert.equal(icuText(madeUp({ ok: true, ftp: 212, ftpSince: null, curve: { bests: [{ sec: 1200, w: 215 }] } }), 0), 'intervals.icu: FTP 212 W. Best 20 min in 6 weeks 215 W.');
  assert.equal(icuText(madeUp({ ok: false, error: 'x' }), 200), 'x');
});

test('an empty 6-week curve falls back to the last year, and a refused fallback leaves it empty', async () => {
  const ok = (body) => ({ ok: true, status: 200, json: async () => body });
  const urls = [];
  const athlete = ok({ sportSettings: [{ types: ['Ride'], ftp: 200 }] });
  const yearCurve = await readIcu({ athlete: 'i9', key: 'k' }, { now: Date.UTC(2026, 11, 19), fetchFn: async (url: string) => {
    urls.push(url);
    if (url.includes('curves=42d')) return ok({ list: [{ secs: [1200], values: [] }] });
    if (url.includes('curves=1y')) return ok({ list: [{ secs: [1200, 3600], values: [220, 200] }] });
    if (url.includes('/activities')) return ok([{ start_date_local: '2026-10-25T07:00:00', type: 'VirtualRide', source: 'GARMIN_CONNECT', icu_average_watts: 160 }]);
    return athlete;
  } });
  assert.equal(yearCurve.curve.window, '1y');
  assert.deepEqual(yearCurve.curve.bests, [{ sec: 1200, w: 220 }, { sec: 3600, w: 200 }]);
  assert.deepEqual(yearCurve.rides, { recent: 1, strava: 0, power: 1, dupes: 0 }); // counted over the year, like the curve
  const refused = await readIcu({ athlete: 'i9', key: 'k' }, { now: Date.UTC(2026, 11, 19), fetchFn: async (url: string) => (url.includes('curves=1y') ? { ok: false, status: 422, json: async () => ({}) } : url.includes('power') ? ok({}) : url.includes('/activities') ? ok([]) : athlete) });
  assert.equal(refused.ok, true);
  assert.deepEqual(refused.curve, { bests: [], window: '1y' });
  const full = await readIcu({ athlete: 'i9', key: 'k' }, { now: Date.UTC(2026, 11, 19), fetchFn: async (url: string) => (url.includes('curves=42d') ? ok({ list: [{ secs: [1200], values: [215] }] }) : url.includes('curves=1y') ? assert.fail('no fallback when 6 weeks has a curve') : url.includes('/activities') ? ok([]) : athlete) });
  assert.equal(full.curve.window, '42d');
});

test('the live curve shape (field names from the contract check, Dec 19): watts wins when both watts and values are sent', () => {
  const live = { activities: [], list: [{ id: '1y', label: '1 year', secs: [10, 1200, 3600], values: [1, 2, 3], watts: [520, 214, 178], watts_per_kg: [5, 2, 1.7], start_date_local: 'x', end_date_local: 'y' }] };
  assert.deepEqual(parseCurve(live).bests, [{ sec: 10, w: 520 }, { sec: 1200, w: 214 }, { sec: 3600, w: 178 }]);
  assert.deepEqual(parseCurve({ activities: [], list: [] }).bests, []); // an empty 42 days, as sent
});
