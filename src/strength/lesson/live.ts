/**
 * One workout's worth of teaching: which film the rest before a lift gets, when its lines are said, how long the rest waits for
 * it, and the one question after the last set. main.ts asks; nothing here touches the page or the microphone.
 *
 *   film(o)      the film for a lift with a lesson, or undefined: that lift teaches the way it did before
 *   move(rf, by) the film's next moment. It stands still at a line until the voice is free, so picture and words stay together
 *   line(rf, o)  the one line on the screen
 *   need(rf)     seconds the rest must still last, so no set begins over a lesson
 *   events, tick the question about where they felt it (felt.ts)
 */
import { filmFor as plainFilm } from '../film.ts';
import { liftName } from '../buddy-words.ts';
import { ON, askedFor, lessonFor } from './index.ts';
import { lessonFilm, lessonFor as filmFor } from './film.ts';
import { FeltAsk } from './felt.ts';
import { landMs } from '../land.ts';
import { lastFelt, letGoBy } from './felt-log.ts';

/** Our own numbers: the longest a picture waits for the voice, seconds; what is left of a rest after a lesson; the least rest a question needs; how long it waits for its turn. */
const WAIT_SEC = 12;
const AFTER_SEC = 3;
const ROOM_SEC = 25;
const TURN_MS = 20000;
/** How long the question about the set just done has the screen before a lesson takes it: one thing at a time. */
const ASK_SEC = 8;

export class Lessons {
  declare session: any; declare sessions: any; declare storage: KeepsShelf; declare kit: any; declare at: any; declare now: any;
  declare still: any; declare solid: any; declare voice: any; declare asking: any; declare fixing: any;
  declare drop: any; declare question: any; declare due: any; declare last: string; declare asks: any; declare seen: Set<string>;
  /**
   * @param o
   *   sessions: saved workouts; at: when this one began; still: the figure can't move here; solid: is this lift drawn by the 3D lifter, who has only the right rep; voice.own: never written down; voice.ask: a question opened; voice.last: its last word, before anything else waiting, never written down; asking: is the set just done being asked about on the screen; fixing: did they open it themselves, to put it right; drop: take a lift out of today
   */
  constructor({ session, sessions, storage, kit, at = Date.now(), now = Date.now, still = false, solid = () => false, voice, asking = () => false, fixing = () => false, drop = (ex) => session.skipLift(ex, now()) }: {session: Loose, sessions: Loose[], storage: KeepsShelf, kit: Loose, at?: number, now?: () => number, still?: boolean, solid?: (ex: string) => boolean,   voice: {say: (line: string, own?: boolean) => void, ask: (question: FeltAsk) => void, last: (line: string) => void, free: () => boolean}, asking?: () => boolean, fixing?: () => boolean, drop?: (ex: string) => void}) {
    Object.assign(this, { session, sessions, storage, kit, at, now, still, solid, voice, asking, fixing, drop, question: null, due: null, last: '', asks: 0 });
    /** Lessons seen today: not played again by themselves, and worth a question after. */
    this.seen = new Set(Object.keys(session.taught ?? {}).filter((ex) => session.taught[ex].lesson && ON.includes(ex)));
  }

  /** With the mistake put right on the spot, or only done right: a picture never shows one thing while the words name another. */
  way(ex) { return this.still || this.solid(ex) ? 'right' : 'mend'; }

  /** Is this lift taught with a lesson at all? */
  has(ex) { return ON.includes(ex); }

  /** What it teaches of a lift by itself today, or null. */
  of(ex) { return lessonFor(ex, this.sessions, this.now(), { felt: lastFelt(this.storage, ex) }); }

  /** Does this lift wait for them to say when, with no microphone too? Its lesson comes before anything else today. */
  waits(ex, hidden) { return Boolean(!hidden && this.of(ex)?.lesson); }

  /** @param o down: steps of sitting up already done (put-down.ts); from: the lift just finished, to walk over from; look: they asked; before: it is the lift that comes next, and not yet begun; room: seconds of rest left */
  film({ ex, look = false, before = false, hidden = false, room = Infinity, from = null, down = 0 }: {ex: string, look?: boolean, before?: boolean, hidden?: boolean, room?: number, from?: string|null, down?: number}) {
    if (!ON.includes(ex)) return undefined;
    const way = this.way(ex);
    if (look) return lessonFilm(askedFor(ex, this.sessions, this.now(), { felt: lastFelt(this.storage, ex) }), { way });
    const { lesson, first } = this.of(ex);
    const left = room - (this.due ? ROOM_SEC : 0);
    if (before && lesson && !hidden && !this.seen.has(ex)) return filmFor(lesson, { first, room: left, way, from, down }) ?? lessonFilm(lesson, { way });
    return plainFilm(ex, { level: 3, hidden: hidden || this.seen.has(ex) || !before, room: left, from, down });
  }

