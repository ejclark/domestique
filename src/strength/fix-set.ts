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
const SMALL = new Set('the my that this it its on of for in at from with no oh uh um so well ok okay yeah and but actually sorry wait i we only just really did do got had have was were is be been should not instead then reps rep count counted number make change changed fix correct put to said say says wrong right real all one s think guess believe can could you please bicep tricep biceps triceps actual are am maybe probably of counted wrote coach set'.split(' '));
/** Words that say the same lift, as they are spoken and written down. */
const SAME = [[/\b(?:r d l|r d ls|rdls?|romanian deadlifts?|romanians?)\b/g, 'hinge'], [/\b(?:press(?:es)?)\b/g, 'press'], [/\b(?:one|1|single) (leg|arm)(?:ged|ed)?\b/g, 'single $1'], [/\bcalves\b/g, 'calf'], [/\bdumb ?bells?\b/g, 'dumbbell']];
/** One way of writing it: singular, and one name for one thing. */
const plain = (text: string) => SAME.reduce((t, [from, to]) => t.replace(from as RegExp, to as string), ` ${normal(text.replace(/-/g, ' '))} `.replace(/\s+/g, ' ').trim()).split(' ').map((w) => (w.length > 3 && !/ss$/.test(w) ? w.replace(/s$/, '') : w)).join(' ');
/** The words that tell a lift: of its name, and of the short one the screens use. */
const wordsOf = (ex: string) => [EXERCISES[ex].name.replace(/\(.*\)/, ''), shortName({ ex, name: EXERCISES[ex].name })].map((n) => plain(n).split(' '));

type Row = {kind: string, ex: string, set: number, reps: number};
type Fix = {i: number, reps: number, ask?: boolean}|{ex: string, reps: number}|{how: true};

/** Words of a name that tell no lift by themselves. */
const LOOSE = new Set(['dumbbell', 'single', 'leg', 'arm', 'bar', 'ez', 'band', 'standing', 'seated', 'body', 'up', 'of']);

/** The lifts of today that these words can mean: the ones that share most with them, then the ones with the least left unsaid ("curls" is the curl, not the hammer curl); and the words used up. */
function liftsIn(words: string[], all: string[]) {
  const hits = all.flatMap((ex) => wordsOf(ex).map((name) => ({ ex, name, used: name.filter((w) => words.includes(w)) })).filter((h) => h.used.some((w) => !LOOSE.has(w))));
  const best = Math.max(...hits.map((h) => h.used.length)), most = hits.filter((h) => h.used.length === best), short = Math.min(...most.map((h) => h.name.length)), of = most.filter((h) => h.name.length === short);
  return { lifts: [...new Set(of.map((h) => h.ex))], used: new Set(of.flatMap((h) => h.used)) };
}

/** What a line says: the set, what was written down and what it was, and the words that are left. */
function partsOf(text: string) {
  let rest = ` ${digits(plain(text))} `;
  const out: {set: number|'last'|null, was: number|null, to: number|null} = { set: null, was: null, to: null };
  const take = (r: RegExp, does: (m: RegExpExecArray) => void) => { const m = r.exec(rest); if (m) { does(m); rest = rest.replace(m[0], ' '); } };
  take(/ (?:(?:you|it|that|the app|coach) )?(?:counted|count|says|said|say|wrote|put|heard|has) (?:down )?(\d{1,2})(?: rep)?(?: and| but)? (?:it|i|that)(?: really| actually)? (?:was|did|got)(?: only)? (\d{1,2}) /, (m) => { [out.was, out.to] = [Number(m[1]), Number(m[2])]; });
  take(/ from (?:a )?(\d{1,2}) (?:down |up )?to (?:a )?(\d{1,2}) /, (m) => { [out.was, out.to] = [Number(m[1]), Number(m[2])]; });
  take(/ (?:not|instead of|rather than)(?: (?:the|like))? (\d{1,2}) /, (m) => { out.was ??= Number(m[1]); });
  take(/ set (?:number )?([1-9]) /, (m) => { out.set = Number(m[1]); });
  if (out.set === null) take(/ (?:(first|second|third|fourth|fifth|sixth|last|final)|([1-6])(?:st|nd|rd|th))(?= .*\bset\b) /, (m) => { out.set = NTH[m[1]] ?? (m[2] ? Number(m[2]) : 'last'); });
  return { ...out, rest: rest.replace(/ (?:set|working|work) /g, ' ').trim().split(' ').filter(Boolean) };
}

/** A count further off than this is asked about first, and so is one of "the last set", which people also say of how hard it was (our own number). */
export const FAR = 5;
/** Over this many it is taken for a count only with "reps": "the bench was 45" is pounds. */
export const PLAIN_MOST = 30;

/** Which of the sets it can be about. */
function among(rows: (Row & {i: number})[], { set, was }: {set: number|'last'|null, was: number|null}, lifts: string[], within: string|null) {
  let of = rows.filter((r) => !lifts.length || lifts.includes(r.ex));
  if (set === 'last') of = of.slice(-1);
  else if (set !== null) of = of.filter((r) => r.set === set);
  if (was !== null) of = of.filter((r) => r.reps === was);
  const here = !lifts.length && of.length > 1 && within ? of.filter((r) => r.ex === within) : [];
  return here.length ? here : of;
}

/**
 * @param log the workout's rows, in their order @param within the lift whose sets they have before them: "set two was seven" is about that one
 * @returns i, reps: that set was this many, and ask: it may have been meant another way; ex, reps: a set of that lift was, and nobody has said which; how: something is wrong and the set or the number is missing; null: about something else
 */
export function fixIn(text: string, log: Row[], within: string|null = null): Fix|null {
  const t = digits(plain(text)), rows = log.map((r, i) => ({ ...r, i })).filter((r) => r.kind === 'work'), reps = /\brep\b/.test(t);
  if (!rows.length || /\b(pound|lb|kilo|minute|second[^ ]* rest|next time|next week|why|what|when|how|if|left|more)\b/.test(t)) return null;
  const said = partsOf(text), { set, was } = said, { lifts, used } = liftsIn(said.rest, [...new Set(rows.map((r) => r.ex))]);
  const words = said.rest.filter((w) => !used.has(w)), counts = said.to !== null ? [said.to] : words.filter((w) => /^\d+$/.test(w)).map(Number), odd = words.filter((w) => !/^\d+$/.test(w) && !SMALL.has(w));
  const names = lifts.length > 0 || set !== null || was !== null;
  if (!odd.length && was === null && !lifts.length && /\b(wrong|fix|correct|change|off)\b/.test(t) && /\b(rep|count|number|set)\b/.test(t) && (!counts.length || (counts[0] === 1 && set === null))) return { how: true };
  if (odd.length > 1 || (odd.length && !(lifts.length && typeof set === 'number')) || counts.length !== 1 || !names) return null; // more than one word nobody here knows: a remark
  const [n] = counts;
  if (n < 1 || n > (reps ? MOST : PLAIN_MOST)) return null;
  const of = among(rows, said, lifts, within);
  if (of.length === 1) return { i: of[0].i, reps: n, ...((odd.length > 0 || (set === 'last' && !lifts.length && was === null) || (was === null && Math.abs(of[0].reps - n) > FAR)) && { ask: true }) };
  return of.length && new Set(of.map((r) => r.ex)).size === 1 ? { ex: of[0].ex, reps: n } : { how: true };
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
