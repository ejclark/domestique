/**
 * One season: a made-up lifter opens the app every day from before the first Monday to the last day of the line, does what
 * its start screen says (or doesn't), and every set, answer and saved weight goes through the app's own rules on a made-up
 * clock. What comes back is what the app did beside what was true of the lifter, for checks.ts to compare.
 *
 * The page's own wiring (main.ts begin, answer, end, markDone) can't be imported, so it is followed here call for call;
 * test/season/season.test.ts runs the same week through the real page and fails when the two leave different things saved.
 */
import { chance } from './chance.ts';
import { Body, doSet } from './lifter.ts';
import { NUMBERS } from './numbers.ts';
import type { mainLifts, progressView } from '../../src/strength/finish-line.ts';
import type { StrengthStore } from '../../src/strength/store.ts';

const DAY = 86400000;

/** A place to keep rows, as records('lift') does (saved.ts). */
function shelf() {
  const m = new Map();
  return { all: async () => [...m.values()], get: async (id) => m.get(id) ?? null, put: async (row, { changed }: { changed?: any } = {}) => void m.set(row.id, { ...row, changed }), list: () => [...m.values()] };
}

/**
 * The page's answer to "reps left?" (main.ts answer). Where the version holds back big raises, a question it asks gets the
 * answer it suggests, and no extra sets.
 */
function answer(R, session, n, now, kit, limits) {
  const row = session.log[session.pending] ?? null;
  session.rir(n, now);
  if (!limits) R.followSet(session, row, kit);
  else if (limits.follow(row)) settle(limits);
  return row;
}

/** Its question gets the answer it suggests, and no to the extra sets it may offer after. */
function settle(limits) {
  limits.take(limits.open.to == null ? 'no' : 'safe');
  if (limits.open) limits.take('no');
}

/** One of the weights offered after a set, tapped (main.ts pickLoad). */
function tap(R, session, row, weight, limits) {
  if (!limits) R.takeLoad(session, row, weight);
  else if (limits.pick(row, weight)) settle(limits);
}

/** Everything up to the summary (main.ts end). */
async function finish(R, store, rows, { session, workout, kit, dayId }) {
  const sum = R.summarize(workout, session.log, kit, { startedAt: session.startedAt, endedAt: session.endedAt, setsPlanned: session.view(0).setsTotal, awayMs: session.awayMs });
  if (sum.setsDone <= 0) return sum;
  const before = { ...store.lifts };
  const lift = { dayId, name: sum.name, at: sum.at, coached: true, minutes: sum.minutes, setsDone: sum.setsDone, setsPlanned: sum.setsPlanned, reps: sum.reps, upCount: sum.upCount, lifts: R.sessionLifts(sum) };
  const next = R.liftUpdates(workout, R.nextForWorkout(workout, session.log, kit), before);
  const detail = { ...R.liftDetail(workout, Object.fromEntries(Object.entries<number[]>({ ...before, ...next }).map(([ex, v]) => [ex, { ...before[ex], ...v }])), session), setsPlanned: sum.setsPlanned };
  if (store.addSession(lift, next, detail)) await R.keepLift(store, rows, { ...lift, ...detail });
  return sum;
}

/**
 * One workout by the buttons, set by set. @returns what was asked and what was true
 * @param {(step: object, t: number, id: string) => {reps: number, spare: number, says: number|null}} set what they do with a set
 */
