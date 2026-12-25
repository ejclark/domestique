/**
 * The lift contest's shared engine: one made-up workout as a state machine on its own clock, with no screen and no words.
 * Every entry draws the same moments its own way, so the contest is about the screen and the coach, not the plumbing.
 *
 *   setup ─ready─▶ (learn ─▶) count ─▶ set ─target reached─▶ finished ─done─▶ rest ─0 s or ready─▶ count ▶ ... ▶ end
 *
 * An entry makes a Workout, listens for events (on), draws from view(), and calls do() from its buttons.
 * Everything on screen comes from view(): an entry keeps no timers of its own, because the test moves the clock itself.
 */
import { moveFor } from '../../src/strength/technique.js';
import { scene, toSvg, PIC, farCard } from '../../src/strength/card.js';
import { STEPS, LIFT, FAMILY, gearLine, answerFor, answerPose } from './content.js';

/** Seconds from ready to the first rep, by the lift's family. The last three are the 3, 2, 1. */
const countIn = (step) => FAMILY[LIFT[step.ex].family].getIn;
const EPOCH = Date.UTC(2026, 0, 5, 18, 0, 0); // a made-up evening, 6:00 PM, on a UTC clock
export const clock = (sec) => `${Math.floor(Math.max(0, sec) / 60)}:${String(Math.floor(Math.max(0, sec) % 60)).padStart(2, '0')}`;
/** "6:11" for a moment of the made-up day. */
export const wall = (ms) => { const d = new Date(ms); return `${((d.getUTCHours() + 11) % 12) + 1}:${String(d.getUTCMinutes()).padStart(2, '0')}`; };

/** Seconds the figure stops at each place: at every still in the first set of a new lift, else only at the two ends. */
const pauses = (ex, slow) => {
  const stills = LIFT[ex].stills.map((x) => x.hold).filter(Boolean);
  const at = (t, way) => stills.some((h) => h.t === t && h.way === way);
  const mid = (way) => stills.filter((h) => h.way === way && h.t > 0 && h.t < 1).map((h) => h.t);
  return { ends: slow && at(0, 'out') ? 0.8 : 0.5, out: slow ? mid('out') : [], back: slow ? mid('back') : [], mid: 0.7 };
};

/** One rep as a list of legs: from, to (0 start .. 1 far end), seconds, and which way. */
function legs(ex, slow) {
  const { down, up } = moveFor(ex).tempo;
  const p = pauses(ex, slow);
  const half = (stops, from, to, sec, way) => {
    const pts = [from, ...stops, to];
    return pts.slice(1).flatMap((t, k) => [{ a: pts[k], b: t, sec: sec * Math.abs(t - pts[k]), way }, ...(k < pts.length - 2 ? [{ a: t, b: t, sec: p.mid, way: 'held', side: way }] : [])]);
  };
  return [...half(p.out, 0, 1, down, 'down'), { a: 1, b: 1, sec: p.ends, way: 'bottom' }, ...half(p.back, 1, 0, up, 'up'), { a: 0, b: 0, sec: p.ends, way: 'top' }];
}

/** Where the figure is `sec` into a set. dir: 'down' | 'held' (at a still on the way) | 'bottom' | 'up' | 'top'. */
export function repAt(ex, sec, slow) {
  const L = legs(ex, slow);
  const len = L.reduce((n, l) => n + l.sec, 0);
  const rep = Math.floor(sec / len + 1e-9);
  let s = Math.max(0, sec - rep * len);
  const ease = (x) => 0.5 - Math.cos(Math.PI * x) / 2;
  for (const l of L) {
    if (s < l.sec) return { rep, len, t: l.a + (l.b - l.a) * ease(s / l.sec), dir: l.way, side: l.side ?? null };
    s -= l.sec;
  }
  return { rep, len, t: 0, dir: 'top', side: null };
}

/** The still the figure stands at, or -1. */
function stillAt(ex, r) {
  const way = r.dir === 'held' ? (r.side === 'down' ? 'out' : 'back') : r.dir === 'bottom' || r.dir === 'top' ? 'out' : null;
  return way ? LIFT[ex].stills.findIndex((x) => x.hold && x.hold.t === r.t && x.hold.way === way) : -1;
}

export class Workout {
  /**
   * @param {{stage?: 'new'|'getting'|'seasoned', learn?: number|null, voice?: boolean}} o
   * learn: seconds a still is held in a guided walk through the stills before the first set of a lift that is new; null = no such walk.
   */
  constructor({ stage = 'new', learn = null, voice = true } = {}) {
    Object.assign(this, { stage, learn, voice, mic: voice, ms: 0, phase: 'setup', i: 0, at: 0, handlers: [], log: [], says: [], queue: [], quick: false });
    this.steps = STEPS.map((s) => ({ ...s, new: s.set === 1 && !STEPS.slice(0, STEPS.indexOf(s)).some((x) => x.ex === s.ex) }));
    this.left = {}; // step index -> reps left in the tank
    this.planned = this.finishMs();
    this.reset();
  }

