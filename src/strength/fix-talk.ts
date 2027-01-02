/**
 * "The second set of rows was eight": a count put right by voice once the workout is over (fix-set.ts reads the line, finish/sets.ts has the presses, both save the same
 * way). The coach says back what it kept and what that does to next time, and that line can be answered: "no, eight", "no", "go back". What it isn't sure
 * was meant as a count it asks first, since "the last set was ten" may be about how hard it was.
 */
import { fixIn, whichIn, FAR, PLAIN_MOST } from './fix-set.ts';
import { digits, parseHeard } from './heard.ts';
import { afterName } from './buddy-name.ts';
import { normal } from '../talk.ts';
import * as W from './buddy-words.ts';
/** What is open about it. which: "Which set?" was asked; sure: "… was ten?" was asked; fixed: the last one put right, and when; seen: every count as it stood then, so a press in between closes all of it */
export type Mend = {which?: {ex: string, reps: number}|null, sure?: {i: number, reps: number}|null, fixed?: {i: number, was: number, at: number}|null, seen?: string};

type Kept = {kind: string, ex: string, name?: string, set: number, reps: number};
/** What it needs of the coach. how: where a count goes (finish/page.ts) */
interface Ear {
  mode: string; mend: Mend; now: () => number; reply: (line: string) => void;
  how: {log?: () => Kept[], fix?: (i: number, reps: number) => {next: number|null}|null, look?: (ex: string) => void, lift?: () => string|null}|null;
}

/** A "no" this soon after it said a count back is about that count, ms (our own number): later it says that nothing else is to change. */
const ABOUT_MS = 15000;
/** A "no" and the number it was, and nothing else: "no, eight", "no, it was seven". With a set, a lift or pounds in it, it is a line of its own (fix-set.ts). */
const SHORT = /^(?:no|nope|nah)(?: (?:no|nope|sorry|um|uh|it|its|that|thats|i|was|is|did|got|said|meant|only|just|actually|make))* (\d{1,2})(?: reps?)?$/;
/** A "no" and nothing more. "No thanks" says goodbye. */
const BARE = /^(?:no|nope|nah)(?: (?:no|nope|wrong|thats wrong))*$/;
const upper = (t: string) => t.replace(/^./, (c) => c.toUpperCase());
/** Every count as it stands. */
const counts = (log: Kept[]) => log.map((r) => r.reps).join();
const reps = (n: number) => `${n} rep${n === 1 ? '' : 's'}`;

export const fixTalk = {
  /** Is this line about a count and nothing else? Then it is no reason why a weight went down either (buddy-doubt.ts). */
  onlyCount(this: Ear & typeof fixTalk, text: string): boolean {
    const log = this.mode === 'wrap' ? this.how?.log?.() ?? [] : [];
    return log.length > 0 && (fixIn(text, log) !== null || (Boolean(this.mend.which || this.mend.sure || this.mend.fixed) && ['back', 'undo'].includes(parseHeard(text)?.type)));
  },

  /** That set is this many reps. */
  puts(this: Ear & typeof fixTalk, i: number, n: number): boolean {
    const row = this.how.log()[i];
    if (!row) return false;
    const was = row.reps, done = this.how.fix(i, n);
    this.mend = { fixed: done ? { i, was, at: this.now() } : null, seen: counts(this.how.log()) };
    this.reply(done ? `${upper(W.shortName(row))}, set ${row.set}: ${reps(n)}.${done.next ? ` Next time ${done.next} pounds.` : ''}` : 'It isn\'t saved, there is no room.');
    return true;
  },

  /** An answer to what it has just said or asked about a count: to the question while one is open, else to the last one put right. @returns null: it is none */
  answersCount(this: Ear & typeof fixTalk, text: string): boolean|null {
    const { which, sure, fixed } = this.mend, type = parseHeard(text)?.type, log = this.how.log(), takesBack = ['back', 'undo'].includes(type);
    if (which) {
      const i = whichIn(text, log.flatMap((r, k) => (r.kind === 'work' && r.ex === which.ex ? [{ i: k, set: r.set }] : [])));
      if (i !== null) return this.puts(i, which.reps);
    }
    if (sure && type === 'yes') return this.puts(sure.i, sure.reps);
    const i = sure?.i ?? (!which && fixed && this.now() - fixed.at < ABOUT_MS ? fixed.i : null), n = i === null ? 0 : Number(SHORT.exec(digits(normal(text)))?.[1] ?? 0);
    if (n > 0 && n <= PLAIN_MOST) return Math.abs(n - log[i].reps) > FAR ? this.asksSure(i, n) : this.puts(i, n);
    if (which || sure) return type === 'no' || takesBack ? this.leaves() : null;
    return fixed && (takesBack || (i !== null && BARE.test(normal(text)))) ? this.puts(fixed.i, fixed.was) : null;
  },

  /** Nothing is put right after all. */
  leaves(this: Ear & typeof fixTalk): boolean {
    this.mend = {};
    this.reply('Left as it was.');
    return true;
  },

  /** It may have been meant another way: asked before anything is saved. */
  asksSure(this: Ear & typeof fixTalk, i: number, n: number): boolean {
    const row = this.how.log()[i];
    this.mend = { ...this.mend, which: null, sure: { i, reps: n } };
    this.reply(`${upper(W.shortName(row))}, set ${row.set}: was it ${reps(n)}?`);
    return true;
  },

  /** @returns handled */
  fixes(this: Ear & typeof fixTalk, said: string): boolean {
    const text = afterName(said) ?? said, log = this.how.log?.() ?? [];
    if (!log.length) return false;
    if (this.mend.seen !== counts(log)) this.mend = {}; // a press, or the watch, came in between: what was open is about counts that are gone
    const answer = this.answersCount(text);
    if (answer !== null) return answer;
    const fix = fixIn(text, log, this.mend.which?.ex ?? this.how.lift?.() ?? log[this.mend.fixed?.i]?.ex ?? null);
    this.mend = { fixed: this.mend.fixed, seen: counts(log) };
    if (!fix) return false;
    if ('i' in fix && !fix.ask) return this.puts(fix.i, fix.reps);
    if ('i' in fix) return this.asksSure(fix.i, fix.reps);
    if ('ex' in fix) {
      this.mend.which = fix;
      this.how.look?.(fix.ex);
    }
    this.reply('ex' in fix ? 'Which set?' : 'Which one? Say it like, second set of rows was eight.');
    return true;
  },
};
