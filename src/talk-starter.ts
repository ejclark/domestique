/**
 * The coach speaks first (ADR 0036). Eric, Dec 21: he finds starting a conversation hard and keeping one going easy,
 * so the coach asks one easy question as the ride starts and another when he has been quiet a while. How often
 * follows the effort: open questions wait for an easy stretch; a hard one gets a short line that "yep" answers.
 * Unanswered questions come ever more slowly, and "not yet" stops them for a while.
 *
 * Effort is read from sensors, or from the last numbers the rider read out; with neither, questions stay sparse.
 * The questions are ready made, so they cost nothing, and each one's answer helps the ride or the app. This decides
 * when and what; talk-session.ts speaks it, only while the microphone is listening. Pure: no DOM, no voice.
 */
import { normal } from './talk.ts';
import { zoneIndex, POWER_ZONES, HR_ZONES } from './zones.ts';
import { sits } from './kit/read/reading.ts';

/** The first question, once the start line has been said. */
export const START_MS = 15000;
/** Quiet before another question: on an easy stretch, and when the effort isn't known. */
export const QUIET_MS = { easy: 180000, unknown: 240000 };
/** An easy stretch counts once breathing has settled; a hard one once it is clearly an effort and not a surge. */
export const SETTLED_MS = 30000;
export const HARD_MS = 45000;
/** Between two lines said during hard efforts. */
export const CHEER_GAP_MS = 240000;
/** "Not yet": no question or line for this long. */
export const LATER_MS = 600000;
/** An answer is expected for this long after the question ends, so even one word is taken as one. */
export const REPLY_MS = 25000;
/** Numbers read out stand in for a sensor this long. */
export const CALLED_MS = 180000;
/** This many scraps inside this long: something is wrong with what it hears. */
const SCRAPS = 5;
const SCRAPS_MS = 120000;
const SCRAPS_GAP_MS = 600000;
/** A ride picked up again after a reload has had its first question. */
const RESUMED_MS = 300000;

/** Zone 4 (threshold) and up is hard, by power or by heart rate. */
const HARD_ZONE = 3;

export const FIRST = 'How do your legs feel today, fresh or heavy?';
export const UNCLEAR = 'I keep catching only bits of words. Is it the fans, or the class?';
/** Asked in this order, each once a ride, when it fits. */
export const QUESTIONS: {id: string, when?: (s: Loose) => boolean, text: (s?: Loose) => string}[] = [
  { id: 'numbers', when: (s) => !s.known, text: () => 'What does the bike say right now? Read me your watts or heart rate, and I can follow along.' },
  { id: 'both', text: () => 'Can you hear the class and me at the same time?' },
  { id: 'feel', when: (s) => s.watts > 0, text: (s) => `At ${s.watts} watts, how hard does this feel, from one to ten?` },
  { id: 'wish', text: () => 'What do you wish you could see or hear from me right now?' },
  { id: 'aim', text: () => 'What do you want from today, an easy spin or some work?' },
  { id: 'much', text: () => 'Am I talking too much, too little, or about right?' },
];
/** For a hard effort: one word answers it. */
export const CHEERS = ['Looks like you\'re getting after it. Still good?', 'That\'s real work. Holding up?', 'Strong effort. All good?'];

/** "Not yet", "not now", "later": only counts just after the coach spoke. */
export const isLater = (text: string) => /^(no )?(not (yet|now|right now)|later|maybe later|ask me later|in a (minute|bit|sec|second)|hold on|give me a (minute|sec|second)|leave me alone)( (coach|please|thanks))*$/.test(normal(text));
/** "Yep", "all good": an answer that needs no reply. */
export const isYes = (text: string) => /^((yep|yup|yeah|yes|ok|okay|sure|good|great|fine|still|all|im|i am|doing|holding|up|right|absolutely|definitely|thanks|coach) ?)+$/.test(normal(text));

/**
 * One reading the rider read out: "180 watts", "heart rate is 152". Null when there is none, or it can't be one.
 * */
export function calledOut(text: string): {watts?: number, hr?: number}|null {
  const n = normal(text);
  const nums = n.match(/\b\d+\b/g) ?? [];
  if (nums.length !== 1 || /\b(how|what|can|should|could|if|target|goal|ftp)\b/.test(n)) return null;
  const v = Number(nums[0]);
  if (/\b(heart ?rate|bpm|beats|pulse)\b/.test(n)) return v >= 40 && v <= 230 ? { hr: v } : null;
  if (/\b(watts?|power|output)\b/.test(n)) return v >= 20 && v <= 1500 ? { watts: v } : null;
  return null;
}

export class Starter {
  declare began: number; declare talkedAt: any; declare opened: boolean; declare used: Set<any>; declare cheers: any;
  declare cheeredAt: number; declare notBefore: number; declare missed: number; declare asked: any; declare called: any;
  declare effort: any; declare since: number; declare scraps: any; declare scrapsAt: number; declare follow: any;
  constructor() { this.start(0); }

