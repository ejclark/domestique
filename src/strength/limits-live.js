/**
 * The limits in a workout under way: asks limits.js about every raise, holds the question while it is open, and does what
 * the lifter answers, by voice or by tap in the same words. Nothing changes until they answer; no answer keeps the weight.
 * The offer of two easy sets at the end is the only way this app ever adds a set.
 */
import { EXERCISES, nextWeight } from './library.js';
import { AREAS } from './areas.js';
import { buildSteps } from './planner.js';
import { followSet, takeLoad } from './next-load.js';
import { mayGoUp } from './buddy-plan.js';
import { numbersIn } from './heard.js';
import { liftName, loadSay } from './buddy-words.js';
import { longDay } from './week-plan.js';
import { normal } from '../talk.js';
import { NO_HISTORY, THEIR_CALL, areasOf, extraFor, hardAreas, tooMuch } from './limits.js';

const area = (a) => AREAS[a].name.toLowerCase();
const has = (a) => (/s$/.test(area(a)) ? 'have' : 'has');

/** What the step is, as a fact. */
const FACT = {
  jump: (o) => (o.creep ? `${o.toSay} would be another step up today.` : `${o.toSay} is a big jump from ${o.nowSay}.`),
  hard: (o) => `That's a big day for your ${area(o.area)} already.`,
  again: (o) => `Your ${area(o.area)} went up on ${o.day}.`,
  big: (o) => `This is already the most your ${area(o.area)} ${has(o.area)} done in a month.`,
  day: (o) => `One ${area(o.area).replace(/s$/, '')} lift goes up a day, and the ${o.by} already did.`,
  plan: () => "This one goes up next time, if today's sets hit the top.",
};

/** The whole line, the same on the screen as out loud. @param {object} o the open question @param {boolean} [ears] someone listens; with buttons only, what to say is left out */
export function limitLine(o, theirCall = THEIR_CALL, ears = true) {
  const more = o.extra?.word;
  if (o.to == null) return `${FACT.hard(o)} Leave 2 in the tank.${more ? ` Got more in you?${ears ? ` Say ${more} for two sets at the end.` : ''}` : ''}`;
  const take = o.safe > o.now ? `take ${o.safeSay}` : `stay at ${o.nowSay}`;
  const other = theirCall ? `, or ${o.toSay} anyway` : '';
  const Take = `${take[0].toUpperCase()}${take.slice(1)}`;
  if (!ears) return `${FACT[o.why](o)} ${Take}${more ? `, then ${more} at the end` : ''}${more || theirCall ? '?' : '.'}`;
  return `${FACT[o.why](o)} ${more ? `${Take}, then ${more} at the end? Say ${more}${other}.` : theirCall ? `${Take}? Say yes${other}.` : `${Take}.`}`;
}

/** The answers as buttons: the first is ours. */
export function limitButtons(o, theirCall = THEIR_CALL) {
  const more = o.extra && `2 sets of ${o.extra.word} at the end`;
  if (o.to == null) return more ? [['safe', more], ['no', 'No thanks']] : [['no', 'Okay']];
  const keep = o.safe > o.now ? `${o.safeSay}` : `Stay at ${o.nowSay}`;
  return [['safe', more ? `${keep} + ${more}` : keep], ...(more && o.safe === o.now ? [['no', keep]] : []), ...(theirCall ? [['anyway', `${o.toSay} anyway`]] : [])];
}

