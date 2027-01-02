/**
 * "Where did you feel it most?", once, after the last set of a lift that was taught today. One tap or one word:
 *   the muscle the lift is for   "That's the one."
 *   somewhere else               the cue that moves it, for next time (index.ts lessonFor)
 *   a joint or the lower back    the pain question (hurt-ask.ts) with the place filled in, and what is left of the day changed to fit
 *   not sure, or nothing         on with the workout
 * It has the pain question's shape, so the page draws it and the coach hears it the same way, and nothing said in it is written
 * down in the report. A line that isn't an answer goes where it would have gone (mine). Never "good form": nobody saw it.
 */
import { normal } from '../../talk.ts';
import { HurtAsk } from '../hurt-ask.ts';
import { AREAS } from '../areas.ts';
import { areaIn, dayWith, plainHurt } from '../hurt.ts';
import { EXERCISES } from '../library.ts';
import { liftName } from '../buddy-words.ts';
import { mainLesson } from './index.ts';
import { CRAMP, LESSONS } from './lines.ts';
import { saveFelt } from './felt-log.ts';

/** Waited for this long after it was asked, ms: the next lift is coming. The pain question gets longer. Our own numbers. */
export const WAIT_MS = 14000;
export const PAIN_WAIT_MS = 30000;
const UNSURE = 'unsure';
const HIT = "That's the one.";
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const lowerFirst = (s) => s.charAt(0).toLowerCase() + s.slice(1);
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** What may stand around an answer and mean nothing. */
const FILL = /\b(um|uh|well|so|just|kind of|mostly|mainly|the most|most|maybe|think|i|felt|feel|it|was|is|in|at|on|my|the|a|bit|little|both|definitely|really|right|left|lower|front|back|of|thighs?|legs?|and|yeah|yes)\b/g;

/** The place a line names, the longest match of all: "back of my thighs" is no back. @returns a row of LESSONS[ex].felt */
export function spotIn(ex, text): Loose|null {
  const t = normal(text);
  if (CRAMP.words.test(t)) return CRAMP;
  const hits = (LESSONS[ex]?.felt ?? []).map((f) => ({ f, by: t.match(f.words)?.[0].length ?? 0 })).filter((x) => x.by);
  return hits.length ? hits.reduce((a, b) => (b.by > a.by ? b : a)).f : null;
}
const UNSURE_WORDS = /^(no|nope|no thanks|nothing|none|not sure|no idea|dont know|i dont know|nowhere|everywhere|all over|hard to say|im not sure|skip|skip it|pass)$/;

export class FeltAsk {
  declare ex: any; declare storage: KeepsShelf; declare at: any; declare left: any; declare kit: any; declare sessions: any;
  declare now: any; declare onPain: any; declare say: any; declare pain: any; declare isOpen: boolean; declare since: any;
  declare answered: boolean; declare spots: any; declare area: any; declare had: string; declare legs: boolean;
  /**
   * @param o
   *   at: the workout's start; left: the lifts still to come, as a day's items; onPain: lifts to drop and to make lighter, and what to say after; say: the last word
   */
  constructor({ ex, storage, at, left = () => [], kit, sessions = [], now = Date.now, onPain = () => {}, say = () => {} }: {ex: string, storage: KeepsShelf, at: number, left?: () => Loose[], kit: Loose, sessions?: Loose[], now?: () => number, onPain?: (o: {out: string[], less: Loose[], held: Loose[]}) => string|void, say?: (line: string) => void}) {
    Object.assign(this, { ex, storage, at, left, kit, sessions, now, onPain, say, pain: null, isOpen: true, since: now(), answered: false });
    this.spots = LESSONS[ex].felt;
  }

  get open() { return this.isOpen; }
  /** Asked between sets, beside the next lift: smaller than the question before a workout, and no answer brighter than another. */
  inRest = true;

  /** 'move' is what the page and the coach know the pain question's yes or no by. */
  get step() { return !this.isOpen ? null : this.pain ? this.pain.step : 'felt'; }

  view() {
    if (!this.isOpen) return null;
    if (this.pain) return this.pain.view();
    return { title: `${this.lift().replace('R D L', 'RDL')}: felt where?`, sub: '', options: [...this.spots.map((f) => [f.id, f.name]), [UNSURE, 'Not sure']], wipe: '' };
  }

  /** Out loud, a whole sentence; on the screen, its fewest words: a rest has room for a dozen (tools/e2e/lift-screens.mts). */
  line() { return !this.isOpen ? '' : this.pain ? this.pain.line() : `Where did you feel the ${lowerFirst(this.lift())} most?`; }
  lift() { return liftName({ ex: this.ex }); }

