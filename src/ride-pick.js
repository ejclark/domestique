/**
 * What should I ride today: the one answer (ADR 0150), for the Today page and the ride page.
 *
 * It is the workout picked last, unless last night's sleep or this week's heart rate variability says easier. That call is
 * readiness.js dayCall's; nothing is judged here. Then the ride is the easy or the moderate one, and the picked one is a press
 * away. Pressing it, or any other workout, is the rider's word for the day. What was picked is kept as it was, so it is back
 * by itself on a day that allows it.
 *
 * Once the ride page shows a ride it stays (`holdPick`), though last night's sleep may come in a moment later. What the new nights say
 * is offered beside it (`newPick`), and a press takes it (`takeNew`).
 */
import { dayCall } from './readiness.js';
import { localDay } from './day.js';
import { PLANS, topZone } from './plan.js';
import { K } from './saved-keys.js';

/** For each call that holds back: the hardest zone it allows (0 is Z1; the cards call Z1 and Z2 easy, Z3 moderate), the ride it gives, and why. */
const HOLDS = {
  easy: { top: 1, key: 'recovery', why: 'your HRV is low' },
  moderate: { top: 2, key: 'tempo', why: 'you slept short' },
};

/** The nights this phone last read from intervals.icu. */
export function keptWellness(storage) {
  try {
    const kept = JSON.parse(storage.getItem(K.icuLast));
    return kept?.nights ?? kept?.good?.wellness ?? kept?.read?.wellness ?? [];
  } catch {
    return [];
  }
}

/** Today reads the nights alone: kept beside the ride page's own last read, so that page opens on the same ride. Its next good read takes their place (icu-ui.js). */
export function keepNights(storage, nights) {
  let kept = null;
  try { kept = JSON.parse(storage.getItem(K.icuLast)); } catch { /* unreadable: begun anew */ }
  storage.setItem(K.icuLast, JSON.stringify({ read: null, good: null, ...kept, nights }));
}

/** The ride this page shows, or null where nothing is held (Today, which draws itself once it has read). */
let held = null;

const known = (key) => (Object.hasOwn(PLANS, key ?? '') ? key : 'steady');

/**
 * @param {Storage} storage @param {{wellness?: object[], now?: number}} [o] wellness: nights fresher than the ones this phone kept
 * @returns {{key: string, picked: string, why: string}} key: today's ride; picked: the workout picked last; why: what made them differ, or ''
 */
export function ridePick(storage, o) {
  return held && !o ? held : asked(storage, o);
}

function asked(storage, { wellness = keptWellness(storage), now = Date.now() } = {}) {
  const picked = known(storage.getItem(K.plan)); // the one place that reads it
  const at = Number(storage.getItem(K.planAt));
  const hold = at && localDay(at) === localDay(now) ? null : HOLDS[dayCall(wellness, now)?.call];
  return hold && topZone(PLANS[picked].steps) > hold.top ? { key: hold.key, picked, why: hold.why } : { key: picked, picked, why: '' };
}

/** The ride page is about to show its ride: from now on only a press changes it. @returns {ReturnType<typeof ridePick>} */
export const holdPick = (storage, now = Date.now()) => (held = asked(storage, { now }));

/** What the nights read since then say, where that is another ride; else null. @returns {ReturnType<typeof ridePick>|null} */
export function newPick(storage, now = Date.now()) {
  const fresh = held && asked(storage, { now });
  return fresh && fresh.key !== held.key ? { ...fresh, why: fresh.why || 'your sleep and HRV allow it' } : null;
}

/** He took it: the page goes by the new nights. What he picked last stays as it was. */
export const takeNew = holdPick;

/** The rider picked a workout: it is the ride for today, whatever the night was. */
export function pickRide(storage, key, now = Date.now()) {
  if (held?.why && key === held.key) return; // the easier ride, already on the screen: pressing its card again is no new pick
  storage.setItem(K.plan, known(key)); // the one place that writes it
  storage.setItem(K.planAt, String(now));
  if (held) held = asked(storage, { now });
}

/** "Ride 5 × 3 min VO2 instead", and where that leads from another page. */
export const otherRide = (key) => ({ label: `Ride ${PLANS[key].name} instead`, href: `ride.html?pick=${key}` });

/** The ride page opened by that link: pick it, once. @returns {string} the address's question without it */
export function takePick(storage, search, now = Date.now()) {
  const q = new URLSearchParams(search);
  const key = q.get('pick');
  if (Object.hasOwn(PLANS, key ?? '')) pickRide(storage, key, now);
  q.delete('pick');
  return String(q) ? `?${q}` : '';
}
