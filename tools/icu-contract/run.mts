#!/usr/bin/env node
/**
 * intervals.icu contract check: does Domestique read Eric's real account the
 * way the app will? (Eric, Dec 19: "We need a more effective way to enable
 * you to connect and perform e2e tests".)
 *
 *   ICU_ATHLETE_ID=i123 ICU_API_KEY=... node tools/icu-contract/run.mts
 *
 * Runs the app's own readIcu (src/icu.ts) against the live API, then checks
 * the raw answers' shapes: the field names the parser relies on, rides by
 * source, and which fields carry power or thresholds. The repo is public, so
 * the report holds no personal numbers: never the key, no watts, heart
 * rates, dates, names, places or ids. Pass/fail, counts and field names only.
 * Exits 0 with a "skipped" line when the secrets aren't set, 1 when a
 * contract check fails.
 */
import { readIcu, authHeader, viaStrava, type rideCounts } from '../../src/icu.ts';
import { readinessView } from '../../src/readiness.ts';
import { setsInFile } from '../../src/strength/watch-icu.ts';
import { comebackOffer } from '../../src/comeback.ts';

const athlete = process.env.ICU_ATHLETE_ID?.trim() || '0';
const key = process.env.ICU_API_KEY?.trim();
if (!key) {
  console.log('intervals.icu contract check skipped: ICU_API_KEY is not set.');
  process.exit(0);
}

const BASE = `https://intervals.icu/api/v1/athlete/${encodeURIComponent(athlete)}`;
const get = async (path) => {
  const res = await fetch(BASE + path, { headers: { Authorization: authHeader(key), Accept: 'application/json' } });
  return { status: res.status, json: res.ok ? await res.json() : null };
};
const now = Date.now();
const day = (ms) => new Date(ms).toISOString().slice(0, 10);
const keysOf = (o) => (o && typeof o === 'object' && !Array.isArray(o) ? Object.keys(o).sort() : []);

const app = await readIcu({ athlete, key }, { now });
const [ath, c42, c1y, acts] = await Promise.all([
  get(''),
  get('/power-curves.json?type=Ride&curves=42d'),
  get('/power-curves.json?type=Ride&curves=1y'),
  get(`/activities?oldest=${day(now - 365 * 86400000)}&newest=${day(now)}`),
]);

// Probes for the bests-over-time history (curve ids are unverified): a date-range curve and
// several curves in one call. Shapes only: status, how many curves, how many lengths.
const probes = await Promise.all(['r.2026-01-01.2026-03-31', '84d,1y', 'r.2026-04-01.2026-06-30,r.2026-07-01.2026-09-30'].map(async (id) => {
  const r = await get(`/power-curves.json?type=Ride&curves=${id}`);
  const l = r.json?.list ?? [];
  return { id, status: r.status, curves: l.length, secs: l.map((c) => (c?.secs ?? []).length), keys: keysOf(l[0]).filter((k) => /date|label|id|days/.test(k)) };
}));
// Wellness (sleep, HRV, resting HR from Garmin): days returned and which fields carry values. Names only.
const well = await get(`/wellness?oldest=${day(now - 365 * 86400000)}&newest=${day(now)}`);
const wellDays = Array.isArray(well.json) ? well.json : [];
const wellHits: Loose = {};
for (const d of wellDays) for (const [k, v] of Object.entries(d ?? {})) if (v !== null && v !== undefined && v !== 0 && k !== 'id') wellHits[k] = (wellHits[k] ?? 0) + 1;
const wellMonths: Loose = {};
for (const d of wellDays) if (d?.hrv || d?.sleepSecs) { const m = String(d.id ?? '').slice(0, 7); wellMonths[m] = (wellMonths[m] ?? 0) + 1; }
const list = Array.isArray(acts.json) ? acts.json : [];
const bySource: Loose = {};
const byMonth: Loose = {};
const fieldHits = { icu_ftp: 0, lthr: 0, icu_average_watts: 0, average_watts: 0, icu_weighted_avg_watts: 0, device_watts: 0, _note: 0 };
for (const a of list) {
  const src = viaStrava(a) ? 'STRAVA' : a?.source ?? '(none)';
  bySource[src] = (bySource[src] ?? 0) + 1;
  const m = String(a?.start_date_local ?? '').slice(0, 7) || '(no date)';
  byMonth[m] ??= {};
  byMonth[m][src] = (byMonth[m][src] ?? 0) + 1;
  for (const f of Object.keys(fieldHits)) if (a?.[f] !== undefined && a?.[f] !== null && a?.[f] !== false) fieldHits[f] += 1;
}
const fieldNames = [...new Set(list.flatMap((a) => Object.keys(a ?? {})))].sort();
const curveShape = (r) => ({ status: r.status, top: keysOf(r.json), list0: keysOf(r.json?.list?.[0]), secs: (r.json?.list?.[0]?.secs ?? r.json?.secs ?? []).length });
const ride = (ath.json?.sportSettings ?? []).find((s) => (s.types ?? []).some((t) => /Ride/.test(t)));

const checks = [
  ['athlete read', ath.status === 200],
  ['cycling sport settings found', !!ride],
  ['42-day curve answered', c42.status === 200],
  ['curve shape is one the parser reads (list[0].secs or top-level secs)', !!(c42.json?.list?.[0]?.secs || c42.json?.secs || (Array.isArray(c42.json?.list) && !c42.json.list.length))],
  ['1-year curve id accepted', c1y.status === 200],
  ['activities read', acts.status === 200 && Array.isArray(acts.json)],
  ['app read ok', app.ok === true],
];

