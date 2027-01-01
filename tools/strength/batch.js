/**
 * Named screen states of the strength page as plain text, built with the
 * page's own modules, for blind-lifter rounds (docs/strength.md) and the
 * acceptance test. Each live state is reached by running a real Session on
 * the program's own Day A.
 */
import { DEFAULT_KIT } from '../../src/strength/library.js';
import { buildSteps } from '../../src/strength/planner.js';
import { resolveDay } from '../../src/strength/program.js';
import { Session } from '../../src/strength/session.js';
import { summarize } from '../../src/strength/summary.js';
import { programView, liveView, summaryView, techView, toText } from '../../src/strength/render.js';
import { gearView } from '../../src/strength/gear.js';

const kit = DEFAULT_KIT;
/** A Monday noon, so "this week" and the suggested days read the same every run. */
export const BATCH_NOW = new Date(2026, 11, 21, 12, 0, 0).getTime();
const DAY = 86400000;
const base = { days: 3, phase: 'build', short: false, superset: true, kit, lifts: {}, sessions: [], startAt: BATCH_NOW, now: BATCH_NOW };

/** Run a workout (supersets on) to the given working-set count. */
function runTo(workout, upTo) {
  const s = new Session(buildSteps(workout, { kit, superset: true }));
  let t = 0;
  s.start(t);
  let work = 0;
  while (s.phase !== 'done' && work < upTo) {
    t += 40000;
    const isWork = s.step.kind === 'work';
    s.done(t);
    if (isWork) {
      work += 1;
      if (work < upTo) s.rir(2, t + 2000);
    }
    if (work < upTo && s.phase === 'rest') { t = s.restEnd; s.tick(t); }
  }
  return { s, t };
}

/** Every screen state a blind lifter is shown, by name. */
export function strengthScreens() {
  const out        = {};
  out.pick = toText(programView(base));
  // Wednesday after Day A on Monday, short day switched on in Plan settings (both rows opened)
  const both = { open: ['week', 'settings'] };
  out['pick-short'] = toText(programView({ ...base, short: true, now: BATCH_NOW + 2 * DAY, sessions: [{ dayId: 'f3a', at: BATCH_NOW }] }), both);
  out['pick-4day'] = toText(programView({ ...base, days: 4 }), both);
  // one tap on the first lift's pictures
  const lead = programView(base).today.groups[0].lifts[0];
  out.tech = toText(techView(lead.id));
  // one tap on "New to this gear? 30-second look"
  out.gear = toText(gearView());

  const dayA = resolveDay('f3a', { kit });
  const first = new Session(buildSteps(dayA, { kit, superset: true }));
  first.start(0);
  first.done(40000);
  first.skipRest();
  first.done(80000);
  first.skipRest();
  out.set = toText(liveView(first.view(125000)));

  // after the row's first set (2 working sets in), the 75 s shared rest, 48 s left, check-in open
  const r = runTo(dayA, 2);
  out.rest = toText(liveView(r.s.view(r.t + 27000)));

  // a full Day A, bench already at the heaviest dumbbell: the split squat goes up, the bench hits the ceiling
  const lifts = { 'db-bench': { weight: 52.5, reps: 12, guess: false } };
  const w = resolveDay('f3a', { kit, lifts });
  const plan = { 'split-squat': [12, 12, 12], row: [12, 12, 10], 'db-bench': [12, 12, 12], rdl: [11, 10, 10], 'leg-extension': [15, 15, 15], 'ez-curl': [12, 12, 12], 'lateral-raise': [16, 15], 'band-pull-apart': [20, 20] };
  const s = new Session(buildSteps(w, { kit, superset: true }));
  let t = 0;
  s.start(t);
  const seen        = {};
  while (s.phase !== 'done') {
    t += 40000;
    const step = s.step;
    s.done(t);
    if (step.kind === 'work') {
      const k = (seen[step.ex] = (seen[step.ex] ?? 0) + 1) - 1;
      s.adjust({ reps: plan[step.ex][k] });
      s.rir(step.ex === 'ez-curl' ? 1 : 2, t + 2000);
    }
    if (s.phase === 'rest') { t = s.restEnd; s.tick(t); }
  }
  const sum = summarize(w, s.log, kit, { startedAt: s.startedAt, endedAt: s.endedAt, setsPlanned: s.view(0).setsTotal });
  out.summary = toText(summaryView(sum));
  return out;
}
