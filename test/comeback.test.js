// Comeback zones (coordinator brief, Dec 19). Rider questions: Why are my targets
// lower? What was I on before? When do I test again? Can I go back?
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { comebackOffer, comebackState, easeNow, isEased, READ_FRESH, GAP_DAYS, RETEST_DAYS } from '../src/comeback.js';
import { SOURCES } from '../src/sources.js';

const NOW = Date.UTC(2026, 11, 19, 15);
const DAY = 86400000;
const pts = [{ day: '2026-04-12', w: 186 }, { day: '2026-09-11', w: 154 }];

test('after a long break with the estimate well under the setting, offer the estimate with a plain reason', () => {
  const o = comebackOffer({ ftp: 200, eftp: pts, now: NOW });
  assert.equal(o.estimate, 154);
  assert.equal(o.from, 200);
  assert.equal(o.gapDays, 99);
  assert.equal(o.label, 'Use 154 W for 2 to 3 weeks');
  assert.equal(o.keep, 'Keep 200 W');
  assert.equal(o.text, "Your last ride with power was Sep 11, 3 months ago. intervals.icu estimated 154 W after it, and your targets use 200 W, so they'd likely feel too hard. 154 W may still be a little high after the break. Heart rate zones don't change.");
});

test('no offer when riding recently, when the estimate is close, or with nothing to go on', () => {
  const at = (days) => new Date(NOW - days * DAY).toISOString().slice(0, 10);
  assert.equal(comebackOffer({ ftp: 200, eftp: [{ day: at(GAP_DAYS - 1), w: 154 }], now: NOW }), null);
  assert.ok(comebackOffer({ ftp: 200, eftp: [{ day: at(GAP_DAYS), w: 154 }], now: NOW }));
  assert.match(comebackOffer({ ftp: 200, eftp: [{ day: at(GAP_DAYS), w: 154 }], now: NOW }).text, /, 4 weeks ago\./);
  assert.match(comebackOffer({ ftp: 200, eftp: [{ day: at(59), w: 154 }], now: NOW }).text, /, 8 weeks ago\./);
  assert.match(comebackOffer({ ftp: 200, eftp: [{ day: at(60), w: 154 }], now: NOW }).text, /, 2 months ago\./);
  assert.equal(comebackOffer({ ftp: 200, eftp: [{ day: at(90), w: 190 }], now: NOW }), null); // exactly 5% under
  assert.ok(comebackOffer({ ftp: 200, eftp: [{ day: at(90), w: 189 }], now: NOW }));
  assert.equal(comebackOffer({ ftp: 150, eftp: pts, now: NOW }), null); // already below the estimate
  assert.equal(comebackOffer({ ftp: 200, eftp: [], now: NOW }), null);
  assert.equal(comebackOffer({ ftp: 0, eftp: pts, now: NOW }), null);
  assert.equal(comebackOffer({ ftp: 200, eftp: undefined, now: NOW }), null);
});

test('once used, it says what you were on and when to retest; on the retest day it asks for the test', () => {
  const cb = { from: 200, to: 154, at: NOW };
  assert.deepEqual(comebackState(cb, NOW), { due: false, text: 'Eased from 200 W after your break: intervals.icu estimated 154 W from your last ride with power. Retest around Jan 5: an FTP test (Peloton has one), or a few hard rides so intervals.icu updates its estimate.' });
  assert.equal(comebackState(cb, NOW + RETEST_DAYS * DAY - 1).due, false);
  assert.deepEqual(comebackState(cb, NOW + RETEST_DAYS * DAY), { due: true, text: "You've ridden by 154 W since Dec 19. Retest now: an FTP test (Peloton has one), or a few hard rides so intervals.icu updates its estimate." });
});

test('the detraining source is in the registry', () => {
  assert.ok(SOURCES.detraining?.url);
});

test('the gap is exactly 28 days and the wording rounds to the nearest week or month', () => {
  const at = (days) => new Date(NOW - days * DAY).toISOString().slice(0, 10);
  assert.equal(GAP_DAYS, 28);
  assert.match(comebackOffer({ ftp: 200, eftp: [{ day: at(38), w: 150 }], now: NOW }).text, /, 5 weeks ago\./); // 5.4 weeks
  assert.match(comebackOffer({ ftp: 200, eftp: [{ day: at(137), w: 150 }], now: NOW }).text, /, 5 months ago\./); // 4.5 months rounds up
  assert.match(comebackOffer({ ftp: 200, eftp: [{ day: at(365), w: 150 }], now: NOW }).text, /, 12 months ago\./);
  assert.equal(comebackOffer({ ftp: NaN, eftp: pts, now: NOW }), null);
  assert.equal(comebackOffer({ ftp: -5, eftp: pts, now: NOW }), null);
  assert.ok(comebackOffer({ ftp: 1000, eftp: pts, now: NOW }));
});

test('it eases by itself once per break, and never over the rider: taken back, set aside, or an FTP set since', () => {
  const o = comebackOffer({ ftp: 200, eftp: pts, now: NOW });
  const last = Date.parse(`${o.lastDay}T12:00:00Z`);
  assert.equal(easeNow(o, {}, last - DAY), true);
  assert.equal(easeNow(o, {}, null), true, 'an FTP with no date: the estimate is what we know');
  assert.equal(easeNow(o, {}, last + 1), false, 'set after the last ride: it knows better');
  assert.equal(easeNow(o, { skip: `${o.lastDay}:154` }), false, 'taken back or kept: not again for this break');
  assert.equal(easeNow(o, { skip: '2025-01-01:140' }), true, 'an older break says nothing about this one');
  assert.equal(easeNow(o, { from: 200, to: 154, at: last }), false, 'eased already, and FTP typed since');
  assert.equal(easeNow(o, { from: 220, to: 180, at: last - DAY }), true);
  assert.equal(easeNow(o, {}, null, READ_FRESH + 1), false, 'a read from weeks ago has not seen the rides since');
  assert.equal(easeNow(null, {}), false);
  assert.deepEqual([isEased({ to: 154 }, 154), isEased({ to: 154 }, 200), isEased({}, 200)], [true, false, false]);
});
