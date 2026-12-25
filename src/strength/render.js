/**
 * Screen states as plain view models, so the page draws them and the blind
 * lifter batch reads the very same words (toText). No DOM here.
 *
 * The start screen is today first (picture first, text second): a short
 * header with the minutes, the first lift as a big picture card with its
 * numbers, Start, then the rest of today's lifts as a plain list that can
 * be followed without the coach. Settings (days, phase, short day,
 * supersets, kit) and the week sit behind two compact rows, one tap away.
 * Weights are said to be guesses once, with the program's own rule for
 * adjusting after set 1 (no source in sources.js covers in-session
 * adjustment, so it is labelled as ours).
 */
import { EXERCISES, platesText, hornText } from './library.js';
import { moveFor } from './technique.js';
import { planSec } from './pace.js';
import { steps as moveSteps, sheetCards, thumbLabel, LOAD_RULE } from './card.js';
import { sheetMeta } from './getin.js';
import { buildSteps, estimates, groups, restText, TIMING } from './planner.js';
import { DAYS, EASY, didDay, longAway, SPLITS, PHASES, MUSCLES, weekInfo, resolveDay, nextDay, weeklySets, fitMinutes, SHORT_MIN } from './program.js';
import { targetText, rirText, nextSetText, restWhy, minLeft, clock, weightText, startText } from './words.js';
import { GEAR_ROW, GEAR_ROW_SUB, GEAR_LATER } from './gear.js';

export const RIR_OPTIONS = ['0', '1', '2', '3', '4+'];
export const RIR_HINT = 'Most people guess about one rep low.';
/** The gym buddy's switch in Plan settings (buddy.js). */
export const BUDDY_LINE = 'Gym buddy: runs your sets by voice and talks with you between them';
export const KIT_LINE = 'Home kit: adjustable dumbbells to 52.5 lb, EZ bar and plates, bench with leg attachment, bands.';

export const EFFORT_LINE = 'How hard: stop each set while you could still do 2 to 3 more good reps, on every lift. Most people guess about one rep low.';
export const RULE_LINES = [
  'Going up: when every set reaches the top of the range at that effort, use the next weight (dumbbells go up 2.5 lb to 25, then 5 lb; the EZ bar by the next pair of plates, usually a pair of 2.5s, +5 lb) and start again at the bottom of the range.',
  'Otherwise keep the weight and get one more rep.',
];
export const CEILING_LINE = 'At the heaviest dumbbell (52.5 lb) or a full bar, it never just stalls: first the range goes to 20 reps, then you lower over 3 seconds, then the lift moves to a harder version (single-leg, 1½ reps, or the EZ bar, which loads to about 195 lb); with no harder version, one more set.';

/** The program's own rule for a guessed weight, after set 1 (P-37): not from a study. */
export const ADJUST_RULE = 'hit the top of the rep range with reps to spare? One step heavier next set. Couldn\'t reach the low end? One step lighter.';
const STEP = 'A step is the next dumbbell setting, or a pair of 2.5s (+5 lb) on a bar. The program\'s own rule, not from a study.';
export const GUESS_LINE = `How heavy: weights are starting guesses. After set 1: ${ADJUST_RULE} ${STEP}`;
export const SOME_GUESS_LINE = `How heavy: weights marked "guess" are starting guesses. After set 1: ${ADJUST_RULE} ${STEP}`;

/** Is this lift's weight a guess the lifter should check (bodyweight and bands aside)? */
const isGuess = (it) => Boolean(it.guess) && !['body', 'band'].includes(EXERCISES[it.ex].load);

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
  if (ex.load === 'ez') {
    const plates = platesText(it.weight, kit);
    const bar = `bar (about ${kit.ezBar ?? 20} lb, an estimate)`;
    return `${w}: ${plates === 'empty bar' ? `the empty ${bar}` : `${bar} + ${plates ?? 'plates your set can\'t make: pick the nearest'}`}`;
  }
  if (ex.load === 'plates') return `${w}: ${hornText(it.weight, kit) ?? 'plates your set can\'t make: pick the nearest'}`;
  return w;
}

/**
 * One lift as a line of the plain list. markGuess: some lifts are guesses
 * and some aren't, so the guessed ones say "guess" (when all are, the
 * header line says it once instead).
 */