  /** @param rf main.ts's film @param by seconds @returns where it is now */
  move(rf: {film: Loose, t: number, said?: number, waited?: number}, by: number): number {
    const { film, t } = rf;
    if (film?.solid) { // the 3D lifter's own lesson (lesson3d.ts): nothing is said, so it waits only for a question about the set just done
      if (t < film.sec && (this.question?.open || this.due)) return t;
      if (t < film.sec && t + by >= film.sec && this.of(film.ex)?.lesson) this.seen.add(film.ex);
      return t + by;
    }
    if (!film?.says) return t + by;
    if (this.question?.open || this.fixing()) return t;
    const next = film.says[rf.said ?? 0];
    if (!next || t + by < next.t) return t + by; // up, over to the next place and its name: nothing to take in, so it goes on while they land
    if (this.due || (!rf.said && this.turn() > 0)) return t;
    rf.waited = (rf.waited ?? 0) + by;
    if (!this.voice.free() && rf.waited < WAIT_SEC) return t;
    rf.waited = 0;
    rf.said = (rf.said ?? 0) + 1;
    this.voice.say(next.text, film.lesson.felt);
    if (rf.said === film.says.length) this.seen.add(film.ex); // they have heard all of it
    return t + by;
  }

  /** "Show me again" while it is playing: from the mistake on. @returns there was one to begin again */
  again(rf): boolean {
    if (!rf?.film?.says || rf.t >= rf.film.sec) return false;
    Object.assign(rf, { t: 0, said: 0, waited: 0, film: lessonFilm(rf.film.lesson, { way: this.way(rf.film.ex) }) });
    return true;
  }

  line(rf, { ex, before = false, hidden = false }): {text: string, tone: 'wrong'|'right'|'why'}|null {
    if (hidden) return null;
    if (rf?.film?.says) return rf.film.line(rf.t);
    return before && this.seen.has(ex) ? { text: (this.of(ex).lesson ?? askedFor(ex, this.sessions, this.now())).right, tone: 'right' } : null;
  }

  /** Seconds before a lesson begins: they are still landing (land.ts), or the question about the last set has its turn. */
  turn() { return this.session.phase === 'rest' ? Math.max(0, Math.max(this.asking() ? ASK_SEC : 0, landMs(this.session.step) / 1000) - (this.now() - this.session.restAt) / 1000) : 0; }

  /** Has the screen, so a question about the last set waits: from its first moment to the last line. Not while they put that set right. */
  on(rf) { return Boolean(!this.fixing() && rf?.film?.says && rf.t < rf.film.sec + AFTER_SEC && (rf.said || !this.turn())); }

  need(rf) { if (rf?.film?.solid) return this.question?.open && rf.t < rf.film.sec ? rf.film.sec - rf.t + AFTER_SEC : 0; return rf?.film?.says && rf.t < rf.film.sec ? rf.film.sec - rf.t + AFTER_SEC + (rf.said ? 0 : this.turn()) : 0; }

  /** @param evs session.ts's */
  events(evs: Loose[]) {
    for (const ev of evs) {
      if (ev.type === 'rest-start' || ev.type === 'ask-last') this.setOver(ev.step);
      else if (ev.type === 'undone') { this.question?.cancel(); this.due = null; }
      else if (['go', 'set-start', 'finished'].includes(ev.type)) { this.question?.close(); this.due = null; }
    }
  }

  setOver(step) {
    const { session: s } = this;
    if (step.kind !== 'work' || !this.seen.has(step.ex) || !this.of(step.ex)?.lesson || s.steps.slice(s.i + 1).some((x) => x.ex === step.ex)) return;
    if (this.asks && letGoBy(this.storage)) return; // the last one went by: once a day is enough
    this.due = { ex: step.ex, at: this.now() };
  }

  /** The lifts still to come, as a day's items. */
  left() {
    const { session: s } = this;
    return [...new Map(s.steps.slice(s.i + 1).filter((x) => x.kind === 'work').map((x) => [x.ex, { ex: x.ex, weight: x.weight }])).values()];
  }

  /** @param clear nothing else is being asked @returns the question on the screen changed */
  tick(clear: boolean): boolean {
    const now = this.now();
    if (this.last) { this.voice.last(this.last); this.last = ''; }
    const q = this.question;
    if (q?.open) {
      if (!this.voice.free()) q.hearing();
      return q.tick();
    }
    if (!this.due) return false;
    const { phase, restEnd } = this.session;
    const room = phase === 'checkin' || (phase === 'rest' && restEnd - now > ROOM_SEC * 1000);
    const land = phase === 'rest' ? landMs(this.session.step) : 0;
    if (room && now - this.due.at < land) return false;
    if (!room || now - this.due.at > land + TURN_MS) { this.due = null; return false; }
    if (!clear) return false;
    this.asks += 1;
    this.question = new FeltAsk({ ex: this.due.ex, storage: this.storage, at: this.at, kit: this.kit, sessions: this.sessions, now: this.now, left: () => this.left(), onPain: (o) => this.fit(o), say: (line) => { this.last = line; } });
    this.due = null;
    this.voice.ask(this.question);
    return true;
  }

  /** What is left of the day, around what hurts. @returns what comes next, when that changed */
  fit({ out, held }): string {
    const was = this.session.next?.ex;
    this.session.sore = true;
    this.session.holdLight(held);
    for (const ex of out) this.drop(ex);
    const { next } = this.session;
    return next && next.ex !== was ? `Next, the ${liftName(next).toLowerCase()}.` : '';
  }
}
