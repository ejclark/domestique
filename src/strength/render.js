/**
 * Screen states as plain view models, so the page draws them and the blind
 * lifter batch reads the very same words (toText). No DOM here.
 */
import { EXERCISES } from './library.js';
import { estimates } from './planner.js';
import { targetText, rirText, nextSetText, clock, weightText } from './words.js';

export const RIR_OPTIONS = ['0', '1', '2', '3', '4+'];
export const RIR_HINT = 'Most people guess about one rep low.';

/** The picker: workouts with time estimates, the order switch, and the chosen workout's lifts. */
export function pickView({ workouts, pick, superset, kit }) {
  const cards = workouts.map((w) => {
    const e = estimates(w, kit);
    return { id: w.id, name: w.name, blurb: w.blurb, minutes: superset ? e.superset : e.straight, sets: e.sets, saved: e.saved, on: w.id === pick };
  });
  const w = workouts.find((x) => x.id === pick) ?? workouts[0];
  const e = estimates(w, kit);
  const lifts = w.items.map((it) => {
    const ex = EXERCISES[it.ex];
    const at = ex.load === 'body' ? 'bodyweight' : weightText({ load: ex.load, weight: it.weight });
    const note = it.guess && ex.load !== 'body' ? 'starting guess, change it' : it.last === 'up' ? 'up from last time' : '';
    return { name: ex.name, line: `${it.sets} × ${it.reps} (${it.low}-${it.high}) · ${at}`, note };
  });
  return {
    screen: 'pick',
    title: 'Coach between sets',
    cards,
    superset,
    supersetLine: superset ? `Supersets on: pairs alternate and share the rest, about ${e.saved} min saved` : `Supersets off: straight sets, 90 s rests. Turn on to save about ${e.saved} min`,
    lifts,
    start: `Start ${w.name}`,
    show: 'Show me: a 1-minute made-up workout, no input',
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
    why: 'Up rule: when every set reaches the top of the rep range without going closer to failure than planned, add the smallest step and start again at the bottom (double progression, standard practice).',
  };
}

/** A view model as plain text, for blind lifters and tests. */
export function toText(vm) {
  const L = [];
  const push = (x) => x && L.push(x);
  if (vm.screen === 'pick') {
    push(`# ${vm.title}`);
    push(`[Button] ${vm.show}`);
    for (const c of vm.cards) push(`[${c.on ? 'x' : ' '}] ${c.name} · about ${c.minutes} min · ${c.sets} sets · ${c.blurb}`);
    push(`[Switch ${vm.superset ? 'on' : 'off'}] ${vm.supersetLine}`);
    push('Lifts:');
    for (const l of vm.lifts) push(`- ${l.name}: ${l.line}${l.note ? ` (${l.note})` : ''}`);
    push('[Edit workout] [Equipment]');
    push(`[Big button] ${vm.start}`);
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
    push('[Big button] Back to workouts');
  }
  return L.join('\n');
}
