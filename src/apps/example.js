/**
 * The example day (today.html?from=tour): the real Today page on a made-up person's phone, so a visitor sees the systems
 * work together without being asked for their own week first. Same systems, same drawing; only what the page reads is
 * made up, held in memory, and gone when it closes. Nothing is read from or written to the visitor's phone but which
 * stops of the tour they opened, for this visit (sessionStorage), so a ride they tried comes back ticked.
 */
import { WEEK_KEY } from '../today/week.js';
import { pickRide } from '../ride-pick.js';
import { ICU_LAST } from '../icu.js';
import { KEY as LIFT_KEY, memoryStorage } from '../strength/store.js';
import { seen } from './from.js';
import { tab } from '../saved.js';
import { K } from '../saved-keys.js';

const DAY = 86400000;
const MIN = 60000;
/** Where each stop of the day leads on the tour. A system not named here keeps its own button. */
const DOORS = { ride: 'ride.html?from=tour&play=ride', lift: 'strength.html?from=tour' };
const LABELS = { ride: 'Try the ride', lift: 'Try the lift' };
/** In a stranger's words: "5 × 3 min VO2" and "212 to 240 W" meant nothing to four of four simulated visitors (Dec 22). */
const PLAIN = { ride: { sub: 'Five hard 3-minute efforts, with rests', aim: '' }, lift: { sub: 'Whole body, with dumbbells' } };

/** 5:20 in the afternoon today: a night behind it, a ride due and a lift after it. @param {number} nowMs */
export const exampleClock = (nowMs) => new Date(nowMs).setHours(17, 20, 0, 0);

/**
 * @param {{nowMs: number, stops?: string[]}} o stops: what the visitor has opened on this tour
 * @returns {{storage: Storage, history: {list: () => Promise<object[]>}, clock: () => number}}
 */
export function exampleDay({ nowMs, stops = [] }) {
  const now = exampleClock(nowMs);
  const dow = (new Date(now).getDay() + 6) % 7;
  const iso = (ms) => { const d = new Date(ms); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
  const storage = memoryStorage();
  const put = (k, v) => storage.setItem(k, typeof v === 'string' ? v : JSON.stringify(v));
  put(WEEK_KEY, { set: true, ride: { days: [dow, (dow + 2) % 7], at: '17:30', weekend: '17:30' }, lift: { days: [dow, (dow + 1) % 7], at: '19:00', weekend: '19:00' }, work: { days: [], from: '', to: '', back: '' } });
  pickRide(storage, 'vo2', now - DAY);
  put(K.coach, { mode: 'power', anchors: { power: 200, hr: 190 }, anchorsAt: { power: iso(now) } });
  put(ICU_LAST, { read: { wellness: Array.from({ length: 60 }, (_, i) => ({ day: iso(now - i * DAY), hrv: 58 + (i * 3) % 7, rhr: 52, sleepSecs: (7 + ((i * 5) % 9) / 10) * 3600 + (i ? 0 : 40 * MIN / 1000), sleepScore: 82 })) } });
  const back = now - 4 * MIN;
  put(LIFT_KEY, { gearSeen: true, startAt: now - 21 * DAY, sessions: stops.includes('lift') ? [{ dayId: 'a', name: 'Day A', at: back + 2 * MIN, minutes: 36, setsDone: 22, coached: true, lifts: [] }] : [] });
  const rides = [{ id: now - DAY - 60 * MIN, sum: { moveHours: 0.5, title: 'Easy spin', plan: 'Easy spin' } }];
  if (stops.includes('ride')) rides.unshift({ id: back, sum: { moveHours: 47 / 60, title: '5 × 3 min VO2', plan: '5 × 3 min VO2' } });
  return { storage, history: { list: async () => rides }, clock: () => now };
}

/** The day's systems, with their buttons leading on along the tour. */
export const tourSystems = (systems) => systems.map((s) => ({ ...s, items: (ctx) => (s.items(ctx) ?? []).map((x) => (x.go && DOORS[s.id] ? { ...x, ...PLAIN[s.id], go: { label: LABELS[s.id], href: DOORS[s.id] } } : x)) }));

/** The words above it, and the way on to the visitor's own. */
export function exampleHtml(stops = []) {
  const next = stops.includes('ride') && stops.includes('lift') ? 'Both are ticked. The whole day sits in one place, and tomorrow is already planned.'
    : stops.length ? 'What you tried is ticked, and the next thing moved up by itself.' : 'Each app knows what the others are doing. The small lines show how.';
  return `<h1>An example day</h1><span>${next}</span>`;
}

/** What setupToday needs for the tour. */
export const openExample = (session = tab, nowMs = Date.now()) => exampleDay({ nowMs, stops: seen(session) });
