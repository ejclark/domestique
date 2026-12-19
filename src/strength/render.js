/**
 * Screen states as plain view models, so the page draws them and the blind
 * lifter batch reads the very same words (toText). No DOM here.
 *
 * The start screen is the program: settings (days per week, phase), this
 * week's days, and today's workout as a plain list that can be followed
 * without starting the coach (lift, sets x reps, weight, rest).
 */
import { EXERCISES, platesText, hornText } from './library.js';
import { estimates, groups, restText, TIMING } from './planner.js';
import { DAYS, SPLITS, PHASES, MUSCLES, weekInfo, resolveDay, nextDay, weeklySets, fitMinutes } from './program.js';
import { targetText, rirText, nextSetText, clock, weightText } from './words.js';

export const RIR_OPTIONS = ['0', '1', '2', '3', '4+'];
export const RIR_HINT = 'Most people guess about one rep low.';
export const SHORT_MIN = 25;
export const KIT_LINE = 'Home kit: adjustable dumbbells to 52.5 lb, EZ bar and plates, bench with leg attachment, bands.';

export const EFFORT_LINE = 'Effort: big lifts stop with 1 to 3 reps left in the tank; small lifts (curls, raises, extensions, band work) can go to 0 to 1 left. Most people guess about one rep low.';
export const RULE_LINES = [
  'Going up: when every set reaches the top of the range at that effort, use the next weight (dumbbells go up 2.5 lb to 25, then 5 lb; the EZ bar by a pair of plates) and start again at the bottom of the range.',
  'Otherwise keep the weight and get one more rep.',
];
export const CEILING_LINE = 'At the heaviest dumbbell (52.5 lb) or a full bar, it never just stalls: first the range goes to 20 reps, then you lower over 3 seconds, then the lift moves to a harder version (single-leg, 1½ reps, or the EZ bar, which loads to about 195 lb); with no harder version, one more set.';

/** Monday 00:00 local of the week holding t. */
function weekStart(t) {
  const d = new Date(t);
  d.setHours(0, 0, 0, 0);
  d.setDate(d.getDate() - ((d.getDay() + 6) % 7));
  return d.getTime();
}

/** The weight a lift is set to, with how to load it when that isn't obvious. */
export function loadText(it, kit) {
  const ex = EXERCISES[it.ex];
  const w = weightText({ load: ex.load, weight: it.weight });
  if (ex.load === 'ez') return `${w} (${platesText(it.weight, kit) ?? 'check plates'})`;
  if (ex.load === 'plates') return `${w} (${hornText(it.weight, kit) ?? 'check plates'})`;
  return w;
}

/** One lift as a line of the plain list. */
export function liftLine(it, kit) {
  const ex = EXERCISES[it.ex];
  const each = ex.side ? ' each side' : '';
  const line = `${it.sets} × ${it.low}-${it.high}${each} (aim ${it.reps}) · ${loadText(it, kit)}`;
  const notes = [];
  if (it.tempo) notes.push('lower over 3 s');
  if (it.swappedFrom === 'leg-curl') notes.push('leg curl instead if your leg attachment has it: tick it in Equipment');
  else if (it.swappedFrom) notes.push(`instead of ${EXERCISES[it.swappedFrom].name} (not in your kit)`);
  if (it.last === 'harder') notes.push('new: the harder version, weight is a guess');
  else if (it.guess && ex.load !== 'body' && ex.load !== 'band') notes.push('starting guess: adjust after set 1');
  if (it.last === 'up') notes.push('up from last time');
  return { id: ex.id, name: ex.name, line, note: notes.join('; ') };
}

/** A day's workout as the plain list: groups in order, each with its rest. */
export function dayList(workout, { kit, superset }) {
  let n = 0;
  return groups(workout.items, superset).map((g) => {
    n += 1;
    const lifts = g.map((it, k) => ({ tag: g.length === 2 ? `${n}${'AB'[k]}` : `${n}`, ...liftLine(it, kit) }));
    return { label: g.length === 2 ? `${n}. Superset` : `${n}.`, rest: restText(g, superset), lifts };
  });
}

/**
 * The start screen: the program.
 * @param {{days: number, phase: string, short: boolean, superset: boolean, kit: object, lifts: object,
 *   sessions: object[], startAt: number, now: number, pick?: string|null}} s
 */
