/**
 * "What this ride trained" (research backlog, top idea 2): one line from the
 * power zone times, on Coggan's levels as TrainingPeaks describes them
 * (sources.js 'power-levels'): level 4 trains threshold in blocks of 10 to
 * 30 min, level 5 is for 3 to 8 min intervals meant to raise VO2 max, level 6
 * for 30 s to 3 min efforts that raise anaerobic capacity.
 *
 * Each hard level needs at least its own shortest typical effort before it
 * counts, and the one with the most time measured in those efforts wins, so
 * a few seconds over the top don't steal the line from 40 minutes at
 * threshold. Otherwise the steadier of tempo or endurance, with 10 minutes
 * or more. It says what was trained, never what was gained.
 *
 * Seconds over Z5 count as the top of VO2 efforts, not as anaerobic work,
 * when there's less of them than of Z5 (held-out ho-14: a VO2 workout cut at
 * 3 of 5 read "Anaerobic capacity work" from 48 s of noise over 121% of FTP):
 * Coggan's level 6 is efforts of 30 s to 3 min, and scattered seconds inside
 * 3-minute efforts at level 5 aren't those.
 */

/** Hard levels: zone index, shortest typical effort (s), name, what Coggan says of it. */
export const HARD = [
  { i: 5, dose: 30, name: 'anaerobic capacity', why: 'short efforts of 30 seconds to 3 minutes' },
  { i: 4, dose: 180, name: 'VO2 max', why: 'the 3 to 8 minute efforts that work it' },
  { i: 3, dose: 600, name: 'threshold', why: 'the 10 to 30 minute blocks' },
];
const STEADY = [
  { i: 2, name: 'tempo', why: 'a brisk, steady group ride pace' },
  { i: 1, name: 'endurance', why: 'all-day pace, long steady riding' },
];
/** Steady riding needs this much time (s) to be worth a line. */
export const STEADY_MIN_S = 600;

const span = (s) => (s < 60 ? `${Math.round(s)} s` : `${Math.round(s / 60)} min`);

/**
 * @param {number[]} power seconds in each of the 7 power zones
 * @returns {{level: number, name: string, sec: number, why: string, text: string}|null} level is Coggan's 1 to 7
 */
export function trainedLine(power) {
  const raw = (i) => power?.[i] ?? 0;
  const spill = raw(5) > 0 && raw(5) < raw(4); // Z6 seconds inside VO2 efforts
  const t = (i) => (spill && i === 5 ? 0 : spill && i === 4 ? raw(4) + raw(5) : raw(i));
  const hard = HARD.filter((h) => t(h.i) >= h.dose).sort((a, b) => t(b.i) / b.dose - t(a.i) / a.dose || b.i - a.i)[0];
  const pick = hard ?? STEADY.filter((z) => t(z.i) >= STEADY_MIN_S).sort((a, b) => t(b.i) - t(a.i) || b.i - a.i)[0];
  if (!pick) return null;
  const sec = raw(pick.i); // the time shown is the zone's own
  return { level: pick.i + 1, name: pick.name, sec, why: pick.why, text: `Trained: ${pick.name}, with ${span(sec)} in Z${pick.i + 1} (Coggan: ${pick.why}).` };
}
