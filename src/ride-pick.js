/**
 * What should I ride today: the one answer (ADR 0150), for the Today page and the ride page.
 *
 * It is the workout picked last, unless last night's sleep or this week's heart rate variability says easier. That call is
 * readiness.js dayCall's; nothing is judged here. Then the ride is the easy or the moderate one, and the picked one is a press
 * away. Pressing it, or any other workout, is the rider's word for the day. What was picked is kept as it was, so it is back
 * by itself on a day that allows it.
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
    return kept?.good?.wellness ?? kept?.read?.wellness ?? [];
  } catch {
    return [];
  }
}

const known = (key) => (Object.hasOwn(PLANS, key ?? '') ? key : 'steady');

/**
 * @param {Storage} storage @param {{wellness?: object[], now?: number}} [o] wellness: nights fresher than the ones this phone kept
 * @returns {{key: string, picked: string, why: string}} key: today's ride; picked: the workout picked last; why: what made them differ, or ''
 */
export function ridePick(storage, { wellness = keptWellness(storage), now = Date.now() } = {}) {
  const picked = known(storage.getItem(K.plan)); // the one place that reads it
  const at = Number(storage.getItem(K.planAt));
  const hold = at && localDay(at) === localDay(now) ? null : HOLDS[dayCall(wellness, now)?.call];
  return hold && topZone(PLANS[picked].steps) > hold.top ? { key: hold.key, picked, why: hold.why } : { key: picked, picked, why: '' };
}

/** The rider picked a workout: it is the ride for today, whatever the night was. */
export function pickRide(storage, key, now = Date.now()) {
  storage.setItem(K.plan, known(key)); // the one place that writes it
  storage.setItem(K.planAt, String(now));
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
