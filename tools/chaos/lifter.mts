/**
 * A made-up lifter, two metres from the screen with their hands full. They read what is on it, lift, say what a lifter
 * says, and walk over to press a button when saying it didn't work. What they really did is written down (`sets`), so a
 * rule can hold it against what the coach wrote down. Faults change what they do (faults.mts); the usual is here.
 */
import { readScreen, targetOf } from './screen.mts';

/** Seconds a rep takes, one side: the pace the figure on the screen moves at. */
const REP_SEC = 4;
const DONE = ['coach, done', 'coach done', "coach, I'm done", 'coach, done', 'okay coach, done'];
const READY = ['coach, ready', 'coach ready', "coach, I'm ready", 'coach, ready'];
const NUMBERS = ['', 'one', 'two', 'three', 'four', 'five', 'six', 'seven', 'eight', 'nine'];
const WORDS = ['one', 'two', 'three'];
const LEFT = ['coach, two', 'coach, two left', 'coach, three left', 'coach, one left', 'coach, two in the tank', 'coach, three'];

export class Lifter { declare mute: boolean; declare paused: { till: number, over?: boolean }|null; declare reading: number; declare digits: boolean;
  declare world: any; declare roll: any; declare plan: any; declare tab: any; declare sets: any[]; declare lift: any;
  declare acts: any[]; declare away: any; declare m: any; declare count: any; declare busyTill: number;
  declare next: any; declare wants: string; declare over: boolean; declare presses: any[]; declare repSec: number;
  declare s: any; declare back: any; declare stillAt: any; declare stills: any; declare pickAt: any; declare pickWait: any;
  declare pickBy: any; declare started: any; declare warmAt: any; declare warmTries: any; declare told: any;
  declare replied: any; declare owns: boolean; declare outAt: any; declare outTries: any;
  constructor(world: import('./world.mts').World, roll: ReturnType<typeof import('./dice.mts').dice>, plan: {day?: string, superset?: boolean}) {
    Object.assign(this, { world, roll, plan });
    this.tab = null;
    this.sets = []; // what was really lifted: { name, label, reps, asked, weight, from, to, row }
    this.lift = null; // the one under way
    this.acts = []; // { at, kind: 'said'|'press', what, row }
    this.away = null; // { from, till }: out of the room
    this.m = { key: null, n: 0 };
    this.count = { set: 0, rest: 0, ready: 0, checkin: 0 };
    this.busyTill = 0; // still talking
    this.next = {}; // what a fault asked of the next set or line
    this.wants = 'on'; // 'stop': wants the workout over
    this.over = false;
    this.presses = [];
    this.repSec = REP_SEC; // a fault can make him quicker than the figure
  }

  get here() { return !this.away && !this.world.asleep; }

  /* ---------- the two things they can do to the app ---------- */

  /** @param text what they say @param o as: what the recogniser makes of it; cmd: what it should do */
  say(text: string, { as = null, forCoach = true, cmd = null, n = null }: {as?: string, forCoach?: boolean, cmd?: string; n?: any } = {}) {
    const { world } = this;
    let heard = as ?? text;
    if (forCoach && !as && this.next.noName) { heard = heard.replace(/^(okay )?coach,? */, ''); this.next.noName = false; }
    else if (forCoach && !as && this.next.misheard) { heard = garble(heard, this.roll, `${world.t}`); this.next.misheard = false; }
    const right = heard === text;
    if (this.digits) heard = heard.replace(/\b(one|two|three|four|five|six|seven|eight|nine)\b/g, (w) => String({ one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9 }[w]));
    const { over, row } = world.hear(heard);
    this.busyTill = over;
    const act = { at: world.t, kind: 'said', what: text, heard, row, lands: over, forCoach, cmd: right ? cmd : null, n, screen: this.s };
    this.acts.push(act);
    return act;
  }

  press(id, what = id) {
    const el = this.tab?.byId[id];
    const act = { at: this.world.t, kind: 'press', what, screen: this.s, ok: false };
    act.ok = Boolean(this.tab?.press(el));
    if (act.ok) this.acts.push(act);
    this.s = readScreen(this.tab);
    return act.ok;
  }

  leave(sec) {
    this.away = { from: this.world.t, till: this.world.t + sec * 1000 };
    if (this.lift) this.stopLift(true); // puts the weights down first
  }

  /* ---------- a quarter second of a workout ---------- */