  /** A new ride. */
  start(now: number) {
    Object.assign(this, {
      began: now, talkedAt: now, // the last thing said to or by the coach in conversation
      opened: false, used: new Set(), cheers: 0, cheeredAt: -Infinity, notBefore: -Infinity,
      missed: 0, // questions in a row nobody answered
      asked: null, // { kind, until, tries }: what was asked, and how long an answer is expected
      called: {}, effort: 'unknown', since: now, scraps: [], scrapsAt: -Infinity, follow: false,
    });
  }

  /** Watts and heart rate now, from sensors or read out lately. */
  reading(f, now) {
    const fresh = (c) => (c && now - c.at < CALLED_MS ? c.v : null);
    return { watts: f.watts ?? fresh(this.called.watts), hr: f.hr ?? fresh(this.called.hr) };
  }

  /** @param f talkFacts */
  effortOf(f: Loose, now: number): 'hard'|'easy'|'unknown' {
    const { watts, hr } = this.reading(f, now);
    if (watts === null && hr === null) return 'unknown';
    const hard = (watts > 0 && zoneIndex(watts, f.ftp, POWER_ZONES) >= HARD_ZONE) || (hr > 0 && zoneIndex(hr, f.maxHr, HR_ZONES) >= HARD_ZONE);
    return hard ? 'hard' : 'easy';
  }

  /**
   * What to say now, if anything. Called every couple of seconds.
   * @param f talkFacts @returns follow: Claude words it, from the talk so far
   */
  next(f: Loose, now: number): {kind: 'first'|'question'|'follow'|'cheer'|'unclear', text?: string, id?: string}|null {
    const effort = this.effortOf(f, now);
    if (effort !== this.effort) Object.assign(this, { effort, since: now });
    if (this.asked) {
      if (now < this.asked.until) return null;
      if (this.asked.kind !== 'cheer') this.missed += 1;
      this.asked = null;
    }
    const near = f.stepLeftMs !== null && f.stepLeftMs < 20000; // a step change is about to be called
    if (f.paused || f.hot || near || now < this.notBefore) return null;
    const quiet = now - this.talkedAt;
    const held = now - this.since;
    if (effort === 'hard') {
      // in an interval the coach has a target to talk about, and its rest is for breathing: no cheer from one into the other (critics, ADR 0094)
      if (f.step?.kind === 'work' || f.step?.kind === 'rest') return null;
      const over = sits(f[f.mode === 'hr' ? 'hr' : 'watts'], f.band).at === 'over'; // the coach is asking for less: no cheering that on
      if (held < HARD_MS || over || quiet < SETTLED_MS || now - this.cheeredAt < CHEER_GAP_MS) return null;
      return { kind: 'cheer', text: CHEERS[this.cheers % CHEERS.length] };
    }
    if (!this.opened && f.elapsedMs > RESUMED_MS) this.opened = true;
    if (!this.opened) return quiet >= START_MS ? { kind: 'first', text: FIRST } : null;
    this.scraps = this.scraps.filter((t) => now - t < SCRAPS_MS);
    if (this.scraps.length >= SCRAPS && now - this.scrapsAt >= SCRAPS_GAP_MS && quiet >= SETTLED_MS) return { kind: 'unclear', text: UNCLEAR };
    if (effort === 'easy' && held < SETTLED_MS && this.since !== this.began) return null;
    if (quiet < QUIET_MS[effort] * 2 ** Math.min(this.missed, 3)) return null;
    if (this.follow) return { kind: 'follow' };
    const s = { known: effort !== 'unknown', watts: this.reading(f, now).watts };
    const q = QUESTIONS.find((x) => !this.used.has(x.id) && (x.when?.(s) ?? true));
    return q ? { kind: 'question', id: q.id, text: q.text(s) } : { kind: 'follow' };
  }

  /** This was said; an answer may come until REPLY_MS after it ends. */
  said(what: {kind: string, id?: string}, now: number, ends: number = now) {
    this.talkedAt = ends;
    this.asked = { kind: what.kind, until: ends + REPLY_MS, tries: 0 };
    if (what.kind === 'first') this.opened = true;
    if (what.kind === 'follow') this.follow = false;
    if (what.kind === 'unclear') Object.assign(this, { scrapsAt: now, scraps: [] });
    if (what.kind === 'cheer') Object.assign(this, { cheers: this.cheers + 1, cheeredAt: now });
    if (what.id) this.used.add(what.id);
  }

  /** Is an answer expected now, and to what? */
  waiting(now: number): string|null {
    return this.asked && now < this.asked.until ? this.asked.kind : null;
  }

  /** The rider said this to the coach. */
  heard(text: string, now: number) {
    this.talkedAt = now;
    if (this.asked && this.asked.kind !== 'cheer') this.follow = !this.follow; // every other question picks up the thread
    this.asked = null;
    this.missed = 0;
    const c = calledOut(text);
    if (c?.watts) this.called.watts = { v: c.watts, at: now };
    if (c?.hr) this.called.hr = { v: c.hr, at: now };
  }

  /** A line too unclear or short to use. */
  scrap(now: number) { this.scraps.push(now); }

  /** Claude had no question worth asking: wait as if one had been asked, and go back to the ready-made ones. */
  nothing(now) {
    this.follow = false;
    this.talkedAt = now;
  }

  /** "Not yet". */
  later(now: number) {
    this.asked = null;
    this.notBefore = now + LATER_MS;
  }
}
