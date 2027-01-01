/**
 * Which day is it for the rider? "It's 8 in the evening. Is a hard session fine, after the night I had?" The app asked
 * Greenwich, where it was already tomorrow, so from 6 PM in Iowa (7 PM in summer) last night's short sleep was gone and a
 * moderate day became a hard one. And with no sleep in at all: does the screen say so, or does it sound as if it had counted it?
 * The nights are made up.
 */
import test from 'node:test';
import assert from 'node:assert/strict';
import { daysAgo, localDay } from '../../src/day.ts';
import { dayCall, hrvState, readinessView, sleepLastNight, within } from '../../src/readiness.ts';
import { recoveryData } from '../../src/ready-parts.ts';
import { comebackState } from '../../src/comeback.ts';
import { quarters } from '../../src/icu-history.ts';
import { readDay } from '../../src/today/main.ts';
import { nightsSvg, sleep } from '../../src/today/sleep.ts';
import { memoryStorage } from '../../src/strength/store.ts';

/** As if the phone were there; put back afterwards. */
const inZone = (zone, fn) => {
  const was = process.env.TZ;
  process.env.TZ = zone;
  try { return fn(); } finally { if (was === undefined) delete process.env.TZ; else process.env.TZ = was; }
};
const back = (day, n) => new Date(Date.parse(`${day}T00:00:00Z`) - n * 86400000).toISOString().slice(0, 10);
/** 90 nights up to `day`: 7 h 30 min each and 5 h last night; HRV steady but for the days `odd` names. */
const nights = (day, { last = 18000, odd = {} }: { last?: number; odd?: any } = {}) => Array.from({ length: 90 }, (_, i) => 89 - i).map((n) => ({ day: back(day, n), hrv: odd[n] ?? 48 + (n % 5), rhr: 50, sleepSecs: n ? 27000 : last, sleepScore: null }));

/** Days with an evening in which Greenwich is a day ahead, days whose morning it is still behind, and the days the clocks change, on both sides of the world. */
const DAYS = {
  'America/Chicago': ['2026-12-26', '2026-07-08', '2027-03-13', '2027-03-14', '2027-03-15', '2026-10-31', '2026-11-01', '2026-11-02'],
  'Pacific/Auckland': ['2026-12-26', '2026-07-08', '2027-04-03', '2027-04-04', '2027-04-05', '2026-09-26', '2026-09-27', '2026-09-28'],
  'Europe/Berlin': ['2026-12-26', '2027-03-28', '2026-10-25'],
  UTC: ['2026-12-26'],
};
/** Every half hour of a day by the clock on the wall there, and its first and last minute. */
const moments = (day) => {
  const [y, m, d] = day.split('-').map(Number);
  const [from, to] = [new Date(y, m - 1, d).getTime(), new Date(y, m - 1, d + 1).getTime()];
  return [...Array.from({ length: Math.round((to - from) / 1800000) }, (_, i) => from + i * 1800000), to - 60000, to - 1];
};

test('Q: Does what the app tells me about today hold all day, wherever I am, the days the clocks change too?', () => {
  for (const [zone, list] of Object.entries(DAYS)) inZone(zone, () => {
    for (const day of list) {
      const rows = nights(day);
      const all = moments(day);
      if (zone === 'America/Chicago') assert.equal(all.length - 2, { '2027-03-14': 46, '2026-11-01': 50 }[day] ?? 48, 'the zone is really in force');
      const first = JSON.stringify(readinessView(rows, all[0], 12));
      for (const now of all) {
        const at = `${zone}, ${new Date(now)}`;
        assert.equal(localDay(now), day, at);
        assert.deepEqual([sleepLastNight(rows, now)?.secs, sleepLastNight(rows, now)?.usual, dayCall(rows, now).call], [18000, 27000, 'moderate'], at);
        const v = readinessView(rows, now, 12);
        assert.equal(v.glance.summary, 'Moderate session · HRV normal, short sleep 5 h 00 min', at);
        assert.ok(v.lines.includes('Sleep last night: 5 h 00 min; your usual is 7 h 30 min.'), `${at}: ${v.lines}`);
        assert.equal(JSON.stringify(v), first, at);
        const { sleep: hours, verdict, restingHr } = recoveryData(rows, now).recovery;
        assert.deepEqual([hours, verdict.words, restingHr], [5, 'Moderate session', 50], at);
      }
    }
  });
});

