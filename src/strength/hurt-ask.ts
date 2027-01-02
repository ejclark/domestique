/**
 * "Anything hurting, not just tired?", asked at Start and answered by tap or by voice, in the same words. No is one tap.
 * A part of the body asks whether it hurts to move it, and the day changes to fit (hurt.ts).
 *
 * The answers are kept on this device and nowhere else (body-log.ts): never in the workout's row, never in the report of
 * what was said, never on the way to Claude. test/strength/hurt-private.test.ts holds all three to it. They can be deleted
 * right where they show.
 */
import { AREAS } from './areas.ts';
import { normal } from '../talk.ts';
import { longDay } from './week-plan.ts';
import { liftDay } from '../day.ts';
import { clearHurt, readBody, saveHurt } from './body-log.ts';
import { areaIn, dayWith, isJustTired, sayGreat, sayHurt, plainHurt } from './hurt.ts';
import { torn } from './torn.ts';
import { liftName } from './buddy-words.ts';
import { BANDS, EXERCISES } from './library.ts';

const HOUR = 3600000;
/** An answer this fresh still holds: the page was closed, or a second workout follows the first (our own rule). */
const FRESH_MS = 3 * HOUR;
/** "Two workouts in a row" doesn't reach back further than this. */
const ROW_DAYS = 14;