/** What a heard line answers, or null when it is about something else. @returns {'safe'|'step'|'anyway'|'no'|null} */
export function limitAnswer(text, o) {
  const t = normal(text);
  const no = /^(no|nah|nope|never ?mind|leave it|im good|skip it)\b/.test(t);
  if (o.extra && !no && /\b(calves|calfs?|calf raises|core|crunch(es)?|abs)\b/.test(t)) return 'safe';
  if (t.split(' ').length > 9) return null;
  const nums = numbersIn(text);
  if (o.to != null && (/\b(anyway|anyways|regardless)\b/.test(t) || nums.includes(o.to))) return 'anyway';
  if (nums.includes(o.safe) && o.safe > o.now) return 'step';
  if (nums.includes(o.now) || no || /^(ok |okay |fine )*(stay|staying|keep it|hold it|same)\b/.test(t)) return 'no';
  return /^(yes|yeah|yep|yup|sure|ok|okay|please|do it|sounds good|good idea|go ahead)( please)?$/.test(t) ? 'safe' : null;
}

export class Limits {
  /**
   * @param {{session: import('./session.js').Session, kit: object, workout: object, history?: object, sore?: string[], onAdd?: (item: object) => void, theirCall?: boolean, ears?: boolean}} o
   *   workout: the day as planned; sore: areas that hurt today; onAdd: the page's copy of the workout gets the added lift too; ears: is a microphone listening
   */
  constructor({ session, kit, workout, history = NO_HISTORY, sore = [], onAdd = () => {}, theirCall = THEIR_CALL, ears = true }) {
    Object.assign(this, { session, kit, history, sore, onAdd, theirCall, ears });
    this.open = null; // the question on screen
    this.said = []; // every one asked while this page is open
    this.plan(workout);
  }

  /** The day's own weights, and again when the day changes before it starts. */
  plan(workout) {
    this.planned = Object.fromEntries(workout.items.map((it) => [it.ex, it.weight]));
  }

  ahead(ex) {
    const { session: s } = this;
    return s.steps.slice(s.phase === 'ready' || s.phase === 'set' ? s.i : s.i + 1).find((x) => x.ex === ex && x.kind === 'work') ?? null;
  }

  base(ex) {
    const passed = this.session.limits.filter((x) => x.ex === ex && x.took === 'anyway').map((x) => x.to);
    return Math.max(this.history.best[ex] ?? 0, this.planned[ex] ?? 0, ...passed);
  }

  /** @returns {ReturnType<typeof tooMuch>} */
  check(ex, to, row, code = null) {
    const { session: s, kit, history } = this;
    const step = this.ahead(ex);
    if (!step || EXERCISES[ex].load === 'body') return null;
    return tooMuch({ ex, to, row, base: this.base(ex), guess: Boolean(step.guess), up: step.weight > (this.planned[ex] ?? 0), low: step.plan?.low ?? step.low, steps: s.steps, log: s.log, history, kit, code });
  }

  /**
   * Before a raise. @param {{ex: string, to: number, row?: object|null, no?: {code?: string, by?: string}|null, apply: (lb: number) => string|void}} o
   *   no: the program's own refusal; apply: makes the change, and says it
   * @returns {string|null} the question, now open; null: nothing to say, go ahead
   */
  ask({ ex, to, row = null, no = null, apply }) {
    const v = this.check(ex, to, row, no?.code ?? null);
    if (!v) return null;
    const step = this.ahead(ex);
    const one = nextWeight(EXERCISES[ex], this.kit, step.weight);
    const safe = v.why === 'jump' && one < to && !this.check(ex, one, row, no?.code ?? null) ? one : step.weight;
    return this.put({ ...v, ex, to, now: step.weight, safe, by: no?.by ? liftName({ ex: no.by }).toLowerCase() : '', apply });
  }

  put(q) {
    const say = (w) => (w == null ? '' : EXERCISES[q.ex].load === 'band' ? loadSay({ load: 'band', weight: w }, this.kit) : String(w));
    const o = { ...q, creep: q.to != null && q.to === nextWeight(EXERCISES[q.ex], this.kit, q.now), toSay: say(q.to), nowSay: say(q.now), safeSay: say(q.safe), day: q.area && this.history.past[q.area] ? longDay(this.history.past[q.area]) : '', extra: this.extra() };
    o.line = limitLine(o, this.theirCall, this.ears);
    o.buttons = limitButtons(o, this.theirCall);
    o.at = this.session.i;
    this.open = o;
    this.note = { why: o.why, ex: o.ex, area: o.area, to: o.to, took: null };
    this.session.limits.push(this.note);
    this.said.push(o);
    return o.line;
  }