  reset() { Object.assign(this, { answer: null, asked: null, showing: false, readyNoted: false, learnAt: 0, fired: new Set() }); }
  on(fn) { this.handlers.push(fn); }
  emit(type, more = {}) { for (const fn of this.handlers) fn({ type, ...more }, this); }
  get step() { return this.steps[this.i]; }
  get next() { return this.steps[this.i + 1] ?? null; }
  sec() { return (this.ms - this.at) / 1000; }
  to(phase) { this.phase = phase; this.at = this.ms; }
  /** The first set of a lift that is new goes slower: the figure stops at every still. */
  slow(step = this.step) { return this.stage === 'new' && step.new; }
  restSec(step = this.step) { return this.quick ? Math.min(step.restSec, 45) : step.restSec; }

  /** Seconds the guided walk before a set takes, 0 when there is none. */
  walkSec(step) { return this.learn && this.stage === 'new' && step.new ? this.learn * LIFT[step.ex].stills.length : 0; }

  /** Seconds a set takes at the figure's pace. */
  setSec(step) { return this.walkSec(step) + countIn(step) + step.reps * repAt(step.ex, 0, this.slow(step)).len + 3; }

  /** When the workout ends if the lifter keeps the figure's pace from here, ms on the clock. */
  finishMs() {
    if (this.phase === 'end') return this.endedAt;
    let s = 0;
    if (this.phase === 'setup') s += Math.max(5, 25 - this.sec()) + this.setSec(this.step);
    if (this.phase === 'learn') s += this.setSec(this.step) - this.learnAt * this.learn - this.sec();
    if (this.phase === 'count') s += this.setSec(this.step) - this.walkSec(this.step);
    if (this.phase === 'set') s += Math.max(0, this.setSec(this.step) - this.walkSec(this.step) - countIn(this.step) - this.sec());
    if (this.phase !== 'rest') s += this.next ? this.restSec() : 0;
    else s += Math.max(this.needsReady() ? 5 : 0, this.restSec() - this.sec());
    this.steps.slice(this.i + 1).forEach((x, k, all) => { s += this.setSec(x) + (k < all.length - 1 ? this.restSec(x) : 0); });
    return this.ms + s * 1000;
  }

  /** Does the next set wait for "ready"? A new lift or a new weight does; the same lift again goes by itself. */
  needsReady() { return Boolean(this.next && gearLine(this.step, this.next)); }
  behindSec() { return this.phase === 'end' ? 0 : Math.round((this.finishMs() - this.planned) / 1000); }

  /** Move the clock on. Fires each event once, in order. */
  advance(ms) {
    for (let left = ms; left > 0; left -= 50) { this.ms += Math.min(50, left); this.tick(); }
    return this.view();
  }

  once(key, more) { if (this.fired.has(key)) return false; this.fired.add(key); this.emit(key.split(':')[0], more); return true; }

  tick() {
    const s = this.sec();
    if (this.ms === 50) this.emit('open');
    if (this.asked && this.ms - this.asked.at >= 2500) { this.answer = { q: this.asked.q, a: answerFor(this.asked.q), pose: answerPose(this.asked.q), at: this.ms }; this.asked = null; this.emit('answer', this.answer); }
    this.speakOn();
    if (this.phase === 'learn') {
      if (this.learnAt === 0) this.once('learn:0', { k: 0 });
      if (s >= this.learn) this.do('next');
    } else if (this.phase === 'count') {
      const n = countIn(this.step) - Math.floor(s);
      if (n > 0) this.once(`count:${this.i}:${n}`, { n }); else { this.to('set'); this.emit('go'); }
    } else if (this.phase === 'set') {
      const r = repAt(this.step.ex, s, this.slow());
      if (r.rep > 0) this.once(`rep:${this.i}:${r.rep}`, { n: r.rep, of: this.step.reps });
      const at = stillAt(this.step.ex, r);
      if (at >= 0) this.once(`hold:${this.i}:${r.rep}:${at}`, { still: at, rep: r.rep + 1 }); // the figure stops at a still
      if (r.rep >= this.step.reps) { this.to('finished'); this.emit('finished'); }
    } else if (this.phase === 'finished') {
      if (s >= 20) this.once(`still-there:${this.i}`);
    } else if (this.phase === 'rest') {
      const left = this.restSec() - s;
      if (left <= (this.needsReady() ? 10 : countIn(this.next) + 7)) this.once(`ten:${this.i}`, { pickUp: !this.needsReady() && countIn(this.next) > 3 }); // seven seconds before the count-in takes over
      if (left <= (this.needsReady() ? 0 : countIn(this.next))) {
        if (!this.needsReady() || this.readyNoted) this.begin();
        else this.once(`waiting:${this.i}`);
      }
      if (this.choice()) this.once('behind', { min: Math.round(this.behindSec() / 60) });
    }
  }

