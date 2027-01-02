/**
 * W6, held-out v2 findings (metrics/findings.jsonl): F-44 the summary showed
 * no distance and no calories; F-45 past rides showed no sign of getting
 * fitter. Answer keys worked out from the stated rules: calories = kJ of work
 * (TrainingPeaks, ride-totals.ts), miles from the app's speed estimate
 * (rates.ts virtualMph), the fitness line from trend.ts (3 rides, 14 days,
 * Buchheit's 3%). Read from the screens a blind rider sees where possible.
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { summaryScreen, historyScreen } from '../../tools/ux-eval/screens.mts';
import { rideSummary, summaryParts } from '../../src/summary.ts';
import { workKj, totalsLine } from '../../src/ride-totals.ts';
import { fitnessTrend, trendText, NOT_ENOUGH } from '../../src/trend.ts';
import { RideStats } from '../../src/metrics.ts';
import { virtualMph } from '../../src/rates.ts';
import { htmlToText } from '../../tools/ux-eval/text.mts';

const section = (text, q) => {
  const lines = text.split('\n');
  const i = lines.indexOf(q);
  return lines.slice(i + 1, i + 4);
};
const top = (o) => summaryScreen(o).screen.split('▸ More')[0];

/** An hour at a steady power, one sample a second, with heart rate. */
const steadyHour = (w, hr = 140) => Array.from({ length: 3600 }, (_, i) => ({ t: i * 1000, watts: w, hr }));
const sum = (samples, o: Partial<Parameters<typeof rideSummary>[0]> = {}) => rideSummary({ samples, np: o.np ?? 150, movingMs: samples.length * 1000, ftp: 200, maxHr: 190, lthr: 173, timeZone: 'UTC', ...o });
const topText = (s) => htmlToText(summaryParts(s).top);

/** Which way the fitness was told: by heart rate at one power, or by the same workout. */
type Trend<Kind> = Extract<ReturnType<typeof fitnessTrend>, { kind: Kind }>;

// ---- F-44: distance and calories, one line under the verdict

test('F-44: how far and how many calories on an hour at 150 W, no wheel sensor? A: about 19.1 miles and 540 calories, both estimates from power', () => {
  const samples = steadyHour(150);
  const miles = samples.reduce((m, s) => m + virtualMph(s.watts) / 3600, 0); // 3.6 x cube root of 150 = 19.13 mph for an hour
  const t = topText(sum(samples, { miles, speedEst: true }));
  assert.match(t, /About 19\.1 miles · about 540 calories \(both estimated from your power; miles as if on a flat road\)/);
});

test('F-44: calories equal the kJ the ride stats count (TrainingPeaks: 1 kJ is about 1 Calorie), pauses and gaps counted the same way', () => {
  const samples = [...steadyHour(150).slice(0, 600), { t: 600000, watts: 400, held: true }, { t: 609000, watts: 200 }, { t: 610000, watts: null }];
  const st = new RideStats();
  for (const s of samples) st.add(s);
  assert.equal(workKj(samples), st.snapshot().kj); // 90 kJ + 200 W over a capped 5 s gap = 91 kJ
  assert.equal(Math.round(workKj(samples)), 91);
});

test('F-44: calories round at the half kJ, both sides of the edge', () => {
  assert.match(totalsLine({ miles: null, speedEst: true, kj: 539.49 }), /About 539 calories/);
  assert.match(totalsLine({ miles: null, speedEst: true, kj: 539.5 }), /About 540 calories/);
});

test('F-44: heart rate strap only, no power, no wheel: A: distance and calories need a power reading, no number', () => {
  const a = section(top({ ride: 'strap', profile: 'owner' }), 'How hard was it?');
  assert.ok(a.includes('Distance and calories need a power reading (a smart bike or power pedals)'), a.join('\n'));
  assert.doesNotMatch(a.join('\n'), /\d+ calories/);
  const strap = sum(steadyHour(null).map((s) => ({ ...s, watts: null })), { np: null });
  assert.equal(strap.kj, null); // missing power is not zero work (LESSONS: missing read as zero)
});

test('F-44: a wheel sensor measures miles; power still gives calories, and only the calories say estimate', () => {
  const t = topText(sum(steadyHour(150), { miles: 18.04, speedEst: false }));
  assert.match(t, /18\.0 miles · about 540 calories \(calories estimated from your power\)/);
  assert.doesNotMatch(t, /About 18\.0 miles/);
});

test('F-44: a wheel sensor and no power: miles shown, calories need power', () => {
  const t = topText(sum(steadyHour(null).map((s) => ({ ...s, watts: null })), { np: null, miles: 12.3, speedEst: false }));
  assert.match(t, /12\.3 miles · calories need a power reading \(a smart bike or power pedals\)/);
});

