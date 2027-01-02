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
import { OUT_OF_SIGHT } from './out-of-sight.ts';
import { teachingFor } from './teaching/index.ts';
import { figureAt } from './count.ts';
import { EXERCISES } from './library.ts';
import { isSetup } from './card.ts';
import { moveFor } from './technique.ts';
import { liftDay } from '../day.ts';
import type { Step } from './shapes.ts';

const DAY_MS = 86400000;

/**
 * When teaching fades, all in one place. Our own numbers, to be set right by what gets skipped (session.ts taught).
 * Workouts with a lift before it is taught less, then not at all: a curl sooner than a press, a press sooner than a squat or
 * a hinge. Away longer than gapDays, or a weight this much above the last one, and a step of it comes back.
 * Only workouts count. "Got it" often means "let me get on", so it hides the teaching for that day and proves nothing.
 */
export const FADE: {small: [number, number], press: [number, number], legs: [number, number], gapDays: number, jump: {times: number, lb: number}} = { small: [1, 3], press: [2, 4], legs: [3, 5], gapDays: 28, jump: { times: 1.2, lb: 5 } };
const LEGS = ['quads', 'hamstrings', 'glutes'];
export function fadeOf(ex: string): [number, number] {
  const { kind, muscles = [] } = EXERCISES[ex] ?? {};
  return kind === 'isolation' ? FADE.small : LEGS.includes(muscles[0]) ? FADE.legs : FADE.press;
}
/** What a guideline is about, by the first of these it names: that part gets a ring, on its still and on the figure as it passes. */
const PARTS = [[/\bheels?\b/, 'heel'], [/\bfeet|\bfoot|\btoes?\b/, 'foot'], [/\bknees?\b/, 'knee'], [/\belbows?\b/, 'elbow'], [/\bshoulders?\b/, 'shoulder'], [/\bhands?|\bpalms?|\bwrists?|\bdumbbells?|\bweights?|\bbar\b|\barms? hang/, 'hands']];
export const partIn = (say) => PARTS.map(([re, part]) => ({ part, at: say.toLowerCase().search(re) })).filter((x) => x.at >= 0).sort((a, b) => a.at - b.at)[0]?.part ?? null;

const made = new Map();
/**
 * A lift's stills as the screens use them, or null while it has none (its sheet of cards still stands). The words and the
 * moments are teaching/'s, never written here. */
export function stillsOf(ex): {at: number|string, say: string, on: string[], hold: Loose|null}[]|null {
  if (!made.has(ex)) made.set(ex, teachingFor(ex)?.stills.map(({ picture, say, hold, role }) => ({ at: picture, say, role, hold, on: [partIn(say)].filter(Boolean) })) ?? null);
  return made.get(ex);
}

/** What teaches a lift on the moving figure: at most three short steps in the order they come, the same the coach has, the breath one of them (teaching/index.ts `taught`). */
export const taughtIn = (ex) => (teachingFor(ex)?.taught ?? []).map(({ at, say, role }) => ({ at, say, role, on: [partIn(say)].filter(Boolean) }));
/** The lift in up to three short steps. */
export const stepsOf = (ex): string[] => taughtIn(ex).map((s) => s.say);
/** Which of those is being shown, for the film's step (film.ts); -1: none of them. */
export const stepLit = (ex, k) => stepsOf(ex).indexOf(taughtIn(ex)[k]?.say);
/** Which of these steps says how far the rep goes, the one the coach doesn't say while they set up: it stays up once the lesson has played and the lift waits for them. The first, where none does; -1: no steps. */
export const farStep = (ex, steps) => (steps.length ? Math.max(0, steps.indexOf(taughtIn(ex).find((s) => s.at === 'far')?.say)) : -1);

/**
 * The three short steps as a list to read before a lift, all of them at once. Where the camera has a lesson of its own (../lifter3d/tour.ts) its
 * steps are the ones shown on him, so they are on the list in its words; it has two at most, and the third is the one that matters most of those
 * it leaves out, the breath only when nothing else is left. Set up first, the rest after.
 * @param shown every step the camera's lesson can show */
