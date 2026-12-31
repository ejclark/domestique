/**
 * What a change of gear does to the plan, worked out before it happens: each day of the week as it is and as it would be, by the
 * plan's own rules (build-up.js dayPlan), and what is different between the two. Pure; Your gear draws it, the coach says it.
 */
import { EXERCISES, hasKit } from './library.js';
import { NO_BENCH } from './teaching/under.js';
import { DAYS, JOINS, SPLITS } from './program.js';
import { dayPlan } from './build-up.js';
import { PIECES, changeWords, list } from './kit.js';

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

/**
 * @param {object} s the plan's state as the page hands it over (dayPlan): days, lifts, sessions, startAt, now, ...
 * @param {object} from the gear now @param {object} to the gear after
 * @param {{day?: string|null}} [o] day: one day alone, for "just today"
 * @returns {{total: number, stay: number, swaps: object[], loads: object[], sets: object[], gone: object[], back: object[], gear: string[]}} counted by lift, not by day
 *   swaps: { out, in, days, why, known, returns }   loads: same lift, other weight { ex, days, from, to }   gone: nothing left for it { ex, days, why }
 */
export function effectOf(s, from, to, { day = null } = {}) {
  const ids = day ? [day] : SPLITS[s.days].days;
  const [swaps, loads, sets, gone] = [new Map(), new Map(), new Map(), new Map()];
  const [before, after] = [new Set(), new Set()];
  const add = (map, key, one, id) => { const had = map.get(key); if (had) had.days.push(id); else map.set(key, { ...one, days: [id] }); };
  for (const id of ids) {
    const [was, is] = [from, to].map((kit) => dayPlan(id, { ...s, kit }).items);
    const put = JOINS.filter((j) => j.day === id && Boolean(from[j.kit]) !== Boolean(to[j.kit]));
    for (const it of was) before.add(it.ex);
    for (const it of is) after.add(it.ex);
    const [outs, ins] = [was.filter((a) => !is.some((b) => b.ex === a.ex)), is.filter((b) => !was.some((a) => a.ex === b.ex))];
    for (const a of outs) {
      const j = put.find((x) => (to[x.kit] ? x.instead === a.ex : x.put.ex === a.ex));
      const b = ins.find((x) => (x.swappedFrom ?? x.slot) === a.ex || x.slot === a.slot) ?? (j && ins.find((x) => x.ex === (to[j.kit] ? j.put.ex : j.instead)));
      const miss = lacking(a.ex, to);
      const why = j && to[j.kit] ? `your ${PIECES.find((p) => p.id === j.kit).say} brings it in` : miss ? `needs ${miss}` : hasKit(EXERCISES[a.ex], to) && !b?.swappedFrom ? `your ${firstNew(from, to) ?? 'gear'} is back` : 'no weight near yours';
      if (b) { ins.splice(ins.indexOf(b), 1); add(swaps, `${a.ex}>${b.ex}`, { out: a.ex, in: b.ex, why, known: !b.guess, to: b, from: a }, id); } else add(gone, a.ex, { ex: a.ex, why, area: area(a.ex) }, id);
    }
    for (const b of ins) { const j = put.find((x) => x.put.ex === b.ex); add(swaps, `>${b.ex}`, { out: null, in: b.ex, why: `your ${j ? PIECES.find((p) => p.id === j.kit).say : firstNew(from, to) ?? 'gear'} brings it in`, known: !b.guess, to: b, from: null }, id); }
    for (const b of is) {
      const a = was.find((x) => x.ex === b.ex);
      if (a && a.weight !== b.weight) add(loads, b.ex, { ex: b.ex, from: a, to: b }, id);
      else if (a && a.sets !== b.sets) add(sets, b.ex, { ex: b.ex, from: a.sets, to: b.sets }, id);
    }
  }
  const out = new Set([...swaps.values()].map((x) => x.out).concat([...gone.keys()]));
  return { total: before.size, stay: [...before].filter((ex) => after.has(ex) && !out.has(ex)).length, swaps: [...swaps.values()], loads: [...loads.values()], sets: [...sets.values()], gone: [...gone.values()], gear: changeWords(from, to), lean: from.bench && !to.bench ? [...after].filter((ex) => NO_BENCH[ex]) : [], day };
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

/** A line a change: { out, in, why, days }, in words. @param {ReturnType<typeof effectOf>} e */
export function lines(e) {
  const days = (ids) => (e.day ? '' : list(ids.map((id) => DAYS[id].name)));
  return [
    ...e.swaps.map((x) => ({ kind: 'swap', out: x.out && nameOf(x.out), in: nameOf(x.in), load: `${x.known || ['body', 'band'].includes(EXERCISES[x.in].load) ? '' : 'about '}${load(x.to)}`, why: x.why, days: days(x.days) })),
    ...e.loads.map((x) => ({ kind: 'load', out: null, in: nameOf(x.ex), load: load(x.to), was: load(x.from), why: 'the nearest weight you have, with reps to match', days: days(x.days) })),
    ...e.sets.map((x) => ({ kind: 'sets', out: null, in: nameOf(x.ex), load: `${x.to} sets`, was: `${x.from} sets`, why: 'the new lift works the same muscles', days: days(x.days) })),
    ...e.gone.map((x) => ({ kind: 'gone', out: nameOf(x.ex), in: null, load: '', why: `${x.why}, and no other lift here is for ${x.area}`, days: days(x.days) })),
  ];
}

/** The same, each reason said once: { why, rows }. The lifts that only move to a near weight come last, as one group. @param {ReturnType<typeof effectOf>} e */
export function byReason(e) {
  const groups = new Map();
  for (const l of lines(e)) groups.set(l.why, [...(groups.get(l.why) ?? []), l]);
  return [...groups].map(([why, rows]) => ({ why, kind: rows[0].kind, rows }));
}

/** Lifts that stay though their picture leans on the bench: what the free hand does without one. One line, or ''. */
export const leanWords = (e) => e.lean.map((ex) => `${nameOf(ex)}: ${NO_BENCH[ex].short}, for want of the bench.`).join(' ');
/** New dumbbells that move no lift yet: when they will. '' when that is not what changed. @param {object} from @param {object} to */
export function comesIn(from, to) {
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