export function programView(s) {
  const split = SPLITS[s.days];
  const wk = weekInfo(s.startAt, s.now);
  const today = nextDay(s.days, s.sessions);
  const pick = s.pick && split.days.includes(s.pick) ? s.pick : today;
  const since = weekStart(s.now);
  const doneIds = new Set(s.sessions.filter((x) => x.at >= since).map((x) => x.dayId));
  const resolve = (id) => resolveDay(id, { kit: s.kit, block: wk.block, lifts: s.lifts });
  const full = resolve(pick);
  const w = s.short ? fitMinutes(full, SHORT_MIN, s.kit) : full;
  const e = estimates(w, s.kit);
  const minutes = s.superset ? e.superset : e.straight;
  const weekly = weeklySets(split.days.map(resolve));
  const swapIn = wk.swapWeek - wk.week;
  return {
    screen: 'pick',
    title: 'Your strength program',
    kitLine: KIT_LINE,
    daysOptions: [2, 3, 4].map((n) => ({ n, label: SPLITS[n].label, on: n === s.days })),
    phases: Object.values(PHASES).map((p) => ({ id: p.id, name: p.name, on: p.id === s.phase })),
    phaseLine: PHASES[s.phase]?.line ?? PHASES.build.line,
    weekLine: `Week ${wk.week} · block ${wk.block}, week ${wk.inBlock} of 5 · ${swapIn === 1 ? 'next week' : `in ${swapIn} weeks`} a few accessories change for variety; main lifts stay so they keep climbing.`,
    week: split.days.map((id, k) => ({ id, name: DAYS[id].name, focus: DAYS[id].focus, when: split.week[k], done: doneIds.has(id), today: id === today, on: id === pick })),
    suggest: `Suggested week: ${split.days.map((id, k) => `${split.week[k]} ${DAYS[id].name}`).join(', ')}. Hard rides on the days between.`,
    today: {
      id: pick,
      title: `${pick === today ? 'Today' : 'Viewing'}: ${DAYS[pick].name} · ${DAYS[pick].focus}`,
      meta: `about ${minutes} min · ${e.sets} sets${s.superset ? ' · supersets' : ''}`,
      groups: dayList(w, { kit: s.kit, superset: s.superset }),
      dropped: w.dropped?.length ? `Short day: kept the main lifts; skipped ${w.dropped.map((x) => EXERCISES[x].name).join(', ')}. They come back next time.` : '',
    },
    effort: EFFORT_LINE,
    shortLine: `Short on time: ${SHORT_MIN}-minute version (main lifts only)`,
    short: s.short,
    superset: s.superset,
    supersetLine: s.superset ? `Supersets on: pairs alternate and share the rest, about ${e.saved} min saved` : `Supersets off: straight sets, ${TIMING.REST_STRAIGHT} s rests. Turn on to save about ${e.saved} min`,
    rules: RULE_LINES,
    ceiling: CEILING_LINE,
    weekly: `Hard sets per muscle a week (aim about 10; a row counts half for biceps): ${MUSCLES.map((m) => `${m.replace('-', ' ')} ${Math.round(weekly[m] ?? 0)}`).join(', ')}.`,
    start: `Start the coach for ${DAYS[pick].name}`,
    markDone: `I did ${DAYS[pick].name} without the coach`,
    show: 'Show me: a 1-minute made-up workout, no input',
    workout: w,
  };
}

/** The live screen, from Session.view(). */
export function liveView(v) {
  const s = v.step;
  const progress = `${v.setsDone} of ${v.setsTotal} sets · ${clock(v.elapsedSec)}`;
  if (v.phase === 'set') {
    return {
      screen: 'set', progress,
      label: s.kind === 'warmup' ? `Warm-up ${s.set} of ${s.of}` : `Set ${s.set} of ${s.of}${s.pair ? ` · superset ${s.pair}` : ''}`,
      exercise: s.name, target: targetText(s), rir: rirText(s),
      note: s.guess && s.load !== 'body' ? 'Weight is a starting guess: use what feels right and fix it after the set.' : '',
      done: 'Done',
    };
  }
  if (v.phase === 'rest' || v.phase === 'checkin') {
    const ask = v.asking ? { question: 'Reps left in the tank?', options: RIR_OPTIONS, hint: RIR_HINT, logged: `Logged ${v.asking.name}: ${v.asking.reps} reps × ${weightText({ load: v.asking.load, weight: v.asking.weight })}`, answered: false } : null;
    if (v.phase === 'checkin') return { screen: 'checkin', progress, label: 'Last set done', ask, finish: 'Finish' };
    const n = v.next;
    return {
      screen: 'rest', progress, label: 'Rest', clock: clock(v.restLeftSec),
      next: `Next: ${nextSetText(n)}`,
      ask, more: '+30 s', skip: 'Skip rest',
      answered: !v.asking && s.kind === 'work' ? 'Thanks, logged.' : '',
    };
  }
  return { screen: v.phase, progress };
}