  tick() {
    const { world } = this;
    const { t } = world;
    if (this.away && t >= this.away.till) { this.away = null; this.back = t; }
    if (world.asleep || !this.tab || this.tab.closed) return;
    this.s = readScreen(this.tab);
    const { s } = this;
    if (s.where === 'live' && s.key !== this.m.key) this.moment(s, t);
    if (this.away || t < this.busyTill) return;
    if (this.lift) this.lifting(t);
    if (s.where === 'summary') return void (this.over = true);
    if (s.where === 'pick') return this.onPick(t);
    if (s.where !== 'live') return;
    if (this.tab.hidden) return; // looking at something else: a fault brings it back
    if (s.sheet === 'usual') return void (this.waited(t, 3) && this.press('usual-light'));
    if (s.sheet) return void (t >= (this.reading ?? 0) && this.press('tech-close'));
    if (this.wants === 'stop') return this.getOut(t);
    if (s.still) return this.carryOn(s, t);
    const does = { warm: this.onWarm, ready: this.onReady, set: this.onSet, rest: this.onRest, checkin: this.onCheckin }[s.phase];
    does?.call(this, s, t);
  }

  /** It stood still while he was gone: back to it, by voice or on the screen. */
  carryOn(s, t) {
    this.stillAt = Math.max(this.stillAt ?? 0, this.back ?? 0);
    if (t < this.stillAt || (s.paused && this.paused && !this.paused.over && t < this.paused.till)) return; // he asked for it: he stays as long as he meant to
    this.stillAt = t + 8000;
    this.stills = (this.stills ?? 0) + 1;
    const did = s.phase === 'set' && this.m.lifted;
    if (this.stills % 2 && !did) this.say('coach, carry on', { cmd: 'resume' });
    else this.press(did ? 'still-done' : 'still-go', did ? 'done' : 'resume');
  }

  moment(s, t) {
    const n = (this.count[s.phase] = (this.count[s.phase] ?? 0) + (s.phase === this.m.phase && s.phase !== 'set' && s.done === this.m.done ? 0 : 1));
    this.m = { want: targetOf(s.target), key: s.key, phase: s.phase, n, done: s.done, at: t, tries: 0, name: `${s.phase}${n}` };
  }

  /** Time in this moment they could have been acting, seconds. */
  waited(t, sec) { return t - Math.max(this.m.at ?? 0, this.back ?? 0) >= sec * 1000; }

  onPick(t) {
    this.pickAt ??= t;
    if (t - this.pickAt < (this.pickWait ?? 2) * 1000) return;
    this.pickAt = null;
    this.pickWait = null;
    if (this.s.open) { this.press(this.pickBy ?? 'open-go', 'resume') || ['open-go', 'open-done', 'open-not'].some((id) => this.press(id, 'resume')); this.pickBy = null; }
    else if (!this.started) { this.started = t; this.press('start'); }
    else this.over = true;
  }

  /** The two minutes before the first lift: most take them, some send them away at once, some halfway, by voice; where nobody hears that, by the button. */
  onWarm(s, t) {
    const { roll } = this, going = s.exercise && !/warm-up first/.test(s.exercise), way = roll.pick('warm', ['go', 'go', 'skip', 'half']);
    if (going && way !== 'half') return;
    if (!this.waited(t, going ? 18 : roll.between('warmly', 3, 9)) || t < (this.warmAt ?? 0)) return;
    this.warmAt = t + 8000;
    this.warmTries = (this.warmTries ?? 0) + 1;
    const go = !going && way !== 'skip';
    if (this.warmTries % 3) return void this.say(go ? 'coach, go' : 'coach, skip', { cmd: 'warm' });
    this.tab?.press(find(this.tab.byId['ask-box'], go || going ? 0 : 1));
  }

  onReady(s, t) {
    if (this.replies(t)) return void (this.m.at = t); // and then sets up
    const q = this.world.says.at(-1);
    if (q && !this.told && /What do you usually lift/.test(q.text) && !this.world.speaking && t > (q.end ?? q.at) + 2000) {
      this.told = t;
      this.m.at = t; // and then sets up
      return void this.say({ told: 'coach, bench 30, rows 25', one: 'coach, thirty on bench', light: 'coach, start light', shy: "coach, I don't know" }[this.plan.usual] ?? 'coach, start light', { cmd: 'usual' });
    }
    if (this.waited(t, this.roll.between('setup0', 14, 40))) this.tell(t, () => this.roll.pick(`ready${this.m.n}${this.m.tries}`, READY), 'ready', 'done');
  }