/**
 * The start line with the plan's sets and reps (round 10: picture-only riders
 * asked "how many reps?"): "Start: 15 lb each hand · 3 × 8-12", and for an
 * EZ-bar start the reps go before the plates so the plates can split onto the
 * caption: "Start: 30 lb total · 3 × 10-12 (20 lb bar + 5 each side)".
 */
export function withReps(start, reps) {
  const i = start.indexOf(' (');
  return i > 0 && start.endsWith(')') ? `${start.slice(0, i)} · ${reps}${start.slice(i)}` : `${start} · ${reps}`;
}

export function liftLine(it, kit, { markGuess = false } = {}) {
  const ex = EXERCISES[it.ex];
  const each = ex.side ? ' each side' : '';
  const line = `${it.sets} × ${it.low}-${it.high}${each} (aim ${it.reps}) · ${loadText(it, kit)}`;
  const notes = [];
  if (it.tempo) notes.push('lower over 3 s');
  if (it.swappedFrom === 'leg-curl') notes.push('leg curl instead if your leg attachment has it: tick it in Equipment');
  else if (it.swappedFrom) notes.push(`instead of ${EXERCISES[it.swappedFrom].name} (not in your kit)`);
  if (it.last === 'harder') notes.push('new: the harder version, weight is a guess');
  else if (markGuess && isGuess(it)) notes.push('guess');
  if (it.last === 'up') notes.push('up from last time');
  return { id: ex.id, name: ex.name, line, note: notes.join('; '), pictures: moveFor(ex.id) ? thumbLabel(moveFor(ex.id)) : '', start: withReps(startText({ load: ex.load, weight: it.weight }, kit), `${it.sets} × ${it.low}-${it.high}${each}`) };
}

/** A day's workout as the plain list: groups in order, each with its rest. */
export function dayList(workout, { kit, superset }) {
  let n = 0;
  const weighted = workout.items.filter((it) => !['body', 'band'].includes(EXERCISES[it.ex].load));
  const markGuess = weighted.some(isGuess) && !weighted.every(isGuess);
  return groups(workout.items, superset).map((g) => {
    n += 1;
    const lifts = g.map((it, k) => ({ tag: g.length === 2 ? `${n}${'AB'[k]}` : `${n}`, ...liftLine(it, kit, { markGuess }) }));
    return { label: g.length === 2 ? `${n}. Superset (alternate ${n}A and ${n}B)` : `Lift ${n}`, rest: restText(g, superset), lifts };
  });
}

