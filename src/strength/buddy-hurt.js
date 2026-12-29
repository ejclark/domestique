/**
 * What the gym buddy does when something hurts, they feel faint or a rep is stuck (buddy.js mixes these in; the words
 * and how they are recognised are in buddy-safety.js). It stops the set, says the way out, and holds the clock.
 */
import { normal } from '../talk.js';
import { parseHeard } from './heard.js';
import { heldNow, isJustTired, stuckLine, overYou, painLine, tornLine, NOW_LINE, TODAY, UNWELL_LINE, hitThem } from './buddy-safety.js';
import { torn } from './torn.js';
import { putsDown } from './put-down.js';
import * as W from './buddy-words.js';

/** Methods of Buddy; `this` is the buddy. */
export const hurt = {
  danger(kind, text, { asked = false } = {}) { // asked: they were asked whether it was them, and it was
    const s = this.session;
    this.calm = true;
    if (this.turn?.kind === 'feedback') this.endTurn(); // what they had said so far is kept
    else if (this.turn) this.aside = [...this.aside, this.turn.texts.join(' ')];
    this.turn = null;
    this.token = null; // a reply on its way is about a moment that has passed
    this.asking = null;
    if (this.hurt?.inRest) this.hurt.cancel(); // "felt where?" has its answer
    const sign = torn(text);
    const today = kind === 'pain' && sign;
    const sit = sign === 'now' ? NOW_LINE : UNWELL_LINE;
    if (this.mode === 'wrap') {
      if (kind === 'unwell') return this.urgent(sit);
      if (today) return this.urgent(TODAY);
      return this.startFeedback(text);
    }
    const lifting = s.phase === 'set';
    const row0 = !lifting && kind === 'stuck' && heldNow(text) ? null : this.lastWork(); // caught while racking it: the set before was finished, and stays as it is
    if (lifting) {
      this.play(s.done(this.now()));
      const row = s.log.at(-1);
      Object.assign(row, { cut: kind, reps: Math.max(0, row.reps - 1), unsure: true }); // it didn't make the target; how many is asked, or fixed on screen
      if (kind === 'stuck') s.fix(s.log.length - 1, { rir: 0 });
    }
    const row = lifting ? s.log.at(-1) : row0;
    const step = s.step;
    this.queue = [];
    if (this.rest) this.rest.askAt = null;
    this.log.add('safety', { kind, text, lift: step?.name });
    if (kind === 'unwell') {
      this.paused = { why: 'unwell', ex: step?.ex };
      this.urgent(overYou(sit, lifting && step?.ex));
    } else if (today) {
      this.paused = { why: 'torn', ex: step?.ex };
      this.urgent(tornLine(sign));
    } else if (kind === 'pain') {
      if (this.paused?.why === 'pain') this.dropForPain();
      else if (this.paused) this.urgent("Leave it there, then. Say carry on when you're ready, or finish up.");
      else {
        this.paused = { why: 'pain', ex: step?.ex };
        this.urgent(painLine(W.liftName(step).toLowerCase(), lifting && putsDown(step?.ex)));
      }
    } else {
      if (row && !lifting) {
        s.fix(s.log.lastIndexOf(row), { rir: 0 });
        row.cut = 'stuck'; // said a moment late it is the same set: no reason to go heavier (progression.js)
      }
      const lighter = row ? this.changeWeight('lighter', '', { aim: false, gear: false }) : null; // how many reps they got isn't known yet
      this.wantReps = this.fewer = Boolean(row);
      this.helped ||= asked || hitThem(text) || /\b(help|stuck|pinned|trapped|off me)\b/.test(normal(text)); // the next set waits until they say they are fine; "yeah, I failed the last one" is no such call
      this.urgent(`${lifting ? stuckLine(step.ex) : row ? 'Okay, that one got you.' : 'Okay.'} ${lighter ?? ''} ${row ? 'How many clean ones did you get?' : 'Say I\u2019m fine when you are.'}`.replace(/\s+/g, ' '));
    }
    this.log.sets(s.log);
  },

  /** Paused, and they answered. @returns {boolean} false: it goes to Claude, who knows it is paused */
  pausedAnswer(text, said = null) {
    const heard = said ?? parseHeard(text)?.type, cmd = heard === 'ready' && /\b(start|begin)\b/.test(normal(text)) ? 'begin' : heard; // hurt or unwell, "start" is no word that they are well
    const { why, ex } = this.paused;
    if (this.ending && ['yes', 'no'].includes(cmd)) return false; // "End the workout here?" was asked since
    if (why === 'pain' && !isJustTired(text) && (/\b(sharp|joint|yes|yeah|yep|bad|drop it|skip it)\b/.test(normal(text)) || cmd === 'skiplift')) {
      this.dropForPain();
      return true;
    }
    if (why === 'unwell' && cmd && !(this.ending && ['yes', 'no'].includes(cmd)) && !['resume', 'ready', 'finish', 'feedback', 'note', 'again', 'repeat'].includes(cmd)) { // "skip" would begin the next set at once
      this.reply(cmd === 'done' ? 'Then stop here: say end workout. Or say carry on when you feel right.' : 'Take your time. Say carry on when you feel right.');
      return true;
    }
    if (why === 'torn') {
      if (isJustTired(text)) { // misheard, or their call: the lift is theirs again
        this.paused = null;
        this.reply('Your call. If it was a pop, get it looked at today.');
        if (this.rest) this.rest.gate = this.waits;
        return true;
      }
      if (cmd !== 'ready' && cmd !== 'skiplift' && !/\b(carry on|keep going|resume|continue)\b/.test(normal(text))) return cmd === 'resume'; // "okay" is only that they heard; anything else goes to Claude
      this.skipLift(ex);
      this.paused = null;
      this.reply(`No more ${W.liftName(this.session.steps.find((s) => s.ex === ex) ?? { ex, name: 'of that' }).toLowerCase()} today. ${TODAY}`);
      return true;
    }
    if (cmd === 'resume' || cmd === 'ready' || (why === 'pain' && isJustTired(text))) {
      this.paused = null;
      this.reply(why === 'pain' ? `Your call. If ${W.liftName({ ex, name: 'it' }).toLowerCase()} does it again, we drop it.` : "Okay. Easy does it. Say ready when you're set.");
      if (this.rest) this.rest.gate = this.waits;
      return true;
    }
    return false;
  },

  dropForPain() {
    const { ex } = this.paused;
    const step = this.session.steps.find((s) => s.ex === ex);
    if (this.session.phase === 'ready' && this.session.step.ex === ex) this.play(this.session.dropLift(this.now())); // before the first set it is the one on screen, not one still to come
    else this.skipLift(ex);
    this.paused = ['rest', 'ready'].includes(this.session.phase) ? { why: 'dropped', ex } : null;
    this.urgent(`Then we're done with the ${W.liftName(step).toLowerCase()} today. If it's still there tomorrow, get it looked at.${this.paused ? ' Say carry on when you want the next lift.' : ''}`);
  },

  stateLine() {
    if (!this.paused) return '';
    return { unwell: 'the workout is paused because they felt unwell; do not talk them back into it', pain: 'the workout is paused because something hurt; find out if it is sharp or in a joint', torn: 'the workout is paused because they told of a pop, numbness, sudden weakness or a bruise; it needs looking at today, name no injury, do not talk them back into it', dropped: 'they dropped a lift that hurt and are resting' }[this.paused.why];
  },
};