export async function workOut(R, store, rows, vm, who, now, { set, body, c, day }): Promise<Loose> {
  const { workout } = vm;
  const { kit } = store;
  const dayId = vm.today.id;
  const session = new R.Session(R.buildSteps(workout, { superset: store.data.superset, kit }));
  const { data } = store;
  const limits = R.Limits && new R.Limits({ session, workout, kit, ears: false, history: { ...R.historyOf(store.sessions, now), ...(R.aheadOf && { next: R.aheadOf({ days: data.days, sessions: store.sessions, planAt: data.planAt, now }) }) } }); // the next day of each area: only some versions weigh it
  let t = now;
  const sec = () => (t - now) / 1000;
  const wait = (s) => { t += Math.round(s * 1000); };
  const did = [];
  let lastEx = null;
  const held: Loose = {}; // what each lift's weight was the last time it was in their hands
  session.start(t);
  for (let k = 0; session.phase !== 'done' && k < 200; k++) {
    const step = session.step;
    const id = `${day}|${session.i}`;
    // getting ready runs while the rest does; whatever it takes longer comes on top
    const change = step.ex === lastEx ? 0 : (held[step.ex] == null ? who.n.setUp : held[step.ex] === step.weight ? 20 : 30) * who.pace * (who.noise ? 0.7 + 0.6 * c.of('setup', id) : 1);
    wait(Math.max(0, change - (session.restSec || 0)));
    lastEx = step.ex;
    held[step.ex] = step.weight;
    const s = step.kind === 'work' ? set(step, sec(), id) : { reps: step.reps };
    wait(R.setSec ? (R.setSec({ ...step, reps: s.reps }) * who.n.repSec) / NUMBERS.repSec.is : 5 + s.reps * who.n.repSec * (step.side ? 2 : 1)); // where the page counts, they follow the count
    session.done(t);
    if (step.kind === 'work') {
      body?.spend(step.ex, s.spare, sec());
      did.push({ ex: step.ex, set: step.set, weight: step.weight, asked: step.reps, low: step.low, high: step.high, planLow: step.plan?.low ?? step.low, planHigh: step.plan?.high ?? step.high, guess: step.guess, ...s });
      if (s.reps !== step.reps) session.adjust({ reps: s.reps });
      if (s.says !== null) {
        const row = answer(R, session, s.says, t, kit, limits);
        if (session.phase === 'rest' && who.taps && s.says >= 4 && s.reps >= step.high) { // the page's own words: the top of the range with reps to spare, one step heavier
          const up = R.nextLoads(session, row, kit).find((l) => l.way === 'up');
          if (up) tap(R, session, row, up.weight, limits);
        }
      } else if (session.phase === 'checkin') session.finish(t);
    }
    if (session.phase !== 'rest') continue;
    if (who.leaves && sec() / 60 >= who.leaves) { session.finish(t); break; }
    t = Math.max(t, session.restEnd);
    session.tick(t);
  }
  const sum = await finish(R, store, rows, { session, workout, kit, dayId });
  return { dayId, at: now, day, light: Boolean(vm.buildUp), says: vm.today.minutes, minutes: sum.minutes, asked: workout.items.map(({ ex, slot, sets, reps, weight, guess, last, like, high, low }) => ({ ex, slot: slot ?? ex, sets, reps, weight, guess: Boolean(guess), last, like, high, low })), sets: did, setsPlanned: sum.setsPlanned };
}

/** "I did it without the coach" for a day (main.ts markDone). */
function markDone(R, store, vm, at) {
  const lift = { dayId: vm.today.id, name: vm.workout.name, at, coached: false, setsDone: 0, minutes: 0, lifts: R.plannedLifts(vm.workout) };
  store.addSession(lift, {}, R.liftDetail(vm.workout, store.lifts));
}

const parts = (day) => day.split('-').map(Number);

type Progress = ReturnType<typeof progressView>;
/** One day as the start screen had it, and what was done. */
type Cell = { day: number, state: string, name: string, note: string, offers: boolean, start: string, did: string|null, header: string, buildUp: unknown, strip: string[], block: unknown, now: number };
/** after, lifts, sessions, main: the morning after the last day. */
export type Season = {
  who: ReturnType<typeof import('./lifter.ts').draw>, workouts: (Awaited<ReturnType<typeof workOut>> & { week: number })[], calendar: Cell[], progress: (Progress & { day: number })[], truth: { day: number, strength: Record<string, number>, fits: Record<string, number> }[],
  after?: Progress, lifts?: StrengthStore['lifts'], sessions?: StrengthStore['sessions'], main?: ReturnType<typeof mainLifts>,
};

/**
 * @param R the app's rules (rules.ts) @param o set: a lifter who does something else than doSet with a set
 */