/** The guess line for a day: said once (P-37), or nothing when no weight is a guess. */
function guessLine(workout) {
  const weighted = workout.items.filter((it) => !['body', 'band'].includes(EXERCISES[it.ex].load));
  if (!weighted.some(isGuess)) return '';
  return weighted.every(isGuess) ? GUESS_LINE : SOME_GUESS_LINE;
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
  const pick = s.pick && (s.pick === EASY || split.days.includes(s.pick)) ? s.pick : today;
  const since = weekStart(s.now);
  const doneIds = new Set(s.sessions.filter((x) => x.at >= since && didDay(x)).map((x) => x.dayId));
  const resolve = (id) => resolveDay(id, { kit: s.kit, block: wk.block, lifts: s.lifts });
  const full = resolve(pick);
  const minutesOf = (wk) => Math.round(planSec(buildSteps(wk, { superset: s.superset, kit: s.kit })) / 60); // the length the finish time is made of (pace.js), so the two always agree
  const shortW = fitMinutes(full, SHORT_MIN, s.kit);
  const shortMin = minutesOf(shortW);
  const w = s.short && pick !== EASY ? shortW : full;
  const superset = s.superset && !w.straight;
  const easy = resolve(EASY);
  const e = estimates(w, s.kit);
  const minutes = minutesOf(w);
  const weekly = weeklySets(split.days.map(resolve));
  const swapIn = wk.swapWeek - wk.week;
  const all = dayList(w, { kit: s.kit, superset });
  const [g1, ...more] = all;
  const lead = { label: `${g1.label} · ${g1.rest}`, lift: g1.lifts[0] };
  const rest = g1.lifts.length > 1 ? [{ ...g1, label: `${g1.label.split(' (')[0]}, continued`, lifts: g1.lifts.slice(1) }, ...more] : more;
  const week = split.days.map((id, k) => ({ id, name: DAYS[id].name, focus: DAYS[id].focus, when: split.week[k], done: doneIds.has(id), today: id === today, on: id === pick }));
  const phase = PHASES[s.phase] ?? PHASES.build;
  const doneCount = week.filter((d) => d.done).length;
  return {
    screen: 'pick',
    title: 'Your strength program',
    kitLine: KIT_LINE,
    daysOptions: [2, 3, 4].map((n) => ({ n, label: SPLITS[n].label, on: n === s.days })),
    phases: Object.values(PHASES).map((p) => ({ id: p.id, name: p.name, on: p.id === s.phase })),
    phaseLine: phase.line,
    weekLine: `Week ${wk.week} · block ${wk.block}, week ${wk.inBlock} of 5 · ${swapIn === 1 ? 'next week' : `in ${swapIn} weeks`} a few accessories change for variety; main lifts stay so they keep climbing.`,
    week,
    weekRow: `This week: ${week.map((d) => `${d.when} ${d.name}${d.done ? ' (done ✓)' : d.today ? ' (next up)' : ''}`).join(' · ')}`,
    weekSub: `${DAYS[today].name} next · ${doneCount} of ${week.length} done · tap to pick a day`,
    settingsRow: `Plan settings: ${s.days} days a week · ${phase.name} · ${s.short ? `short day, about ${shortMin} min` : `full day, about ${minutesOf(full)} min`} · supersets ${s.superset ? 'on' : 'off'}`,
    settingsSub: `${s.days} days · ${phase.name}${s.short ? ' · short day' : ''}${s.superset ? ' · supersets' : ''}`,
    suggest: `Suggested week: ${split.days.map((id, k) => `${split.week[k]} ${DAYS[id].name}`).join(', ')}. Hard rides on the days between.`,
    today: {
      id: pick,
      name: DAYS[pick].name,
      minutes,
      header: `${pick === today || pick === EASY ? 'Today' : 'Viewing'} · ${DAYS[pick].name} · about ${minutes} min`,
      meta: `${DAYS[pick].focus} · ${e.sets} sets${superset ? ' · supersets' : pick === EASY ? ' · one lift at a time' : ''}`,
      lead,
      groups: rest,
      dropped: w.dropped?.length ? `Short day: kept the main lifts; skipped ${w.dropped.map((x) => EXERCISES[x].name).join(', ')}. They come back next time.` : '',
    },
    // the easy day (program.js): offered on top after two weeks away, always there under This week
    easy: { id: EASY, on: pick === EASY, offer: pick !== EASY && longAway(s.sessions, s.now),
      title: s.sessions.length ? 'Back after a break? Start easy' : 'First lift in a while? Start easy',
      sub: `${DAYS[EASY].name}: full body, light, about ${minutesOf(easy)} min`,
      tile: { when: 'Any day', name: DAYS[EASY].name, focus: DAYS[EASY].focus } },
    guess: guessLine(w),
    effort: EFFORT_LINE,
    load: `Too heavy: ${LOAD_RULE}`,
    shortLine: `Short day: about ${shortMin} min, main lifts only`,
    short: s.short,
    superset: s.superset,
    supersetLine: s.superset ? `Supersets on: pairs alternate and share the rest, about ${e.saved} min saved` : `Supersets off: straight sets, ${TIMING.REST_STRAIGHT} s rests. Turn on to save about ${e.saved} min`,
    rules: RULE_LINES,
    ceiling: CEILING_LINE,
    weekly: `Hard sets per muscle a week (aim about 10; a row counts half for biceps): ${MUSCLES.map((m) => `${m.replace('-', ' ')} ${Math.round(weekly[m] ?? 0)}`).join(', ')}.`,
    start: `Start ${DAYS[pick].name}`,
    markDone: `I did ${DAYS[pick].name} without the coach`,
    show: 'Show me: a 1-minute made-up workout, no input',
    // Your gear (gear.js): a compact row near the top until opened once, then only the button under the plan
    gear: { first: !s.gearSeen, row: GEAR_ROW, sub: GEAR_ROW_SUB, later: GEAR_LATER },
    workout: w,
  };
}

/** The technique sheet for a lift, as the page shows it (technique-ui.js openSheet); start: the plan's weight in words. */
export function techView(id, start = null) {
  const move = moveFor(id);
  if (!move) return null;
  return {
    screen: 'tech',
    title: move.name,
    meta: sheetMeta(move),
    cards: sheetCards(move),
    start,
    steps: moveSteps(move),
  };
}

