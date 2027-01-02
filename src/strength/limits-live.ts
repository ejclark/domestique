/**
 * The limits in a workout under way: asks limits.ts about every raise, holds the question while it is open, and does what
 * the lifter answers, by voice or by tap in the same words. Nothing changes until they answer; no answer keeps the weight.
 * The offer of two easy sets at the end is the only way this app ever adds a set. It comes once, after the weight is
 * settled: tied to every question about a weight, the lifter in a great mood stopped hearing it by the second.
 */
import { EXERCISES, nextWeight } from './library.ts';
import { AREAS } from './areas.ts';
import { buildSteps } from './planner.ts';
import { comingSet, followSet, mostOf, putOn, takeLoad } from './next-load.ts';
import { mayGoUp } from './buddy-plan.ts';
import { numbersIn, parseHeard } from './heard.ts';
import { liftName, loadSay } from './buddy-words.ts';
import { longDay } from './week-plan.ts';
import { normal } from '../talk.ts';
import { NO_HISTORY, THEIR_CALL, areasOf, cameFrom, extraFor, hardAreas, shownBy, tooMuch } from './limits.ts';
import { liftDay } from '../day.ts';

const area = (a) => AREAS[a].name.toLowerCase();
const has = (a) => (/s$/.test(area(a)) ? 'have' : 'has');

/** What the step is, as a fact. */
const FACT = {
  jump: (o) => (o.creep ? `${o.toSay} would be another step up today.` : `${o.toSay} is a big jump from ${o.fromSay}.`),
  hard: (o) => `Two all-out sets for your ${area(o.area)}.`,
  again: (o) => `Your ${area(o.area)} went up on ${o.day}.`,
  big: (o) => `That's the most your ${area(o.area)} ${has(o.area)} done in a month.`,
  day: (o) => `One ${area(o.area).replace(/s$/, '')} lift goes up a day, and the ${o.by} already did.`,
  plan: () => "This one goes up next time, if today's sets hit the top.",
};
/** Two easy sets at the end, offered once a workout: when they keep a weight, or after two hard sets. */
const MORE = 'Got more in you?';
const lowerFirst = (t) => t[0].toLowerCase() + t.slice(1);
const upper = (t) => t[0].toUpperCase() + t.slice(1);

/** The weight we suggest: a step up, back from a set that was heavier, or the same again. */
const wayOf = (o) => (o.back && o.safe <= o.from ? 'back' : o.safe > o.now ? 'up' : 'stay');

/** The end of the line, which the buttons under it say again: the first thing to go where there is no room (lift-phone-rest.css). */
export function limitChoice(o, theirCall = THEIR_CALL, ears = true) {
  if (o.to == null) return o.extra && ears ? `Say ${o.extra.word} for two sets at the end.` : '';
  return `${{ up: 'Take', back: 'Go back to', stay: 'Stay at' }[wayOf(o)]} ${o.safeSay}${!theirCall ? '.' : ears ? `, or say ${o.toSay} anyway.` : '?'}`;
}

/** The whole line, the same on the screen as out loud. @param o the open question @param ears someone listens; with buttons only, what to say is left out */
export function limitLine(o: Loose, theirCall = THEIR_CALL, ears: boolean = true) {
  const choice = limitChoice(o, theirCall, ears);
  const more = o.extra ? MORE : '';
  if (o.why === 'more') return [more, choice].filter(Boolean).join(' ');
  if (o.to == null) return [FACT.hard(o), 'Now stop with 1 or 2 left.', more, choice].filter(Boolean).join(' ');
  return [o.lift ? `${o.lift}: ${lowerFirst(FACT[o.why](o))}` : FACT[o.why](o), choice].filter(Boolean).join(' ');
}

/** The answers as buttons: the first is ours. */
export function limitButtons(o, theirCall = THEIR_CALL) {
  if (o.to == null) return o.extra ? [['safe', `Add 2 sets of ${o.extra.word}`], ['no', 'No thanks']] : [['no', 'Okay']];
  const keep = `${{ up: '', back: 'Back to ', stay: 'Stay at ' }[wayOf(o)]}${o.safeSay}`;
  return [['safe', keep], ...(theirCall ? [['anyway', `${o.toSay} anyway`]] : [])];
}