export function threeOf(ex: string, shown: string[]|null = null): string[] {
  if (!shown) return stepsOf(ex);
  const t = teachingFor(ex);
  const left = (t?.taught ?? []).filter((s) => !shown.includes(s.say));
  const third = left.find((s) => s.say === t.first.say) ?? left.find((s) => s.role !== 'breath') ?? left[0];
  if (!third || shown.length >= 3) return shown.slice(0, 3);
  return isSetup(third.at) || third.at === 'start' ? [third.say, ...shown] : [...shown, third.say];
}

/** The days with at least one set of it, newest first: how often somebody has done a lift is counted here and nowhere else. */
export function daysOf(ex, sessions): {at: number, top: number|null}[] {
  const days = new Map();
  for (const s of sessions) {
    const did = s.lifts?.find((l) => l.ex === ex && l.done > 0);
    if (did) days.set(liftDay(s.at), { at: s.at, top: did.top ?? null });
  }
  return [...days.values()].sort((a, b) => b.at - a.at);
}

const bigJump = (weight, top) => Boolean(weight && top && weight >= top * FADE.jump.times && weight - top >= FADE.jump.lb);

/**
 * How much of a lift is still taught: 1 all of it, 2 little, 3 nothing unless asked. Never shown, and never called learned.
 * @param sessions as saved (store.ts) @param o weight: today's, lb; hid: when they last sent the teaching away
 * @returns turn: which guideline is next, at level 2; hidden: not today
 */
export function teachLevel(ex: string, sessions: Loose[], now: number, { weight = null, hid = null }: {weight?: number|null, hid?: number|null} = {}): {level: 1|2|3, turn: number, hidden: boolean} {
  const days = daysOf(ex, sessions);
  const [less, none] = fadeOf(ex);
  let level: 1|2|3 = days.length < less ? 1 : days.length < none ? 2 : 3;
  const [last] = days;
  if (last && (now - last.at > FADE.gapDays * DAY_MS || bigJump(weight, last.top))) level = level === 3 ? 2 : 1;
  return { level, turn: days.length, hidden: Boolean(hid) && liftDay(hid) === liftDay(now) };
}

/** The three short steps, beside the figure in the rest before a lift, after its lesson: never between two sets of it. */
export const stepsNow = (ex, { level, hidden }): string[] => (!hidden && level < 3 ? stepsOf(ex) : []);

/** The most a workout asks of a lift, lb. */
export const weightOf = (steps, ex) => Math.max(0, ...steps.filter((s) => s.ex === ex).map((s) => s.weight ?? 0));

/**
 * A workout's steps, with the lifts done often enough marked to go at their own pace (count.ts, pace.ts). Not the ones done face
 * up or face down: there the spoken count is all they have of the screen, however well they know the lift (out-of-sight.ts).
 * */
export const atOwnPace = (steps: Step[], sessions: Loose[], now: number) => {
  const own = new Set([...new Set(steps.map((s) => s.ex))].filter((ex) => !OUT_OF_SIGHT.has(ex) && teachLevel(ex, sessions, now, { weight: weightOf(steps, ex) }).level === 3));
  return own.size ? steps.map((s) => (own.has(s.ex) ? { ...s, own: true } : s)) : steps;
};

/**
 * The one guideline for a set, on the screen and in the coach's mouth: the most important first (a safety one wins), then
 * another of the three each set while it is new, and each day after that. '' once they know it; null for a lift with none written.
 * */
export function cueFor({ ex, set }: {ex: string, set: number}, { level, turn, hidden = false }: {level: number, turn: number; hidden?: boolean }): string|null {
  const t = teachingFor(ex);
  if (!t) return null;
  const rest = t.taught.filter((c) => c.role !== t.first.role);
  const all = [t.first, ...rest.filter((c) => c !== t.breath), t.breath]; // the breath last: how it is done comes before it
  return level === 3 || hidden ? '' : all[(level === 1 ? set - 1 : turn) % all.length].say;
}

/**
 * What the figure does for a count's view (count.ts): clean reps at the lift's pace, standing still for the 3, 2, 1 and once
 * the count is full. Nothing is marked or slowed down in a set: how it is done was shown before it (lesson.ts).
 * @returns sec: in step with the plain loop, so a frame drawn once is played back (card.ts)
 */
export const figureNow = (move: Loose, v: ReturnType<import('./count.ts').RepCount['view']>): {at: number, ring: string[], sec?: number} => ({ at: figureAt(move, v), ring: [], ...(v.moving && { sec: v.at }) });
