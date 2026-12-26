/**
 * Learn while you ride (Eric, Dec 19: "make use of the time I'm in the saddle
 * and can't do much else"). A Lab engine: on an easy stretch it says one
 * short fact about a zone, each from Coggan's power levels as TrainingPeaks
 * publishes them (sources.js power-levels). In a workout it explains the
 * zone of the next interval during the warm-up or rest before it; on a free
 * ride, the zone you've held for two minutes. Each fact is said once a ride.
 */
export const SOURCE = 'power-levels';

/** One fact per power zone, Z1 to Z7: one breath, no percentages. The numbers are on the screen and in Why (critics, ADR 0094). */
export const FACTS = [
  'Zone 1: recovery. Easy spinning between harder days.',
  'Zone 2: endurance. A pace you could hold all day.',
  'Zone 3: tempo. Steady, with more leg effort than endurance.',
  'Zone 4: threshold. Efforts of 10 to 30 minutes.',
  'Zone 5: VO2 max. Hard efforts of 3 to 8 minutes.',
  'Zone 6: anaerobic. 30 seconds to 3 minutes. Go by power, heart rate lags.',
  'Zone 7: sprint. Very short, all out, judged by power alone.',
];

/** Seconds into an easy step before a fact, so it doesn't talk over the step's own call. */
const SETTLE_MS = 8000;
/** Before an interval the fact comes when it is of use: in the last two minutes, and clear of the heads-up. Nine minutes ahead, in
 * an easy warm-up, three critics in a row took it for an order (ADR 0094). */
const SOON_MS = 120000;
const CLEAR_MS = 25000;
/** On a free ride, how long a zone is held before it's explained. */
const HOLD_MS = 120000;

/**
 * The fact to say now, if any.
 * @param {{on: boolean, kind: string|null, inStepMs: number, leftMs?: number, nextWorkZone: number|null,
 *   freeZone: number|null, freeZoneMs: number, said: Set<number>}} s
 *   kind: the current step's kind, or null on a free ride; zones are indexes from 0
 * @returns {{zone: number, text: string}|null}
 */
export function factFor({ on, kind, inStepMs, leftMs = SOON_MS, nextWorkZone, freeZone, freeZoneMs, said }) {
  if (!on) return null;
  let zone = null;
  if (kind === 'rest' || kind === 'warmup') {
    if (inStepMs >= SETTLE_MS && leftMs <= SOON_MS && leftMs >= CLEAR_MS) zone = nextWorkZone;
  } else if (kind === null && freeZoneMs >= HOLD_MS) {
    zone = freeZone;
  }
  if (zone === null || zone < 0 || said.has(zone) || !FACTS[zone]) return null;
  // before an interval it says it is about later: said bare in an easy warm-up, it sounded like an order (critics, ADR 0094)
  return { zone, text: kind === null ? FACTS[zone] : `Coming up, ${FACTS[zone][0].toLowerCase()}${FACTS[zone].slice(1)}` };
}