  /** Offered until it is taken or turned down, once a workout, and not with the last set down. */
  extra() {
    const { session: s } = this;
    if (s.phase === 'checkin' || s.phase === 'done' || !s.next || s.limits.some((x) => ['safe', 'no'].includes(x.took))) return null;
    return extraFor(s.steps, this.history, this.sore);
  }

  /** The reps left of a set were just answered, by tap or voice: the sets to come follow it (next-load.js), unless its weight was a jump. @returns {string|null} what to say */
  follow(row) {
    if (!row || row.kind !== 'work' || row.rir == null) return null;
    const step = this.ahead(row.ex);
    if (step && row.weight > step.weight && this.session.chosen !== row.ex) {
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

  /** A second set pushed to the end for the same part of the body, with more of it to come. Said once. */
  hard(row) {
    const { session: s } = this;
    if (this.open) return null;
    const a = hardAreas(s.log).find((x) => areasOf(row.ex).includes(x));
    if (!a || s.limits.some((x) => x.why === 'hard' && x.area === a)) return null;
    if (!s.steps.slice(s.i + 1).some((x) => x.kind === 'work' && areasOf(x.ex).includes(a))) return null;
    return this.put({ why: 'hard', area: a, ex: row.ex, to: null, now: null, safe: null });
  }

  /** One of the weights offered after a set was tapped. @returns {string|null} the question it opens */
  pick(row, weight) {
    const take = (lb) => { takeLoad(this.session, row, lb); this.session.chosen = row.ex; };
    const up = weight > row.weight ? mayGoUp(this.session, row, this.kit, this.session.raised, true) : null;
    const line = up && this.ask({ ex: row.ex, to: weight, row, no: up.to == null ? up : null, apply: take });
    if (!line) take(weight);
    return line || null;
  }

  /**
   * They answered. @param {'safe'|'step'|'anyway'|'no'} answer
   * @returns {string} what to say back, '' with nothing open
   */
  take(answer) {
    const o = this.open;
    if (!o) return '';
    this.open = null;
    const took = answer === 'anyway' && (!this.theirCall || o.to == null) ? 'no' : answer;
    this.note.took = took;
    if (took === 'anyway') {
      const said = o.apply(o.to);
      return `${said || `${o.toSay} next.`} Stop with 2 left.`;
    }
    const up = ['safe', 'step'].includes(took) && o.safe > o.now;
    if (up) o.apply(o.safe);
    const held = o.to == null ? '' : `${up ? o.safeSay : `Staying at ${o.nowSay}`}${up ? ' next' : ''}.`;
    const added = took === 'safe' && o.extra ? this.add(o.extra) : '';
    return [held, added].filter(Boolean).join(' ') || 'Okay.';
  }

  add(extra) {
    const steps = buildSteps({ items: [extra.item], straight: true }, { kit: this.kit });
    if (!this.session.addSets(steps)) return '';
    this.onAdd(extra.item);
    const word = extra.word;
    return `${word[0].toUpperCase()}${word.slice(1)} added: two sets at the end.`;
  }

  /** The lift asked about has begun its next set, or the sets are over: no answer, so the weight stays. */
  tick() {
    const { session: s, open: o } = this;
    if (o && (s.phase === 'checkin' || s.phase === 'done' || (s.phase === 'set' && s.i !== o.at && (o.to == null ? areasOf(s.step.ex).includes(o.area) : s.step.ex === o.ex)))) this.open = null;
  }

  /** For the screen: the open question, not over a set that began after it. */
  view() {
    const { session: s, open: o } = this;
    return o && (s.phase !== 'set' || s.i === o.at) ? { line: o.line, buttons: o.buttons } : null;
  }
}
