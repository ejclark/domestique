/** Last night, from Garmin through intervals.icu: how long, and the day's call (readiness.js). No reading, no item. */
import { hrvState, sleepLastNight, dayCall } from '../readiness.js';
import { daysAgo } from '../day.js';
import { hoursMinutes } from '../format.js';
import { barsSvg } from './bars.js';

const NIGHTS = 14;

/** The last two weeks of sleep, a bar a night, last night lit: is it short for you? '' with fewer than three nights. */
export function nightsSvg(days, now) {
  const nights = Array.from({ length: NIGHTS }, (_, i) => days.find((d) => daysAgo(d.day, now) === NIGHTS - 1 - i)?.sleepSecs ?? 0);
  return barsSvg(nights, `Hours slept, last ${NIGHTS} nights, last night at the right`);
}

export const sleep = {
  id: 'sleep',
  items({ wellness, nowMs, ahead }) {
    if (ahead || !wellness?.length) return [];
    const night = sleepLastNight(wellness, nowMs);
    const call = dayCall(wellness, nowMs);
    if (!night && !call) return [];
    const h = hrvState(wellness, nowMs);
    const slept = night ? `Slept ${hoursMinutes(night.secs)}` : null;
    const why = [];
    if (night?.usual) why.push({ icon: 'moon', text: `Your usual is ${hoursMinutes(night.usual)}` });
    if (h.state !== 'thin') why.push({ icon: 'heart', text: `HRV, last 7 days: ${h.week} ms, your normal is ${h.low} to ${h.high}` });
    return [{ id: 'sleep', icon: 'moon', past: 'last night', short: 'Sleep', name: slept ?? call.words, sub: slept ? call?.words ?? '' : 'From your HRV over the last 7 days', why, pic: { wide: nightsSvg(wellness, nowMs), cap: 'Hours slept, the last 14 nights' },
      lend: { icon: 'moon', text: slept && call ? `${slept}, ${call.words.toLowerCase()}` : slept ?? call.words } }];
  },
};