export async function season(R: Loose, who: ReturnType<typeof import('./lifter.ts').draw>, { line = R.LINE, set = null }: {line?: {from: string, weeks: number}, set?: Function} = {}) {
  const c = chance(who.seed);
  const [y, m, d] = parts(line.from);
  /** A moment, days from the first Monday, by the phone's calendar. */
  const at = (n, h = 7, min = 0) => new Date(y, m - 1, d + n, h, min).getTime();
  const days = line.weeks * 7;
  const opened = at(-who.openedBefore, 20);
  const phone = R.memoryStorage();
  if (who.openedBefore >= 3) { // had the app before the four-day plan came: three days saved, then the update on the weekend before
    new R.StrengthStore(phone, opened).setPrefs({ gearSeen: true }, opened);
    const saved = JSON.parse(phone.getItem(R.KEY));
    phone.setItem(R.KEY, JSON.stringify({ ...saved, planAt: undefined }));
  }
  const store = new R.StrengthStore(phone, Math.max(opened, at(-3, 20)));
  if (store.data.days !== 4) store.setPrefs({ days: 4 }, opened);
  if (who.kit) store.setKit(who.kit);
  if (who.ease === false) store.setPrefs({ ease: false }, opened);
  const rows = shelf();
  const body = new Body(who, R);
  if (store.setUsual) store.setUsual(who.told ? Object.fromEntries(Object.entries(body.usual(R.ASKED)).map(([ex, w]) => [ex, R.atOrBelow(R.EXERCISES[ex], store.kit, w)])) : {}, at(-1)); // asked once, before the first workout; "I don't know" is an answer
  const view = (now, pick = null) => R.programView({ ...store.data, kit: store.kit, lifts: store.lifts, sessions: store.sessions, now, pick });
  const out: Season = { who, workouts: [], calendar: [], progress: [], truth: [] };
  let last = null;
  for (let day = -2; day < days; day++) {
    const week = Math.floor(day / 7);
    if (at(day) < opened) continue;
    body.wake(day);
    if (last !== null) body.idle(day - last);
    const now = at(day, 7, who.noise ? Math.floor(c.of('hour', day) * 40) : 0);
    const gone = who.away && day >= who.awayFrom && day < who.awayFrom + who.away;
    if (!gone) {
      let vm = view(now);
      const today = R.keepsDays(store.data.days) ? (vm.seven[0] ?? null) : null;
      const easyFirst = today?.state === 'plan' && vm.today.id === R.EASY; // a free day before the first lift opens on the easy one: an offer, not the plan
      const planned = today?.state === 'plan' && !easyFirst;
      if (vm.note?.kind === 'plan') store.keepPlan();
      if (vm.note?.kind === 'miss' && c.of('says why', day) < 0.8) store.addMiss(vm.note.day, c.one([['tired', 0.3], ['time', 0.4], ['sore', 0.1], ['start', 0.2]], 'why', day), now);
      const weekend = (day + 7) % 7 > 4;
      const missDay = who.misses === 'one a week' ? [0, 1, 3, 4][Math.floor(c.of('miss day', week) * 4)] : -1;
      const skips = day % 7 === missDay || (who.misses !== 'none' && c.of('skip', day) < 0.04) || (weekend && !who.weekend);
      const cell = { day, state: today?.state ?? 'none', name: today?.name ?? '', note: vm.note?.kind ?? '', offers: vm.easy.offer, start: vm.today.id, did: null, header: vm.today.header, buildUp: vm.buildUp, strip: vm.seven.map((x) => x.state), block: vm.weekLine, now };
      const early = who.early && !planned && weekend && (easyFirst || (today?.state === 'open' && vm.today.id === 'u4a')) && c.of('early', day) < 0.4;
      if (early && easyFirst && !who.easy) vm = view(now, 'u4a');
      if (early || (planned && !skips)) {
        if (vm.easy.offer && who.easy) vm = view(now, R.EASY);
        const w = await workOut(R, store, rows, vm, who, now, { body, c, day, set: set ? (step, t, id) => set(body, step, t, id) : (step, t, id) => doSet(body, step, t, id) });
        body.rest();
        last = day;
        cell.did = w.dayId;
        out.workouts.push({ ...w, week });
      } else if (who.byHand && planned) { markDone(R, store, vm, now); cell.did = vm.today.id; }
      else if (!planned && !vm.easy.offer && vm.today.rest && !vm.today.rest.did && vm.extras.some((x) => x.id === 'bonus') && who.bonus && c.of('bonus', day) < 0.6) {
        store.setPrefs({ pick: R.BONUS }, now);
        vm = view(now);
        const w = await workOut(R, store, rows, vm, who, now, { body, c, day, set: (step, t, id) => (set ?? doSet)(body, step, t, id) });
        body.rest();
        cell.did = R.BONUS;
        out.workouts.push({ ...w, week });
      }
      out.calendar.push(cell);
    }
    if (day >= 0 && (day % 7 === 6 || day === days - 1)) {
      out.truth.push({ day, strength: Object.fromEntries(R.mainLifts(4).map((ex) => [ex, body.strength(ex)])), fits: Object.fromEntries(R.mainLifts(4).map((ex) => [ex, body.fits(ex)])) });
      out.progress.push({ day, ...R.progressView({ rows: rows.list(), sessions: store.sessions, days: store.data.days, body: { tape: [], energy: [] }, now: at(day, 21), line: R.LINE }) });
    }
  }
  out.after = R.progressView({ rows: rows.list(), sessions: store.sessions, days: store.data.days, body: { tape: [], energy: [] }, now: at(days, 9), line: R.LINE });
  out.lifts = store.lifts;
  out.sessions = store.sessions;
  out.main = R.mainLifts(4);
  return out;
}

export { DAY };
