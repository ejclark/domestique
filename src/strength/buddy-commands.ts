/**
 * The gym buddy's commands (buddy.ts mixes these in): what a plain short line does at once, with no call to Claude,
 * and the three ways talk can change the workout: numbers for a set, a step up or down, a lift dropped.
 */
import { mayGoUp, lighterTo, missedLow } from './buddy-plan.ts';
import { EXERCISES, atOrBelow, maxFor, nextWeight, prevWeight } from './library.ts';
import { numbersIn, MOST_REPS } from './heard.ts';
import { cameFrom } from './limits.ts';
import { followSet, found, mostOf, putOn, repsAt, takeLoad } from './next-load.ts';
import { normal } from '../talk.ts';
import { teachingFor } from './teaching/index.ts';
import { wholeLine } from './plain-talk.ts';
import { READY_SEC } from './session.ts';
import { askedBack, fromNowOn, stayThere, isOffDay, liftOnly, parseHeard, startsLight, thatsAll, usualIn, usualNumber } from './heard.ts';
import * as W from './buddy-words.ts';
import { tried } from './step-back.ts';
import { MORE_SEC, moreSec } from './rest-flow.ts';
import { waitsFor } from './due-word.ts';
import { wantsIn } from './wants.ts';
import { ofWarm, putWarm, startsIn, warmAhead } from './warm-weight.ts';

/** "How many did you get?": this long for the number, our own question in it, before the count's goes in (ms, our own number). */
const NUMBER_MS = 12000;

/** After "say the pounds you want" a bare number is that, for this long (ms, our own number). */
const WHICH_MS = 20000;
const ENDING_LINE = 'End the workout here?';
/** A yes to it counts from this long after it began, or after it was asked where nothing is heard (ms, our own numbers). */
const ENDING_HEARD_MS = 700;
const UNSAID_ENDING_MS = 3000;

/** After one usual weight is told, this long with nothing said means that was all of them. */
const MORE_MS = 5000;

/** Methods of Buddy; `this` is the buddy. */
/** A number said again this soon after one was kept for the same question puts it right, ms: people hear themselves and mend it (Eric, Dec 31: the first one stayed). */
const MENDS_MS = 15000;
/** A bare weight this soon after a remark is the end of it, not a command; after one that broke off, this long (ms, our own numbers: the microphone cuts one sentence into lines seconds apart). */
const JOINED_MS = 4000;
const PASSING_MS = 10000;
/** A line nobody ends on. */
const BROKE_OFF = /\b(its|it is|is|was|are|were|like|the|a|an|of|and|but|or|with|for|at|from|to|because|cause|says|said|say|so|about|just|than|then|my|your|this|when|where|if|on|in|read|reads|shows|showed|see|saw|there|text|number|weight|label)$/;
/** A line nobody begins on: the rest of the one before. */
const PART_OF = /^(to|from|for|of|and|or|than|is|are|was|were|feels?|felt|seems?|like|on there|per)\b(?! (?:done|ready|i|im|make|change|lets)\b)/;
/** What a weight broken off ends on: "I need 35", a breath, "on each hand". */
const ENDS_IT = /^(?:(?:on|in|for|per) )?(?:pounds|lbs?|each|both|per|a|my)\b(?: \w+){0,3}$/;
const ABOUT_LOAD = ['weight', 'unclear', 'number', 'log', 'lighter', 'heavier', 'easy', 'used', 'aim'];
/** Told, not asked for. */
const STATED = /^(?:(?:its|it is|it was|thats|i have|ive got)\b|\d+(?: 5)? (?:pounds?|lbs?) (?:is|was|are)\b)/;
/** The recogniser may write one line twice, and the copy can land seconds later (Dec 31: 20 lb became 10). So it goes by when the second one began: nobody asks for a step again before they can have
 * seen or heard the first, KNOWS_MS after it was taken. Nor is one theirs that comes whole, with no word of it on the way, within COPY_MS. TWICE_MS: too soon to have been said at all. Our own numbers, ms. */
const TWICE_MS = 2000;
const KNOWS_MS = 700;
const COPY_MS = 6000;
/** Steps: the same again is one more. */
const STEPS = ['poundsby', 'repsby', 'more'];
/** "End the workout" again counts as a yes after this long, when the question has been heard. */
const AGAIN_MS = 3000;
/** "Go ahead" begins a set only this near its time; earlier it may be said to someone else. */
const SOON_MS = 15000;
/** "Add a rep" that began in a rest can end this far into the set after it, ms. Nobody has lifted by then. */
const SAID_IN_REST_MS = 6000;