  /** On to the next set: the guided walk first when the lift is new, then the count-in. */
  begin() {
    if (this.phase === 'rest') { this.i += 1; this.reset(); }
    const walk = this.learn && this.stage === 'new' && this.step.new;
    this.answer = null;
    this.showing = false;
    this.to(walk ? 'learn' : 'count');
    if (walk) this.learnAt = 0;
  }

  /** Two minutes or more behind the time given at the start, and nothing said about it yet. */
  choice() { return !this.settled && (this.phase === 'rest' || this.phase === 'setup') && this.behindSec() >= 120; }

  /** A tap, or what a heard line means. */
  do(what, arg) {
    const { phase } = this;
    if (what === 'ready') {
      if (phase === 'setup') this.begin();
      else if (phase === 'rest') {
        if (this.readyNoted || this.sec() >= this.restSec() || !this.needsReady()) this.begin();
        else { this.readyNoted = true; this.emit('ready-early'); }
      }
    } else if (what === 'next' && phase === 'learn') {
      this.learnAt += 1;
      if (this.learnAt >= LIFT[this.step.ex].stills.length) this.to('count');
      else { this.at = this.ms; this.emit('learn', { k: this.learnAt }); }
    } else if (what === 'done' && (phase === 'finished' || phase === 'set')) {
      this.log.push({ i: this.i, reps: phase === 'set' ? repAt(this.step.ex, this.sec(), this.slow()).rep : this.step.reps });
      if (!this.next) { this.endedAt = this.ms; this.to('end'); this.emit('end'); } else { this.reset(); this.to('rest'); this.emit('rest'); }
    } else if (what === 'left') { this.left[this.i] = Number(arg); this.emit('left-logged', { n: Number(arg) }); }
    else if (what === 'show') { this.showing = !this.showing; this.emit('show', { on: this.showing }); }
    else if (what === 'ask') { this.asked = { q: arg, at: this.ms }; this.answer = null; this.emit('asked', { q: arg }); }
    else if (what === 'shorter') { this.quick = true; this.settled = 'shorter'; this.planned = this.finishMs(); this.emit('settled', { how: 'shorter' }); }
    else if (what === 'keep') { this.settled = 'keep'; this.planned = this.finishMs(); this.emit('settled', { how: 'keep' }); }
    else if (what === 'mic') this.mic = !this.mic;
    else if (what === 'undo' && phase === 'rest') { this.log.pop(); this.to('finished'); }
    else if (what === 'end' && phase !== 'end') { this.endedAt = this.ms; this.to('end'); this.emit('end', { early: true }); }
    this.draw?.();
  }

