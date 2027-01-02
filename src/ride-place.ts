/**
 * Where a ride stands in its workout, kept with its log (ride-log.ts) so Resume after a closed page goes on with the
 * same interval (ADR 0052). The log held only the readings: a rider whose phone closed Chrome in interval 2 of 3 came
 * back to "Steady ride", with no targets and no sensors, and nothing on the ride screen to tap (rehearsal, Dec 22).
 */
import { PLANS, bandOf, quickSteps, stepName } from './plan.ts';
import { Difficulty } from './difficulty.ts';
import { StepLog } from './story.ts';
import { vo2Ms } from './zone-panel.ts';
import type { Step } from './plan.ts';

/**
 * The workout's place, small enough to save every few seconds.
 * @returns null on a free ride
 */
export function placeOf(w: import('./workout.ts').Workout): {plan: string, quick?: boolean, band?: [number, number], own?: [number, number]|null, idx: number, inStep: number, ms: number[], lift?: number[], done: boolean, level: number, start: number, strong: number, vo2: number}|null {
  if (!w.plan || !w.coach) return null;
  const { idx, inStep, steps, done } = w.plan;
  const { level, start, strong } = w.level;
  const own: [number, number]|null = w.saved ? [w.saved.low, w.saved.high] : null; // the rider's own band, set aside while the workout runs
  return { plan: w.running, ...(w.demo ? { quick: true } : {}), band: [w.coach.low, w.coach.high], own, idx, inStep, ms: steps.map((s) => s.ms), lift: steps.map((s) => s.lift ?? 0), done, level, start, strong, vo2: vo2Ms() - w.vo2At };
}

/** Is this place one this app can still go back to? A plan may have been renamed or rewritten since. */
export function knownPlace(place) {
  const steps = PLANS[place?.plan]?.steps ?? [];
  const n = (place?.quick && steps.length ? quickSteps(steps) : steps).length; // quick: a practice ride's short version
  return Boolean(n && n === place.ms?.length && place.idx < n);
}

/** The intervals ridden so far, rebuilt from the readings: each one carries the step it was ridden in (app.ts tick). */
function stepLog(steps: Step[], samples, ftp: number) {
  const log = new StepLog();
  const at: Loose = {};
  for (const s of samples) {
    if (!steps[s.step]) continue;
    at[s.step] = (at[s.step] ?? 0) + 1000; // one reading a second
    log.add(s.step, s, bandOf(steps[s.step], 'power', ftp), steps[s.step].kind, at[s.step]);
  }
  return log;
}

/**
 * The work intervals finished so far, with their average watts.
 * */
export const finishedWork = ({ steps, idx, done }: {steps: Step[], idx: number, done: boolean}, log: StepLog): {step: Step, watts: number}[] => steps
  .flatMap((step, i) => (step.kind === 'work' && (done || i < idx) ? [{ step, watts: log.avg(i).watts }] : []))
  .filter(({ watts }) => Number.isFinite(watts)).map(({ step, watts }) => ({ step, watts: Math.round(watts) }));

/**
 * The workout a ride followed, from its log alone: a ride saved after the page was closed keeps its name and its intervals.
 * Until then it was saved as a free ride, and the next run of that workout had no last time to race (made-up rides, Dec 26).
 * @returns null on a free ride, or a workout this app no longer knows
 */
export function workoutOf({ place, samples }: {place?: ReturnType<typeof placeOf>, samples?: Loose[]}, ftp: number): {planName: string, intervals: number[], checks: {watts: number, band: [number, number]}[]}|null {
  if (!knownPlace(place)) return null;
  const { name, steps: as } = PLANS[place.plan];
  const steps = (place.quick ? quickSteps(as) : as).map((s, i) => ({ ...s, ms: place.ms[i], ...(place.lift?.[i] ? { lift: place.lift[i] } : {}) }));
  const done = finishedWork({ steps, idx: place.idx, done: place.done }, stepLog(steps, samples, ftp));
  return { planName: name, intervals: done.map((d) => d.watts), checks: done.map((d) => ({ watts: d.watts, band: bandOf(d.step, 'power', ftp) })) };
}

/**
 * Put a workout just started (Workout.start, said aloud to nobody) back where the page closed on it.
 * */
export function putBack(w: import('./workout.ts').Workout, now: number, place: ReturnType<typeof placeOf>, samples: Loose[]) {
  const { plan, coach } = w;
  plan.steps.forEach((s, i) => {
    s.ms = place.ms[i];
    if (place.lift?.[i]) s.lift = place.lift[i]; // each interval keeps the target it was ridden at
  });
  w.level = Object.assign(new Difficulty(place.level), { start: place.start, strong: place.strong });
  w.log = stepLog(plan.steps, samples, coach.anchors.power);
  plan.idx = place.idx;
  plan.setLevel(place.level, true);
  w.enterStep(now);
  if (place.band) coach.retarget(...place.band, now); // the step's target, as the rider last nudged it
  w.onBand?.();
  plan.inStep = place.inStep;
  plan.done = place.done;
  w.vo2At = vo2Ms() - place.vo2;
  const here = w.log.steps.get(place.idx);
  if (here) Object.assign(w, { repSum: here.w, repN: here.wn });
  const hr = (i) => w.log.points(i).map((p) => p[2]).filter(Number.isFinite);
  const work = plan.steps.map((s, i) => (s.kind === 'work' ? hr(i) : []));
  w.repHrMax = Math.max(0, ...work[place.idx]);
  w.hrPeak = Math.max(0, ...work.flat());
  w.mid = { half: place.inStep > plan.steps[place.idx].ms / 2, last: false };
  if (place.done) Object.assign(coach, { effort: 'steady', step: null });
}

/** "3 minutes", "75 seconds": what is left of a step, as a rider would say it. */
const leftSaid = (ms) => (ms < 120000 ? `${Math.max(1, Math.round(ms / 1000))} seconds` : `${Math.round(ms / 60000)} minutes`);

/** What Resume says of the workout: "Interval 2 of 3, 3 minutes left, 190 to 210 watts." Empty on a free ride. */
export function placeSaid(w: import('./workout.ts').Workout) {
  if (!w.plan) return '';
  if (w.plan.done) return 'The workout is done. Ride easy as long as you like.';
  const step = w.plan.current();
  const { mode, low, high } = w.coach;
  const target = step.kind === 'rest' && mode === 'power' ? `under ${high} watts` : mode === 'hr' ? `heart rate up to ${high} beats` : `${low} to ${high} watts`;
  return `${stepName(step, w.plan.reps())}, ${leftSaid(w.plan.left())} left, ${target}.`;
}

/**
 * Sensors this ride had readings from and this page has heard nothing of. Chrome only lets a page pick a sensor inside
 * a tap, so each becomes a button on the ride screen (platform-note.ts).
 * @param lastAt SensorWatch.lastAt */
export function missingSensors(samples: Loose[], lastAt: Record<string, number>): ('power'|'hr')[] {
  const had = { power: samples.some((s) => s.watts > 0), hr: samples.some((s) => s.hr > 0 || s.hrDoubted > 0) };
  return (['power', 'hr'] as const).filter((k) => had[k] && !lastAt[k]);
}

/** Said once on Resume, when a sensor needs a tap. */
export function sensorsSaid(missing: ('power'|'hr')[]) {
  if (!missing.length) return '';
  const names = missing.map((k) => ({ power: 'power pedals', hr: 'heart rate strap' }[k]));
  return `Tap ${names.join(' and ')} at the top of the screen to connect.`;
}
