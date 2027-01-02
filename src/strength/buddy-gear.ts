/**
 * A change of gear said to the coach: "no bench today", "I got 60 pound dumbbells". What a tap does on Your gear (gear-ui.ts), by the
 * same rules: how long it is for is asked unless they said so; what it does to the lifts is said before it is done, and waits for a
 * yes; a change that moves no lift is done at once. The page does it (`gear`: main.ts gearDo). Mixed into the coach, as commands is.
 */
import { gearIn } from './gear-words.ts';
import { changed, changeWords, pieceOf } from './kit.ts';
import type { Change } from './kit.ts';
import type { GearSaid } from './gear-words.ts';
import { changesPlan, sayEffect } from './gear-change.ts';
import { parseHeard } from './heard.ts';
import { normal } from '../talk.ts';
import * as W from './buddy-words.ts';

const TODAY = /\b(today|this time|this (?:one|workout)|for now|tonight)\b/;
const ALWAYS = /\b(from now on|always|for good|permanently|every time|forever|(?:un)?till? (?:i|you|we|its?|the)\b.*|(?:all|this|the rest of the) week|for a (?:while|few days|week))\b/;
/** A question about gear nobody answered is dropped after this long, ms: a later yes is about something else. */
const OPEN_MS = 45000;

/** An answer to "just today, or until you change it?", and no more than that. */
const saysWhen = (text: string) => { const t = normal(text ?? ''); return t.split(' ').length <= 6 && (TODAY.test(t) || ALWAYS.test(t)) && !gearIn(text); };

export const gearCommands = {
  /** What was said, as a command: while a change of gear is asked about, "just today" answers that. */
  parsed(mine: string) { return this.gearOpen && saysWhen(mine) ? { type: 'gearwhen' } : parseHeard(mine); },
  /** @returns handled */
  gearSaid(cmd: {undo?: boolean, changes?: Change[]}, text: string): boolean {
    if (!this.gear) return false;
    if (cmd.undo) return this.reply(this.gear.do(null) ? W.GEAR_BACK : 'Nothing to undo yet.'), true;
    const g: GearSaid|null = gearIn(text, this.gear.kit()) ?? (cmd.changes && { changes: cmd.changes, scope: 'always' });
    if (!g) return false;
    if (g.unknown) return this.reply(W.gearUnknown(g.unknown)), true;
    if (!g.changes.length) return this.reply(W.GEAR_SAME), true;
    this.gearOpen = { changes: g.changes, at: this.now(), when: g.scope };
    return g.scope ? this.gearShow() : (this.reply(`${changeWords(this.gear.kit(), changed(this.gear.kit(), g.changes)).join('. ')}. ${W.GEAR_WHEN}`, { asks: true }), true);
  },
  /** What it does, and the question; or done, when it moves nothing. */
  gearShow() {
    const { changes, when } = this.gearOpen, kit = changed(this.gear.kit(), changes);
    const e = this.gear.effect(kit, when === 'today');
    if (!changesPlan(e)) return this.gearDoes(kit);
    Object.assign(this.gearOpen, { kit, shown: true, at: this.now() });
    this.reply(W.gearAsks(sayEffect(e), when === 'today'), { asks: true });
    return true;
  },
  gearDoes(kit) {
    const { changes, when } = this.gearOpen, was = this.gear.kit(), before = this.session.phase === 'rest' ? this.session.next?.ex : this.session.step?.ex;
    const stays = !this.gearOpen.shown;
    this.gearOpen = null;
    this.gear.do(kit, when === 'today');
    const check = changes.map((c) => c.on && pieceOf(c.id)?.note).filter(Boolean).join(' ');
    const step = this.session.phase === 'rest' ? this.session.next : this.session.phase === 'ready' ? this.session.step : null;
    this.log.add('gear', { said: changeWords(was, kit).join('; '), when });
    const next = step && step.ex !== before ? W.introLine(step, this.kit, '', this.guide(step, true)).replace(/^First up, /, 'Next up, ') : '';
    this.reply(`${W.gearDone(changeWords(was, kit), when === 'today', check, stays)} ${next}`.trim());
    return true;
  },
  /** Yes, no, today or from now on, to a question about gear that is open. @returns it was an answer to it */
  gearAnswer(cmd, text): boolean {
    const open = this.gearOpen, t = normal(text ?? '');
    if (this.now() - open.at > OPEN_MS) return void (this.gearOpen = null), false;
    if (cmd?.type === 'no') return (this.gearOpen = null), this.reply(W.GEAR_KEPT), true;
    const when = TODAY.test(t) ? 'today' : ALWAYS.test(t) ? 'always' : null;
    if (when && saysWhen(text) && cmd?.type !== 'gear') {
      if (open.shown && open.when === when) return this.gearDoes(open.kit);
      open.when = when;
      return this.gearShow();
    }
    if (cmd?.type === 'yes' && open.shown) return this.gearDoes(open.kit);
    return false;
  },
};