  onSet(s, t) {
    const { m } = this;
    if (!m.lifted && !this.lift) {
      if (m.skipLifting) return;
      if (this.plan.follows && ['watch', 'lead'].includes(s.counting)) return; // waits for the count on the screen
      if (this.waited(t, this.roll.between(`${m.name}react`, 1.5, 7))) this.startLift(s, t);
      return;
    }
    if (this.lift) return;
    if (t - m.lifted >= this.roll.between(`${m.name}rack`, 1, 3) * 1000) this.tell(t, () => m.line ?? this.roll.pick(`${m.name}done${m.tries}`, DONE), 'done', 'done', m.n2 ?? null);
  }

  startLift(s, t) {
    const { want } = this.m;
    const last = this.sets.at(-1);
    const again = last && last.undone && last.name === s.exercise && last.label === s.label ? last : null; // back to a set they had called done
    if (again) this.sets.pop();
    const reps = again ? 3 : Math.max(1, want.reps + (this.next.reps ?? 0)); // the last few of it
    this.lift = { key: this.m.key, name: s.exercise, label: s.label, asked: want.reps, reps, weight: want.weight + (this.next.pounds ?? 0), askedWeight: want.weight, from: t, before: again?.reps ?? 0, till: t + reps * this.repSec * (want.side ? 2 : 1) * 1000 * this.roll.between(`${this.m.name}pace`, 0.85, 1.2), row: again?.row ?? null, sides: want.side ? 2 : 1, follow: this.plan.follows && s.counting === 'follow', extra: Math.max(0, this.next.reps ?? 0), stop: this.next.stopAt ?? null, said: this.next.line ?? null, saidN: this.next.lineN ?? null };
    if (this.lift.follow) this.lift.till = t + (reps * 5.5 * this.lift.sides + 30) * 1000; // no later than this, whatever the count does
    if (this.lift.stop) this.lift.till = t + this.lift.stop * 1000;
    this.next = { ...this.next, reps: undefined, pounds: undefined, stopAt: undefined, line: undefined, lineN: undefined };
  }

  lifting(t) {
    const l = this.lift;
    const { s } = this;
    if (t >= l.till) return this.stopLift();
    if (!l.follow || l.stop || this.tab.hidden || s.phase !== 'set') return;
    if (s.counting === 'switch') l.side2 = true;
    if (s.counting === 'finished') { l.till = Math.min(l.till, t + (l.extra * this.repSec + 0.5) * 1000); l.follow = false; } // the number stands: that was the last one
    else if (l.reps < l.asked && (l.sides === 1 || l.side2) && Number(/^(\d+) (?:of|\/)/.exec(s.target)?.[1] ?? 0) >= l.reps) this.stopLift();
  }

  /** The weights are down. @param short something stopped them */
  stopLift(short: boolean = false) {
    const { t } = this.world;
    const l = this.lift;
    this.lift = null;
    const full = Math.max(1, l.till - l.from);
    const did = l.stop ? Math.floor((l.stop / (l.reps * this.repSec)) * l.reps) : short ? Math.floor(((t - l.from) / full) * l.reps) : l.reps;
    if (did + l.before < 1) return;
    this.sets.push({ name: l.name, label: l.label, asked: l.asked, reps: did + l.before, weight: l.weight, askedWeight: l.askedWeight, from: l.from, to: t, row: l.row, short: Boolean(l.stop || short), stopped: Boolean(l.stop) });
    if (this.m.key === l.key) Object.assign(this.m, { lifted: t, line: l.said, n2: l.saidN });
  }

  onRest(s, t) {
    const { m, roll } = this;
    if (this.replies(t)) return;
    if (s.ask && !m.answered && !m.noAnswer && this.waited(t, roll.between(`${m.name}think`, 5, 20)) && !this.world.speaking) {
      m.answered = true;
      if (roll.chance(`${m.name}answers`, 0.75)) { const line = roll.pick(`${m.name}left`, LEFT); return void this.say(line, { cmd: 'left', n: WORDS.indexOf(/one|two|three/.exec(line)[0]) + 1 }); }
    }
    if (s.gate && this.waited(t, m.setup ?? roll.between(`${m.name}setup`, 22, 70)) && !this.world.speaking) this.tell(t, () => roll.pick(`${m.name}ready${m.tries}`, READY), 'ready', 'skip');
  }