test('Q: Which nights count as this week, the last 30 days and the last 60? The same ones at 1 AM and 11 PM, today the first of them', () => {
  for (const [zone, list] of Object.entries(DAYS)) inZone(zone, () => {
    for (const day of list) for (const now of moments(day)) {
      const rows = [...nights(day), { day: back(day, -1), hrv: 99, rhr: 99, sleepSecs: 99 }]; // tomorrow's row, however it came
      for (const n of [7, 30, 60]) {
        const got = within(rows, 'hrv', n, now).map((d) => d.day);
        assert.deepEqual([got.length, got[0], got.at(-1)], [n, back(day, n - 1), day], `${zone}, ${new Date(now)}, ${n} days`);
      }
    }
  });
});

test('Q: How far back does my usual reach? Sleep 30 days, resting heart rate 60, to the day, in the evening too', () => {
  inZone('America/Chicago', () => {
    const at = [7, 20].map((h) => new Date(2026, 11, 26, h).getTime());
    const on = (days, field, v) => days.map((n) => ({ day: back('2026-12-26', n), hrv: null, rhr: null, sleepSecs: null, sleepScore: null, [field]: v })).reverse();
    const run = (n) => Array.from({ length: n }, (_, i) => i + 1);
    for (const now of at) {
      const usual = (oldest) => sleepLastNight([...on([...run(13), oldest], 'sleepSecs', 27000), ...on([0], 'sleepSecs', 26000)], now).usual;
      assert.deepEqual([usual(29), usual(30)], [27000, null], 'fourteen nights make a usual, the 30th day back is outside');
      const resting = (oldest) => readinessView(on([0, ...run(12), oldest], 'rhr', 50), now, 0).lines.some((l) => l.startsWith('Resting'));
      assert.deepEqual([resting(59), resting(60)], [true, false], 'and the 60th for the resting heart rate');
    }
  });
});

test('Q: I open it before breakfast. Is this morning’s HRV in this week’s average already?', () => {
  inZone('America/Chicago', () => {
    const rows = nights('2026-12-26', { odd: { 0: 90 } });
    const at = (h) => hrvState(rows, new Date(2026, 11, 26, h).getTime());
    assert.ok(at(5).week > at(5).usual, 'this morning’s high reading counts');
    for (const h of [0, 5, 13, 18, 23]) assert.deepEqual(at(h), at(5), `${h}:00`);
  });
});

test('Q: Did I sleep badly last night, or the night before? At midnight a new day begins, with its night still to come', () => {
  for (const zone of ['America/Chicago', 'Pacific/Auckland']) inZone(zone, () => {
    const rows = nights('2026-12-26');
    const midnight = new Date(2026, 11, 27).getTime();
    assert.equal(dayCall(rows, midnight - 1).call, 'moderate', zone);
    assert.equal(sleepLastNight(rows, midnight), null, zone);
    assert.deepEqual([daysAgo('2026-12-26', midnight - 1), daysAgo('2026-12-26', midnight), daysAgo('2026-12-28', midnight)], [0, 1, -1], zone);
  });
});

