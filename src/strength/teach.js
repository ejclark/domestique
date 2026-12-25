/**
 * How much a lift is taught, and with what (ADR 0077). Two to four stills at the points that decide the lift, a guideline of
 * three to five words on each (the words are teaching/'s): shown side by side while the lift is set up, said by the coach one a set in the same words, and marked on
 * the moving figure when it passes the same points. All of it leaves as the lift is learnt:
 *
 *   1 new       the stills while it is set up; in the set, the figure and one guideline, another each set
 *   2 learning  the figure and one guideline: the next in turn, each day
 *   3 known     weight, reps and pace; "How to do it" brings the stills back
 *
 * The level comes from the lifts already saved: up after a few sessions on different days, back one after a long gap, and at
 * once either way when they say so ("I know this one", "show me"). Everything else a lift's file says stays in its sheet.
 */
import { repPhase } from './card.js';
import { teachingFor } from './teaching/index.js';
import { figureAt } from './count.js';
import { EXERCISES } from './library.js';

const DAY_MS = 86400000;

/**
 * When teaching fades, all in one place. Our own numbers, to be set right by what gets skipped (session.js taught).
 * Workouts with a lift before it is taught less, then not at all: a curl sooner than a press, a press sooner than a squat or
 * a hinge. Away longer than gapDays, or a weight this much above the last one, and a step of it comes back.
 * Only workouts count. "Got it" often means "let me get on", so it hides the teaching for that day and proves nothing.
 */