  /** The coach asked something out loud, and he answers it: with its name or, as people do, without. */
  replies(t) {
    const { roll, m } = this;
    const q = this.world.says.at(-1);
    if (!q || q.cut || q === this.replied || !/\?$|shorter rests|hurting|anyway\.$/.test(q.text)) return false;
    if (this.world.speaking || t < (q.end ?? q.at) + roll.between(`${m.name}reply`, 0.75, 4) * 1000) return true; // listening, or thinking: not on to the next thing yet
    this.replied = q;
    const last = this.sets.at(-1);
    const name = roll.chance(`${m.name}named`, 0.6) ? 'coach, ' : '';
    const answer = (line) => { this.say(line, { cmd: 'answer' }); return true; };
    if (/^Anything hurting/.test(q.text)) return this.plan.sore === 'ready' ? false : answer(`${name}${this.plan.sore === 'where' ? 'my left shoulder' : 'no'}`);
    if (/^When do(es)? your .* hurt\?$/.test(q.text)) return answer(`${name}${roll.pick('moves', ['only with weight', 'any time I move it'])}`);
    if (/Anywhere else\?$/.test(q.text)) return answer(`${name}no`);
    const jump = /say (\S+) anyway\.$/.exec(q.text);
    if (jump) return answer(roll.pick(`${m.name}jump`, [`coach, ${jump[1]} anyway`, `coach, ${jump[1]} anyway`, 'coach, stay']));
    if (/get them all/.test(q.text) && last) {
      if (this.mute || !roll.chance(`${m.name}quick`, 0.85)) return false;
      this.owns = last.reps < last.asked;
      this.say(`${name}${this.owns ? 'no' : 'yes'}`, { cmd: 'gotthem' });
      return true;
    }
    if (/How many (did you get|in all)/.test(q.text) && last) { this.say(`${name}${NUMBERS[last.reps] ?? last.reps}`, { cmd: 'count', n: last.reps }); return true; }
    if (/shorter rests/.test(q.text) && roll.chance(`${m.name}pace`, 0.7)) { this.say(roll.pick(`${m.name}way`, ['coach, shorter rests', 'coach, drop the last lift', 'coach, keep going']), { cmd: 'pace' }); return true; }
    return false;
  }

  onCheckin(s, t) {
    if (this.replies(t)) return;
    if (s.ask && this.waited(t, this.roll.between('last', 6, 15)) && !this.m.answered && !this.world.speaking) { this.m.answered = true; return void this.say('coach, two left', { cmd: 'left', n: 2 }); }
    if (this.waited(t, 50)) this.getOut(t);
  }

  /** Say it; again when nothing happened; then walk over and press. */
  tell(t, line, cmd, button, n = null) {
    const { m } = this;
    if (t < (m.nextTry ?? 0)) return;
    m.tries += 1;
    m.nextTry = t + 7000 + this.roll.between(`${m.name}try${m.tries}`, 0, 3000);
    if (m.tries <= 2 || !button) return void this.say(line(), { cmd, n });
    this.press(button, cmd);
    m.nextTry = t + 4000;
    if (m.tries > 6) this.wants = 'stop';
  }

  /** Finish, pressed twice, as the button asks. */
  getOut(t) {
    if (t < (this.outAt ?? 0)) return;
    this.outAt = t + 1500;
    this.outTries = (this.outTries ?? 0) + 1;
    this.press('finish');
  }
}

/** The nth button of a question. */
const find = (box, n) => { const all = (e) => (e.children ?? []).flatMap((c) => (typeof c === 'string' ? [] : [c, ...all(c)])); return all(box).filter((e) => /button/i.test(e.tagName ?? ''))[n]; };
const SOUNDS = [[/\bdone\b/, ['dawn', 'dun', 'down', 'Don']], [/\bready\b/, ['Freddy', 'red', 'already', 'steady']], [/\bcoach\b/, ['couch', 'coats', 'roach', 'Koch']], [/\btwo\b/, ['to', 'too', 'tool']], [/\bthree\b/, ['tree', 'free']], [/\bone\b/, ['won', 'run']], [/\bleft\b/, ['laughed', 'lift']], [/\bten\b/, ['tin', 'then']], [/\bsix\b/, ['sex', 'sticks']], [/\bskip\b/, ['ship', 'Skype']], [/\bcarry on\b/, ['Kerry on', 'carry']], [/\blift\b/, ['left', 'list']]] as const;
/** What speech recognition makes of a tired voice: one word of it wrong. */
function garble(text, roll, name) {
  const can = SOUNDS.filter(([r]) => r.test(text));
  if (!can.length) return text.split(' ').slice(0, -1).join(' ') || text;
  const [r, list] = roll.pick(`garble${name}`, can);
  return text.replace(r, roll.pick(`sound${name}`, list));
}
