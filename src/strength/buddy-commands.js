/**
 * The gym buddy's commands (buddy.js mixes these in): what a plain short line does at once, with no call to Claude,
 * and the three ways talk can change the workout: numbers for a set, a step up or down, a lift dropped.
 */
import { mayGoUp, lighterTo, missedLow } from './buddy-plan.js';
import { EXERCISES, atOrBelow, maxFor } from './library.js';
import { warmWeight } from './planner.js';
import { repsAt, followSet, takeLoad } from './next-load.js';
import { normal } from '../talk.js';
import { teachingFor } from './teaching/index.js';
import { isOffDay, parseHeard, startsLight, usualIn } from './heard.js';
import * as W from './buddy-words.js';

/** Methods of Buddy; `this` is the buddy. */
export const commands = {
  /** @returns {boolean} false: it isn't a command at this moment, so it is talk */
  command(cmd, text) {
    const t = this.now();
    const s = this.session;
    if (this.hurried && !s.quick) this.settled(); // they answered on the screen
    const numbers = cmd.type === 'number' ? (s.phase === 'set' ? null : this.wantReps ? { reps: cmd.n } : s.pending !== null && cmd.n <= 4 ? { rir: cmd.n } : null) : { reps: cmd.reps, rir: cmd.rir };
    if (this.confirm && (cmd.type === 'yes' || cmd.type === 'no')) {
      const yes = this.confirm;
      this.confirm = null;
      if (cmd.type === 'yes') yes();
      else if (this.wantReps) this.reply('How many did you get?', { asks: true });
      else this.reply('Okay, carrying on.');
      return true;
    }
    const unit = this.wantUnit; // "pounds or reps?" was asked about this number
    this.wantUnit = null;
    if (unit != null && cmd.type === 'pounds') cmd = { type: 'weight', weight: unit };
    if (unit != null && cmd.type === 'reps') {
      if (s.pending != null) return this.numbers({ reps: unit }, text);
      this.reply('Okay, reps. The weight stays.');
      return true;
    }
    if (cmd.type === 'number' && !numbers && cmd.n > 4 && s.phase !== 'set') cmd = { type: 'unclear', n: cmd.n };
    switch (cmd.type) {
      case 'done':
        if (s.phase === 'ready') return false;
        if (s.phase !== 'set') return cmd.reps == null && cmd.rir == null ? true : this.numbers(numbers, text);
        this.play(s.done(t, { counted: cmd.reps != null }));
        if (cmd.reps != null || cmd.rir != null) {
          s.fix(s.log.length - 1, numbers);
          followSet(s, s.log.at(-1), this.kit);
        }
        this.log.sets(s.log);
        return true;
      case 'number':
      case 'log':
        // "I could only do 8" ends the set with 8. A bare count, or one too soon to be a whole set, is counting out loud.
        if (s.phase === 'set' && cmd.reps > 2 && t - this.setAt > 8000 && /\b(i|only|just|got|did|thats|that)\b/.test(normal(text))) return this.command({ ...cmd, type: 'done' }, text);
        if (s.phase === 'set') return cmd.type === 'number' && (this.count('at', cmd.n), true); // the rep they are on, for the count
        return numbers ? this.numbers(numbers, text) : false;
      case 'ready':
        if (s.phase === 'ready') this.onStart();
        else if (s.phase === 'set') this.count('again'); // in place: 3, 2, 1
        else if (this.paused) return false;
        else if (this.setUp()) return true;
        else if (s.phase === 'rest') this.play(s.skipRest(this.now(), Boolean(this.rest?.gate)));
        return true;
      case 'skip':
        if (s.phase === 'ready') return false;
        this.play(s.skipRest(this.now(), Boolean(this.rest?.gate)));
        return true;
      case 'more':
        if (s.phase === 'rest') this.play(s.addRest(30, t));
        else this.reply('Take your time.');
        return true;
      case 'skiplift':
        this.skipLift(s.phase === 'rest' ? s.next.ex : s.step.ex, true);
        return true;
      case 'repeat':
        if (this.repeat()) return true;
      // falls through
      case 'again': // also when nothing is up to repeat: the set is what they want to hear
        if (s.phase === 'checkin' || this.mode === 'wrap') return false;
        this.reply(W.againLine(s.phase === 'rest' ? s.next : s.step, this.kit, this.guide(s.phase === 'rest' ? s.next : s.step, false)));
        return true;
      case 'recount':
        return this.count('again');
      case 'countoff':
        return this.count('off');
      case 'slower':
      case 'faster':
        return this.count('pace', cmd.type === 'slower' ? 1.2 : 1 / 1.2);
      case 'show':
        return this.teach('show');
      case 'fixset':
      case 'options':
        return this.teach(cmd.type);
      case 'more-on-it': {
        const more = teachingFor((s.phase === 'rest' ? s.next : s.step).ex)?.more;
        if (!more) return false;
        this.reply(more);
        return true;
      }
      case 'known':
        if (!this.teach('known')) return false;
        this.reply("Okay. Say show me if you want it back.");
        return true;
      case 'shortrests':
      case 'droplast': {
        const last = s.steps.at(-1);
        if (!this.pace(cmd.type === 'droplast' ? 'last' : 'rests')) return false;
        this.reply(cmd.type === 'droplast' ? `Dropping the ${W.liftName(last).toLowerCase()}.` : 'A minute between sets from here.');
        return true;
      }
      case 'resume':
        return this.pace('keep');
      case 'lighter':
      case 'heavier': {
        if (s.phase === 'ready') return false;
        const line = this.changeWeight(cmd.type, '', { theirs: true });
        if (line) this.reply(line, { passing: line.includes('for the next set') }); // the new weight and what the hands do are on the screen already
        return Boolean(line);
      }
      case 'easy': {
        const k = s.log.findLastIndex((r) => r.kind === 'work');
        if (s.phase === 'set' || s.phase === 'ready' || k < 0) return false;
        s.fix(k, { rir: 4 });
        followSet(s, s.log[k], this.kit);
        this.wantReps = false;
        this.reply(this.changeWeight('heavier', '', { theirs: true }) ?? W.ackLine({ rir: 4 }));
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
      case 'weight': {
        // "20 pounds" right after the buddy said it is most likely the speaker, heard back
        if (cmd.bare && unit == null && this.echo.lately(text)) return true;
        this.reply(this.weightTo(cmd.weight));
        return true;
      }
      case 'used': {
        const line = this.usedWeight(cmd.weight);
        if (line) this.reply(line);
        return Boolean(line);
      }
      case 'unclear':
        if (s.phase === 'set' || s.phase === 'checkin' || this.mode === 'wrap') return false;
        this.wantUnit = cmd.n;
        this.reply('Is that pounds or reps?');
        return true;
      case 'undo':
        if (s.phase === 'set' || !s.log.length) return false;
        this.play(s.undo(t));
        return true;
      case 'finish':
        this.confirm = () => this.play(s.finish(this.now()));
        this.reply('End the workout here?');
        return true;
      case 'quiet':
        this.hush = true;
        if (this.rest) this.rest.askAt = null;
        this.reply('Quiet it is. Say talk to me when you want me back.');
        return true;
      case 'chat':
        this.hush = false;
        this.reply("I'm here.");
        return true;
      default:
        return false; // yes, no with nothing to answer
    }
  },

  /** Before the first set: what they usually lift, not knowing it, or an off day. Said again, the newer word goes. @returns {boolean} handled */
  checked(text) {
    if (!this.check) return false;
    const n = this.checking ? parseHeard(text) : null;
    const said = usualIn(text) ?? (['number', 'weight'].includes(n?.type) ? { 'db-bench': n.weight ?? n.n } : null); // a bare number: the one everybody knows
    const first = () => W.introLine(this.session.step, this.kit, '', this.guide(this.session.step, true));
    if (said) {
      const told = Object.fromEntries(Object.entries(said).map(([ex, w]) => [ex, atOrBelow(EXERCISES[ex], this.kit, w)]));
      this.check.onUsual(told);
      this.checking = false;
      this.loads[this.session.step.ex] = this.session.step.weight;
      this.reply(`${W.toldLine(told)} ${first()}`);
      return true;
    }
    if (isOffDay(text)) {
      this.checking = false;
      this.check.onEasy();
      this.reply(W.EASY_LINE);
      return true;
    }
    const light = startsLight(text);
    if (!this.checking || !(light || ['ready', 'skip', 'no'].includes(n?.type))) return false;
    this.checking = false;
    if (light) this.check.onUsual({});
    this.reply(`Light it is, and we find your weights as we go. ${first()}`);
    return true;
  },

  /** It stood still, and here they are: "carry on", or "ready" for a set. Everything else means what it always does. */
  backAgain(text) {
    const s = this.session;
    const type = parseHeard(text)?.type;
    if (type === 'finish' || /^(finish|end|stop)( here| up| it)?$/.test(normal(text))) {
      this.play(s.finish(this.now())); // it has just been offered
      return true;
    }
    if (type !== 'resume' && !(type === 'ready' && s.phase === 'set')) return false;
    this.play(s.carryOn(this.now()));
    if (s.phase === 'rest') this.reply(`Okay. ${W.againLine(s.next, this.kit, this.guide(s.next, false))} Say ready when you're set.`);
    return true;
  },

  /** Numbers for the last working set. With a key they start the conversation; without, a short yes. */
  numbers({ reps = null, rir = null }, text) {
    const i = this.session.log.findLastIndex((r) => r.kind === 'work');
    if (i < 0) return false;
    if (reps == null && rir == null) return false;
    this.session.fix(i, { reps, rir });
    followSet(this.session, this.session.log[i], this.kit);
    this.wantReps = false;
    this.log.sets(this.session.log);
    const row = this.session.log[i];
    const notes = [`logged ${[reps != null && `${reps} reps`, rir != null && `${rir}${rir === 4 ? ' or more' : ''} left`].filter(Boolean).join(', ')} for ${row.name}`];
    if (missedLow(this.session, row)) {
      const line = this.changeWeight('lighter');
      if (line) return this.reply(`That missed the range. ${line}`, { passing: true }), true;
    }
    if (this.hush) return true;
    const more = rir == null && / (and|with|but) /.test(normal(text)); // "got eight and that was heavy" is worth an answer
    if (reps != null && !(more && this.getKey())) { // a count needs no thinking over: said back at once, with what it does to the next set
      const next = this.session.next;
      this.reply(W.countLine({ reps, rir, next: next?.ex === row.ex && next.kind === 'work' && row.rir != null ? next : null }, this.kit));
      return true;
    }
    if (this.getKey() && this.rest?.long) {
      this.turn = { kind: 'talk', texts: [text], notes };
      return true;
    }
    this.reply(W.ackLine({ reps, rir }));
    return true;
  },

  lastWork() {
    return this.session.log.findLast((r) => r.kind === 'work') ?? null;
  },

  /**
   * A step up or down for the last lift, if the program allows it (buddy-plan.js).
   * @param {'lighter'|'heavier'} dir @param {string} [said] Claude's words, kept when the change went through
   * @returns {string|null} what to say; null: nothing to change
   */
  changeWeight(dir, said = '', { aim: withAim = true, theirs = false, gear: withGear = true } = {}) {
    const row = this.lastWork();
    if (!row) return null;
    const load = (w) => W.loadSay({ load: row.load, weight: w }, this.kit);
    const { to, why } = dir === 'lighter' ? { to: lighterTo(this.session, row, this.kit), why: 'this is as light as it goes, or that was its last set' } : mayGoUp(this.session, row, this.kit, this.raised, theirs);
    this.log.add('weight', { lift: row.name, dir, from: row.weight, to, why: to == null ? why : null });
    if (to == null) return dir === 'lighter' ? said || null : `Staying at ${load(row.weight)}: ${why}.`;
    if (dir === 'heavier') this.raised.add(row.ex);
    this.session.setWeight(row.ex, to);
    const aim = withAim ? repsAt(row, to) : null;
    if (aim) this.session.setLoad(row.ex, to, aim);
    this.loads[row.ex] = to;
    if (said) return said;
    const about = aim ? `, about ${aim} reps` : '';
    const next = this.session.phase === 'rest' ? this.session.next : null;
    const gear = withGear && next?.ex === row.ex ? W.gearSay(row, next, this.kit) : '';
    return gear ? `${dir === 'lighter' ? 'Lighter' : 'Heavier'} for the next set${about}. ${gear}` : `${dir === 'lighter' ? 'Down' : 'Up'} to ${load(to)} for the next set${about}.`;
  },

  /** "What's the next weight down?": told, not taken. @returns {string|null} */
  nextDown() {
    const row = this.lastWork();
    const to = row && lighterTo(this.session, row, this.kit);
    if (to == null) return row ? "That's as light as it goes, or that was its last set." : null;
    const aim = repsAt(row, to);
    return `Next one down is ${W.loadSay({ load: row.load, weight: to }, this.kit)}${aim ? `, about ${aim} reps` : ''}. Say lighter to take it.`;
  },

  /**
   * "Make it 20": the lift just done, or the next one while it is being set up. While a weight is still a starting
   * guess it is theirs to set, on every set of that first time, to any weight the gear sets. After that down is always
   * theirs to take and up goes by the program's rule. Says the change back.
   * @param {number} want pounds @returns {string}
   */
  weightTo(want) {
    const s = this.session;
    const now = s.phase === 'ready' || s.phase === 'set';
    const ahead = s.steps.slice(now ? s.i : s.i + 1).filter((x) => x.kind === 'work');
    const last = this.lastWork()?.ex;
    const ex = now ? s.step.ex : !this.rest?.gate && ahead.some((x) => x.ex === last) ? last : s.next?.ex ?? s.step.ex; // between a warm-up and set 1 it is the lift ahead
    const step = ahead.find((x) => x.ex === ex);
    if (EXERCISES[ex].load === 'body') return 'No weight on this one. Tell me when the next lift comes up.';
    if (!step) return "There's nothing left to change on that one.";
    const most = maxFor(EXERCISES[ex], this.kit);
    if (want > most) return `${W.loadSay({ load: step.load, weight: most }, this.kit)} is the most your gear sets. Staying at ${W.loadSay(step, this.kit)}.`;
    const load = (w) => W.loadSay({ load: step.load, weight: w }, this.kit);
    const to = atOrBelow(EXERCISES[ex], this.kit, want);
    if (to > step.weight && !step.guess) {
      const up = mayGoUp(s, this.lastWork()?.ex === ex ? this.lastWork() : null, this.kit, this.raised);
      if (up.to !== to) return up.to == null && this.lastWork()?.ex === ex ? `Staying at ${load(step.weight)}: ${up.why}.` : `Staying at ${load(step.weight)}. One step at a time.`;
    }
    if (to > step.weight) this.raised.add(ex);
    s.setWeight(ex, to, (set) => warmWeight(ex, this.kit, to, set), { now });
    const did = s.log.at(-1); // a set of it just done, and how hard it was: the reps move with the weight, as they do on the buttons
    const fits = !now && did?.ex === ex && did.kind === 'work' && did.rir != null && to !== step.weight;
    if (fits && to < did.weight) takeLoad(s, did, to);
    else if (fits) s.setLoad(ex, to, Math.max(step.plan?.low ?? step.low, repsAt(did, to) ?? 0)); // "4 or more" says little about a big jump: the low end of the range, and the set tells
    const next = now ? s.step : s.next;
    this.loads[ex] = next.ex === ex ? next.weight : to;
    this.log.add('weight', { lift: step.name, asked: want, from: step.weight, to });
    const warm = next.ex === ex && next.kind === 'warmup' ? ` Warm up with ${load(next.weight)}.` : '';
    return `${W.liftName(step)}, ${load(to)}${to === want ? '' : `. That's the nearest your gear sets`}.${fits && s.next.ex === ex ? ` Aim for ${s.next.reps}.` : ''}${warm}`;
  },

  /** "I used 25": the set just done was really at that weight, so the sets to come follow it. @param {number} was @returns {string|null} */
  usedWeight(was) {
    const s = this.session;
    const row = this.lastWork();
    if (!row || s.phase === 'set' || s.phase === 'ready' || EXERCISES[row.ex].load === 'body' || was > maxFor(EXERCISES[row.ex], this.kit)) return null;
    row.weight = atOrBelow(EXERCISES[row.ex], this.kit, was);
    this.log.add('weight', { lift: row.name, used: was, to: row.weight });
    this.log.sets(s.log);
    if (row.rir != null) {
      s.chosen = null;
      followSet(s, row, this.kit);
    } else s.setWeight(row.ex, row.weight);
    const next = s.steps.slice(s.i + 1).find((x) => x.ex === row.ex && x.kind === 'work');
    if (next) this.loads[row.ex] = next.weight;
    return `${W.loadSay(row, this.kit)} for that one.${next ? ` Next set, ${W.loadSay(next, this.kit)}.` : ''}`;
  },

  skipLift(ex, tell = false) {
    const step = ex && this.session.steps.find((s) => s.ex === ex);
    if (!step) return;
    const evs = this.session.skipLift(ex, this.now());
    this.log.add('skiplift', { lift: step.name });
    const next = this.session.phase === 'rest' ? this.session.next : null;
    if (next && this.rest) {
      const gate = this.canHear && !this.seen.has(next.ex);
      Object.assign(this.rest, { gate, ex: next.ex, headed: null });
      this.queue = this.queue.filter((q) => q.kind !== 'cue');
      if (tell) this.reply(`Dropping the ${W.liftName(step).toLowerCase()}. ${W.restLine({ sec: 60, next, kit: this.kit, move: true, gate: true, changed: true }).replace(/^Rest 60\. /, '')}`);
    } else if (tell) this.reply(`Dropping the ${W.liftName(step).toLowerCase()} after this.`);
    this.play(evs);
  },
};