const part = (a) => AREAS[a].name.toLowerCase();
const many = (a) => /s$/.test(part(a));
const list = (names) => (names.length < 2 ? names.join('') : `${names.slice(0, -1).join(', ')} and ${names.at(-1)}`);
const upper = (s) => s.charAt(0).toUpperCase() + s.slice(1);
/** A lift mid-sentence: "the curl", but "the EZ curl". */
const inLine = (s) => (/^([A-Z]{2}|Romanian)/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
/** The two answers the first question gives as examples, the same on the screen and out loud (buddy-name.ts puts the coach's name in). */
const SAY = ['no', 'my shoulder'];
const SAY_LINE = `Say ${SAY.map((w) => `“${w}”`).join(' or ')}`;

export const NOTE = 'Your answers stay on this device.';
/** The same while they can answer out loud: the answer stays, the sound of it goes to Google (talk-listen.ts, Chrome's own recognition). */
export const HEARD_NOTE = 'What you say goes to Google to become words. Only the answer is saved, on this device.';
/** The joints that fall under each part, on its button: the ones hurt.ts knows by name. */
export const JOINTS = { back: 'upper, lower', shoulders: 'neck', chest: 'ribs', arms: 'elbow, wrist', core: 'stomach, side', legs: 'hip, knee, ankle' };
/** The parts as answers. One already told stays where it was: naming it again changes the answer. */
const PARTS: [string, string][] = Object.keys(AREAS).map((a) => [a, AREAS[a].name]);
const YES = /^(yes|yeah|yep|yup|a bit|a little|kind of|kinda|sort of|it does|sure)\b/;
const NO = /^(no|nope|nah|nothing|nowhere( else)?|none|all good|im (good|fine|ok|okay)|not really|im not|just (tired|sore)|only (tired|sore)|only (when|under|with))\b/;
/** When it hurts, as people say it: any time it moves, or not until there is a weight on it. The second goes first: "it doesn't hurt to move" is no all clear. */
const STILL_MOVES = /^(?!.*\b(even|when (i|im|i am) (dont|not))\b).*\b(not|dont|doesnt|isnt|arent|never)\b.*\bmov(e|es|ing)\b/;
const MOVES = /\b(any ?time|always|constantly|all the time|mov(e|es|ing)|even)\b/;
const LOADED = /\b(with (a |the |any |some )?weights?|under (load|a weight|weight)|lift(ing)?(?! (my|it|them)\b)|heavy|loaded)\b/;

/** A lift's weight before and after, in words: a band by its name, a pair of dumbbells as each hand. */
function steps(ex, from, to) {
  const { load } = EXERCISES[ex];
  return load === 'band' ? { from: BANDS[from], to: BANDS[to] } : { from: String(from), to: `${to} lb${load === 'each' ? ' each' : ''}` };
}

/** An answer from a moment ago, or null. */
const freshOf = (storage, now) => readBody(storage).hurt.findLast((h) => now - h.at < FRESH_MS && h.at <= now) ?? null;
/** The parts that hurt today, for a workout picked up again. */
export const soreNow = (storage, now) => Object.keys(freshOf(storage, now)?.where ?? {});
/** A lift that comes into the day later, with what hurts today taken into account; null when it isn't for today. */
export const fitLift = (storage, item, kit, now) => dayWith({ items: [item] }, freshOf(storage, now)?.where ?? {}, kit).workout.items[0] ?? null;

export class HurtAsk {
  declare storage: KeepsShelf; declare day: any; declare workout: any; declare kit: any; declare sessions: any; declare now: any;
  declare onDay: any; declare onClose: any; declare hurts: any; declare area: any; declare asked: number;
  declare said: string; declare hurried: boolean; declare torn: boolean; declare at: number; declare step: string;
  declare told: boolean; declare ruled: string;
  /**
   * @param o
   *   sessions, misses: saved workouts and missed days; onDay: the day changed; onClose: answered; go: they also said they are ready
   */
  constructor({ storage, workout, kit, sessions = [], misses = [], now = Date.now(), onDay = () => {}, onClose = () => {} }: {storage: KeepsShelf, workout: Loose, kit: Loose, sessions?: Loose[], misses?: Loose[], now?: number,   onDay?: (workout: Loose) => void, onClose?: (o: {go: boolean, off?: boolean}) => void}) {
    Object.assign(this, { storage, day: workout, workout, kit, sessions, now, onDay, onClose });
    this.hurts = {}; // area -> 'move' | 'load' | 'rest'
    this.area = null;
    this.asked = 0; // times a line wasn't understood in one place
    this.said = '';
    this.hurried = false; // "ready" was all they said, once
    this.torn = false; // they told of a pop or the like, and not yet where
    const fresh = freshOf(storage, now);
    this.at = now;
    this.step = 'ask';
    if (fresh) {
      this.at = fresh.at;
      this.hurts = { ...fresh.where };
      this.step = null;
      this.apply();
      if (!this.workout.items.length) Object.assign(this, { step: 'more', said: this.nothingLeft() });
    } else if (misses.some((m) => m.why === 'sore' && liftDay(m.at) === liftDay(now))) this.step = 'where'; // they said so on the start screen: not asked twice
    this.told = this.step === 'where';
  }

  get open() { return this.step !== null; }
  /** Areas that hurt today. */
  get sore() { return Object.keys(this.hurts); }

  /** The answers before today's, newest last. */
  before() { return readBody(this.storage).hurt.filter((h) => h.at !== this.at); }

  /** Did this part hurt before the last workout too? A day off for it counts, a second try at the same day doesn't. */
  again(a) {
    return this.before().some((h) => h.where[a] && liftDay(h.at) < liftDay(this.now) && this.now - h.at < ROW_DAYS * 24 * HOUR && this.sessions.filter((s) => s.at >= h.at).length <= 1);
  }

  /**
   * What is on the screen now, the same words the voice says. say: answers that work out loud, as examples; back: the way back when
   * the part was misheard; news: what the last answer did to the day.
   * */
  view(): {title: string, sub: string, options: [string, string][], wipe: string, say: string[], back?: [string, string], news?: {title: string, lifts: Loose[]}}|null {
    const saved = readBody(this.storage).hurt;
    const last = this.before().at(-1);
    const was = last && Object.keys(last.where);
    const wipe = saved.length ? `Delete ${saved.length === 1 ? 'this answer' : `all ${saved.length} answers`}` : '';
    const sub = was?.length ? `${longDay(liftDay(last.at))} you said: ${list(was.map(part))}. ${NOTE}` : saved.length ? NOTE : '';
    if (this.step === 'ask') return { title: 'Anything hurting, not just tired?', sub, options: [['no', 'No'], ...PARTS], wipe, say: SAY };
    if (this.step === 'where') return { title: this.told ? 'You said sore or hurt. Where?' : 'Where does it hurt?', sub: NOTE, options: [...PARTS, ['no', this.sore.length ? 'Nowhere else' : 'Just tired']], wipe: '', say: [this.sore.length ? 'no' : 'just tired', 'my shoulder'] };
    if (this.step === 'move') return { title: `When ${many(this.area) ? 'do' : 'does'} your ${part(this.area)} hurt?`, sub: '', options: [['yes', `Any time I move ${many(this.area) ? 'them' : 'it'}`], ['no', 'Only with weight'], ['not', many(this.area) ? "They don't hurt" : "It doesn't hurt"]], wipe: '', back: ['where', `Not my ${part(this.area)}`], say: ['any time', 'only with weight'] };
    if (this.step === 'more' && !this.workout.items.length) return { title: this.said, sub: NOTE, options: [['leave', 'Back']], wipe: '', say: [] };
    if (this.step === 'more') return { title: 'Anywhere else?', sub: NOTE, options: [['no', 'No'], ...PARTS], wipe: '', say: ['no', 'my shoulder'], news: this.news() };
    return null;
  }

  /** What the answers did to the day, lift by lift: out of it, from one weight to another, or the same because that part only helps with it. */
  news() {
    const lifts = this.day.items.flatMap((was) => {
      const now = this.workout.items.find((it) => it.ex === was.ex);
      const name = upper(liftName({ ex: was.ex }));
      if (!now) return [{ name, out: true }]; // not today
      if (now.weight !== was.weight) return [{ name, ...steps(was.ex, was.weight, now.weight) }];
      return now.asIs && !was.asIs ? [{ name, same: true }] : [];
    });
    const easier = lifts.some((l) => !l.same);
    const lighter = lifts.filter((l) => l.to);
    const few = lighter.length > 0 && lighter.length <= 2 && !lifts.some((l) => l.out) && lighter.length < this.day.items.length; // most of the day is as it was: which ones aren't
    return { title: this.ruled || (few ? `Only the ${list(lighter.map((l) => inLine(l.name)))} ${lighter.length > 1 ? 'get' : 'gets'} lighter` : easier ? `Easier on your ${list(this.sore.map(part))} today` : lifts.length ? `Nothing gets lighter for your ${list(this.sore.map(part))}` : `Nothing today loads your ${list(this.sore.map(part))}`), lifts };
  }

  /** The question out loud. */
  line() {
    const v = this.view();
    if (!v) return '';
    if (this.step === 'ask') return `${v.title} ${SAY_LINE}.`;
    if (this.step === 'more') return this.workout.items.length ? `${this.said} ${v.title}` : v.title;
    return v.title;
  }

  /** A button, or the answer a heard line came to. @returns the next line to say, '' once it is over */
  tap(id): string {
    this.asked = 0;
    if (id === 'leave') return this.close(false, true);
    if (id === 'where' || AREAS[id]) this.step = 'where'; // a part can be named on any of these screens, and a wrong one taken back
    if (id === 'where') return this.line();
    if (this.step === 'ask' || this.step === 'more') {
      if (id === 'no') return this.close();
      this.step = 'where';
    } else if (this.step === 'where') {
      if (id === 'no') return this.close();
      this.area = id;
      if (this.torn || this.again(id)) return this.found('rest');
      this.step = 'move';
    } else if (this.step === 'move') {
      if (id !== 'not') return this.found(id === 'yes' ? 'move' : 'load');
      if (!this.sore.length) return this.close(); // a wrong tap, or a word taken the wrong way
      this.step = 'more';
    }
    return this.line();
  }

  found(how) {
    this.hurts = { ...this.hurts, [this.area]: how };
    this.save();
    const { out, less } = this.apply();
    const a = part(this.area);
    const [rests, them] = many(this.area) ? ['they rest', 'them'] : ['it rests', 'it'];
    this.ruled = this.torn ? `Your ${a} ${rests.slice(rests.indexOf(' ') + 1)} today. Get ${them} looked at today.` : how === 'rest' ? `Your ${a} hurt two workouts running, so ${rests} today. Get ${them} looked at.` : '';
    this.torn = false;
    const bits = [
      this.ruled,
      !this.workout.items.length ? this.nothingLeft() : [out.length && `${upper(list(out))}: out today.`, less.length && `Lighter${out.length ? '' : ` for your ${a}`}: ${list(less)}.`, !out.length && !less.length && (this.news().lifts.length ? `Nothing gets lighter for your ${a}. Skip a lift that hurts.` : `Nothing today loads your ${a}.`)].filter(Boolean).join(' '),
    ];
    this.said = bits.filter(Boolean).join(' ');
    this.step = 'more';
    return this.line();
  }

  nothingLeft() { return `Everything today uses your ${list(this.sore.map(part))}. Leave it for another day.`; }

  apply() {
    const r = dayWith(this.day, this.hurts, this.kit);
    this.workout = r.workout;
    if (this.sore.length) this.onDay(r.workout);
    return r;
  }

  /** The day was laid out again (their own weights came in): what hurts, fitted to that. @returns the workout */
  fit(day): Loose {
    this.day = day;
    this.workout = dayWith(day, this.hurts, this.kit).workout;
    return this.workout;
  }

  save() { saveHurt(this.storage, this.at, this.hurts); }

  close(go = false, off = false) {
    this.step = null;
    if (!off) this.save(); // a no is an answer too: it breaks a run of two
    this.onClose({ go, off });
    return '';
  }

  /**
   * "Ready" is no answer to "anything hurting?", and is never kept as one (Dec 27): it is asked once more, and after a second "ready" the
   * workout goes on with the question open. A part they have named is asked about until they say: it isn't dropped for a "ready". After
   * "anywhere else?" what hurts is known, and "ready" means nowhere else.
   */
  eager() {
    if (this.step === 'more') return this.close(true);
    if (this.step !== 'ask') return this.line();
    if (!this.hurried) {
      this.hurried = true;
      return 'One thing first. Anything hurting? Say no, or where.';
    }
    this.step = null;
    this.onClose({ go: true, off: false });
    return '';
  }

  /** Delete every answer kept, today's too; what today's changed stays for this workout. */
  wipe() { return clearHurt(this.storage); }

  /** Without the coach's name: only an answer, and its own buttons' words only on their own question. Said by somebody else at another, "it doesn't hurt" is no all clear. */
  plain(text: string) {
    const own = { move: /^(any ?time i move (it|them)|(it|they) (doesnt|dont) hurt)$/, where: /^nowhere else$/, more: /^nowhere else$/ }[this.step];
    return Boolean(own?.test(normal(text))) || plainHurt(text);
  }

  /**
   * A line heard while the question is open. Nothing said here goes on to anyone.
   * @returns what to say next, '' when it is over
   */
  hear(text: string): string {
    const t = normal(text);
    if (torn(t)) { // a pop, numb, weak all at once, a bruise: no "when does it hurt?", that part rests
      this.torn = true;
      const where = areaIn(t);
      this.step = 'where';
      return where ? this.tap(where) : this.line();
    }
    const a = sayHurt(t) || (this.step === 'where' && t.split(' ').length <= 3) ? areaIn(t) : null;
    if (/^(im |i am |ok |okay )*(ready|lets go|go|start)$/.test(t)) return this.eager();
    if (this.step === 'move' && STILL_MOVES.test(t)) return this.tap('no');
    if (!a && this.step !== 'where' && sayGreat(t) && !(this.step === 'move' && /^(no|nope|nah)$|\b(only|just)\b/.test(t))) return this.step === 'move' ? this.tap('not') : this.close(/\b(ready|lets go|lets do (it|this))\b/.test(t));
    if (this.step === 'move') {
      if (YES.test(t) || MOVES.test(t)) return this.tap('yes');
      if (NO.test(t) || LOADED.test(t) || /\b(only|just)\b/.test(t)) return this.tap('no');
    } else {
      if ((NO.test(t) || isJustTired(text)) && !(a && /\bbut\b/.test(t))) return this.tap('no');
      if (a) {
        this.step = 'where';
        return this.tap(a);
      }
      if (YES.test(t) && this.step !== 'where') return this.tap('yes');
    }
    this.asked += 1;
    if (this.asked > 1) return 'Tap it on the screen.';
    return this.step === 'move' ? 'Any time you move, or only with weight?' : `${SAY_LINE}: legs, back, chest, shoulders, arms or core.`;
  }
}
