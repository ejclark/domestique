/** Last night, from Garmin through intervals.icu: how long, and the day's call (readiness.js). No reading, no item. */
import { hrvState, sleepLastNight, dayCall } from '../readiness.js';
import { hoursMinutes } from '../format.js';

const NIGHTS = 14;

/** The last two weeks of sleep, a bar a night, last night lit: is it short for you? '' with fewer than three nights. */
export function nightsSvg(days, localNow) {
  const nights = Array.from({ length: NIGHTS }, (_, i) => {
    const day = new Date(localNow - (NIGHTS - 1 - i) * 86400000).toISOString().slice(0, 10);
    return days.find((d) => d.day === day)?.sleepSecs ?? 0;
  });
  if (nights.filter(Boolean).length < 3) return '';
  const top = Math.max(...nights);
  const w = 400 / NIGHTS;
  const bars = nights.map((s, i) => (s ? `<rect data-kind="${i === NIGHTS - 1 ? 'work' : 'rest'}" x="${(i * w + 2).toFixed(1)}" y="${(200 - (s / top) * 196).toFixed(1)}" width="${(w - 4).toFixed(1)}" height="${((s / top) * 196).toFixed(1)}" rx="4"/>` : ''));
  return `<svg class="td-shape" viewBox="0 0 400 200" preserveAspectRatio="none" role="img" aria-label="Hours slept, last ${NIGHTS} nights, last night at the right">${bars.join('')}</svg>`;
}

export const sleep = {
  id: 'sleep',
  items({ wellness, localNow, ahead }) {
    if (ahead || !wellness?.length) return [];
    const night = sleepLastNight(wellness, localNow);
    const call = dayCall(wellness, localNow);
    if (!night && !call) return [];
    const h = hrvState(wellness, localNow);
    const slept = night ? `Slept ${hoursMinutes(night.secs)}` : null;
    const why = [];
    if (night?.usual) why.push({ icon: 'moon', text: `Your usual is ${hoursMinutes(night.usual)}` });
    if (h.state !== 'thin') why.push({ icon: 'heart', text: `HRV this week ${h.week} ms, your normal is ${h.low} to ${h.high}` });
    return [{ id: 'sleep', icon: 'moon', past: 'last night', short: 'Sleep', name: slept ?? call.words, sub: slept ? call?.words ?? '' : 'From this week’s HRV', why, pic: { wide: nightsSvg(wellness, localNow), cap: 'Hours slept, the last 14 nights' },
      lend: { icon: 'moon', text: slept && call ? `${slept}, ${call.words.toLowerCase()}` : slept ?? call.words } }];
  },
};