/** After the workout. */
export function summaryView(sum, { demo = false } = {}) {
  return {
    screen: 'summary',
    title: `${sum.name} done`,
    facts: [`${sum.minutes} min`, `${sum.setsDone} of ${sum.setsPlanned} sets`, `${sum.reps} reps`],
    up: sum.upCount ? `${sum.upCount} of ${sum.lifts.length} lifts go up next time` : 'No lift goes up yet: same weights, a rep more',
    lifts: sum.lifts.map((l) => ({ name: l.name, sets: l.sets, rir: l.rir ? `left in the tank: ${l.rir}` : '', next: l.nextText })),
    saved: demo ? 'Made-up workout: not saved.' : 'Saved on this phone. Next time starts at these weights.',
    why: 'Up rule: when every set reaches the top of the rep range without going closer to failure than planned, use the next weight and start again at the bottom (double progression, standard practice).',
  };
}

/** A view model as plain text, for blind lifters and tests. */
export function toText(vm) {
  const L = [];
  const push = (x) => x && L.push(x);
  if (vm.screen === 'pick') {
    push(`# ${vm.title}`);
    push(vm.kitLine);
    push(`Days a week: ${vm.daysOptions.map((d) => `[${d.on ? 'x' : ' '}] ${d.label}`).join(' ')}`);
    push(`Phase: ${vm.phases.map((p) => `[${p.on ? 'x' : ' '}] ${p.name}`).join(' ')}`);
    push(vm.phaseLine);
    push('## This week');
    push(vm.weekLine);
    for (const d of vm.week) push(`[${d.on ? 'x' : ' '}] ${d.when} · ${d.name} · ${d.focus}${d.done ? ' · done ✓' : ''}${d.today ? ' · next up' : ''}`);
    push(vm.suggest);
    push(`## ${vm.today.title}`);
    push(vm.today.meta);
    push(vm.today.dropped);
    for (const g of vm.today.groups) {
      push(`${g.label} · ${g.rest}`);
      for (const l of g.lifts) push(`  ${l.tag} ${l.name}: ${l.line}${l.note ? ` (${l.note})` : ''}`);
    }
    push(vm.effort);
    push(`[Switch ${vm.short ? 'on' : 'off'}] ${vm.shortLine}`);
    push(`[Switch ${vm.superset ? 'on' : 'off'}] ${vm.supersetLine}`);
    push(`[Big button] ${vm.start}`);
    push(`[Button] ${vm.markDone}`);
    push('## How it moves up');
    for (const r of vm.rules) push(r);
    push(vm.ceiling);
    push(vm.weekly);
    push('[Edit weights] [Equipment] [Where these rules come from]');
    push(`[Button] ${vm.show}`);
  } else if (vm.screen === 'set') {
    push(`Top bar: ${vm.progress} · [Finish]`);
    push(vm.label);
    push(`HUGE: ${vm.exercise}`);
    push(`Big: ${vm.target}`);
    push(vm.rir);
    push(vm.note);
    push(`[Giant button, half the screen] ${vm.done}`);
  } else if (vm.screen === 'rest' || vm.screen === 'checkin') {
    push(`Top bar: ${vm.progress} · [Finish]`);
    push(vm.label);
    if (vm.clock) push(`HUGE countdown: ${vm.clock}`);
    push(vm.next);
    if (vm.ask) {
      push(vm.ask.logged + ' [reps − +] [weight − +]');
      push(`${vm.ask.question} [${vm.ask.options.join('] [')}]`);
      push(vm.ask.hint);
    }
    push(vm.answered);
    if (vm.more) push(`[${vm.more}] [${vm.skip}]`);
    if (vm.finish) push(`[${vm.finish}]`);
  } else if (vm.screen === 'summary') {
    push(`# ${vm.title}`);
    push(vm.facts.join(' · '));
    push(vm.up);
    for (const l of vm.lifts) push(`- ${l.name}: ${l.sets}${l.rir ? ` (${l.rir})` : ''}. ${l.next}`);
    push(vm.saved);
    push(vm.why);
    push('[Big button] Back to the program');
  }
  return L.join('\n');
}
