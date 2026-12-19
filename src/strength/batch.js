/**
 * Named screen states of the strength page as plain text, built with the
 * page's own modules, for blind-lifter rounds (docs/strength.md) and the
 * acceptance test. Each state is reached by running a real Session.
 */
import { TEMPLATES, DEFAULT_KIT } from './library.js';
import { buildSteps } from './planner.js';
import { Session } from './session.js';
import { summarize } from './summary.js';
import { pickView, liveView, summaryView, toText } from './render.js';

const kit = DEFAULT_KIT;
const workouts = () => Object.values(TEMPLATES).map((w) => structuredClone(w));

/** Run Full body A (supersets on) to the given working-set count, answering as told. */
function runA(upTo, answers = []) {
  const s = new Session(buildSteps(TEMPLATES.a, { kit, superset: true }));
  let t = 0;
  s.start(t);
  let work = 0;
  while (s.phase !== 'done' && work < upTo) {
    t += 40000;
    const isWork = s.step.kind === 'work';
    s.done(t);
    if (isWork) {
      const a = answers[work] ?? { reps: s.log.at(-1).reps, rir: 2 };
      s.adjust({ reps: a.reps });
      if (a.rir !== undefined && (work < upTo - 1 || a.answer)) s.rir(a.rir, t + 2000);
      work += 1;
    }
    if (work < upTo && s.phase === 'rest') { t = s.restEnd; s.tick(t); }
  }
  return { s, t };
}

/** Every screen state a blind lifter is shown, by name. */
export function strengthScreens() {
  const out = {};
  out.pick = toText(pickView({ workouts: workouts(), pick: 'a', superset: true, kit }));
  out['pick-straight'] = toText(pickView({ workouts: workouts(), pick: 'a', superset: false, kit }));

  const first = new Session(buildSteps(TEMPLATES.a, { kit, superset: true }));
  first.start(0);
  first.done(40000);
  first.skipRest();
  first.done(80000);
  first.skipRest();
  out.set = toText(liveView(first.view(125000)));

  // after the row's first set (2 working sets in), the 75 s shared rest, 48 s left, check-in open
  const r = runA(2);
  out.rest = toText(liveView(r.s.view(r.t + 27000)));
  // the same rest at 9 s left, answered
  r.s.rir(2, r.t + 30000);
  out['rest-ending'] = toText(liveView(r.s.view(r.t + 66000)));

  // last set done, check-in open
  const last = runA(18);
  out.checkin = toText(liveView(last.s.view(last.t + 1000)));

  // a full session: squat 12s at 2 left (goes up); row falls short on set 3; bench to failure once; curls all 12 at 1 left
  const plan = { 'goblet-squat': [12, 12, 12], row: [12, 12, 10], 'db-bench': [12, 12, 12], rdl: [11, 10, 10], ohp: [10, 10, 9], curl: [12, 12, 12] };
  const rir = { 'db-bench': [2, 1, 0] };
  const s = new Session(buildSteps(TEMPLATES.a, { kit, superset: true }));
  let t = 0;
  s.start(t);
  const seen = {};
  while (s.phase !== 'done') {
    t += 40000;
    const step = s.step;
    s.done(t);
    if (step.kind === 'work') {
      const k = (seen[step.ex] = (seen[step.ex] ?? 0) + 1) - 1;
      s.adjust({ reps: plan[step.ex][k] });
      s.rir(rir[step.ex]?.[k] ?? (step.ex === 'curl' ? 1 : 2), t + 2000);
    }
    if (s.phase === 'rest') { t = s.restEnd; s.tick(t); }
  }
  const sum = summarize(TEMPLATES.a, s.log, kit, { startedAt: s.startedAt, endedAt: s.endedAt, setsPlanned: 18 });
  out.summary = toText(summaryView(sum));
  return out;
}