/** What a heard line answers, or null when it is about something else. */
export function limitAnswer(text, o): 'safe'|'anyway'|'no'|null {
  const t = normal(text);
  const put = parseHeard(text); // "no, make it fifteen": another weight, so not an answer to this one
  if (put && 'warm' in put) return null; // about the warm-up, and the question is about the sets
  if (put?.fix && ['weight', 'used', 'log'].includes(put.type) && ![o.to, o.safe, o.now].includes(put.weight)) return null;
  if (/^((please|ok|okay|coach|no|oh) )*(go back|back|back up|take (it|that) back|scratch that|undo( (it|that))?|cancel( (it|that))?|forget it)( please| coach)*$/.test(t)) return o.to != null && wayOf(o) === 'back' && /\bgo back\b/.test(t) ? 'safe' : 'no'; // the question is the last thing, not the set before it
  const no = /^(no|nah|nope|never ?mind|leave it|im good|skip it)\b/.test(t);
  if (/\b(what|why|how|which)\b/.test(t)) return null; // "core? what core?"
  if (o.extra && !no && /\b(calves|calfs?|calf raises|core|crunch(es)?|abs)\b/.test(t)) return 'safe';
  if (t.split(' ').length > 9) return null;
  const nums = numbersIn(text);
  if (o.to != null) {
    if (/\b(anyway|anyways|regardless)\b/.test(t) || nums.includes(o.to)) return 'anyway';
    if (nums.includes(o.safe)) return 'safe';
  }
  if ((o.now != null && nums.includes(o.now)) || no || /^(ok |okay |fine )*(stay|staying|keep it|hold it|same)\b/.test(t)) return 'no';
  return /^(yes|yeah|yep|yup|sure|ok|okay|fine|please|do it|sounds good|good idea|go ahead)( please)?$/.test(t) ? 'safe' : null;
}

/** An answer in its shortest form. Our own line never comes back as just that: the microphone hears "say 40 anyway" of it, or more. */
export const plainAnswer = (text, o) => normal(text).split(' ').length <= 3 && !/^(or|say|take|stay|go|for)\b/.test(normal(text)) && ['anyway', 'safe'].includes(limitAnswer(text, o));

export class Limits {
  declare session: any; declare kit: any; declare history: any; declare sore: any; declare onAdd: any; declare theirCall: any;
  declare ears: any; declare open: any; declare knew: any; declare said: any[]; declare planned: any; declare note: any;
  /**
   * @param o
   *   workout: the day as planned; sore: areas that hurt today; onAdd: the page's copy of the workout gets the added lift too; ears: is a microphone listening
   */
  constructor({ session, kit, workout, history = NO_HISTORY, sore = [], onAdd = () => {}, theirCall = THEIR_CALL, ears = true }: {session: import('./session.ts').Session, kit: Loose, workout: Loose, history?: Loose, sore?: string[], onAdd?: (item: Loose) => void, theirCall?: boolean, ears?: boolean}) {
    Object.assign(this, { session, kit, history, sore, onAdd, theirCall, ears });
    this.open = null; // the question on screen
    this.knew = {}; // the heaviest a lift was done at today, as last put in
    this.said = []; // every one asked while this page is open
    this.plan(workout);
  }

  /** The day's own weights, and again when the day changes before it starts. */
  plan(workout) {
    this.planned = Object.fromEntries(workout.items.map((it) => [it.ex, it.weight]));
  }

  /** The set a question is about: the one under way too, for a voice; a tap is about the ones after it (next). */
  ahead(ex, next = false) {
    const { session: s } = this;
    if (next) return comingSet(s, ex);
    return s.steps.slice(s.phase === 'ready' || s.phase === 'set' ? s.i : s.i + 1).find((x) => x.ex === ex && x.kind === 'work') ?? null;
  }

  /** What a jump of this lift is measured from: what they have lifted or said, null while there is only our guess. */
  base(ex, step, but = null) {
    const from = cameFrom(step);
    const shown = shownBy(ex, this.session.log.filter((r) => r !== but));
    if (from === 'guess') return shown;
    if (from === 'said') return Math.max(step.weight, shown ?? 0, this.history.best[ex] ?? 0);
    const passed = this.session.limits.filter((x) => x.ex === ex && x.took === 'anyway').map((x) => x.to);
    return Math.max(this.history.best[ex] ?? 0, this.planned[ex] ?? 0, ...passed);
  }

  check(ex, to, row, code = null, next = false): ReturnType<typeof tooMuch> {
    const { session: s, kit, history } = this;
    const step = this.ahead(ex, next);
    if (!step || EXERCISES[ex].load === 'body') return null;
    return tooMuch({ ex, to, row, base: this.base(ex, step), back: this.base(ex, step, row) ?? 0, guess: cameFrom(step) === 'guess', up: step.weight > (this.planned[ex] ?? 0), low: step.plan?.low ?? step.low, steps: s.steps, log: s.log, history, kit, code });
  }