test('F-44: distance under 0.05 miles is too short to say (both sides); calories alone then', () => {
  assert.match(topText(sum(steadyHour(150), { miles: 0.049, speedEst: true })), /About 540 calories \(estimated from your power\)/);
  assert.match(topText(sum(steadyHour(150), { miles: 0.05, speedEst: true })), /About 0\.1 miles · about 540 calories/);
});

test('F-44: the verdict stays the first answer to "How hard was it?"; totals come right under it; More no longer repeats the distance', () => {
  const screen = summaryScreen({ ride: 'steady' }).screen;
  const a = section(screen.split('▸ More')[0], 'How hard was it?');
  assert.match(a[0], /^Moderate ride/);
  assert.match(a[1], /^About 18\.7 miles · about 512 calories/); // 60 min: 10 at 120 W, 40 at 156 W, 10 at 110 W = 512.4 kJ
  const more = screen.split('\n▸ More\n')[1];
  assert.doesNotMatch(more, /mi\s*distance/);
});

test('F-44: a ride saved before the totals line keeps its distance under More and gets no "needs power" claim', () => {
  const s = sum(steadyHour(150), { miles: 19.1, speedEst: true });
  delete s.kj;
  const { top: t, more } = summaryParts(s);
  assert.doesNotMatch(htmlToText(t), /calories/);
  assert.match(htmlToText(more), /19\.1\s*mi\s*distance, est\./);
});

// ---- F-45: am I getting fitter, at the top of past rides

const DAY = 86400000;
const NOW = Date.UTC(2026, 11, 18, 12);
const hrRide = (daysAgo, hr, watts = 150) => ({ id: NOW - daysAgo * DAY, sum: { hrAt: { [watts]: hr } } });

test('F-45: no rides, no line (the empty hint speaks); one or two rides: not enough rides yet to tell', () => {
  assert.equal(trendText(fitnessTrend([], NOW)), '');
  assert.equal(trendText(fitnessTrend([hrRide(20, 150), hrRide(0, 140)], NOW)), NOT_ENOUGH);
  assert.match(NOT_ENOUGH, /^Not enough rides yet to tell if you’re getting fitter\./);
});

test('F-45: three rides at the same steady power need 14 days from first to last, both sides of the edge', () => {
  const at = (span) => fitnessTrend([hrRide(span, 150), hrRide(span / 2, 146), hrRide(0, 140)], NOW);
  assert.equal(at(13.99).kind, 'none');
  assert.equal(at(14).kind, 'hr');
});

test('F-45: heart rate at a steady 150 W fell 150 to 140 over 3 rides: A: getting fitter, with the numbers and dates, Buchheit named', () => {
  const t = trendText(fitnessTrend([hrRide(28, 150), hrRide(14, 146), hrRide(0, 140)], NOW), 'UTC');
  assert.equal(t, 'Getting fitter: at a steady 150 W your heart rate fell from 150 to 140 (Nov 20 to Dec 18, 3 rides). A lower heart rate at the same power is a sign of better fitness (Buchheit).');
});

test('F-45: Buchheit\'s 3% day-to-day noise: 200 to 194 (-3.0%) counts as fitter, 200 to 195 (-2.5%) as about the same', () => {
  const t = (last) => trendText(fitnessTrend([hrRide(28, 200), hrRide(14, 198), hrRide(0, last)], NOW), 'UTC');
  assert.match(t(194), /^Getting fitter:/);
  assert.match(t(195), /^About the same fitness: .* was 200 then 195 .*varies by about 3%/);
  assert.match(t(206), /^No sign of getting fitter yet: .*rose from 200 to 206.*doesn’t mean less fit/);
  assert.match(t(205), /^About the same fitness:/);
});

test('F-45: rides older than 90 days don\'t count; the power held on the most rides wins', () => {
  assert.equal(fitnessTrend([hrRide(120, 150), hrRide(60, 146), hrRide(0, 140)], NOW).kind, 'none');
  const t = fitnessTrend([hrRide(30, 150, 150), hrRide(20, 148, 150), hrRide(0, 140, 150), hrRide(30, 120, 120), hrRide(15, 118, 120), hrRide(10, 117, 120), hrRide(0, 116, 120)], NOW) as Trend<'hr'>;
  assert.equal(t.watts, 120);
  assert.equal(t.rides, 4);
});

test('F-45: no steady power repeated, but the same workout 3 times over 14 days: A: watts per interval, first run to latest, no verdict word', () => {
  const wk = (daysAgo, intervals) => ({ id: NOW - daysAgo * DAY, sum: { plan: '5 × 3 min VO2', intervals } });
  const t = trendText(fitnessTrend([wk(21, [230, 230, 232, 230, 228]), wk(10, [236]), wk(0, [242, 242, 242, 242, 242])], NOW), 'UTC');
  assert.equal(t, 'More power on the same workout: 12 W more per interval on 5 × 3 min VO2 than your first run (230 W to 242 W, Nov 27 to Dec 18, 3 rides).');
  const two = fitnessTrend([wk(21, [230]), wk(0, [242])], NOW);
  assert.equal(two.kind, 'none');
  const same = trendText(fitnessTrend([wk(21, [230]), wk(10, [231]), wk(0, [230])], NOW), 'UTC');
  assert.match(same, /^Same power on the same workout: the same watts per interval on 5 × 3 min VO2 as your first run/);
});

