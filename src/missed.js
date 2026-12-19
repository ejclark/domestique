/**
 * After an interval that came in under its band: does it still count, and
 * what to do next (F-27, F-42: blind riders after a rough interval couldn't
 * tell whether it counted or whether to redo it).
 *
 * "Counts" is judged by the zone its average sat in, on Coggan's power levels
 * (zones.js POWER_ZONES, sources.js power-levels), against the zone its band
 * aims at: an average still inside the target zone trained what the interval
 * was for; one below it trained the zone it reached instead. Either way it is
 * done: the plan goes on to the next step and never repeats it, so the words
 * never ask for a redo. One judgment, read by the spoken line (workout.js),
 * the interval row (story.js) and the summary (purpose.js), so they agree.
 */
import { POWER_ZONES, zoneIndex } from './zones.js';

/** Plain names of what each power level trains (trained.js, Coggan). */
const TRAINS = ['recovery', 'endurance', 'tempo', 'threshold', 'VO2 max', 'anaerobic', 'sprint'];

/**
 * @param {number} avg the interval's average watts
 * @param {[number, number]} band its watts band
 * @param {number} ftp
 * @returns {{counts: boolean, target: string, got: string, words: string}|null}
 *   null when the interval wasn't under its band. counts: the average stayed in the target zone.
 *   words: "still counts as threshold work (Z4)" or "still counts, though it averaged tempo power (Z3), not threshold"
 */
export function missJudge(avg, [lo, hi], ftp) {
  if (!(avg < lo)) return null; // in or over the band, or no reading
  const want = zoneIndex((lo + hi) / 2, ftp, POWER_ZONES);
  const got = zoneIndex(avg, ftp, POWER_ZONES);
  if (want < 0 || got < 0) return null; // no FTP, or no power at all (zoneIndex)
  const counts = got >= want;
  const m = { counts, target: TRAINS[want], got: TRAINS[got], wantZ: want + 1, gotZ: got + 1 };
  return { ...m, words: missWords(m) };
}

/**
 * The judgment in words, for one interval or several that came out the same.
 * Done is done either way (the plan never repeats one); the zone says what it
 * trained by its average, which a VO2 credit for seconds over the line
 * doesn't contradict.
 * @param {{counts: boolean, target: string, got: string, wantZ: number, gotZ: number}} m @param {boolean} [many]
 */
export function missWords(m, many = false) {
  if (m.counts) return `still count${many ? '' : 's'} as ${m.target} work (Z${m.wantZ})`;
  return `still count${many ? '' : 's'}, though ${many ? 'they' : 'it'} averaged ${m.got} power (Z${m.gotZ}), not ${m.target}`;
}

/**
 * What to do next, after the miss: the rest's ceiling, then the next interval
 * by number, or the cool-down when it was the last one.
 * @param {{restHi?: number|null, nextRep?: number|null}} n restHi: the next rest's watts ceiling; nextRep: the next interval's number
 * @param {'screen'|'voice'} [say]
 */
export function missNext({ restHi = null, nextRep = null }, say = 'screen') {
  const unit = say === 'voice' ? ' watts' : ' W';
  if (!nextRep) return 'that was the last one, so spin easy';
  const ease = Number.isFinite(restHi) ? `ease under ${restHi}${unit}` : 'recover';
  return `${ease}, then go for interval ${nextRep}`;
}

/**
 * What follows the step at idx: the next rest's watts ceiling (before the
 * next interval) and the next interval's number, or null for each.
 * @param {{kind: string, rep?: number}[]} steps
 * @param {number} idx the interval just finished
 * @param {(step: object) => [number, number]} bandOf the step's watts band, as the plan has it now
 */
export function missAfter(steps, idx, bandOf) {
  const rest = steps.slice(idx + 1).find((s, i, a) => s.kind === 'rest' && !a.slice(0, i).some((x) => x.kind === 'work'));
  const work = steps.slice(idx + 1).find((s) => s.kind === 'work');
  return { restHi: rest ? bandOf(rest)[1] : null, nextRep: work?.rep ?? null };
}

/**
 * The spoken line after an interval under its band, said in the rest that
 * follows: "It still counts as threshold work. Then go for interval 2." It
 * names the work it counts as (the zone its average reached, so a VO2
 * interval that sagged says threshold), and stays as short as the VO2 credit
 * line it replaces, so a warning about a rest ridden hot isn't crowded out
 * (w4: the rest's own line just said its ceiling). '' when the interval
 * wasn't under its band.
 * @param {number} avg @param {[number, number]} band @param {number} ftp @param {{nextRep?: number|null}} next
 */
export function missSpoken(avg, band, ftp, next) {
  const m = missJudge(avg, band, ftp);
  if (!m) return '';
  const then = next.nextRep ? `Then go for interval ${next.nextRep}.` : 'That was the last one.';
  return ` It still counts as ${m.counts ? m.target : m.got} work. ${then}`;
}