  /**
   * Before a raise. @param o
   *   no: the program's own refusal; apply: makes the change, and says it
   * @returns the question, now open; null: nothing to say, go ahead
   */
  ask({ ex, to, row = null, no = null, next = false, apply }: {ex: string, to: number, row?: Loose|null, no?: {code?: string, by?: string}|null, apply: (lb: number) => string|void; next?: boolean }): string|null {
    const v = this.check(ex, to, row, no?.code ?? null, next);
    if (!v) return null;
    const step = this.ahead(ex, next);
    const one = nextWeight(EXERCISES[ex], this.kit, step.weight);
    const sound = v.why === 'jump' && one < to && !this.check(ex, one, row, no?.code ?? null, next) ? one : step.weight;
    const back = row?.weight > step.weight;
    const safe = back && !step.guess ? Math.max(sound, this.planned[ex] ?? 0) : sound; // after a set that was too heavy, back to the day's plan and not under it: that reads as a punishment
    const { session: s } = this;
    const before = s.log.filter((r) => r.ex === ex && r.kind === 'work' && r !== row).map((r) => r.weight);
    const from = cameFrom(step) === 'guess' ? this.base(ex, step) : Math.max(step.weight, this.knew[ex] ?? 0, ...before); // what they know, not a weight the coach has just lowered
    const creep = to === nextWeight(EXERCISES[ex], this.kit, step.weight) || (from > (this.planned[ex] ?? 0) && to <= 1.25 * from);
    const here = ['ready', 'set'].includes(s.phase) ? s.step : s.next;
    const lift = here && here.ex !== ex ? liftName(step) : ''; // in a pair the screen shows the other lift
    return this.put({ ...v, ex, to, now: step.weight, from, creep, lift, back, safe, by: no?.by ? liftName({ ex: no.by }).toLowerCase() : '', apply });
  }

  put(q) {
    const say = (w) => (w == null ? '' : EXERCISES[q.ex].load === 'band' ? loadSay({ load: 'band', weight: w }, this.kit) : String(w));
    const o = { ...q, toSay: say(q.to), fromSay: say(q.from), nowSay: say(q.now), safeSay: say(q.safe), day: q.area && this.history.past[q.area] ? longDay(liftDay(this.history.past[q.area])) : '', extra: q.to == null ? this.extra() : null };
    o.line = limitLine(o, this.theirCall, this.ears);
    o.choice = limitChoice(o, this.theirCall, this.ears);
    o.buttons = limitButtons(o, this.theirCall);
    o.at = this.session.i;
    o.on = this.session.phase;
    this.open = o;
    this.note = { why: o.why, ex: o.ex, area: o.area, to: o.to, ...(o.extra && { offer: o.extra.word }), took: null };
    this.session.limits.push(this.note);
    this.said.push(o);
    return o.line;
  }

  /** Offered once a workout, taken or not, and not with the last set down. */
  extra() {
    const { session: s } = this;
    if (s.phase === 'checkin' || s.phase === 'done' || !s.next || s.limits.some((x) => x.offer)) return null;
    return extraFor(s.steps, this.history, this.sore);
  }

  /** The reps left of a set were just answered, by tap or voice: the sets to come follow it (next-load.ts), unless its weight was a jump. @returns what to say */
  follow(row): string|null {
    if (!row || row.kind !== 'work' || row.rir == null) return null;
    const line = this.followed(row);
    this.knew[row.ex] = Math.max(this.knew[row.ex] ?? 0, row.weight);
    return line;
  }

  followed(row) {
    const step = this.ahead(row.ex);
    if (step && row.weight > step.weight && !this.session.picked(row.ex)) {
      const line = this.ask({ ex: row.ex, to: row.weight, row, apply: (lb) => {
        this.session.raised.add(row.ex);
        if (lb === row.weight) followSet(this.session, row, this.kit);
        else this.session.setWeight(row.ex, lb);
      } });
      if (line) return line;
    }
    followSet(this.session, row, this.kit);
    return this.hard(row);
  }

  /** A second set pushed to the end for the same part of the body, with more of it to come. Said once a workout: by the third part it is a nag. */
  hard(row) {
    const { session: s } = this;
    if (this.open) return null;
    const a = hardAreas(s.log).find((x) => areasOf(row.ex).includes(x));
    if (!a || s.limits.some((x) => x.why === 'hard')) return null;
    if (!s.steps.slice(s.i + 1).some((x) => x.kind === 'work' && areasOf(x.ex).includes(a))) return null;
    return this.put({ why: 'hard', area: a, ex: row.ex, to: null, now: null, safe: null });
  }

