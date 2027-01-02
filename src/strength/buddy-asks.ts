/**
 * What the coach has asked out loud and nobody has answered: on the screen as well, with a tap for each answer (ask-ui.ts draws it).
 * A tap goes the way the spoken word goes, so both end the same. What has a screen of its own is not here: what hurts, a raise that is
 * a lot, what they usually lift, how hard it was. buddy.ts mixes these in.
 */
import { EXERCISES } from './library.ts';
import { ANSWER_MS } from './buddy.ts';
import { liftName } from './buddy-words.ts';
import { maybeHurt } from './maybe-hurt.ts';
import { eachLeft, moreInRemark, moreLeft } from './heard.ts';
import { followSet } from './next-load.ts';
import { SHORTS, likely } from './short-set.ts';

/** "How many more could you have done?", or a question they brought back, may go unanswered, so it gives the rest back after this long, ms (our own number). */
export const TANK_MS = 20000;
/** With the voice off, the screen has asked about the other of a pair by then (our own number). */
const ASKED_MS = 2500;
/** The set is counted through and nobody has said so. Not "done": theirs, said over ours, would pass for the echo. */
export const REST_NOW = 'Rest now?';
/** Methods of Buddy; `this` is the buddy. */
export const asks = {
  /** The set or sets "how many more?" is about, the first of them first. @returns places in the log */
  tankOf(): number[] {
    const { log, pending } = this.session;
    if (!this.tank || this.session.phase === 'set' || this.now() - this.tank.at > TANK_MS) return [];
    return this.tank.rows.filter((k) => log[k]?.rir == null && (this.tank.pair || this.tank.rows.length > 1 || k === pending));
  },

  /** The set, or both of a pair, nobody has said it of yet, for as long as the rest lasts: the question may have gone from the screen. @returns places in the log */
  leftRows(): number[] {
    const { log, phase } = this.session;
    return this.mode === 'lift' && ['rest', 'checkin'].includes(phase) ? this.tankRows().filter((k) => log[k]?.kind === 'work' && log[k].rir == null) : [];
  },

  /** The same, for a number heard: while the question only stands on the screen a number said in the room is no answer to it. */
  listensFor() {
    return this.tank?.shown ? [] : this.tankOf();
  },

  /** The set the question is about, of a pair the one just done first. @returns its place in the log */
  owedRow(): number|undefined {
    return this.tankOf().at(-1) ?? this.leftRows().at(-1);
  },

  /** The set whose reps left were told last, while it is still one of the last two: "I mean three" is about that. @param now it has just been told, this one */
  toldNow(now: number|null = null): number|null {
    if (now !== null) Object.assign(this, { toldRow: now, toldAt: this.now(), pairAskedAt: this.hush ? this.now() + ASKED_MS : Infinity }); // the other of a pair is asked about next (buddy.ts speak)
    const k = this.toldRow ?? -1, { log } = this.session;
    return k >= Math.max(0, log.length - 2) && log[k]?.rir != null ? k : null;
  },

  /** How many more, in a line heard: a number that says of what ("five left") answers it as soon as it can be read. */
  leftIn(text: string) {
    const rows = this.leftRows(), left = rows.length ? moreLeft(text) : null;
    if (left && this.tankOf().length === 1 && ((left.named && !this.room) || !this.tank.shown)) return left;
    if (left?.range && left.n <= 4 && !(this.room && this.busy(this.now()))) return left; // "maybe one or two" is nothing else in a rest, asked aloud or not
    return rows.length === 1 ? this.leftByTheWay(text, this.session.log[rows[0]].reps) : null;
  },

  /** "That was quick, I could have done six more": also where it asked how many they got. Never with a sore part or a dizzy head in it, or in this workout: it makes the next set heavier. */
  leftByTheWay(text: string, did: number) {
    const n = this.room || this.session.sore || maybeHurt(text) ? null : moreInRemark(text, did);
    return n === null ? null : { n, named: true, range: false, remark: true };
  },

  /**
   * What was left on both lifts of a pair, in one line: "two and one" (the one just done first, as it is asked), "one on both", "two on the curl and one on the press".
   * Written down for each, and said back with its name. @returns handled
   */
  eachIn(text: string): boolean {
    const rows = this.leftRows().reverse(), { log } = this.session, name = (k) => EXERCISES[log[k].ex].name.toLowerCase();
    const each = rows.length && !(this.room && this.busy(this.now())) ? eachLeft(text) : null;
    if (!each) return false;
    const told = each.named ? each.named.map(({ n, lift }) => [rows.find((k) => name(k).includes(lift)), n]) : rows.length < 2 ? [] : rows.map((k, at) => [k, each.both ?? each.two[at]]);
    if (!told.length || told.some(([k]) => k === undefined) || new Set(told.map(([k]) => k)).size < told.length) return false;
    let limit = null;
    for (const [k, n] of told) {
      this.session.fix(k, { rir: Math.min(4, n) });
      if (!limit) limit = this.limits.follow(log[k]);
      else followSet(this.session, log[k], this.kit); // one question at a time
    }
    this.lastSaid = 'rir';
    this.toldRow = null; // both at once: a number put right after it is the last set's
    if (this.leftRows().length) this.tank = { at: this.now(), rows: this.leftRows(), quiet: true, pair: true };
    else this.tank = null;
    if (this.rest) this.rest.askAt = null;
    this.log.sets(log);
    if (!this.limitSays(limit) && !this.hush) this.reply(`${told.map(([k, n], at) => { const lift = liftName({ ex: log[k].ex, name: EXERCISES[log[k].ex].name }); return `${at ? lift.toLowerCase() : lift} ${n >= 4 ? '4 or more' : n}`; }).join(', ')} left.`);
    return true;
  },

  /** The set, or both of a pair, whose reps left are still to be told. @returns places in the log */
  tankRows(): number[] {
    const { log, step } = this.session, last = log.length - 1, [a, b] = [log[last - 1], log[last]];
    return b?.kind === 'work' && step.pair === 'B' && a?.kind === 'work' && a.rir == null ? [last - 1, last] : [last];
  },

  /**
   * The open question of a rest. @returns
   *   words: what can be said back; free: no answer is fine
   */
  openAsk(): {id: string, line: string, words: string[], free?: boolean, early?: boolean, buttons: [string, string][]}|null {
    const s = this.session;
    if (s.phase !== 'rest' || this.ending || this.limits.open || this.hurt?.open) return null;
    const row = this.countFor ?? this.lastWork();
    if (this.wantUnit != null) {
      const n = this.wantUnit;
      return { id: 'unit', line: `${n}: pounds or reps?`, words: ['pounds', 'reps'], buttons: [['pounds', `${n} lb`], ['reps', `${n} reps`]] };
    }
    if (!row) return null;
    const count = this.wantReps && (this.inAll || this.askedCount || this.fewer);
    if (count) return { id: 'count', line: this.inAll ? 'How many in all?' : 'How many did you get?', words: ['I got eight'], buttons: [...likely(row.reps + Number(s.shorts.has(row)), this.fewer && !this.inAll).map((n): [string, string] => [`n${n}`, String(n)]), ['other', 'Other']] };
    const back = this.again?.i === s.i && this.now() - this.again.at < TANK_MS && this.openRow() === row; // they pressed "10? reps"
    if (back && (row.byCount || row.cut)) return { id: 'count', line: 'How many did you get?', words: ['I got eight'], buttons: [...likely(row.reps).map((n): [string, string] => [`n${n}`, String(n)]), ['other', 'Other']] };
    if (back || (this.hurried && s.quick)) return { id: 'all', line: `Last set: all ${row.reps}?`, words: ['yes', 'I got eight'], buttons: [['yes', `Yes, all ${row.reps}`], ['no', 'No, fewer']] };
    const k = this.tankOf().at(-1); // of a pair, the one just done first
    if (k == null) return null;
    const both = this.tank.rows.length > 1 || Boolean(this.tank.pair);
    return { id: 'tank', free: true, early: Boolean(this.tank.shown), line: both ? `${liftName({ ex: s.log[k].ex, name: EXERCISES[s.log[k].ex].name })}: how many more?` : 'How many more could you have done?', words: [this.tankOf().length > 1 ? 'two and one' : 'two left'], buttons: [...(s.log[k].toldReps || s.log[k].open || s.log[k].reps < 3 ? [] : SHORTS), ...[0, 1, 2, 3, 4].map((n): [string, string] => [`r${n}`, n === 4 ? '4+' : String(n)])] };
  },

  /** The question about the last set once more, big: its line was pressed. @returns false: it has its answer */
  askAgain(): boolean {
    this.again = { i: this.session.i, at: this.now() };
    return Boolean(this.openRow());
  },

  /** A set the coach thinks is over, or over too soon: its question, or ''. "Done" answers it, by word or by tap. */
  setAsk() {
    if (this.session.phase !== 'set' || this.session.stillFrom !== null) return '';
    if (this.doubt === this.session.i && this.now() - this.doubtAt < 2 * ANSWER_MS) return 'Over so soon?';
    return this.nudged ? (this.through === this.session.i ? REST_NOW : 'Still going?') : '';
  },

  /** An answer by tap. @returns false: that question is gone, or it wants the stepper */
  tapped(id: string): boolean {
    if (this.voice.active()) this.cutOff();
    if (this.ending) return this.command({ type: id === 'yes' ? 'yes' : 'no' }, '');
    const open = this.openAsk();
    if (id === 'other' || !open?.buttons.some(([b]) => b === id)) return false;
    const n = Number(id.slice(1));
    if (open.id === 'count') {
      this.inAll = 'asked'; // the number tapped is the whole count
      this.numbers({ reps: n }, '');
      if (this.hurried) this.settled();
      this.inAll = this.fewer = this.wantReps = false;
      return true;
    }
    if (SHORTS.some(([s]) => s === id)) return this.shortSet(id === 's1' ? 1 : null);
    if (open.id === 'tank') {
      const k = this.tankOf().at(-1); // of a pair, the one just done first
      if (this.tankOf().length < 2) this.tank = null;
      else this.tank.at = this.now(); // the other one has its time as well
      this.session.fix(k, { rir: n });
      this.toldNow(k);
      this.pairAskedAt = this.now(); // a tap is what it is, and the question on the screen is the other one's from here
      this.lastSaid = 'rir';
      this.log.sets(this.session.log);
      this.limitSays(this.limits.follow(this.session.log[k]));
      return true;
    }
    return this.command({ type: id }, '');
  },
};