/** The end of a rest, when it is time to be back at the weights: as the ten-second call (session.js). */
const SOON_SEC = 10;

/** The live screen, from Session.view(). */
export function liveView(v) {
  const s = v.step;
  const progress = `${v.setsDone} of ${v.setsTotal} sets · ${clock(v.elapsedSec)}`;
  const left = minLeft(v.leftSec);
  if (v.phase === 'set') {
    return {
      screen: 'set', progress, left,
      label: s.kind === 'warmup' ? `Go · Warm-up ${s.set} of ${s.of}` : `Go · Set ${s.set} of ${s.of}${s.pair ? ` · superset ${s.pair}` : ''}`,
      exercise: s.name, target: targetText(s), rir: rirText(s),
      note: s.guess && s.kind === 'work' && s.set === 1 && !['body', 'band'].includes(s.load) ? 'Starting guess. After this set you can go lighter or heavier.' : '',
      long: v.long ? 'Still going?' : '',
      done: 'Done',
    };
  }
  if (v.phase === 'rest' || v.phase === 'checkin') {
    const ask = v.asking ? { question: 'Reps left in the tank?', options: RIR_OPTIONS, hint: RIR_HINT, logged: `Logged ${v.asking.name}: ${v.asking.reps} reps × ${weightText({ load: v.asking.load, weight: v.asking.weight })}`, answered: false } : null;
    if (v.phase === 'checkin') return { screen: 'checkin', progress, left: 'All sets done', label: 'Last set done', ask, finish: 'Finish' };
    const n = v.next;
    return {
      screen: 'rest', progress, left, label: v.restLeftSec <= SOON_SEC ? 'Get set' : 'Rest', soon: v.restLeftSec <= SOON_SEC, clock: clock(v.restLeftSec),
      why: restWhy(v.restSec, { warm: s.kind === 'warmup', pair: Boolean(s.pair) }),
      next: `Next: ${nextSetText(n)}`,
      ask, more: '+30 s', skip: 'Skip rest',
      answered: !v.asking && s.kind === 'work' ? 'Thanks, logged.' : '',
    };
  }
  return { screen: v.phase, progress };
}

/** Is it on the phone? Said only when it is. */
function savedLine(sum, { demo, kept }) {
  if (demo) return 'Made-up workout: not saved.';
  if (!sum.setsDone) return 'Nothing to save: no sets were done.';
  if (!kept) return 'Not saved: this phone has no room for it. The lift is still open: free some space, go back to the program and tap Done.';
  return 'Saved on this phone. Next time starts at these weights.';
}

/** After the workout. @param {object} sum @param {{demo?: boolean, kept?: boolean}} [o] kept: it read back from the phone (store.js); if not, the lift is still open */
export function summaryView(sum, { demo = false, kept = true } = {}) {
  return {
    screen: 'summary',
    title: `${sum.name} done`,
    facts: [`${sum.minutes} min`, `${sum.setsDone} of ${sum.setsPlanned} sets`, `${sum.reps} reps`],
    up: sum.upCount ? `${sum.upCount} of ${sum.lifts.length} lifts go up next time` : 'Same weights next time, a rep more',
    lifts: sum.lifts.map((l) => ({ name: l.name, sets: l.sets, rir: l.rir ? `left in the tank: ${l.rir}` : '', next: l.nextText })),
    saved: savedLine(sum, { demo, kept }),
    why: 'Up rule: when every set reaches the top of the rep range without going closer to failure than planned, use the next weight and start again at the bottom (double progression, standard practice).',
  };
}

/**
 * A view model as plain text, for blind lifters and tests. open lists the
 * start screen's rows shown open ('week', 'settings').
 */