  /** Their time starts when it has been said: until then this is called every tick. */
  hearing() { this.since = this.now(); }

  /** Too late to matter: the next lift is coming. @returns it closed */
  tick(): boolean {
    if (!this.isOpen || this.now() - this.since < (this.pain ? PAIN_WAIT_MS : WAIT_MS)) return false;
    this.close();
    return true;
  }

  /** Over: answered, too late, or the next set began. Let go by with no answer, that is remembered too. */
  close() {
    if (!this.isOpen) return '';
    this.isOpen = false;
    if (!this.answered) saveFelt(this.storage, { at: this.at, ex: this.ex, where: null });
    return '';
  }
  /** Taken back: the set it was about isn't over. */
  cancel() { this.isOpen = false; }

  /** @returns nothing left to ask: the last word goes out by say, since a closed question has no voice */
  end(line): string {
    this.close();
    this.say(line);
    return '';
  }

  /** A button, or the answer a line came to. @returns the next line of the question, '' when it is over */
  tap(id): string {
    if (!this.isOpen) return '';
    if (this.pain) return this.painTap(id);
    this.answered = true;
    if (id === CRAMP.id) return this.end(CRAMP.say[this.legs ? 'legs' : 'other']);
    const spot = this.spots.find((f) => f.id === id);
    if (spot?.joint) return this.hurts(spot.joint);
    if (spot) saveFelt(this.storage, { at: this.at, ex: this.ex, where: spot.id });
    return this.end(!spot ? 'Okay.' : spot.hit ? HIT : `${spot.normal ? 'Some of that is normal. ' : ''}${this.nextTime(spot.next.right)}`);
  }

  /** The lift by name: the coach may be on the next one by now. */
  nextTime(right) { return `${upper(liftName({ ex: this.ex }))}, next time: ${lowerFirst(right)}.`; }

  hurts(area) {
    this.pain = new HurtAsk({ storage: this.storage, workout: { items: [] }, kit: this.kit, sessions: this.sessions, now: this.now() });
    this.pain.step = 'where';
    this.since = this.now();
    this.area = area;
    this.had = this.pain.hurts[area];
    return this.painTap(area);
  }

  painTap(id) {
    const line = this.pain.tap(id);
    return this.pain.step === 'move' ? line : this.settle();
  }

  /** The pain question has its answer: what is left of the day fits it. One it already had this morning has been fitted. */
  settle() {
    const how = this.pain.hurts[this.area] === this.had ? null : this.pain.hurts[this.area];
    this.pain.step = null;
    const { again, easy } = this.spots.find((f) => f.joint === this.area);
    if (!how) return this.end(again || easy ? this.nextTime(easy ?? mainLesson(this.ex).right) : 'Okay.'); // no pain there, but the lift went there
    const items = this.left();
    const { workout, out } = dayWith({ items }, { [this.area]: how }, this.kit);
    const less = workout.items.filter((it) => it.weight !== items.find((x) => x.ex === it.ex).weight);
    const after = this.onPain({ out: items.filter((it) => !workout.items.some((x) => x.ex === it.ex)).map((it) => it.ex), less, held: workout.items.filter((it) => it.asIs) });
    return this.end([out.length ? `${upper(list(out))}: out today.` : '', less.length ? `Lighter: ${list(less.map((it) => liftName(it).toLowerCase()))}.` : '', out.length || less.length ? '' : 'Noted.', "If it's still there tomorrow, get it looked at.", after ?? ''].filter(Boolean).join(' '));
  }

  /** Is this line an answer to it? If not, it means what it always means. */
  mine(text) {
    const t = normal(text);
    if (this.pain) return plainHurt(text) || t.split(' ').length <= 5;
    if (UNSURE_WORDS.test(t)) return true;
    const spot = spotIn(this.ex, text);
    if (spot === CRAMP) return t.split(' ').length <= 9;
    return Boolean(spot) && t.split(' ').length <= 9 && t.replace(new RegExp(spot.words.source, 'g'), ' ').replace(FILL, ' ').trim() === '';
  }

  /** Nothing but the answer, for a room where they may be on the phone. */
  plain(text) { return this.pain ? plainHurt(text) : this.mine(text) && normal(text).split(' ').length <= 5; }

  hear(text) {
    if (this.pain) {
      const line = this.pain.hear(text);
      return this.pain.step === 'move' ? line : this.settle();
    }
    this.legs = areaIn(normal(text)) === 'legs' || !areaIn(normal(text)) && EXERCISES[this.ex].muscles.some((m) => AREAS.legs.muscles.includes(m));
    return this.tap(UNSURE_WORDS.test(normal(text)) ? UNSURE : spotIn(this.ex, text).id);
  }
}