  /** A line the microphone heard. Only lines that call the coach count. */
  hear(text) {
    const m = /^coach[, ]+(.*)$/i.exec(text.trim());
    if (!m || !this.mic) return;
    const t = m[1].toLowerCase();
    const n = { zero: 0, none: 0, one: 1, two: 2, three: 3, four: 4 }[t.split(' ')[0]] ?? (/^\d/.test(t) ? parseInt(t, 10) : null);
    if (/^(i'?m )?ready|^go\b/.test(t)) this.do('ready');
    else if (/^(i'?m )?(done|finished)/.test(t)) this.do('done');
    else if (/^next/.test(t)) this.do('next');
    else if (/^show me|^how do i/.test(t) && this.phase !== 'set') this.do('show');
    else if (/^short/.test(t)) this.do('shorter');
    else if (/^keep/.test(t)) this.do('keep');
    else if (n != null && this.phase === 'rest') this.do('left', n);
    else this.do('ask', m[1]);
  }

  /** The coach speaks: lines wait their turn; cut drops whatever was being said. In the browser it is really said aloud. */
  say(text, { cut = false } = {}) {
    if (!this.voice || !text) return;
    if (cut) { this.queue = []; if (this.saying) this.saying.to = this.ms; this.saying = null; globalThis.speechSynthesis?.cancel?.(); }
    this.queue.push(text);
    this.speakOn();
  }

  speakOn() {
    if (this.saying && this.ms >= this.saying.to) this.saying = null;
    if (this.saying || !this.queue.length) return;
    const text = this.queue.shift();
    this.saying = { text, from: this.ms, to: this.ms + 300 + (text.length / 14) * 1000 };
    this.says.push({ text, from: this.ms, phase: this.phase });
    if (this.aloud && globalThis.speechSynthesis) speechSynthesis.speak(new SpeechSynthesisUtterance(text));
  }

  /** Everything a screen may need, at this moment. */
  view() {
    const { step, next, phase } = this;
    const s = this.sec();
    const inSet = phase === 'set';
    const r = inSet ? repAt(step.ex, s, this.slow()) : null;
    const resting = phase === 'rest';
    const ahead = resting ? next : step; // the set the lifter is getting ready for, or doing
    const stills = LIFT[ahead.ex].stills;
    const t = inSet ? r.t : phase === 'learn' ? stills[this.learnAt].at : 0;
    return {
      phase, stage: this.stage, i: this.i, step, next, ahead, lift: LIFT[ahead.ex],
      sameLift: Boolean(resting && next.ex === step.ex), needsReady: resting && this.needsReady(), waiting: resting && this.needsReady() && s >= this.restSec(), readyNoted: this.readyNoted,
      gear: resting ? gearLine(step, next) : this.i === 0 ? gearLine(null, step) : '',
      countIn: phase === 'count' ? Math.max(1, countIn(step) - Math.floor(s)) : null,
      rep: inSet ? Math.min(step.reps, r.rep + 1) : phase === 'finished' ? step.reps : 0, // the rep under way, 1 to target
      repsDone: inSet ? r.rep : phase === 'finished' ? step.reps : 0, target: ahead.reps,
      figure: { ex: ahead.ex, t }, // what to hand to figure()
      dir: r?.dir ?? null, // 'down' | 'held' (at a still on the way) | 'bottom' (held) | 'up' | 'top' (held)
      atStill: inSet ? stillAt(step.ex, r) : phase === 'learn' ? this.learnAt : -1, // which still the figure stands at now, or -1
      learnAt: phase === 'learn' ? this.learnAt : null, stills, cues: LIFT[ahead.ex].cues,
      restLeft: resting ? Math.max(0, Math.ceil(this.restSec() - s)) : 0, restSec: resting ? this.restSec() : 0, inPhase: s,
      askLeft: resting && step.kind === 'work' && !(this.i in this.left), left: this.left[this.i] ?? null,
      finishAt: this.finishMs(), planned: this.planned, minutesLeft: Math.max(0, Math.ceil((this.finishMs() - this.ms) / 60000)), behindMin: Math.max(0, Math.round(this.behindSec() / 60)), choice: this.choice(), settled: this.settled ?? null,
      setsDone: this.log.length, setsTotal: this.steps.length, setsLeft: this.steps.length - this.log.length,
      asked: this.asked?.q ?? null, answer: this.answer, saying: this.saying?.text ?? null, showing: this.showing, mic: this.mic, voice: this.voice,
      clock: EPOCH + this.ms, wall: wall(EPOCH + this.ms), finishWall: wall(EPOCH + this.finishMs()), plannedWall: wall(EPOCH + this.planned), elapsed: this.ms / 1000,
    };
  }
}

/** Today's figure, without its card: a lift at a point of the rep (0 to 1) or at one of its cards ('setup-1'). */
export function figure(ex, at, { floor = true, marks = false } = {}) {
  const move = moveFor(ex);
  const prims = scene(move, at, { mode: 'demo' }).slice(floor ? 1 : 2) // the first is the card's own frame
    .filter((p) => (marks ? true : p.k !== 'text' && !(p.k === 'line' && p.dash)));
  return `<svg class="fig" viewBox="0 20 ${PIC} ${PIC - 14}" role="img" aria-label="${move.name}" font-family="Manrope, sans-serif">${prims.map(toSvg).join('')}</svg>`;
}
export { farCard };

/**
 * Start an entry. draw(view, workout) puts the moment on screen; events(e, workout) says the coach's lines with workout.say().
 * The page's address picks ?stage=new|getting|seasoned &voice=0 &clock=manual (the test moves the clock).
 * A button is any element with data-do="ready" (data-n for a number); keep those names, the test presses them.
 */
export function start({ draw, events = () => {}, learn = null }) {
  const q = new URLSearchParams(location.search);
  const w = new Workout({ stage: q.get('stage') ?? 'new', voice: q.get('voice') !== '0', learn });
  const paint = () => draw(w.view(), w);
  w.on(events);
  w.draw = paint;
  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-do]');
    if (b) { w.do(b.dataset.do, b.dataset.n ?? b.dataset.arg); paint(); }
  });
  const manual = q.get('clock') === 'manual';
  if (!manual) {
    w.aloud = true;
    let last = performance.now();
    const frame = (now) => { w.advance(Math.min(500, now - last)); last = now; paint(); requestAnimationFrame(frame); };
    requestAnimationFrame(frame);
  }
  window.contest = { w, advance: (ms) => { w.advance(ms); paint(); return w.view().phase; }, hear: (t) => { w.hear(t); paint(); }, view: () => w.view() };
  paint();
  return w;
}