  /** Another weight is tapped over an open question about one: that is a no to it, or its answers would put on what they have left behind. */
  drop() {
    if (this.open?.to == null) return;
    this.open = null;
    this.note.took = 'no';
  }

  /** One of the weights offered after a set was tapped. @returns the question it opens */
  pick(row, weight): string|null {
    const coming = this.ahead(row.ex);
    if (!coming || weight > mostOf(coming)) return null; // held light for what hurts: no tap gets round it (next-load.ts offers none)
    this.drop();
    const take = (lb) => { takeLoad(this.session, row, lb, this.kit); this.session.choose(row.ex, this.session.phase === 'set' ? this.session.i : -1); };
    const up = weight > Math.max(row.weight, coming.weight) ? mayGoUp(this.session, row, this.kit, this.session.raised, true) : null;
    const line = up && this.ask({ ex: row.ex, to: weight, row, no: up.to == null ? { ...up, code: up.code ?? 'plan' } : null, apply: take }); // a light day has no code of its own: asked as by voice
    if (!line) take(weight);
    return line || null;
  }

  /** The weight on the screen was tapped, at any moment: of a lift with a set done it goes by that set, else it is put on as by voice (buddy-commands.ts weightTo). @returns the question it opens */
  pickNext(ex, weight): string|null {
    const { session: s } = this, step = this.ahead(ex, true), row = s.log.findLast((r) => r.ex === ex && r.kind === 'work') ?? null;
    if (!step) return null;
    if (row && s.phase === 'rest') return this.pick(row, weight);
    if (weight > mostOf(step)) return null;
    this.drop();
    const put = (lb) => putOn(s, ex, lb, this.kit, { tap: true });
    const no = weight > step.weight && !step.guess ? mayGoUp(s, row, this.kit, s.raised) : null;
    const line = weight > step.weight ? this.ask({ ex, to: weight, row, no: no && no.to !== weight ? { code: no.code ?? 'plan', by: no.by } : null, next: true, apply: put }) : null;
    if (!line) put(weight);
    return line;
  }

  /**
   * They answered. @returns what to say back, '' with nothing open
   */
  take(answer: 'safe'|'anyway'|'no'): string {
    const o = this.open;
    if (!o) return '';
    this.open = null;
    const took = answer === 'anyway' && (!this.theirCall || o.to == null) ? 'no' : answer;
    this.note.took = took;
    if (took === 'anyway') {
      const said = o.apply(o.to);
      return `${said || `${o.lift ? `${o.lift}: ` : ''}${o.toSay} next.`} Leave 1 or 2 in the tank.`;
    }
    if (o.to == null) return (took === 'safe' && o.extra && this.add(o.extra)) || 'Okay.';
    const up = took === 'safe' && wayOf(o) === 'up';
    if (took === 'safe' && o.safe > o.now) o.apply(o.safe);
    const held = `${o.lift ? `${o.lift}: ` : ''}${up ? `${o.safeSay} next` : took === 'safe' && wayOf(o) === 'back' ? `back to ${o.safeSay}` : `staying at ${o.nowSay}`}.`;
    // the weight is settled, so now, and not before, somewhere for what is left
    const more = this.extra() ? this.put({ why: 'more', area: null, ex: o.ex, to: null, now: null, safe: null }) : '';
    return [upper(held), more].filter(Boolean).join(' ');
  }

  add(extra) {
    const steps = buildSteps({ items: [extra.item], straight: true }, { kit: this.kit });
    if (!this.session.addSets(steps)) return '';
    this.onAdd(extra.item);
    const word = extra.word;
    return `${word[0].toUpperCase()}${word.slice(1)} added: two sets at the end.`;
  }

  /** The next set has begun, or the one it was asked in is over: no answer, so the weight stays (Dec 30: it stood over the next rests, and held their clocks). */
  tick() {
    const { session: s, open: o } = this;
    if (o?.to != null && (s.i !== o.at ? s.phase === 'set' : o.on === 'set' && s.phase !== 'set')) this.open = null;
    else
    if (o && (s.phase === 'checkin' || s.phase === 'done' || (s.phase === 'set' && s.i !== o.at && (o.why === 'more' || (o.to == null ? areasOf(s.step.ex).includes(o.area) : s.step.ex === o.ex))))) this.open = null;
  }

  /** For the screen: the open question, not over a set that began after it. */
  view() {
    const { session: s, open: o } = this;
    return o && (s.phase !== 'set' || s.i === o.at) ? { line: o.line, choice: o.choice, buttons: o.buttons } : null;
  }
}
