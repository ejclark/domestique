/**
 * "The second set of rows was eight": a count put right by voice once the workout is over (fix-set.ts reads the line, finish/sets.ts has the presses, both save the same
 * way). The coach says back what it kept and what that does to next time, and that line can be answered: "no, eight", "no", "go back". What it isn't sure
 * was meant as a count it asks first, since "the last set was ten" may be about how hard it was.
 */
import { fixIn, whichIn } from './fix-set.ts';
import { digits, parseHeard } from './heard.ts';
import { afterName } from './buddy-name.ts';
import { normal } from '../talk.ts';
import * as W from './buddy-words.ts';
/** What is open about it. which: "Which set?" was asked; sure: "… was ten?" was asked; fixed: the last one put right, and when */
export type Mend = {which?: {ex: string, reps: number}|null, sure?: {i: number, reps: number}|null, fixed?: {i: number, was: number, at: number}|null};

type Kept = {kind: string, ex: string, name?: string, set: number, reps: number};
/** What it needs of the coach. how: where a count goes (finish/page.ts) */
interface Ear {
  mode: string; mend: Mend; now: () => number; reply: (line: string) => void;
  how: {log?: () => Kept[], fix?: (i: number, reps: number) => {next: number|null}|null, look?: (ex: string) => void, lift?: () => string|null}|null;
}

/** A "no" this soon after it said a count back is about that count, ms (our own number): later it says that nothing else is to change. */
const ABOUT_MS = 15000;
const upper = (t: string) => t.replace(/^./, (c) => c.toUpperCase());
const reps = (n: number) => `${n} rep${n === 1 ? '' : 's'}`;

export const fixTalk = {
  /** Is this line about a count and nothing else? Then it is no reason why a weight went down either (buddy-doubt.ts). */
  onlyCount(this: Ear & typeof fixTalk, text: string): boolean {
    const log = this.mode === 'wrap' ? this.how?.log?.() ?? [] : [];
    return log.length > 0 && fixIn(text, log) !== null;
  },

  /** That set is this many reps. */
  puts(this: Ear & typeof fixTalk, i: number, n: number): boolean {
    const row = this.how.log()[i];
    if (!row) return false;
    const was = row.reps, done = this.how.fix(i, n);
    this.mend = { fixed: done ? { i, was, at: this.now() } : null };
    this.reply(done ? `${upper(W.shortName(row))}, set ${row.set}: ${reps(n)}.${done.next ? ` Next time ${done.next} pounds.` : ''}` : 'It isn\'t saved, there is no room.');
    return true;
  },

  /** An answer to what it has just said or asked about a count. @returns null: it is none */
  answersCount(this: Ear & typeof fixTalk, text: string): boolean|null {
    const { which, sure, fixed } = this.mend, heard = parseHeard(text), no = /^(?:no|nope|nah)\b/.test(normal(text)), log = this.how.log();
    if (which) {
      const i = whichIn(text, log.flatMap((r, k) => (r.kind === 'work' && r.ex === which.ex ? [{ i: k, set: r.set }] : [])));
      if (i !== null) return this.puts(i, which.reps);
    }
    if (sure && heard?.type === 'yes') return this.puts(sure.i, sure.reps);
    if (fixed && ['back', 'undo'].includes(heard?.type)) return this.puts(fixed.i, fixed.was);
    const i = sure?.i ?? (fixed && this.now() - fixed.at < ABOUT_MS ? fixed.i : null);
    if (i === null || !no) return null;
    const n = /\b(\d{1,2})\b/.exec(digits(normal(text)))?.[1]; // "no, eight"
    if (n && Number(n) > 0) return this.puts(i, Number(n));
    if (heard?.type !== 'no') return null;
    if (!sure) return this.puts(i, fixed.was);
    this.mend = {};
    this.reply('Left as it was.');
    return true;
  },

  /** @returns handled */
  fixes(this: Ear & typeof fixTalk, said: string): boolean {
    const text = afterName(said) ?? said, log = this.how.log?.() ?? [];
    if (!log.length) return false;
    const answer = this.answersCount(text);
    if (answer !== null) return answer;
    const fix = fixIn(text, log, this.mend.which?.ex ?? this.how.lift?.() ?? null);
    this.mend = { fixed: this.mend.fixed };
    if (!fix) return false;
    if ('i' in fix && !fix.ask) return this.puts(fix.i, fix.reps);
    if ('i' in fix) this.mend.sure = fix;
    else if ('ex' in fix) {
      this.mend.which = fix;
      this.how.look?.(fix.ex);
    }
    this.reply('i' in fix ? `${upper(W.shortName(log[fix.i]))}, set ${log[fix.i].set}: was it ${reps(fix.reps)}?` : 'ex' in fix ? 'Which set?' : 'Which one? Say it like, second set of rows was eight.');
    return true;
  },
};