test('F-45: the past-rides screen leads with the fitness line: four rides two days apart say not enough yet; twelve a week apart give a sign', () => {
  const short = historyScreen({}).screen.split('\n');
  assert.equal(short[2], NOT_ENOUGH);
  assert.match(short[3], /^\[button: Fri, Dec 18/);
  const long = historyScreen({ rides: 12, spacing: 7 }).screen.split('\n');
  assert.match(long[2], /^(Getting fitter|About the same fitness|No sign of getting fitter yet): at a steady \d+ W/);
  assert.doesNotMatch(historyScreen({ rides: 0 }).screen, /getting fitter/);
});

test('F-45 edges: a ride exactly 90 days ago or exactly now counts; 90 days and a minute ago does not; a missing heart rate is skipped', () => {
  const three = (oldest) => fitnessTrend([hrRide(oldest, 150), hrRide(10, 146), hrRide(0, 140)], NOW);
  assert.equal(three(90).kind, 'hr');
  assert.equal(three(90 + 1 / 1440).kind, 'none');
  assert.equal(fitnessTrend([hrRide(30, 150), hrRide(10, 0), hrRide(0, 140)], NOW).kind, 'none'); // a 0 is no reading
  assert.equal(fitnessTrend([hrRide(30, 150), hrRide(10, 146), hrRide(-1, 140)], NOW).kind, 'none'); // a future date is a clock error
});

test('F-45: a higher steady power held on more rides replaces a lower one; on a tie the higher power wins', () => {
  const more = fitnessTrend([hrRide(30, 120, 120), hrRide(15, 118, 120), hrRide(0, 116, 120), hrRide(30, 150, 160), hrRide(20, 148, 160), hrRide(10, 146, 160), hrRide(0, 144, 160)], NOW) as Trend<'hr'>;
  assert.equal(more.watts, 160);
  const tie = fitnessTrend([hrRide(30, 120, 120), hrRide(15, 118, 120), hrRide(0, 116, 120), hrRide(30, 150, 160), hrRide(15, 148, 160), hrRide(0, 146, 160)], NOW) as Trend<'hr'>;
  assert.equal(tie.watts, 160);
});

test('F-45: the change is read to a tenth of a percent, as the summary\'s own heart-rate-at-power line reads it: 337 to 347 (+2.97%) counts as 3%', () => {
  assert.match(trendText(fitnessTrend([hrRide(28, 337), hrRide(14, 340), hrRide(0, 347)], NOW), 'UTC'), /^No sign of getting fitter yet:/);
  assert.match(trendText(fitnessTrend([hrRide(28, 340), hrRide(14, 340), hrRide(0, 350)], NOW), 'UTC'), /^About the same fitness:/); // +2.94%
});

test('F-45 workouts: watts per interval are rounded means; 1 W more is said as 1 W; a ride with no plan is not a workout; a tie goes to the workout ridden last', () => {
  const wk = (daysAgo, intervals, plan = '5 × 3 min VO2') => ({ id: NOW - daysAgo * DAY, sum: { plan, intervals } });
  const one = trendText(fitnessTrend([wk(21, [230, 231]), wk(10, [231]), wk(0, [232, 232])], NOW), 'UTC');
  assert.match(one, /^More power on the same workout: 1 W more per interval on 5 × 3 min VO2 than your first run \(231 W to 232 W,/);
  const less = trendText(fitnessTrend([wk(21, [232]), wk(10, [231]), wk(0, [231])], NOW), 'UTC');
  assert.match(less, /^Less power on the same workout: 1 W less per interval/);
  assert.equal(fitnessTrend([wk(21, [230], null), wk(10, [231], null), wk(0, [232], null)], NOW).kind, 'none');
  const tie = fitnessTrend([wk(30, [200], 'A'), wk(20, [200], 'A'), wk(15, [200], 'A'), wk(28, [250], 'B'), wk(14, [250], 'B'), wk(1, [250], 'B')], NOW) as Trend<'workout'>;
  assert.equal(tie.plan, 'B');
  const older = fitnessTrend([wk(30, [200], 'A'), wk(10, [200], 'A'), wk(1, [200], 'A'), wk(28, [250], 'B'), wk(20, [250], 'B'), wk(14, [250], 'B')], NOW) as Trend<'workout'>;
  assert.equal(older.plan, 'A'); // B, listed second, was last ridden 14 days ago
});
