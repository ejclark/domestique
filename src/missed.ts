/**
 * After an interval that came in under its band: does it still count, and
 * what to do next (F-27, F-42: blind riders after a rough interval couldn't
 * tell whether it counted or whether to redo it).
 *
 * "Counts" is judged by the zone its average sat in, on Coggan's power levels
 * (zones.ts POWER_ZONES, sources.ts power-levels), against the zone its band
 * aims at: an average still inside the target zone trained what the interval
 * was for; one below it trained the zone it reached instead. Either way it is
 * done: the plan goes on to the next step and never repeats it, so the words
 * never ask for a redo. One judgment, read by the spoken line (workout.ts),
 * the interval row (story.ts) and the summary (purpose.ts), so they agree.
 */
import { POWER_ZONES, zoneIndex } from './zones.ts';

/** Plain names of what each power level trains (trained.ts, Coggan). */
const TRAINS = ['recovery', 'endurance', 'tempo', 'threshold', 'VO2 max', 'anaerobic', 'sprint'];

/**
 * @param avg the interval's average watts
 * @param band its watts band
 * @returns
 *   null when the interval wasn't under its band. counts: the average stayed in the target zone.
 *   words: "still counts as threshold work (Z4)" or "still counts, though it averaged tempo power (Z3), not threshold"
 */
export function missJudge(avg: number, [lo, hi]: [number, number], ftp: number): {counts: boolean, target: string, got: string, words: string}|null {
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
 */
export function missWords(m: {counts: boolean, target: string, got: string, wantZ?: number, gotZ?: number}, many: boolean = false) {
  if (m.counts) return `still count${many ? '' : 's'} as ${m.target} work (Z${m.wantZ})`;
  return `still count${many ? '' : 's'}, though ${many ? 'they' : 'it'} averaged ${m.got} power (Z${m.gotZ}), not ${m.target}`;
}

/**
 * What to do next, after the miss: the rest's ceiling, then the next interval
 * by number, or the cool-down when it was the last one.
 * @param n restHi: the next rest's watts ceiling; nextRep: the next interval's number
 */
export function missNext({ restHi = null, nextRep = null }: {restHi?: number|null, nextRep?: number|null}, say: 'screen'|'voice' = 'screen') {
  const unit = say === 'voice' ? ' watts' : ' W';
  if (!nextRep) return 'that was the last one, so spin easy';
  const ease = Number.isFinite(restHi) ? `ease under ${restHi}${unit}` : 'recover';
  return `${ease}, then go for interval ${nextRep}`;
}

/**
 * What follows the step at idx: the next rest's watts ceiling (before the
 * next interval) and the next interval's number, or null for each.
 * @param idx the interval just finished
 * @param bandOf the step's watts band, as the plan has it now
 */
export function missAfter(steps: {kind: string, rep?: number}[], idx: number, bandOf: (step: Loose) => [number, number]) {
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
 * */
export function missSpoken(avg: number, band: [number, number], ftp: number, next: {nextRep?: number|null}) {
  const m = missJudge(avg, band, ftp);
  if (!m) return '';
  const then = next.nextRep ? `Then go for interval ${next.nextRep}.` : 'That was the last one.';
  return ` It still counts as ${m.counts ? m.target : m.got} work. ${then}`;
}
