/**
 * Learn while you ride (Eric, Dec 19: "make use of the time I'm in the saddle
 * and can't do much else"). A Lab engine: on an easy stretch it says one
 * short fact about a zone, each from Coggan's power levels as TrainingPeaks
 * publishes them (sources.js power-levels). In a workout it explains the
 * zone of the next interval during the warm-up or rest before it; on a free
 * ride, the zone you've held for two minutes. Each fact is said once a ride.
 */
export const SOURCE = 'power-levels';

/** One fact per power zone, Z1 to Z7. */
export const FACTS = [
  'Zone 1 is active recovery, under 55 percent of FTP: easy spinning between harder days.',
  'Zone 2 is endurance, 56 to 75 percent of FTP: a pace you could hold all day.',
  'Zone 3 is tempo, 76 to 90 percent of FTP: steady, with more leg effort than endurance pace.',
  'Zone 4 is threshold, 91 to 105 percent of FTP. Coggan puts these efforts in blocks of 10 to 30 minutes.',
  'Zone 5 is VO2 max, 106 to 120 percent of FTP. Coggan sets these efforts at 3 to 8 minutes, and more than 30 to 40 minutes of it in one session is hard to manage.',
  'Zone 6 is anaerobic capacity, over 121 percent of FTP: efforts of 30 seconds to 3 minutes. Heart rate lags too much to guide them, so go by power.',
  'Zone 7 is sprint power: very short, all-out efforts, judged by power alone.',
];

/** Seconds into an easy step before a fact, so it doesn't talk over the step's own call. */
const SETTLE_MS = 8000;
/** On a free ride, how long a zone is held before it's explained. */
const HOLD_MS = 120000;

/**
 * The fact to say now, if any.
 * @param {{on: boolean, kind: string|null, inStepMs: number, nextWorkZone: number|null,
 *   freeZone: number|null, freeZoneMs: number, said: Set<number>}} s
 *   kind: the current step's kind, or null on a free ride; zones are indexes from 0
 * @returns {{zone: number, text: string}|null}
 */
export function factFor({ on, kind, inStepMs, nextWorkZone, freeZone, freeZoneMs, said }) {
  if (!on) return null;
  let zone = null;
  if (kind === 'rest' || kind === 'warmup') {
    if (inStepMs >= SETTLE_MS) zone = nextWorkZone;
  } else if (kind === null && freeZoneMs >= HOLD_MS) {
    zone = freeZone;
  }
  if (zone === null || zone < 0 || said.has(zone) || !FACTS[zone]) return null;
  return { zone, text: FACTS[zone] };
}
