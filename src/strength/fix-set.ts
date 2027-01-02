/**
 * A count that was written down wrong, put right once the workout is over: any set, by voice or by tap (finish/page.ts). In the rest right after a set its number can be
 * put right; later it could not, unless the set had never got one (Jan 1). The reps are all that changes here; next time's weight follows them (watch-save.ts saveSet).
 *
 *   "the second set of rows was eight"   "set 1 of the squats was 12"   "last set was nine"   "it was 13, not 16"
 *
 * A line is taken only when nothing in it is left unexplained: a lift, a set, a number and the small words round them. How hard it was is
 * asked on the same page, and a remark about the weights or the rests is somebody telling us something: neither may ever change a count. Pure.
 */
import { normal } from '../talk.ts';
import { digits } from './heard.ts';
import { EXERCISES } from './library.ts';
import { shortName } from './buddy-words.ts';

/** More reps than this nobody is asked for: a number over it was a weight (our own number). */
const MOST = 50;
const NTH = { first: 1, second: 2, third: 3, fourth: 4, fifth: 5, sixth: 6 };
/** What may stand round the lift, the set and the number. Not "a": "the squats were a nine" says how hard they were. */
const SMALL = new Set('the my that this it its on of for in at from with no oh uh um so well ok okay yeah and but actually sorry wait i we only just really did do got had have was were is be been should not instead then reps rep count counted number make change fix correct put to said says wrong right real all one s'.split(' '));
/** Words that say the same lift, as they are spoken and written down. */
const SAME = [[/\b(?:r d l|r d ls|rdls?|romanian deadlifts?|romanians?)\b/g, 'hinge'], [/\b(?:press(?:es)?)\b/g, 'press'], [/\b(?:one|1|single) (leg|arm)(?:ged|ed)?\b/g, 'single $1'], [/\bcalves\b/g, 'calf'], [/\bdumb ?bells?\b/g, 'dumbbell']];
/** One way of writing it: singular, and one name for one thing. */
const plain = (text: string) => SAME.reduce((t, [from, to]) => t.replace(from as RegExp, to as string), ` ${normal(text.replace(/-/g, ' '))} `.replace(/\s+/g, ' ').trim()).split(' ').map((w) => (w.length > 3 && !/ss$/.test(w) ? w.replace(/s$/, '') : w)).join(' ');
/** The words that tell a lift: of its name, and of the short one the screens use. */
const wordsOf = (ex: string) => [EXERCISES[ex].name.replace(/\(.*\)/, ''), shortName({ ex, name: EXERCISES[ex].name })].map((n) => plain(n).split(' '));

type Row = {kind: string, ex: string, set: number, reps: number};
type Fix = {i: number, reps: number}|{ex: string, reps: number}|{how: true};

/** Words of a name that tell no lift by themselves. */
const LOOSE = new Set(['dumbbell', 'single', 'leg', 'arm', 'bar', 'ez', 'band', 'standing', 'seated', 'body', 'up', 'of']);

/** The lifts of today that these words can mean: the ones that share most with them, then the ones with the least left unsaid ("curls" is the curl, not the hammer curl); and the words used up. */
function liftsIn(words: string[], all: string[]) {
  const hits = all.flatMap((ex) => wordsOf(ex).map((name) => ({ ex, name, used: name.filter((w) => words.includes(w)) })).filter((h) => h.used.some((w) => !LOOSE.has(w))));
  const best = Math.max(...hits.map((h) => h.used.length)), most = hits.filter((h) => h.used.length === best), short = Math.min(...most.map((h) => h.name.length)), of = most.filter((h) => h.name.length === short);
  return { lifts: [...new Set(of.map((h) => h.ex))], used: new Set(of.flatMap((h) => h.used)) };
}

/**
 * @param log the workout's rows, in their order
 * @returns i, reps: that set was this many; ex, reps: a set of that lift was, and nobody has said which; how: something is wrong and the set or the number is missing; null: about something else
 */
export function fixIn(text: string, log: Row[]): Fix|null {
  const t = digits(plain(text)), rows = log.map((r, i) => ({ ...r, i })).filter((r) => r.kind === 'work');
  if (!rows.length || /\b(pound|lb|kilo|minute|second[^ ]* rest|next time|next week|why|what|when|how|if)\b/.test(t)) return null;
  let rest = ` ${t} `, set: number|'last'|null = null;
  const take = (r: RegExp, does: (m: RegExpExecArray) => void) => { const m = r.exec(rest); if (m) { does(m); rest = rest.replace(m[0], ' '); } };
  take(/ (?:set (?:number )?([1-9])|(first|second|third|fourth|fifth|sixth|last|final)(?: work(?:ing)?)? set) /, (m) => { set = m[1] ? Number(m[1]) : NTH[m[2]] ?? 'last'; });
  let was: number|null = null;
  take(/ (?:not|instead of|rather than)(?: (?:the|like))? (\d{1,2}) /, (m) => { was = Number(m[1]); });
  let words = rest.trim().split(' ').filter(Boolean);
  const { lifts, used } = liftsIn(words, [...new Set(rows.map((r) => r.ex))]);
  words = words.filter((w) => !used.has(w));
  const said = words.filter((w) => /^\d+$/.test(w)).map(Number);
  if (words.some((w) => !/^\d+$/.test(w) && !SMALL.has(w))) return null; // a word nobody here knows: a remark
  if ((!said.length || (said[0] === 1 && !lifts.length)) && was === null && /\b(wrong|fix|correct|change)\b/.test(t) && /\b(rep|count|number|set)\b/.test(t)) return { how: true };
  if (said.length !== 1 || said[0] < 1 || said[0] > MOST || (!lifts.length && set === null && was === null)) return null;
  let of = rows.filter((r) => !lifts.length || lifts.includes(r.ex));
  if (set === 'last') of = of.slice(-1);
  else if (set !== null) of = of.filter((r) => r.set === set);
  if (was !== null) of = of.filter((r) => r.reps === was);
  if (of.length === 1) return { i: of[0].i, reps: said[0] };
  return of.length && new Set(of.map((r) => r.ex)).size === 1 ? { ex: of[0].ex, reps: said[0] } : { how: true };
}

/** Which one, just asked: "the second", "set two", "two", "the last one". @param rows that lift's sets @returns its place in the log, or null */
export function whichIn(text: string, rows: {i: number, set: number}[]): number|null {
  const t = digits(normal(text)).replace(/^(?:(?:it|that|was|the|my|um|uh|set|number|i|think) )+/, '').replace(/ (?:one|set|1)$/, '');
  if (/^(last|final)$/.test(t)) return rows.at(-1)?.i ?? null;
  const n = NTH[t] ?? (/^[1-9]$/.test(t) ? Number(t) : null);
  return rows.find((r) => r.set === n)?.i ?? null;
}

/** The numbers to pick from: the nearest ones, since what was misheard or miscounted is seldom far off (three fewer to two more, our own numbers). Never the one it has. */
export const near = (reps: number): number[] => [-3, -2, -1, 1, 2].map((d) => reps + d).filter((n) => n >= 1);