test('Q: Does the Today page tell the same story in the evening?', () => {
  for (const zone of ['America/Chicago', 'Pacific/Auckland']) inZone(zone, () => {
    const rows = nights('2026-12-26');
    for (const h of [0, 7, 17, 18, 23]) {
      const nowMs = new Date(2026, 11, 26, h, 59).getTime();
      const [row] = sleep.items(readDay({ storage: memoryStorage(), rides: [], wellness: rows, nowMs }));
      assert.deepEqual([row.name, row.sub], ['Slept 5 h 00 min', 'Moderate session'], `${zone} ${h}:59`);
      assert.equal(nightsSvg(rows, nowMs), nightsSvg(rows, new Date(2026, 11, 26, 12).getTime()), `${zone} ${h}:59, the bars`);
    }
  });
});

test('Q: My quarters: does the new one wait for the new year here?', () => {
  inZone('America/Chicago', () => {
    assert.deepEqual(quarters(new Date(2026, 11, 31, 20).getTime()).map((q) => q.to).slice(-1), ['2026-12-31']);
    assert.equal(quarters(new Date(2027, 0, 1, 0, 1).getTime()).at(-1).id, 'r.2027-01-01.2027-01-01');
  });
});

test('Q: I took the easier FTP at 8 in the evening. Which day does it say I did?', () => {
  for (const zone of ['America/Chicago', 'Pacific/Auckland']) inZone(zone, () => {
    for (const h of [0, 7, 20, 23]) {
      const cb = { from: 200, to: 180, at: new Date(2026, 11, 1, h).getTime() };
      assert.match(comebackState(cb, new Date(2026, 11, 2).getTime()).text, /Retest around Dec (\d+):/, `${zone} ${h}:00`);
      assert.equal(comebackState(cb, new Date(2026, 11, 2).getTime()).text, comebackState({ ...cb, at: new Date(2026, 11, 1, 12).getTime() }, new Date(2026, 11, 2).getTime()).text, `${zone} ${h}:00`);
      assert.match(comebackState(cb, new Date(2027, 1, 20).getTime()).text, /since Dec 1\./, `${zone} ${h}:00`);
    }
  });
});

test('Q: My watch hasn’t sent last night’s sleep. Does the screen say so, or does it sound as if it had counted it?', () => {
  inZone('America/Chicago', () => {
    const now = new Date(2026, 11, 26, 7).getTime();
    const v = readinessView(nights('2026-12-26', { last: null }), now, 12);
    assert.equal(v.head, "Suggested today: a hard session is fine by your HRV. Last night's sleep hasn't come in yet, so it isn't counted.");
    assert.equal(v.glance.summary, "Hard session is fine · HRV normal, last night's sleep not in yet");
    assert.ok(v.lines.includes('Sleep on Dec 25: 7 h 30 min.'), String(v.lines));
    assert.equal(v.lines.filter((l) => /come in/.test(l)).length, 0, 'said once, in the headline');
    // it is in: not a word of it
    const inNow = readinessView(nights('2026-12-26', { last: 27600 }), now, 12);
    assert.equal(inNow.head, 'Suggested today: a hard session is fine.');
    assert.equal(inNow.glance.summary, 'Hard session is fine · HRV normal, slept 7 h 40 min');
    // a low HRV means an easy day whatever the sleep, and the missing night is still named
    const low = readinessView(nights('2026-12-26', { last: null, odd: Object.fromEntries([0, 1, 2, 3, 4, 5, 6].map((n) => [n, 38])) }), now, 12);
    assert.equal(low.head, 'Suggested today: an easy ride or rest.');
    assert.equal(low.glance.summary, "Easy ride or rest · HRV low, last night's sleep not in yet");
    assert.ok(low.lines.includes("Sleep on Dec 25: 7 h 30 min. Last night's hasn't come in yet."), String(low.lines));
    // no sleep from this watch, ever: the headline still says what the call rests on, and no line is made up
    const none = readinessView(nights('2026-12-26').map((d) => ({ ...d, sleepSecs: null })), now, 12);
    assert.match(none.head, /by your HRV\. Last night's sleep hasn't come in yet/);
    assert.ok(!none.lines.some((l) => l.startsWith('Sleep')));
  });
});