export const FADE = { small: [1, 3], press: [2, 4], legs: [3, 5], gapDays: 28, jump: { times: 1.2, lb: 5 } };
const LEGS = ['quads', 'hamstrings', 'glutes'];
/** @param {string} ex @returns {[number, number]} */
export function fadeOf(ex) {
  const { kind, muscles = [] } = EXERCISES[ex] ?? {};
  return kind === 'isolation' ? FADE.small : LEGS.includes(muscles[0]) ? FADE.legs : FADE.press;
}
/** What a guideline is about, by the first of these it names: that part gets a ring, on its still and on the figure as it passes. */
const PARTS = [[/\bheels?\b/, 'heel'], [/\bfeet|\bfoot|\btoes?\b/, 'foot'], [/\bknees?\b/, 'knee'], [/\belbows?\b/, 'elbow'], [/\bshoulders?\b/, 'shoulder'], [/\bhands?|\bpalms?|\bwrists?|\bdumbbells?|\bweights?|\bbar\b|\barms? hang/, 'hands']];
export const partIn = (say) => PARTS.map(([re, part]) => ({ part, at: say.toLowerCase().search(re) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)[0]?.part ?? null;

const made = new Map();
/**
 * A lift's stills as the screens use them, or null while it has none (its sheet of cards still stands). The words and the
 * moments are teaching/'s, never written here. @returns {{at: number|string, say: string, on: string[], hold: object|null}[]|null}
 */
export function stillsOf(ex) {
  if (!made.has(ex)) made.set(ex, teachingFor(ex)?.stills.map(({ picture, say, hold, role }) => ({ at: picture, say, role, hold, on: [partIn(say)].filter(Boolean) })) ?? null);
  return made.get(ex);
}

/** The lift in three short steps, in the order they come: the stills the coach also says, without the set-up. @returns {string[]} */
export const stepsOf = (ex) => (stillsOf(ex) ?? []).filter((s) => s.role !== null).slice(0, 3).map((s) => s.say);

/** The workouts with at least one set of it, one a day, newest first. @returns {{at: number, top: number|null}[]} */
function daysOf(ex, sessions) {
  const days = new Map();
  for (const s of sessions) {
    const did = s.lifts?.find((l) => l.ex === ex && l.done > 0);
    if (did) days.set(new Date(s.at).toDateString(), { at: s.at, top: did.top ?? null });
  }
  return [...days.values()].sort((a, b) => b.at - a.at);
}

const bigJump = (weight, top) => Boolean(weight && top && weight >= top * FADE.jump.times && weight - top >= FADE.jump.lb);

/**
 * How much of a lift is still taught: 1 all of it, 2 little, 3 nothing unless asked. Never shown, and never called learned.
 * @param {string} ex @param {object[]} sessions as saved (store.js) @param {number} now
 * @param {{weight?: number|null, hid?: number|null}} [o] weight: today's, lb; hid: when they last sent the teaching away
 * @returns {{level: 1|2|3, turn: number, hidden: boolean}} turn: which guideline is next, at level 2; hidden: not today
 */
export function teachLevel(ex, sessions, now, { weight = null, hid = null } = {}) {
  const days = daysOf(ex, sessions);
  const [less, none] = fadeOf(ex);
  let level = days.length < less ? 1 : days.length < none ? 2 : 3;
  const [last] = days;
  if (last && (now - last.at > FADE.gapDays * DAY_MS || bigJump(weight, last.top))) level = Math.max(1, level - 1);
  return { level, turn: days.length, hidden: Boolean(hid) && new Date(hid).toDateString() === new Date(now).toDateString() };
}

/** The three short steps for a rest: in every rest while the lift is new, then only before its first set, then not. @param {{ex: string, set: number}} step @returns {string[]} */
export const stepsNow = (step, { level, hidden }) => (!hidden && (level === 1 || (level === 2 && step.set === 1)) ? stepsOf(step.ex) : []);

/** The most a workout asks of a lift, lb. */
export const weightOf = (steps, ex) => Math.max(0, ...steps.filter((s) => s.ex === ex).map((s) => s.weight ?? 0));

/**
 * A workout's steps, with the lifts done often enough marked to go at their own pace (count.js, pace.js).
 * @param {object[]} steps @param {object[]} sessions @param {number} now
 */
export const atOwnPace = (steps, sessions, now) => {
  const own = new Set([...new Set(steps.map((s) => s.ex))].filter((ex) => teachLevel(ex, sessions, now, { weight: weightOf(steps, ex) }).level === 3));
  return own.size ? steps.map((s) => (own.has(s.ex) ? { ...s, own: true } : s)) : steps;
};

/**
 * The one guideline for a set, on the screen and in the coach's mouth: the most important first (a safety one wins), then a
 * different one each set while it is new, and each day after that. '' once they know it; null for a lift with none written.
 * @param {{ex: string, set: number}} step @param {{level: number, turn: number}} t @returns {string|null}
 */
export function cueFor({ ex, set }, { level, turn, hidden = false }) {
  const t = teachingFor(ex);
  if (!t) return null;
  const all = [t.first, ...t.cues.filter((c) => c !== t.first)];
  return level === 3 || hidden ? '' : all[(level === 1 ? set - 1 : turn) % all.length].say;
}

/** Slow enough to look at: the way there and back this much longer, and this long a stop at each point there is a still of, seconds. */
const SLOW = 1.6;
const STOP = 1.2;
/** Passing a still's moment this closely lights its ring. */
const NEAR = 0.04;
const ease = (x) => 0.5 - Math.cos(Math.PI * x) / 2;
const unease = (y) => Math.acos(1 - 2 * y) / Math.PI;

/** One slow rep: where the figure is after so many seconds, stopping at each hold on its way. @returns {(sec: number) => number} */
function slowRep(move, holds) {
  const [out, back] = move.starts === 'bottom' ? [move.tempo.up, move.tempo.down] : [move.tempo.down, move.tempo.up];
  const stops = (way) => [...new Set([...holds.filter((h) => h.way === way && h.t > 0 && h.t < 1).map((h) => h.t)])];
  const legs = [];
  const leg = (from, to, whole) => { legs.push({ from, to, sec: Math.abs(unease(to) - unease(from)) * whole * SLOW }, { from: to, to, sec: STOP }); return to; };
  [...stops('out').sort((a, b) => a - b), 1].reduce((from, to) => leg(from, to, out), 0);
  [...stops('back').sort((a, b) => b - a), 0].reduce((from, to) => leg(from, to, back), 1);
  const total = legs.reduce((n, l) => n + l.sec, 0);
  return (sec) => {
    let s = ((sec % total) + total) % total;
    const l = legs.find((x) => { if (s < x.sec) return true; s -= x.sec; return false; }) ?? legs.at(-1);
    if (l.from === l.to) return l.to;
    const [a, b] = [unease(l.from), unease(l.to)];
    return ease(a + (b - a) * (s / l.sec));
  };
}

/**
 * What the figure does for a count's view (count.js): slow and stopping at the lift's points while they watch, then in step
 * with the count; as it passes each, a ring round what that still is about. Nothing is ringed on a lift they know.
 * @param {object} move @param {ReturnType<import('./count.js').RepCount['view']>} v @param {{level: number}} o
 * @returns {{at: number, ring: string[], sec?: number, phase?: (sec: number) => number}} sec and phase: for a look that shows which way it moves (card.js)
 */
export function figureNow(move, v, { level }) {
  const watching = ['watch', 'switch'].includes(v.state) && level < 3;
  const holds = watching || level < 3 ? (stillsOf(move.id) ?? []).filter((s) => s.hold) : [];
  const phase = watching ? slowRep(move, holds.map((s) => s.hold)) : (sec) => repPhase(move.tempo, sec, move.starts);
  const at = v.moving ? phase(v.at) : 0;
  const going = v.moving && phase(v.at + 0.05) - at;
  const here = v.moving && holds.find(({ hold }) => Math.abs(hold.t - at) < NEAR && (hold.t === 0 || hold.t === 1 || !going || (hold.way === 'out') === going > 0));
  return { at, ring: here ? here.on : [], ...(v.moving && { sec: v.at }), ...(watching && { phase }) }; // in step with the plain loop, a frame drawn once is played back (card.js); a slow rep has a pace of its own
}
