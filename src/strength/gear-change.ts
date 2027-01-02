/**
 * What a change of gear does to the plan, worked out before it happens: each day of the week as it is and as it would be, by the
 * plan's own rules (build-up.ts dayPlan), and what is different between the two. Pure; Your gear draws it, the coach says it.
 */
import { EXERCISES, hasKit } from './library.ts';
import { NO_BENCH } from './teaching/under.ts';
import { DAYS, JOINS, SPLITS } from './program.ts';
import { dayPlan } from './build-up.ts';
import { PIECES, changeWords, list } from './kit.ts';

const MUSCLE = { 'rear-delts': 'the back of your shoulders', core: 'your core' };
const area = (ex) => MUSCLE[EXERCISES[ex].muscles[0]] ?? `your ${EXERCISES[ex].muscles[0]}`;
/** A lift's name in a sentence or a list, short: without what stands in brackets, and without "dumbbell", which most are done with (a bar or a band says so). */
export const nameOf = (ex) => EXERCISES[ex].name.replace(/ \(.*\)$/, '').replace(/\bdumbbell /i, '').replace(/^./, (c) => c.toUpperCase());
const inLine = (ex) => nameOf(ex).replace(/^[A-Z](?=[a-z])/, (c) => c.toLowerCase());

/** The piece a lift is for want of. */
function lacking(ex, kit) {
  const k = EXERCISES[ex].kit.find((p) => (p === 'dumbbells' ? !kit.dumbbells && !kit.lightdb : !kit[p]));
  return !k ? null : k === 'dumbbells' ? 'dumbbells' : `the ${PIECES.find((p) => p.id === k).say}`;
}

/** Why a lift goes: a new piece takes its place, its own piece is missing, or no weight comes near. */
function whyOut(a: Loose, b: Loose|undefined, j: Loose|undefined, from: Loose, to: Loose): string {
  if (j && to[j.kit]) return `your ${sayOf(j)} brings it in`;
  const miss = lacking(a.ex, to);
  if (miss) return `needs ${miss}`;
  return hasKit(EXERCISES[a.ex], to) && !b?.swappedFrom ? `your ${firstNew(from, to) ?? 'gear'} is back` : 'no weight near yours';
}
const sayOf = (j) => PIECES.find((p) => p.id === j.kit).say;
/** The lift that comes in the place of one that goes. */
const inPlace = (ins: Loose[], a: Loose, j: Loose|undefined, to: Loose) => ins.find((x) => (x.swappedFrom ?? x.slot) === a.ex || x.slot === a.slot) ?? (j && ins.find((x) => x.ex === (to[j.kit] ? j.put.ex : j.instead)));
/** Counted by lift, not by day: one seen before gets this day too. */
const note = (map: Map<string, Loose>, key: string, one: Loose, id: string) => { const had = map.get(key); if (had) had.days.push(id); else map.set(key, { ...one, days: [id] }); };
const without = (xs: Loose[], ys: Loose[]) => xs.filter((x) => !ys.some((y) => y.ex === x.ex));
const found = () => ({ swaps: new Map<string, Loose>(), loads: new Map<string, Loose>(), sets: new Map<string, Loose>(), gone: new Map<string, Loose>() });

/** One day, as it is and as it would be: what goes, what comes, and what stays with another weight or other sets. */
function dayEffect(id: string, was: Loose[], is: Loose[], from: Loose, to: Loose, all: ReturnType<typeof found>) {
  const put = JOINS.filter((j) => j.day === id && Boolean(from[j.kit]) !== Boolean(to[j.kit])), ins = without(is, was);
  for (const a of without(was, is)) {
    const j = put.find((x) => (to[x.kit] ? x.instead === a.ex : x.put.ex === a.ex)), b = inPlace(ins, a, j, to), why = whyOut(a, b, j, from, to);
    if (b) { ins.splice(ins.indexOf(b), 1); note(all.swaps, `${a.ex}>${b.ex}`, { out: a.ex, in: b.ex, why, known: !b.guess, to: b, from: a }, id); } else note(all.gone, a.ex, { ex: a.ex, why, area: area(a.ex) }, id);
  }
  for (const b of ins) { const j = put.find((x) => x.put.ex === b.ex); note(all.swaps, `>${b.ex}`, { out: null, in: b.ex, why: `your ${j ? sayOf(j) : firstNew(from, to) ?? 'gear'} brings it in`, known: !b.guess, to: b, from: null }, id); }
  for (const b of is) {
    const a = was.find((x) => x.ex === b.ex);
    if (a && a.weight !== b.weight) note(all.loads, b.ex, { ex: b.ex, from: a, to: b }, id);
    else if (a && a.sets !== b.sets) note(all.sets, b.ex, { ex: b.ex, from: a.sets, to: b.sets }, id);
  }
}

/**
 * @param s the plan's state as the page hands it over (dayPlan): days, lifts, sessions, startAt, now, ...
 * @param from the gear now @param to the gear after
 * @param o day: one day alone, for "just today"
 * @returns counted by lift, not by day
 *   swaps: { out, in, days, why, known, returns }   loads: same lift, other weight { ex, days, from, to }   gone: nothing left for it { ex, days, why }
 */