export const commands = {
  /** What they said or tapped, done, with a way back from it (step-back.ts). @returns false: it isn't a command at this moment, so it is talk */
  command(cmd, text): boolean {
    if (STEPS.includes(cmd.type) || /\bwrong\b/.test(normal(text ?? ''))) {
      const said = STEPS.includes(cmd.type) ? JSON.stringify(cmd) : normal(text ?? ''), t = this.now(), first = this.stepped?.said === said ? this.stepped.at : -Infinity; // by what is asked: a copy may be spelled another way
      if (t - first < TWICE_MS || this.saidFrom < first + KNOWS_MS) return true;
      if (this.saidWhole && t - first < COPY_MS) return this.repeat() || true; // most likely a copy; if it was meant, they hear where it stands
      this.stepped = { said, at: t };
    }
    if (cmd.type === 'back' || cmd.type === 'undo') return this.back(cmd.type);
    if (this.gearOpen && this.gearAnswer(cmd, text)) return true;
    return tried(this.session, () => this.does(cmd, text));
  },

  /** "Back": the last thing undone, whatever it was. "I wasn't done" goes on back to that set. */
  back(type: 'back'|'undo' = 'back') {
    if (type === 'back' && this.teach('view:back')) return true; // he had turned the lifter: that goes back first, not the set
    const s = this.session;
    const t = this.now();
    if (type === 'undo' && (s.phase === 'set' || !s.log.length)) return false;
    if (this.confirm || this.ending) { // a question was up: that is the last thing
      Object.assign(this, { confirm: null, ending: 0 });
    }
    if (s.stillFrom !== null && s.asked) return this.play(s.carryOn(t)), true; // paused: that was the last thing
    let evs = s.back(t);
    for (let k = 0; type === 'undo' && k < 6 && !s.dropped && s.phase !== 'set' && !evs.some((e) => e.type === 'lift-back') && s.log.length; k += 1) evs = s.back(t);
    if (!evs.length) return type === 'back' && (this.leave() || (this.reply('Nothing to undo yet.', { passing: true }), true));
    Object.assign(this, { fewer: false, denied: false, inAll: false, hurried: false, wantReps: false, wantUnit: null });
    this.stepped = null; // taken back: the same again is a new one
    this.play(evs);
    this.log.add('back', { to: evs[0].type, sets: s.log.length });
    this.log.sets(s.log);
    return true;
  },

  does(cmd, text) {
    const t = this.now();
    const s = this.session;
    if (this.hurried && !s.quick) this.settled(); // they answered on the screen
    const which = t - this.whichAt < WHICH_MS; // "say the pounds you want" has just been asked
    if (which && this.whichOf && ['number', 'unclear'].includes(cmd.type) && cmd.n >= 5) { // two lifts take turns, and a number alone names neither
      this.reply(`${cmd.n} for which? ${W.sayWhich(this.whichOf, cmd.n)}`, { which: true });
      return true;
    }
    if (this.mends(cmd, t)) cmd = { type: 'log', rir: cmd.rir ?? cmd.n, fix: true };
    if (cmd.fix && this.hurried) this.fewer = true; // "did you get them all?" "no, four"
    else if (this.takesBack(cmd)) cmd = this.putRight(cmd);
    if (['number', 'unclear'].includes(cmd.type) && cmd.n >= 5 && t - this.whichAt < WHICH_MS && this.whichWhat !== 'reps') cmd = { type: 'weight', weight: cmd.n }; // "say the pounds you want"
    if (t - this.whichAt < WHICH_MS && this.whichWhat === 'reps' && ['log', 'number'].includes(cmd.type) && cmd.rir == null) cmd = { type: 'aim', reps: cmd.reps ?? cmd.n };
    if (cmd.was && (!this.hadIt(this.atHand().ex, cmd.weight) || this.lastWork()?.reps === cmd.weight)) cmd = { type: 'unclear', n: cmd.weight }; // "ten was fine": reps, unless ten was the weight
    if (cmd.back && !this.hadIt(this.atHand().ex, cmd.weight)) { // "back to ten", and it never had ten: nothing changes, and it says how
      const line = this.unchanged(text);
      if (line) this.reply(line);
      return Boolean(line);
    }
    this.whichAt = ['weight', 'aim'].includes(cmd.type) ? -Infinity : this.whichAt;
    if (cmd.type === 'number' && this.twoWays(cmd.n)) {
      this.inAll = 'soon'; // 'asked' once it has been said (buddy.ts, tick)
      this.reply(W.IN_ALL_LINE, { asks: true });
      return true;
    }
    const numbers = cmd.type === 'number' ? this.meant(cmd.n) : { reps: cmd.reps, rir: cmd.rir, fix: cmd.fix };
    if (this.ending && cmd.type === 'resume' && /\b(keep going|carry on|continue|resume)\b/.test(normal(text))) cmd = { type: 'no' }; // "keep going", as the button beside it says
    if (this.ending && cmd.type === 'more') cmd = { type: 'no' }; // "not yet", "hold on"
    if (this.confirm && this.ending && cmd.type === 'yes' && text && !this.saidEnding(t)) return true; // the same yes written twice, or one meant for the line before
    if (this.confirm && this.ending && cmd.type === 'finish' && text) { // said again: a yes, but not the recogniser's second copy of the same words
      if (t - this.ending < AGAIN_MS || !this.saidEnding(t)) return true;
      cmd = { type: 'yes' };
    }
    const yes = this.confirm ?? this.lateYes() ?? (cmd.type === 'yes' ? this.countStands() : null);
    if (yes && (cmd.type === 'yes' || cmd.type === 'no')) {
      const { ending } = this;
      this.confirm = null;
      this.ending = 0;
      if (cmd.type === 'yes') yes();
      else if (ending) {
        this.reply('Okay.');
        this.goesOn();
      }
      else if (this.wantReps || this.openRow()) {
        this.fewer = this.wantReps = true;
        this.denied = !this.hurried;
        this.quickBy = Math.max(this.quickBy, this.now() + NUMBER_MS);
        this.reply(W.FIND_LINE, { asks: true });
      }
      else this.reply('Okay.');
      return true;
    }
    if (cmd.type === 'yes' && s.phase === 'set' && this.nudged && this.through === s.i) cmd = { type: 'done' }; // "Through?" "yes"
    if (cmd.type === 'yes' && !this.room && (s.phase === 'ready' || (s.phase === 'rest' && (this.rest?.gate || s.restEnd - t < SOON_MS))) && /\bgo ahead\b/.test(normal(text))) cmd = { type: 'ready' }; // nothing was asked
    if (cmd.type === 'nextset') cmd = { type: s.phase === 'set' ? 'done' : 'ready' };
    const unit = this.wantUnit; // "pounds or reps?" was asked about this number
    this.wantUnit = null;
    if (unit != null && cmd.type === 'pounds') cmd = { type: 'weight', weight: unit };
    if (unit != null && cmd.type === 'reps') {
      if (s.pending != null) return this.numbers({ reps: unit }, text);
      return this.does({ type: 'aim', reps: unit }, text); // "let's do 10": it was about the sets to come
    }
    if (cmd.type === 'number' && !numbers && cmd.n > 4 && s.phase !== 'set') cmd = { type: 'unclear', n: cmd.n };
    switch (cmd.type) {
      case 'done':
        if (s.phase === 'ready') return false;
        if (s.phase === 'set' && !this.setCanEnd(t)) return this.reply('This set just started.'), true;
        if (cmd.reps == null && this.hardlyBegun(t)) {
          this.doubt = s.i;
          this.doubtAt = t;
          // not its own "done" in the line: theirs would be taken for the echo
          return this.reply('Over so soon? Tell me again.'), true;
        }
        if (s.phase !== 'set') return cmd.reps == null && cmd.rir == null ? (this.teach('fixed'), true) : this.numbers(numbers, text);
        this.play(s.done(t, { counted: cmd.reps != null }));
        if (cmd.reps != null || cmd.rir != null) {
          s.fix(s.log.length - 1, numbers);
          this.lastSaid = cmd.reps != null ? 'reps' : 'rir';
          const limit = this.limits.follow(s.log.at(-1));
          if (limit || cmd.reps == null || !this.settles(s.log.at(-1))) this.limitSays(limit);
          if (cmd.reps != null && this.ranOut(s.log.at(-1))) this.reply(W.LOWERS_NEXT);
        }
        this.log.sets(s.log);
        return true;
      case 'number':
      case 'log':
        // "I could only do 8" ends the set with 8. A bare count, or one too soon to be a whole set, is counting out loud.
        if (s.phase === 'set' && (cmd.reps > 2 || (EXERCISES[s.step.ex].climbs && /\bgot\b/.test(normal(text))) || /\b(only|just) (did|got)\b/.test(normal(text))) && this.setCanEnd(t) && (!s.step.side || this.setIsDue(t)) && /\b(i|only|just|got|did|thats|that)\b/.test(normal(text))) return this.command({ ...cmd, type: 'done' }, text);
        if (s.phase === 'set') return cmd.type === 'number' && (this.count('at', cmd.n), true); // the rep they are on, for the count
        if (s.phase === 'rest' && s.log.at(-1)?.kind === 'warmup' && (cmd.type === 'log' || cmd.n <= MOST_REPS)) return this.warmUpReps(cmd.reps ?? (cmd.n > 4 ? cmd.n : null)); // never the set before it, and never a weight
        return numbers ? this.numbers(numbers, text) : false;
      case 'short':
        return this.shortSet(cmd.n, text);
      case 'ready':
        if (s.phase === 'set') return this.count('go'), true; // in place: now
        if (/\bready\b/.test(normal(text ?? '')) || (this.rest?.waiting && /\bgo\b/.test(normal(text ?? '')))) s.nextLead = READY_SEC; // the word itself, or "go" where it has asked for it ("good to go" and "start" keep the time to get in): said, so they are where they lift: one short count, the first time they say it
        if (s.phase === 'ready') this.onStart();
        else if (s.phase === 'rest') this.play(s.skipRest(this.now(), Boolean(this.rest?.gate)));
        return true;
      case 'skip':
        if (s.phase === 'ready') return false;
        if (!this.rest?.gate) this.teach('skip');
        this.play(s.skipRest(this.now(), Boolean(this.rest?.gate)));
        return true;
      case 'more':
        if (waitsFor(text ?? '') && this.waits && this.stand()) return true; // "wait" is no amount of time
        if (s.phase === 'rest') this.more(moreSec(text));
        else this.reply({ held: `${MORE_SEC} more seconds.`, slower: 'Slower.' }[s.phase === 'set' && s.stillFrom === null && this.count('more')] ?? 'Okay.', { passing: true }); // before the first rep and between two arms it has more time; while it counts, it counts slower
        return true;
      case 'skiplift':
        this.skipLift(s.phase === 'rest' ? s.next.ex : s.step.ex, true);
        return true;
      case 'swap':
        return this.swapLift();
      case 'lowers':
        return this.lowers();
      case 'gear':
        return this.gearSaid(cmd, text);
      case 'repeat':
        if (this.repeat()) return true;
      // falls through
      case 'again': // also when nothing is up to repeat: the set is what they want to hear
        if (s.phase === 'checkin' || this.mode === 'wrap') return false;
        if (this.rest) this.rest.due = false;
        this.reply(W.againLine(s.phase === 'rest' ? s.next : s.step, this.kit, this.guide(s.phase === 'rest' ? s.next : s.step, false), this.bench()));
        return true;
      case 'recount':
        return this.count('again');
      case 'countoff':
        return this.count('off');
      case 'slower':
      case 'faster':
        return this.count('pace', cmd.type === 'slower' ? 1.2 : 1 / 1.2);
      case 'view': // the picture is the answer
        return this.teach(`view:${cmd.view}`);
      case 'show':
      case 'step1':
      case 'step2':
      case 'step3':
      case 'avoid':
      case 'that':
        return this.teach(cmd.type);
      case 'fixset':
      case 'options':
      case 'words':
        return this.teach(cmd.type);
      case 'more-on-it': {
        const more = teachingFor((s.phase === 'rest' ? s.next : s.step).ex)?.more;
        if (!more) return false;
        this.teach('that'); // and it is shown once more, while they rest
        this.reply(more);
        return true;
      }
      case 'known':
      case 'gotit': // not proof of anything: the teaching goes away for today
        if (!this.teach(cmd.type)) return false;
        this.reply('Okay. Say show me for it.');
        return true;
      case 'shortrests':
      case 'droplast': {
        const last = s.steps.at(-1);
        if (!this.pace(cmd.type === 'droplast' ? 'last' : 'rests')) return false;
        this.reply(cmd.type === 'droplast' ? `Dropping the ${W.liftName(last).toLowerCase()}.` : 'A minute between sets from here.');
        return true;
      }
      case 'resume':
        if (s.phase === 'rest' && this.rest?.still) { // "wait" is over: the rest goes on from where it stood
          this.runs();
          this.reply('Carrying on.', { passing: true });
          return true;
        }
        return this.pace('keep');
      case 'lighter':
      case 'heavier': {
        if (s.phase !== 'set' && (s.phase === 'ready' || !this.sameAhead() || s.next?.ex !== this.lastWork()?.ex) && /\b(lighter|less|lower|reduce|decrease|down|off|drop|heavier|more|up|raise|increase|bump|too)\b/.test(normal(text)) && (s.phase === 'ready' || !/\btoo\b/.test(normal(text)))) return this.stepTo(cmd.type === 'heavier' ? 1 : -1); // "too heavy" is about the lift just done, and next time goes by its reps
        if (s.phase === 'ready') return false;
        const first = this.warming(); // it is about the lift ahead
        if (first && cmd.type === 'heavier') {
          const step = s.steps.slice(s.i + 1).find((x) => x.ex === first.ex && x.kind === 'work');
          const up = step && nextWeight(EXERCISES[step.ex], this.kit, step.weight);
          if (up) return this.reply(this.weightTo(up)), true;
        }
        const line = this.changeWeight(cmd.type, '', { theirs: true });
        if (line) this.reply(line, { passing: line.includes('for the next set') }); // the new weight and what the hands do are on the screen already
        return Boolean(line);
      }
      case 'easy': {
        const k = s.log.findLastIndex((r) => r.kind === 'work');
        if (this.warming()) return this.reply('Good. That was the warm-up.'), true;
        if (s.phase === 'set' || s.phase === 'ready' || k < 0) return false;
        s.fix(k, { rir: 4 });
        const limit = this.limits.follow(s.log[k]);
        this.wantReps = false;
        if (limit) this.limitSays(limit);
        else this.reply(this.changeWeight('heavier', '', { theirs: true }) ?? W.ackLine({ rir: 4 }));
        return true;
      }
      case 'closer':
      case 'further': {
        const to = this.check?.onEffort(cmd.type === 'closer' ? 1 : -1);
        if (to) this.reply(W.effortSay(to));
        return Boolean(to);
      }
      case 'down': {
        const line = this.nextDown();
        if (line) this.reply(line);
        return Boolean(line);
      }
      case 'weight':
        return this.newWeight(cmd, text, unit);
      case 'timeleft': {
        const left = Math.ceil(s.view(t).toGoSec);
        if (s.phase !== 'rest' || !(left > 0)) return false;
        this.reply(this.rest?.gate && left <= 10 ? `It waits for you. ${W.READY}` : `${left} seconds left.`, { passing: true });
        return true;
      }
      case 'aim': {
        const line = this.aimAt(cmd.reps);
        if (line) this.reply(line);
        return Boolean(line);
      }
      case 'poundsby': { // the plus and the minus on the screen, said (by-steps.ts)
        if (s.phase === 'checkin' || s.phase === 'set') return false; // in a set "another ten pounds" is a mutter
        this.lastSaid = 'weight';
        return this.stepTo(Math.sign(cmd.by), Math.abs(cmd.by));
      }
      case 'repsby': {
        const late = s.phase === 'set' && t - s.setAt < SAID_IN_REST_MS; // the rest ran out as they said it: it still puts the last set right
        const row = (s.phase === 'set' && !late) || s.phase === 'ready' ? null : this.lastWork();
        if (late && row && row === s.log.at(-1)) return this.lateReps(row, cmd.by);
        return Boolean(row && row === s.log.at(-1)) && this.numbers({ reps: Math.max(1, row.reps + cmd.by) }, text);
      }
      case 'used': {
        this.lastSaid = 'used';
        if (cmd.fix && this.limits.open) this.limits.take('no');
        const line = this.usedWeight(cmd.weight);
        if (line) this.reply(line);
        return Boolean(line);
      }
      case 'same': {
        const step = s.phase === 'rest' ? s.next : s.phase === 'ready' ? s.step : null;
        if (!step || ['body', 'band'].includes(step.load)) return false;
        const work = s.steps.slice(s.i).find((x) => x.ex === step.ex && x.kind === 'work') ?? step;
        this.reply(`${W.liftName(work)}, ${W.loadSay(work, this.kit)}.`);
        return true;
      }
      case 'unclear':
        if (s.phase === 'set' || s.phase === 'checkin' || this.mode === 'wrap') return false;
        if (this.wantReps && cmd.each) return this.numbers({ reps: cmd.n }, text);
        if (s.phase === 'ready' || (this.rest?.gate && (cmd.each || cmd.n > MOST_REPS))) { // a lift is being set up: the number is what goes on it
          this.reply(this.weightTo(cmd.n, '', cmd.each));
          return true;
        }
        this.wantUnit = cmd.n;
        this.reply('Pounds or reps?');
        return true;
      case 'pause':
        if (s.phase === 'ready') this.reply(W.READY);
        else this.play(s.pause(t));
        return true;
      case 'finish':
        this.askEnd();
        this.reply(ENDING_LINE);
        return true;
      case 'quiet':
        this.hush = true;
        if (this.rest) this.rest.askAt = null;
        this.reply('Quiet. Say talk to me to undo it.');
        return true;
      case 'chat':
        this.hush = false;
        this.reply("I'm here.");
        return true;
      default:
        return false; // yes, no with nothing to answer
    }
  },

  /** A warm-up's reps, as many as they say: kept with it. It counts for nothing, so nothing else changes. */
  warmUpReps(reps: number|null) {
    const known = reps !== null && this.session.warmedUp(reps);
    if (known) this.log.sets(this.session.log);
    this.reply(known ? `${reps} on the warm-up.` : "That was a warm-up, so it isn't counted.", { passing: known });
    return true;
  },

  /**
   * The set ended before its last rep: that many fewer than the plan, and none left. A count they gave already says so, and stays.
   * @param n null: how many short they were is still to be told
   */
  shortSet(n: number|null, text: string = '') {
    const s = this.session, t = this.now();
    if (s.phase === 'set') { // "couldn't get the last two" ends it
      if (!this.setCanEnd(t)) return false;
      this.play(s.done(t, { counted: true }));
    }
    if (!['rest', 'checkin'].includes(s.phase) || !s.log.length) return false;
    const last = s.log.length - 1;
    if (s.log[last].kind === 'warmup') return this.warmUpReps(n === null ? null : Math.max(0, s.log[last].reps - n));
    const k = this.owedRow() ?? this.toldNow() ?? (s.log[last].kind === 'work' ? last : -1); // of a pair, the one the question names
    if (k < 0) return false;
    const row = s.log[k];
    if (n === null && !row.toldReps) { // how many it was is asked, and until they say it is two fewer
      s.cutBy(k, 2);
      s.fix(k, { rir: 0 });
      Object.assign(this, { fewer: true, wantReps: true, countFor: row, toldRow: null, tank: this.leftRows().length ? { at: t, rows: this.leftRows(), quiet: true, pair: true } : null });
      this.log.sets(s.log);
      this.reply(W.FIND_LINE, { asks: true });
      return true;
    }
    const reps = n === null ? null : s.cutBy(k, n);
    if (this.hurried) this.settled();
    const by = s.shorts.get(row);
    const did = this.numbers({ reps: row.reps, rir: 0, at: k }, text);
    if (reps !== null) s.shorts.set(row, by); // another "two short" is off the plan as well, never off this
    return did;
  },

  /**
   * "30 pounds" and nothing else: a command, unless it is a piece of what they were telling (Eric, Dec 31: it was, and the next set's weight changed
   * under him). It is a piece where it follows a remark with hardly a breath between, or one that broke off ("the number up there is", "20 pounds").
   * Nothing is asked: a remark changes nothing, and "make it 30" is never one.
   * @param cmd what the line says by itself @returns what it says after all; null: a piece of the remark
   */
  inPassing(cmd: Loose|null, text: string): Loose|null {
    const { text: before, end } = this.talked, since = this.saidFrom - end, t = this.now();
    if (!before || since > PASSING_MS || this.limits.open || this.wantUnit != null || t - this.whichAt < WHICH_MS) return cmd;
    const line = normal(text), open = BROKE_OFF.test(normal(before));
    const part = ABOUT_LOAD.includes(cmd?.type) && ((PART_OF.test(line) && line.includes(' ')) || (open && normal(before).split(' ').length > 3));
    if (cmd ? !part && !(cmd.type === 'weight' && (cmd.bare || (cmd.plain && /^\d/.test(line)))) : !ENDS_IT.test(line) || wantsIn(before)) return cmd;
    const whole = wantsIn(`${before} ${text}`); // "switch the weight to", a breath, "30 pounds"
    if (whole?.type === 'weight') return whole;
    if (!cmd) return null;
    return part || since < JOINED_MS || open || STATED.test(line) ? null : cmd;
  },

  /** A number for "how many more?" said again: it puts the first one right. Of a pair it is that until the coach has asked about the other. */
  mends(cmd, t) {
    if (cmd.fix || cmd.reps != null || !(cmd.type === 'number' ? cmd.n <= 4 : cmd.type === 'log' && cmd.rir != null)) return false;
    if (this.toldNow() === null || this.lastSaid !== 'rir' || this.wantReps || this.session.phase === 'set' || t - this.toldAt > MENDS_MS) return false;
    return !this.leftRows().length || this.saidFrom < this.pairAskedAt;
  },

  /** The last set put right as the next one comes up: said in a few words, so they can get in. */
  lateReps(row, by) {
    const reps = Math.max(1, row.reps + by);
    this.session.fix(this.session.log.indexOf(row), { reps });
    this.log.sets(this.session.log);
    this.reply(`${reps} for the last set.`, { passing: true });
    return true;
  },

  /** Between a warm-up and the lift it is for. @returns the step ahead */
  warming(): Loose|null {
    const { phase, next, log } = this.session;
    return phase === 'rest' && log.at(-1)?.kind === 'warmup' && log.at(-1).ex === next?.ex ? next : null;
  },

  /** Is it a number they put right? In a set only the warm-up's weight, while that one is under way. */
  takesBack(cmd): boolean {
    const { phase, step } = this.session;
    return Boolean(cmd.fix) && cmd.n != null && (phase !== 'set' || (this.lastSaid === 'warm' && step.kind === 'warmup' && cmd.n >= 5));
  },

  /** A weight, asked for in any words: the warm-up's or the sets'. @param unit the number "pounds or reps?" was asked about */
  newWeight(cmd, text: string, unit: number|null): boolean {
    // "20 pounds" right after the buddy said it is most likely the speaker, heard back
    if (cmd.bare && unit == null && this.echo.lately(text)) return true;
    if (this.forWarm(cmd, text)) return this.reply(this.warmAt(cmd.weight, /\b(second|last|other)\b/.test(normal(text)))), true;
    this.lastSaid = 'weight';
    if (cmd.fix && this.limits.open) this.limits.take('no'); // it was asked about the number they take back
    this.reply(this.weightTo(cmd.weight, cmd.lift, cmd.each, fromNowOn(text)));
    return true;
  },

  /** "I mean ten": the same kind of number as the one it takes back. */
  putRight(cmd) {
    if (this.lastSaid === 'weight' || this.lastSaid === 'warm') return { ...cmd, type: 'weight', weight: cmd.n, warm: this.lastSaid === 'warm' };
    if (this.lastSaid === 'used') return { ...cmd, type: 'used', weight: cmd.n };
    if (this.lastSaid === 'rir' && cmd.n <= 4) return { type: 'log', rir: cmd.n, fix: true };
    return this.lastSaid ? { type: 'log', reps: cmd.n } : cmd;
  },

  /**
   * A bare number after a set. It is how many they did only once that was asked ("How many did you get?"): the screen asks how
   * many were left all the while, so a small one is that, and anything over 4 can only be the count. After a whole set "two"
   * is what was left even then: nobody who did a set of 12 did two, and a set cut short was asked about first (fewer).
   */
  meant(n) {
    const s = this.session;
    if (s.phase === 'set') return null;
    const whole = !this.fewer && n <= 4 && n * 2 < (this.lastWork()?.reps ?? 0);
    if (this.inAll === 'asked' && this.wantReps) return { reps: n }; // asked a second time, in all: that is what it is
    if (this.wantReps && this.askedCount && this.cutShort && !this.inAll) return { reps: n }; // over far too soon, and asked how many: one is one. Answered once, the next number is what was left (chaos seed 130098)
    if (this.wantReps && whole && s.pending !== null) return { rir: n };
    if (this.wantReps && (this.askedCount || this.fewer || n > 4)) return { reps: n };
    return (s.pending !== null || this.leftRows().length) && n <= 4 ? { rir: n } : null;
  },

  /**
   * "I wasn't done", a rep or two more, and to "How many did you get?" a small number: one more, one in all, or one left? Only
   * they know, so it is asked once in words that leave one meaning (chaos seed 130089 kept 10 reps with 1 left). The same when the
   * count had got far past that number: "no" and then "two" after nine reps is what was left (chaos seed 310074 kept 2).
   */
  twoWays(n) {
    const s = this.session;
    if (this.inAll || s.phase === 'set' || !this.wantReps || n * 2 >= (this.lastWork()?.reps ?? 0)) return false;
    return (this.askedCount && this.backIn === s.i) || ((this.askedCount || this.fewer) && s.quick && s.got >= n + 4);
  },

  /**
   * Before the first set: what they usually lift, not knowing it, or an off day. Said again, the newer word goes. After one lift the
   * question stays open for another, until they say that's all or go quiet (noMore).
   * @param all by tap: everything they picked is in it @returns handled
   */
  checked(text: string, all: boolean = false): boolean {
    if (!this.check) return false;
    const n = this.checking ? parseHeard(text) : null;
    if (!this.check.asks && parseHeard(text)?.type === 'weight') return false; // on any later day "bench 40" is a weight for today (weightTo), with its limits
    const number = this.checking ? usualNumber(text) : null;
    const said = usualIn(text) ?? (number ? { [this.usualOf ?? 'db-bench']: number } : null); // a bare number: the lift they just named, or the one everybody knows
    if (said) {
      const told = Object.fromEntries(Object.entries(said).map(([ex, w]) => [ex, atOrBelow(EXERCISES[ex], this.kit, w)]));
      this.usual = { ...this.usual, ...told };
      this.usualAt = this.now();
      this.check.onUsual(this.usual, told);
      if (this.checking && !all) this.reply(`${W.toldLine(told)} ${W.MORE_LINE}`);
      else this.usualDone(W.toldLine(told));
      return true;
    }
    if (isOffDay(text)) {
      this.checking = false;
      this.check.onEasy();
      this.reply(W.EASY_LINE);
      this.noKey();
      return true;
    }
    if (!this.checking) return false;
    const lift = liftOnly(text);
    if (lift) { // half an answer: ask for the other half, or they talk to a wall (Eric, Dec 26: three times)
      this.usualOf = lift;
      return this.reply('How many pounds?', { asks: true }), true;
    }
    if (askedBack(text)) return this.reply(W.CHECK_LINE, { asks: true }), true;
    const light = startsLight(text);
    const over = light || ['ready', 'skip', 'no', 'same'].includes(n?.type);
    if ((this.usual || this.check.picking?.()) && (over || thatsAll(text))) return this.usualDone(), true;
    if (!over) return false;
    if (light) this.check.onUsual({});
    const { steps, step } = this.session;
    this.usualDone(W.unsureLine(steps.find((x) => x.kind === 'work' && x.guess && ['each', 'one'].includes(x.load)) ?? null, step, this.kit));
    return true;
  },

  /** The weights are in, or start light: on to the first lift. @param line said before it */
  usualDone(line: string = '') {
    if (this.checking && this.check.picking?.()) this.check.onUsual(this.usual ?? {}); // picked by tap, not said
    this.checking = false;
    const { step } = this.session;
    this.loads[step.ex] = step.weight;
    this.reply(`${line} ${W.introLine(step, this.kit, '', this.guide(step, true), this.bench())}`.trim());
    this.noKey();
  },

  /** One lift is told and then nothing for a while: that was all. Hands full, nobody has to say so. */
  noMore(t) {
    if (!this.idle(t) || this.check.picking?.()) this.usualAt = t;
    else if (t - this.usualAt >= MORE_MS) this.usualDone();
  },

  /** Has "End the workout here?" been heard long enough to be answered? */
  saidEnding(t) {
    const line = this.echo.lines.findLast((l) => l.words.join(' ') === normal(ENDING_LINE) && l.at >= this.ending);
    return line ? t - line.at > ENDING_HEARD_MS : t - this.ending > UNSAID_ENDING_MS;
  },

  /** It stood still, and here they are: "carry on", or "ready" for a set. Everything else means what it always does. */
  backAgain(text, said = null) {
    const s = this.session;
    const own = said ?? parseHeard(text)?.type, type = ['resume', 'ready'].includes(own) ? own : wholeLine(text, 'paused')?.type === 'resume' || (!this.room && own === 'recount' && /\bstart\b/.test(normal(text))) ? 'resume' : own; // "I'm back", "let's keep going"; "start again"
    if (/^(ok |okay )?(finish|end)$/.test(normal(text)) && !(this.room && this.busy(this.now()))) {
      this.play(s.finish(this.now())); // the very word on the screen, and nobody else to have said it
      return true;
    }
    if (type === 'finish') return this.command({ type }, text); // "let's call it a day" may be said to anyone: it asks first
    const { asked } = s;
    if (type !== 'resume' && !(type === 'ready' && (asked || s.phase === 'set'))) return false;
    this.play(s.carryOn(this.now()));
    if (!asked && s.phase === 'rest') this.reply(`${W.againLine(s.next, this.kit, this.guide(s.next, false))} ${W.READY}`);
    return true;
  },

  /** Before it ends for good: by voice the question is said and shown, by tap it is only shown, and a yes or no counts either way. */
  askEnd() {
    this.confirm = () => {
      this.play(this.session.finish(this.now()));
    };
    this.ending = this.now();
    this.queue = this.queue.filter((q) => q.kind !== 'ask' && !(q.kind === 'cue' && this.session.phase === 'set')); // one question at a time: a yes could mean either. A set's own lines would talk over it, and come too late after it
  },

  /** A guessed weight, found by the count of its first set: the next sets are at the right one, the same day. @returns it said so */
  settles(row): boolean {
    const to = found(this.session, row, this.kit);
    if (to == null) return false;
    takeLoad(this.session, row, to);
    this.reply(W.foundLine({ reps: row.reps, load: { load: row.load, weight: to } }, this.kit));
    return true;
  },

  /** Numbers for the last working set. With a key they start the conversation; without, a short yes. */
  numbers({ reps = null, rir = null, fix = false, at = null }, text) {
    const asked = reps == null ? (fix ? this.toldNow() : null) ?? this.owedRow() ?? null : null; // of a pair: how hard it was is about the one the question names, and put right it is the one just told
    const about = reps != null && this.countFor ? this.session.log.indexOf(this.countFor) : -1; // "how many did you get?" was about that one
    this.countFor = null;
    const i = at ?? asked ?? (about >= 0 ? about : this.session.log.findLastIndex((r) => r.kind === 'work'));
    if (i < 0) return false;
    if (reps == null && rir == null) return false;
    const owed = this.inAll === 'soon' && reps == null; // "one", "two left", and we haven't asked yet: that still comes
    if (reps == null && this.hurried && !this.fewer) this.askAll(); // "did you get them all?" "three left" is no answer to that: once more
    this.session.fix(i, { reps, rir });
    if (rir != null) this.toldNow(i);
    const other = rir != null ? this.leftRows() : [];
    if (other.length) this.tank = { at: this.now(), rows: other, quiet: true, pair: true }; // of a pair: now the other one
    this.lastSaid = reps != null ? 'reps' : 'rir';
    const limit = this.limits.follow(this.session.log[i]);
    this.wantReps = (this.hurried && this.session.quick) || (reps == null && this.wantReps && !this.hurried); // how hard it was is another question than how many
    this.log.sets(this.session.log);
    const row = this.session.log[i];
    const notes = [`logged ${[reps != null && `${reps} reps`, rir != null && `${rir}${rir === 4 ? ' or more' : ''} left`].filter(Boolean).join(', ')} for ${row.name}`];
    if (limit) return this.limitSays(limit);
    if (owed) return this.reply(W.IN_ALL_LINE, { asks: true }), true;
    if (reps != null && this.settles(row)) return true;
    if (reps != null && this.ranOut(row)) return this.reply(`${W.ackLine({ reps, rir })} ${W.LOWERS_NEXT}`), true;
    if (missedLow(this.session, row)) {
      const line = this.changeWeight('lighter');
      if (line) return this.reply(`Under the range. ${line}`, { passing: true }), true;
    }
    if (this.hush) return true;
    const more = rir == null && / (and|with|but) /.test(normal(text)); // "got eight and that was heavy" is worth an answer
    if (reps != null && !(more && this.getKey())) { // a count needs no thinking over: said back at once, with what it does to the next set
      const next = this.session.next;
      this.reply(W.countLine({ reps, rir, next: next?.ex === row.ex && next.kind === 'work' && row.rir != null ? next : null, beat: this.overLast(row) }, this.kit));
      return true;
    }
    if (this.getKey() && this.rest?.long && !other.length) {
      this.turn = { kind: 'talk', texts: [text], notes };
      return true;
    }
    this.reply(`${other.length || asked != null && this.session.step.pair === 'B' ? `${W.liftName(row)}, ` : ''}${W.ackLine({ reps, rir })}${other.length ? ` ${W.otherLine(this.session.log[other.at(-1)])}` : ''}`, { other: other.length > 0 });
    return true;
  },

  /** They could have done this many more: the sets to come go up a step, and next time a step again. Their own answer is the proof the rule for a normal day waits for. @param more over 4 @param remark told by the way: the count is said with it, as it stays */
  hadMore(more: number, remark: boolean = false) {
    const k = this.owedRow() ?? this.session.log.findLastIndex((r) => r.kind === 'work'); // of a pair, the one the question names
    this.session.fix(k, { rir: 4 });
    this.toldNow(k);
    const row = this.session.log[k];
    row.more = more;
    if (remark) this.wantReps = false; // it had asked how many they got: the count is what they went on from
    const kept = remark ? `${row.reps} reps, and ${more} more in you. ` : '';
    this.tank = this.leftRows().length ? { at: this.now(), rows: this.leftRows(), quiet: true, pair: true } : null;
    this.log.sets(this.session.log);
    const comes = this.session.steps.slice(this.session.i + 1).some((x) => x.ex === row.ex && x.kind === 'work');
    this.reply(kept + ((comes && this.changeWeight('heavier', '', { theirs: true, sure: true, row })) || `${remark ? '' : `${more} more. `}Heavier next time.`));
  },

  /** Say a limit's question, if there is one. @returns there was */
  limitSays(line): boolean {
    if (line) this.reply(line);
    return Boolean(line);
  },

  lastWork() {
    return this.session.log.findLast((r) => r.kind === 'work') ?? null;
  },

  /**
   * A step up or down for the last lift, if the program allows it (buddy-plan.ts).
   * @param said Claude's words, kept when the change went through
   * @returns what to say; null: nothing to change
   */
  changeWeight(dir: 'lighter'|'heavier', said: string = '', { aim: withAim = true, theirs = false, sure = false, gear: withGear = true, row = this.lastWork() }: { aim?: boolean; theirs?: boolean; sure?: boolean; gear?: boolean; row?: any } = {}): string|null {
    if (!row) return null;
    const load = (w) => W.loadSay({ load: row.load, weight: w }, this.kit);
    const may: ReturnType<typeof mayGoUp> = dir === 'lighter' ? { to: lighterTo(this.session, row, this.kit), why: 'this is as light as it goes, or that was its last set' } : mayGoUp(this.session, row, this.kit, this.raised, theirs);
    const { why, code, could, by } = may;
    const day = sure && may.to == null && code === 'plan' && !this.session.raised.has(row.ex); // sure: how many they had left says so, whatever day it is
    const to = day ? could : may.to;
    this.log.add('weight', { lift: row.name, dir, from: row.weight, to, why: to == null ? why : null });
    const go = (lb) => {
      if (dir === 'heavier') this.raised.add(row.ex);
      this.session.setWeight(row.ex, lb);
      const aim = withAim ? repsAt(row, lb) : null;
      if (aim) this.session.setLoad(row.ex, lb, aim);
      this.loads[row.ex] = lb;
      return aim;
    };
    const up = dir === 'heavier' ? to ?? could : null;
    const limit = up != null && !day && this.limits.ask({ ex: row.ex, to: up, row, no: to == null ? { code, by } : null, apply: (lb) => void go(lb) });
    if (limit) return limit;
    if (to == null) return dir === 'lighter' ? said || null : `Staying at ${load(row.weight)}: ${why}.`;
    const aim = go(to);
    if (said) return said;
    const about = aim ? `, about ${aim} reps` : '';
    const next = this.session.phase === 'rest' ? this.session.next : null;
    const gear = withGear && next?.ex === row.ex ? W.gearSay(row, next, this.kit) : '';
    return (gear ? `${dir === 'lighter' ? 'Lighter' : 'Heavier'} for the next set${about}. ${gear}` : `${dir === 'lighter' ? 'Down' : 'Up'} to ${load(to)} for the next set${about}.`) + this.justToday(row.ex);
  },

  /** After a weight of their own was taken lighter: that it comes back, or that this one is theirs now; each once a lift, and only where it is so (progression.ts onlyToday). */
  justToday(ex: string): string {
    const s = this.session, step = s.steps.findLast((x) => x.ex === ex && x.kind === 'work'), own = step?.usual ?? step?.back;
    if (!own || step.weight >= own || step.asIs || s.sore) return '';
    if (s.log.some((r) => r.ex === ex && r.kind === 'work' && (r.cut || r.reps < step.low))) return '';
    const stays = step.stays || Boolean(step.back);
    if (!stays && (!this.forToday() || step.doubt)) return ''; // why it went down isn't sure, so nothing is promised
    const say = stays ? W.STAYS_LINE : W.usualSay(step);
    this.promised = stays ? null : ex;
    if (this.lightSaid.has(ex + say)) return '';
    this.lightSaid.add(ex + say);
    return say;
  },

  /** "No, stay there", with no number in it, after "35 again next time". */
  staysThere(text: string): boolean {
    const ex = this.promised;
    if (!ex || !stayThere(text)) return false;
    this.session.stays(ex);
    this.reply(this.justToday(ex).trim() || 'Okay.');
    return true;
  },


  /** "What's the next weight down?": told, not taken. */
  nextDown(): string|null {
    const row = this.lastWork();
    const to = row && lighterTo(this.session, row, this.kit);
    if (to == null) return row ? "That's as light as it goes, or that was its last set." : null;
    const aim = repsAt(row, to);
    return `Next one down is ${W.loadSay({ load: row.load, weight: to }, this.kit)}${aim ? `, about ${aim} reps` : ''}. Say lighter to take it.`;
  },

  /**
   * "Make it 20": the lift just done, or the next one while it is being set up. While a weight is still a starting
   * guess it is theirs to set, on every set of that first time; down is always theirs. A big step up, or one the program
   * would wait with, is asked about first (limits-live.ts). Says the change back.
   * @param want pounds @param lift the lift they named, in a word: "curl" @param pair said as "in each hand" */
  weightTo(want: number, lift: string = '', pair: boolean = false, stays: boolean = false): string {
    const s = this.session;
    const { now, ahead, ex: mine } = this.atHand();
    const has = (x) => Boolean(x) && EXERCISES[x.ex].name.toLowerCase().includes(lift) && ahead.some((y) => y.ex === x.ex);
    const named = lift ? [s.next, this.lastWork(), ...ahead].find(has)?.ex : null; // "the press" is the one at hand
    if (lift && !named) return `There's no ${lift} left today.`;
    const body = pair && now && !named && EXERCISES[s.step.ex].load === 'body' ? ahead.find((x) => x.load === 'each')?.ex : null; // "forty in each hand" over a squat with empty hands: the first lift that takes a pair
    const ex = named ?? body ?? mine;
    const step = ahead.find((x) => x.ex === ex);
    if (EXERCISES[ex].load === 'body') return 'No weight on this one. Tell me when the next lift comes up.';
    if (!step) return "There's nothing left to change on that one.";
    const most = maxFor(EXERCISES[ex], this.kit);
    if (want > most && EXERCISES[ex].fixedOnly) return `This one stops at ${most} pounds: a longer dumbbell hits the pad and your head. Go for more reps instead.`;
    if (want > most) return `${W.loadSay({ load: step.load, weight: most }, this.kit)} is the most your gear sets. Staying at ${W.loadSay(step, this.kit)}.`;
    const load = (w) => W.loadSay({ load: step.load, weight: w }, this.kit);
    const to = atOrBelow(EXERCISES[ex], this.kit, want);
    if (to > mostOf(step)) return `Staying at ${load(step.weight)}: this one stays light today.`;
    const did = s.log.findLast((r) => r.ex === ex && r.kind === 'work') ?? null;
    const set = (lb) => {
      s.stays(ex, stays);
      if (cameFrom(step) !== 'guess') (this.stood[ex] ??= new Set()).add(step.weight); // a guess of ours was never theirs
      if (this.limits.open?.ex === ex) this.limits.drop(); // another weight than it asked about: that question is over
      putOn(s, ex, lb, this.kit);
      const just = s.log.at(-1); // a set of it just done, and how hard it was: the reps move with the weight, as they do on the buttons
      const fits = !now && just?.ex === ex && just.kind === 'work' && just.rir != null && lb !== step.weight;
      if (fits && lb < just.weight) takeLoad(s, just, lb);
      else if (fits) s.setLoad(ex, lb, Math.max(step.plan?.low ?? step.low, repsAt(just, lb) ?? 0)); // "4 or more" says little about a big jump: the low end of the range, and the set tells
      const next = now ? s.step : s.next;
      this.loads[ex] = next.ex === ex ? next.weight : lb;
      this.log.add('weight', { lift: step.name, asked: want, from: step.weight, to: lb });
      const warm = next.ex === ex && next.kind === 'warmup' ? ` Warm up with ${load(next.weight)}.` : '';
      return `${W.liftName(step)}, ${load(lb)}${lb === want || lb !== to ? '' : `. That's the nearest your gear sets`}.${fits && s.next.ex === ex ? ` Aim for ${s.next.reps}.` : ''}${warm}${this.justToday(ex)}`;
    };
    if (to > step.weight && !this.goesBackTo(ex, to)) {
      const no = step.guess ? null : mayGoUp(s, this.lastWork()?.ex === ex ? this.lastWork() : null, this.kit, this.raised);
      const limit = this.limits.ask({ ex, to, row: did, no: no && no.to !== to ? { code: no.code ?? 'plan', by: no.by } : null, apply: set });
      if (limit) return limit;
    }
    return set(to);
  },

  /** Is this weight the warm-up's? It says so, it puts right the one they just gave it, or it is what they start with. */
  forWarm(cmd: {weight: number, lift?: string, warm?: boolean, fix?: boolean, bare?: boolean}, text: string): boolean {
    return Boolean(cmd.warm || (cmd.fix && cmd.bare && this.lastSaid === 'warm')) || ofWarm(normal(text)) || this.startsLighter(cmd, text);
  },

  /** "Start with 12", and a warm-up comes first: lighter than the sets it is that one's weight, and the sets stay (Jan 1: it took them down). */
  startsLighter(cmd: {weight: number, lift?: string}, text: string): boolean {
    const s = this.session, next = s.phase === 'ready' ? s.step : s.phase === 'rest' ? s.next : null, ahead = warmAhead(s);
    return startsIn(normal(text)) && next?.kind === 'warmup' && Boolean(ahead) && cmd.weight < ahead.sets.weight && !s.sore && !fromNowOn(text) && !/\bnext (time|week)\b/.test(normal(text)) && (!cmd.lift || EXERCISES[next.ex].name.toLowerCase().includes(cmd.lift));
  },

  /** "Warm up with", a breath, "12 pounds": one order in two lines, and no story. "Start with" the same. @returns null: it isn't */
  warmInTwo(text: string): {type: string, weight: number, warm: true}|null {
    const { text: before, end } = this.talked;
    if (!before || this.session.phase === 'set' || this.saidFrom - end > PASSING_MS || !/\b(warm ?up|start|starting)\b/.test(normal(before))) return null;
    const both = `${before} ${text}`, cmd = parseHeard(both);
    if (!cmd || !('weight' in cmd) || !('warm' in cmd || this.startsLighter(cmd as {weight: number}, both))) return null;
    this.turn = null;
    return { type: 'weight', weight: Number(cmd.weight), warm: true };
  },

  /** "Warm up with 12": that, and the sets stay as they were. @returns what to say */
  warmAt(want: number, last: boolean = false): string {
    const s = this.session, ahead = warmAhead(s, last), sets = ahead?.sets ?? this.atHand().step;
    this.lastSaid = 'warm';
    if (!sets || ['body', 'band'].includes(sets.load)) return 'No weight to warm up with on this one.';
    const load = (weight: number) => W.loadSay({ load: sets.load, weight }, this.kit);
    if (!ahead) return `The warm-up is done. Your sets stay at ${load(sets.weight)}.`;
    const stands = s.steps[ahead.at].weight;
    if (s.sore && want > stands) return `Something hurt, so the warm-up stays at ${load(stands)}.`;
    const lb = putWarm(s, want, this.kit, last), on = sets.ex === this.atHand().ex ? 'Warm up' : `${W.liftName(sets)}: warm up`;
    if (lb === null) return `That's more than your sets, ${load(sets.weight)}. The warm-up stays at ${load(stands)}.`;
    const next = s.phase === 'rest' ? s.next : s.step;
    this.loads[next.ex] = next.weight;
    this.log.add('weight', { lift: sets.name, warm: true, asked: want, to: lb });
    return `${on} with ${load(lb)}.${lb === want ? '' : ` Your gear has no ${want}.`} Your sets stay at ${sets.weight}.`;
  },

  /** Has this lift stood at this weight, by the plan, by their word or by a set? A warm-up's doesn't count. */
  hadIt(ex, lb) {
    return this.limits.planned[ex] === lb || this.limits.history.best[ex] === lb || Boolean(this.stood[ex]?.has(lb)) || [...this.session.log, ...this.session.steps].some((x) => x.ex === ex && x.kind === 'work' && x.weight === lb);
  },

  /** Back up to a weight it stood at before is no jump, and isn't asked about: unless the last set there or above was all they had. */
  goesBackTo(ex, to) {
    const row = this.session.log.findLast((r) => r.ex === ex && r.kind === 'work' && r.weight >= to);
    return Boolean(row || this.stood[ex]?.has(to)) && !(row && (row.rir === 0 || row.cut || row.reps < (this.session.steps.find((x) => x.ex === ex && x.kind === 'work')?.low ?? 0)));
  },

  /** The weight the next words are about, and its lift: the one under way, and in a rest the one that comes, which is the one on the screen (Dec 30: in a pair it was the one just done, and the wrong lift changed). */
  atHand() {
    const s = this.session;
    const now = s.phase === 'ready' || s.phase === 'set';
    const ahead = s.steps.slice(now ? s.i : s.i + 1).filter((x) => x.kind === 'work');
    const ex = now ? s.step.ex : s.next?.ex ?? s.step.ex;
    return { now, ahead, ex, step: ahead.find((x) => x.ex === ex) ?? null };
  },

  /** "Make it 8 reps", "I want to do 12 reps": the sets to come of the lift at hand, whatever they are at. @returns what to say; null: no set to come */
  aimAt(n: number): string|null {
    const { ex, step } = this.atHand();
    if (!step || n < 1 || n > 50) return null;
    const { phase } = this.session, now = phase === 'ready';
    this.session.aimReps(ex, n, { now });
    this.log.add('aim', { lift: step.name, from: step.reps, to: n });
    const left = this.session.steps.slice(this.session.i + (now ? 0 : 1)).some((x) => x.ex === ex && x.kind === 'work');
    return left ? `${W.liftName(step)}, ${n} reps${step.side ? ' each side' : ''}${phase === 'set' ? ' from the next set' : ''}.` : "That's its last set. Say how many you got when you're done.";
  },

  /** How the lift at hand stands, and what to say to change it. */
  whichLine(what: 'weight'|'reps'): string|null {
    const { ex, step } = this.atHand();
    if (!step || (what === 'weight' && ['body', 'band'].includes(EXERCISES[ex].load))) return null;
    this.whichWhat = what;
    const just = this.lastWork(), { ahead, now } = this.atHand();
    const mine = what === 'weight' && !now && just?.ex !== ex ? ahead.find((x) => x.ex === just?.ex && !['body', 'band'].includes(x.load)) : null; // two lifts take turns: "that weight" may be the one just put down
    this.whichOf = mine ? [mine, step] : null;
    return mine ? W.whichTwo(mine, step) : W.whichLine(what, step, this.kit);
  },

  /** Does the lift just done have a set to come? */
  sameAhead() {
    const { ahead } = this.atHand();
    return ahead.some((x) => x.ex === this.lastWork()?.ex);
  },

  /** A step up or down from the weight on the screen, or so many pounds. @returns handled */
  stepTo(way: 1|-1, lb: number|null = null): boolean {
    const { ex, step } = this.atHand();
    if (!step || !['each', 'one', 'ez', 'plates'].includes(EXERCISES[ex].load)) return false;
    const one = (way > 0 ? nextWeight : prevWeight)(EXERCISES[ex], this.kit, step.weight);
    const far = lb === null ? one : atOrBelow(EXERCISES[ex], this.kit, step.weight + way * lb);
    const to = way > 0 ? Math.max(far ?? 0, one ?? 0) : far;
    if (to == null || to === step.weight || (way > 0 && to < step.weight)) return this.reply(`${W.loadSay(step, this.kit)} is as ${way > 0 ? 'heavy' : 'light'} as it goes.`), true;
    this.reply(this.weightTo(to));
    return true;
  },

  /** "I used 25": the set just done was really at that weight, so the sets to come follow it. */
  usedWeight(was: number): string|null {
    const s = this.session;
    const row = this.lastWork();
    if (!row || s.phase === 'set' || s.phase === 'ready' || EXERCISES[row.ex].load === 'body' || was > maxFor(EXERCISES[row.ex], this.kit)) return null;
    const ahead = s.steps.slice(s.i + 1).find((x) => x.ex === row.ex && x.kind === 'work');
    row.weight = atOrBelow(EXERCISES[row.ex], this.kit, was);
    this.log.add('weight', { lift: row.name, used: was, to: row.weight });
    this.log.sets(s.log);
    s.choose(row.ex, null);
    let limit = null;
    if (row.rir != null) limit = this.limits.follow(row);
    else if (ahead) {
      const keep = (lb) => { s.setWeight(row.ex, lb); this.raised.add(row.ex); this.loads[row.ex] = lb; };
      limit = row.weight > ahead.weight ? this.limits.ask({ ex: row.ex, to: row.weight, row, apply: keep }) : null;
      if (!limit) s.setWeight(row.ex, row.weight);
    }
    const next = s.steps.slice(s.i + 1).find((x) => x.ex === row.ex && x.kind === 'work');
    if (next) this.loads[row.ex] = next.weight;
    if (limit) return `${row.weight} for that one. ${limit}`;
    return `${W.loadSay(row, this.kit)} for that one.${next ? ` Next set, ${W.loadSay(next, this.kit)}.` : ''}`;
  },

  /** This set fell short, so the ones after it are slow lowerings (session.ts ranOut). */
  ranOut(row) {
    return !row.lower && this.session.steps.some((s, k) => k > this.session.i && s.ex === row.ex && s.fell === row.set);
  },

  /** "Slow lowers": the rest of a pull-up's sets as lowerings, by voice or by tap. @returns handled */
  lowers(): boolean {
    const s = this.session, step = s.phase === 'rest' ? s.next : s.step;
    if (!step || !EXERCISES[step.ex].climbs) return this.reply('That one is for pull-ups.'), true;
    if (!s.lowerFrom(step.ex, { now: true })) return this.reply(s.phase === 'set' ? 'This is its last set.' : 'That was its last set.'), true;
    this.log.add('lowers', { lift: step.name });
    this.reply(s.phase === 'set' ? W.LOWERS_AFTER : W.LOWERS_NEXT);
    return true;
  },

  /** "Swap": the lift's backup in its place, by voice or by tap (swap.ts). @returns handled */
  swapLift(): boolean {
    const did = this.swap();
    if (!did) return false;
    if (typeof did === 'string') return this.reply(did), true;
    const { from, next } = did;
    this.log.add('swap', { lift: from, to: next.name });
    this.queue = this.queue.filter((q) => q.kind !== 'cue');
    this.loads[next.ex] = next.weight;
    if (this.rest) Object.assign(this.rest, { gate: this.waits, ex: next.ex, headed: null, due: false });
    this.reply(this.session.phase === 'ready' ? W.introLine(next, this.kit, '', this.guide(next, true)) : `${W.restLine({ sec: 60, next, kit: this.kit, move: true, gate: true, changed: true, guide: this.guide(next, true) }).replace(/^Rest 60\. /, '')} ${W.READY}`);
    return true;
  },

  /** A weight in a line nothing else understood: said plainly that nothing changed, and what does it. */
  unchanged(said: string): string|null {
    const s = this.session;
    const [n, ...rest] = numbersIn(said).filter((x) => x >= 5);
    const step = s.phase === 'rest' ? s.next : null;
    if (n == null || rest.length || !step?.weight || EXERCISES[step.ex].load === 'body' || normal(said).split(' ').length > 9 || /\b(reps?|seconds?|minutes?|mins?|years?|times?|sets?)\b/.test(normal(said)) || !/\b(pounds?|lbs?|weights?|each|hands?|add|up|down|to|at|more|plus|another|extra|make|change|go|bump|take|try|use|about|\d+s)\b/.test(normal(said))) return null; // "like five", in the middle of something else
    const by = /\b(add|up|more|plus|another|extra)\b/.test(normal(said)) && n < step.weight; // "bump it up 10"
    const name = EXERCISES[step.ex].name.toLowerCase();
    const word = ['bench', 'close-grip', 'row', 'curl', 'raise', 'press', 'squat', 'lunge', 'deadlift'].find((w) => name.includes(w));
    this.hint = `${by ? step.weight + n : n}${word ? ` on the ${word}` : ' pounds'}`;
    return `Still ${W.loadSay(step, this.kit)}. Say ${this.hint} to change it.`;
  },

  skipLift(ex, tell = false) {
    const step = ex && this.session.steps.find((s) => s.ex === ex);
    if (!step) return;
    const evs = this.session.skipLift(ex, this.now());
    this.log.add('skiplift', { lift: step.name });
    const next = this.session.phase === 'rest' ? this.session.next : null;
    if (next && this.rest) {
      const gate = this.waits && !this.seen.has(next.ex);
      Object.assign(this.rest, { gate, ex: next.ex, headed: null, due: false });
      this.queue = this.queue.filter((q) => q.kind !== 'cue');
      if (tell) this.reply(`Dropping the ${W.liftName(step).toLowerCase()}. ${W.restLine({ sec: 60, next, kit: this.kit, move: true, gate: true, changed: true, bench: this.bench() }).replace(/^Rest 60\. /, '')}`);
    } else if (tell) this.reply(`Dropping the ${W.liftName(step).toLowerCase()} after this.`);
    this.play(evs);
  },
};
