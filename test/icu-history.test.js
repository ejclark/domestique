// How your bests changed, from intervals.icu (Eric, Dec 19). Rider questions:
// Is my FTP estimate going up or down, and how far is my setting from it?
// How did my bests at 1 min, 10 min, 20 min and an hour change, quarter by quarter?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { quarters, historyPath, parseHistory, eftpPoints, eftpWords, historyRows, historyEmpty } from '../src/icu-history.js';

const NOW = Date.UTC(2026, 11, 19, 16);

test('the last four calendar quarters, oldest first, the newest cut at today, with the year where it helps', () => {
  const q = quarters(NOW);
  assert.deepEqual(q.map((x) => x.id), ['r.2026-01-01.2026-03-31', 'r.2026-04-01.2026-06-30', 'r.2026-07-01.2026-09-30', 'r.2026-10-01.2026-12-19']);
  assert.deepEqual(q.map((x) => x.label), ['Jan–Mar 2026', 'Apr–Jun', 'Jul–Sep', 'Oct–Dec']);
  assert.equal(historyPath(q), '/power-curves.json?type=Ride&curves=r.2026-01-01.2026-03-31,r.2026-04-01.2026-06-30,r.2026-07-01.2026-09-30,r.2026-10-01.2026-12-19');
  const feb = quarters(Date.UTC(2027, 1, 3));
  assert.deepEqual(feb.map((x) => x.label), ['Apr–Jun 2026', 'Jul–Sep', 'Oct–Dec', 'Jan–Mar 2027']);
  assert.equal(feb[3].to, '2027-02-03');
  assert.equal(feb[0].to, '2026-06-30');
});

test('bests per quarter are matched by curve id, read from watts, and a quarter without rides holds nothing', () => {
  const q = quarters(NOW);
  const json = { list: [
    { id: q[1].id, secs: [60, 600, 1200, 3600], watts: [340, 240, 214, 186], values: [1, 1, 1, 1] },
    { id: q[0].id, secs: [60, 1200], watts: [300, 200] },
    { id: q[2].id, secs: [60, 600, 1200], watts: [320, 230, 205] },
  ] };
  const h = parseHistory(json, q);
  assert.deepEqual(h[0], { label: 'Jan–Mar 2026', bests: { 60: 300, 600: null, 1200: 200, 3600: null } });
  assert.deepEqual(h[1].bests, { 60: 340, 600: 240, 1200: 214, 3600: 186 });
  assert.deepEqual(h[3].bests, { 60: null, 600: null, 1200: null, 3600: null });
  assert.equal(historyEmpty(h), false);
  assert.equal(historyEmpty(parseHistory({ list: [] }, q)), true);
  assert.equal(historyEmpty(null), true);
  // no ids but one curve per quarter: matched by order
  const byOrder = parseHistory({ list: q.map((_, i) => ({ secs: [60], watts: [300 + i] })) }, q);
  assert.deepEqual(byOrder.map((x) => x.bests[60]), [300, 301, 302, 303]);
});

test('rows show the change from the last quarter that had a ride, and skip empty quarters', () => {
  const rows = historyRows([
    { label: 'A', bests: { 60: 300, 600: null, 1200: 200, 3600: null } },
    { label: 'B', bests: { 60: 340, 600: 240, 1200: 214, 3600: 186 } },
    { label: 'C', bests: { 60: null, 600: null, 1200: null, 3600: null } },
    { label: 'D', bests: { 60: 320, 600: 230, 1200: 205, 3600: null } },
  ]);
  assert.deepEqual(rows.map((r) => r.name), ['1 min', '10 min', '20 min', '1 hour']);
  assert.deepEqual(rows[0].cells.map((c) => [c.w, c.change]), [[300, null], [340, 40], [null, null], [320, -20]]);
  assert.deepEqual(rows[1].cells.map((c) => c.change), [null, null, null, -10]);
});

test('estimated FTP after each readable ride, oldest first; Strava-only rides and rides without it are left out', () => {
  const acts = [
    { start_date_local: '2026-09-11T17:00:00', source: 'GARMIN_CONNECT', icu_rolling_ftp: 171.6 },
    { start_date_local: '2026-04-12T12:46:00', source: 'GARMIN_CONNECT', icu_rolling_ftp: 186 },
    { start_date_local: '2026-01-10T12:00:00', source: 'STRAVA', icu_rolling_ftp: 199 },
    { start_date_local: '2026-05-01T12:00:00', source: 'GARMIN_CONNECT' },
  ];
  assert.deepEqual(eftpPoints(acts), [{ day: '2026-04-12', w: 186 }, { day: '2026-09-11', w: 172 }]);
});

test('the headline names the peak, where it stands after the last ride with power, and the gap to the FTP setting', () => {
  const pts = [{ day: '2026-03-21', w: 170 }, { day: '2026-04-12', w: 186 }, { day: '2026-09-11', w: 172 }];
  assert.equal(eftpWords(pts, 200).text, 'Estimated FTP peaked at 186 W on Apr 12 and was 172 W after your last ride with power, on Sep 11. Your FTP setting is 200 W, 28 W above that estimate.');
  assert.equal(eftpWords(pts, 175).text, 'Estimated FTP peaked at 186 W on Apr 12 and was 172 W after your last ride with power, on Sep 11.');
  assert.equal(eftpWords([{ day: '2026-04-12', w: 186 }], null).text, 'Estimated FTP peaked at 186 W on Apr 12 and that is where it stands.');
  assert.match(eftpWords([], 200).text, /No estimated FTP yet/);
});