export function toText(vm, { open = [] } = {}) {
  const L = [];
  const push = (x) => x && L.push(x);
  if (vm.screen === 'pick') {
    const lift = (l, big) => push(`  ${l.tag} ${l.name}: ${l.line}${l.note ? ` (${l.note})` : ''} · ${l.pictures ? `[${big ? 'Big pictures' : 'Pictures'}: ${l.pictures} · tap: how to do it]` : '[Picture coming]'}`);
    push(`# ${vm.today.header}`);
    push(vm.today.meta);
    push(vm.today.dropped);
    push(`[Big button] ${vm.start}`);
    if (vm.easy.offer) push(`[Row ›] ${vm.easy.title}: ${vm.easy.sub}`);
    push(`[Row ${open.includes('week') ? '⌄ open' : '›'}] ${vm.weekRow}`);
    if (open.includes('week')) {
      push(vm.weekLine);
      for (const d of vm.week) push(`  [${d.on ? 'x' : ' '}] ${d.when} · ${d.name} · ${d.focus}${d.done ? ' · done ✓' : ''}${d.today ? ' · next up' : ''}`);
      push(`  [${vm.easy.on ? 'x' : ' '}] ${vm.easy.tile.when} · ${vm.easy.tile.name} · ${vm.easy.tile.focus}`);
      push(vm.suggest);
    }
    push(`[Row ${open.includes('settings') ? '⌄ open' : '›'}] ${vm.settingsRow}`);
    if (open.includes('settings')) {
      push(`  Days a week: ${vm.daysOptions.map((d) => `[${d.on ? 'x' : ' '}] ${d.label}`).join(' ')}`);
      push(`  Phase: ${vm.phases.map((p) => `[${p.on ? 'x' : ' '}] ${p.name}`).join(' ')}`);
      push(`  ${vm.phaseLine}`);
      push(`  [Switch ${vm.short ? 'on' : 'off'}] ${vm.shortLine}`);
      push(`  [Switch ${vm.superset ? 'on' : 'off'}] ${vm.supersetLine}`);
      push(`  [Switch] ${BUDDY_LINE}`);
      push(`  ${vm.kitLine} [Equipment]`);
    }
    if (vm.gear.first) push(`[Row ›] ${vm.gear.row}: ${vm.gear.sub}`);
    push(vm.today.lead.label);
    lift(vm.today.lead.lift, true);
    push(vm.guess);
    push(vm.effort);
    push(vm.load);
    for (const g of vm.today.groups) {
      push(`${g.label} · ${g.rest}`);
      for (const l of g.lifts) lift(l, false);
    }
    push(`[Button] ${vm.gear.later}`);
    push(`[Button] ${vm.markDone}`);
    push('## How it moves up');
    for (const r of vm.rules) push(r);
    push(vm.ceiling);
    push(vm.weekly);
    push('[Edit weights] [Where these rules come from]');
    push(`[Button] ${vm.show}`);
  } else if (vm.screen === 'tech') {
    push(`# ${vm.title} [Close]`);
    push(vm.meta);
    push(`Pictures, left to right: ${vm.cards.join(' · ')}`);
    if (vm.start) push(`Under the Set up picture: ${vm.start}`);
    push('## In words');
    vm.steps.forEach((st, k) => push(`${k + 1}. ${st.label}: ${st.text}`));
    push('Standard coaching cues, not results from a study. Drawings are our own.');
    push('[Big button] Back to the workout');
  } else if (vm.screen === 'gear') {
    push(`# ${vm.title} [Close]`);
    push(vm.meta);
    push(`Pictures, left to right: ${vm.cards.join(' · ')}`);
    push('## In words');
    vm.steps.forEach((st, k) => push(`${k + 1}. ${st.label}: ${st.text}`));
    push('[Big button] Back to the workout');
  } else if (vm.screen === 'set') {
    push(`Top bar: ${vm.left} · ${vm.progress} · [Finish]`);
    push(vm.label);
    push(`HUGE: ${vm.exercise}`);
    push(`Big: ${vm.target}`);
    push(`Big: ${vm.rir}`);
    push(vm.long || vm.note);
    push('[How to do it] [Skip this lift]');
    push(`[Giant button, half the screen] ${vm.done}`);
  } else if (vm.screen === 'rest' || vm.screen === 'checkin') {
    push(`Top bar: ${vm.left} · ${vm.progress} · [Finish]`);
    push(vm.label);
    if (vm.clock) push(`HUGE countdown: ${vm.clock}`);
    push(vm.next);
    if (vm.screen === 'rest') push('[How to do it] [Skip this lift]');
    if (vm.ask) {
      push(vm.ask.logged + ' [reps − +] [weight − +]');
      push(`${vm.ask.question} [${vm.ask.options.join('] [')}]`);
      push(vm.ask.hint);
    }
    push(vm.answered);
    if (!vm.ask) push(vm.why);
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