export function effectOf(s: Omit<Parameters<typeof dayPlan>[1], 'kit'>, from: Loose, to: Loose, { day = null }: {day?: string|null} = {}): {total: number, stay: number, swaps: Loose[], loads: Loose[], sets: Loose[], gone: Loose[], gear: string[], lean: string[], day: string|null} {
  const [before, after] = [new Set<string>(), new Set<string>()], all = found();
  for (const id of day ? [day] : SPLITS[s.days].days) {
    const [was, is] = [from, to].map((kit) => dayPlan(id, { ...s, kit }).items);
    for (const it of was) before.add(it.ex);
    for (const it of is) after.add(it.ex);
    dayEffect(id, was, is, from, to, all);
  }
  const swaps = [...all.swaps.values()], out = new Set([...swaps.map((x) => x.out), ...all.gone.keys()]);
  return { total: before.size, stay: [...before].filter((ex) => after.has(ex) && !out.has(ex)).length, swaps, loads: [...all.loads.values()], sets: [...all.sets.values()], gone: [...all.gone.values()],
    gear: changeWords(from, to), lean: from.bench && !to.bench ? [...after].filter((ex) => NO_BENCH[ex]) : [], day };
}
const firstNew = (from, to) => PIECES.find((p) => to[p.id] && !from[p.id])?.say ?? null;

export const changesPlan = (e) => e.swaps.length + e.loads.length + e.sets.length + e.gone.length > 0;

/** Lifts nothing changes about: a new weight or another number of sets is a change. */
const stays = (e) => e.stay - new Set([...e.loads, ...e.sets].map((x) => x.ex)).size;
/** The first thing to know, in one line: "15 of your 18 lifts stay." */
export function headline(e) {
  const where = e.day ? 'today’s' : 'your';
  if (!changesPlan(e)) return e.day ? 'Today’s workout stays as it is.' : 'All your lifts stay.';
  const same = stays(e);
  return `${same === 0 ? `None of ${where} ${e.total} lifts stays` : `${same} of ${where} ${e.total} lifts ${same === 1 ? 'stays' : 'stay'}`} as ${same === 1 ? 'it is' : 'they are'}.`;
}
const load = (it) => (EXERCISES[it.ex].load === 'body' ? `${it.reps} reps` : EXERCISES[it.ex].load === 'band' ? `band, ${it.reps} reps` : `${it.weight} lb${EXERCISES[it.ex].load === 'each' ? ' each' : ''} × ${it.reps}`);

/** A line a change: { out, in, why, days }, in words. */
export function lines(e: ReturnType<typeof effectOf>) {
  const days = (ids) => (e.day ? '' : list(ids.map((id) => DAYS[id].name)));
  return [
    ...e.swaps.map((x) => ({ kind: 'swap', out: x.out && nameOf(x.out), in: nameOf(x.in), load: `${x.known || ['body', 'band'].includes(EXERCISES[x.in].load) ? '' : 'about '}${load(x.to)}`, why: x.why, days: days(x.days) })),
    ...e.loads.map((x) => ({ kind: 'load', out: null, in: nameOf(x.ex), load: load(x.to), was: load(x.from), why: 'the nearest weight you have, with reps to match', days: days(x.days) })),
    ...e.sets.map((x) => ({ kind: 'sets', out: null, in: nameOf(x.ex), load: `${x.to} sets`, was: `${x.from} sets`, why: 'the new lift works the same muscles', days: days(x.days) })),
    ...e.gone.map((x) => ({ kind: 'gone', out: nameOf(x.ex), in: null, load: '', why: `${x.why}, and no other lift here is for ${x.area}`, days: days(x.days) })),
  ];
}

/** The same, each reason said once: { why, rows }. The lifts that only move to a near weight come last, as one group. */
export function byReason(e: ReturnType<typeof effectOf>) {
  const groups = new Map();
  for (const l of lines(e)) groups.set(l.why, [...(groups.get(l.why) ?? []), l]);
  return [...groups].map(([why, rows]) => ({ why, kind: rows[0].kind, rows }));
}

/** Lifts that stay though their picture leans on the bench: what the free hand does without one. One line, or ''. */
export const leanWords = (e) => e.lean.map((ex) => `${nameOf(ex)}: without the bench, ${NO_BENCH[ex].short}.`).join(' ');
/** New dumbbells that move no lift yet: when they will. '' when that is not what changed. */
export function comesIn(from: Loose, to: Loose) {
  const had = [...(from.dumbbells ? from.dbWeights : []), ...(from.lightdb ? from.fixed ?? [] : [])], has = [...(to.dumbbells ? to.dbWeights : []), ...(to.lightdb ? to.fixed ?? [] : [])];
  const more = has.filter((w) => !had.includes(w)).sort((a, b) => a - b), top = Math.max(...had);
  if (!more.length || !had.length) return '';
  return more[0] > top ? `The ${more[0]} lb pair comes in once a lift is past ${top} lb.` : `The ${more[0]} lb pair comes in when a lift gets to it.`;
}

/** What the coach says of it, before it is done: at most two changes by name, the rest as a number. */
export function sayEffect(e) {
  const some = [...e.swaps.map((x) => (x.out ? `${inLine(x.out)} becomes ${inLine(x.in)}` : `${inLine(x.in)} comes in`)), ...e.loads.map((x) => `${inLine(x.ex)} goes to ${x.to.weight} for ${x.to.reps}`), ...e.sets.map((x) => `${inLine(x.ex)} goes to ${x.to} sets`), ...e.gone.map((x) => `${inLine(x.ex)} is out`)];
  if (!some.length) return headline(e);
  const more = some.length - 2;
  const text = more > 0 ? `${some.slice(0, 2).join(', ')}, and ${more} more change${more > 1 ? 's' : ''}` : list(some);
  return `${text[0].toUpperCase()}${text.slice(1)}. ${stays(e) ? 'The rest stays.' : ''}`.trim();
}