// The repo is public, so its run logs are too: print no personal numbers (no watts, heart rates,
// dates or ride names), only pass/fail, counts by source and field names.
const yes = (b) => (b ? 'yes' : 'no');
const r: Partial<ReturnType<typeof rideCounts>> = app.rides ?? {};
console.log(`## intervals.icu contract check, ${new Date(now).toISOString()}\n`);
console.log('| Check | Result |\n|---|---|');
for (const [name, pass] of checks) console.log(`| ${name} | ${pass ? 'pass' : 'FAIL'} |`);
console.log(`\n**App read:** ok ${yes(app.ok)}; FTP present ${yes(app.ftp)}; FTP date found ${yes(app.ftpSince)}; threshold HR present ${yes(app.lthr)}; threshold HR date found ${yes(app.lthrSince)}`);
console.log(`**Power curve:** window ${app.curve?.window ?? 'none'}; lengths read ${app.curve?.bests?.length ?? 0} of 8`);
console.log(`**Rides counted by the app:** recent ${r.recent ?? 0}, via Strava only ${r.strava ?? 0}, with power ${r.power ?? 0}, Garmin+Strava duplicates ${r.dupes ?? 0}`);
console.log(`**Activities in the last year, by source:** ${JSON.stringify(bySource)}`);
// Strength sessions (for easing ride targets after leg days): counts by type and which fields they carry, never values.
const byType: Loose = {};
for (const a of list) byType[a?.type ?? 'none'] = (byType[a?.type ?? 'none'] ?? 0) + 1;
const strength = list.filter((a) => /weight|strength|^workout$/i.test(a?.type ?? '')); // Garmin strength may arrive as Workout
const sFields: Loose = {};
for (const a of strength) for (const [k, v] of Object.entries(a)) if (v !== null && v !== '' && v !== false) sFields[k] = (sFields[k] ?? 0) + 1;
console.log(`**Activities in the last year, by type:** ${JSON.stringify(byType)}`);
const sMonths: Loose = {}; for (const a of strength) { const m = (a.start_date_local ?? "").slice(0, 7); sMonths[m] = (sMonths[m] ?? 0) + 1; }
console.log(`**Strength or Workout sessions by month:** ${JSON.stringify(sMonths)}`);
console.log(`**Strength sessions:** ${strength.length}; fields they carry (count): ${JSON.stringify(sFields)}`);
// The watch's own files (ADR 0042): do they arrive, can a web page read them, and do any carry counted sets? Yes/no and counts only.
const files = list.filter((a) => a?.source === 'GARMIN_CONNECT' && (strength.includes(a) || a === list.find((x) => x?.source === 'GARMIN_CONNECT')));
const got = await Promise.all(files.map(async (a) => {
  const res = await fetch(`https://intervals.icu/api/v1/activity/${encodeURIComponent(a.id)}/file`, { headers: { Authorization: authHeader(key), Origin: 'https://ejclark.github.io' } });
  const sets = res.ok ? await setsInFile(await res.arrayBuffer()) : null;
  return { ok: res.ok, status: res.status, page: Boolean(res.headers.get('access-control-allow-origin')), fit: sets !== null, sets: Boolean(sets?.length), reps: Boolean(sets?.some((s) => s.reps)) };
}));
const n = (k) => got.filter((g) => g[k]).length;
console.log(`**Watch files:** asked ${got.length}; statuses ${[...new Set(got.map((g) => g.status))].join(', ') || 'none'}; a web page may read ${n('page')}; opened as FIT ${n('fit')}; with counted sets ${n('sets')}; with reps ${n('reps')}`);
console.log(`**By month and source:** ${JSON.stringify(byMonth)}`);
console.log(`**Rides carrying each field:** ${JSON.stringify(fieldHits)}`);
console.log(`**Curve shapes (field names and lengths only):** 42d ${JSON.stringify(curveShape(c42))}; 1y ${JSON.stringify(curveShape(c1y))}`);
console.log(`**History probes (status, curves, lengths per curve):** ${JSON.stringify(probes)}`);
console.log(`**Rides carrying a rolling FTP estimate:** ${list.filter((a) => Number.isFinite(a?.icu_rolling_ftp) && a.icu_rolling_ftp > 0).length}; with a power-model FTP: ${list.filter((a) => Number.isFinite(a?.icu_pm_ftp) && a.icu_pm_ftp > 0).length}`);
// Readiness: whether the screen has something to show and how many lines; never the HRV state or values (health data, public log).
const rv = readinessView(app.wellness ?? [], now, app.ridesWithPower90 ?? 0);
console.log(`**App readiness:** wellness days read ${app.wellness?.length ?? 0}; view shown ${yes(rv)}; enough readings for a normal range ${yes(rv && rv.state !== 'thin')}; lines ${rv?.lines.length ?? 0}`);
console.log(`**Comeback offer against a 200 W setting:** ${yes(comebackOffer({ ftp: 200, eftp: app.eftp, now }))}`);
console.log(`**Wellness:** status ${well.status}; days ${wellDays.length}; days carrying each field ${JSON.stringify(wellHits)}`);
console.log(`**Wellness days with sleep or HRV, by month:** ${JSON.stringify(wellMonths)}`);
console.log(`**Sport settings fields:** ${ride ? keysOf(ride).join(', ') : 'none'}`);
console.log(`**Activity field names seen:** ${fieldNames.join(', ')}`);
process.exit(checks.every(([, p]) => p) ? 0 : 1);
