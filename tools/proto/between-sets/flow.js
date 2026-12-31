/**
 * One clock from the end of a set to rep one of the next (a try-out, nothing of the app's). Pure: no sound, no screen, no timer of its own.
 * tick(dt) moves it; act(name, value) is a word or a tap; both return cues [{beep|say|...}] for whoever makes the noise.
 * left: seconds to rep one, the only countdown there is. The beeps are its last three seconds. Rep one is its zero.
 */
export const LEAD = 3; // three low beeps, and the high one is rep one
export const DEFAULTS = {
  gate: 'auto',        // auto: always counts in. gear: holds after a gear change until "ready". ready: holds before every set
  talkHold: true,      // never starts the beeps over their voice: holds, and goes on by itself
  talkQuiet: 2,        // that long after the last word
  fitGear: true,       // the rest is as long as the change of gear needs
  wait: 'freeze',      // freeze | add: what "wait" does (add = the app on Dec 30)
  more: 15,
  autoDone: 8,         // that many seconds past the last counted rep the rest is on by itself; 0: only on "done"
  ready: 'set',        // set: "ready" means set up, the rest stays whole and the beeps come by themselves; "go" is now. go: ready is now
  askSet: 0,           // with that many seconds to go, after a change of gear: "Set?", so that the answer is there before the beeps
  spare: 1,            // the time a change of gear gets, times this
  askLeft: 'now',      // now: how many more, right after the set. late: with 20 s to go
  sayNextAt: 'start',  // start | late: when the next weight is said
  marks: true,         // a soft tone at 30 and at 10 s, so nobody has to look
  shorten: 1,
  second: 0,           // a second countdown once the rest is over (the app on Dec 30)
};
export const isGear = (a, b) => !a || a.ex !== b.ex || a.lb !== b.lb;
export const gearSec = (a, b) => (!isGear(a, b) ? 0 : b.gear ?? 20);
export function restSec(a, b, o = DEFAULTS) {
  const base = (b.side === 'right' ? 6 : (a?.rest ?? 30)) * o.shorten;
  return (isGear(a, b) || b.side === 'right' ? 0 : o.second ?? 0) + Math.round(o.fitGear ? Math.max(base, (o.spare ?? 1) * gearSec(a, b) + (b.getIn ?? 6) + LEAD) : base);
}
export class Flow {
  constructor(plan, o = {}) { this.o = { ...DEFAULTS, ...o }; this.plan = plan.map((s) => ({ ...s })); this.i = -1; this.phase = 'rest'; this.log = []; this.held = null; this.talking = false; this.quiet = 99; this.sure = false; this.t = 0; this.q = null; this.begin(12); }
  get next() { return this.plan[this.i + 1] ?? null; }
  get now() { return this.plan[this.i] ?? null; }
  /** a rest begins; gone: seconds of it already behind them */
  begin(sec, gone = 0) {
    this.phase = 'rest'; this.total = Math.max(sec, LEAD + 1); this.left = Math.max(this.total - gone, LEAD + 1); this.held = null; this.sure = false; this.restT = gone; this.beeped = 99; this.marked = this.left; this.saidNext = false; this.askedSet = false;
  }
  say(text, kind = 'cue') { return { say: text, kind }; }
  nextLine(short) { const n = this.next, p = this.now; if (!n) return ''; const w = n.lb ? `${n.lb} pounds` : ''; const kind = n.warm ? 'Warm-up, ' : ''; if (n.side === 'right') return 'Other arm.'; if (!isGear(p, n)) return short ? '' : `Same weight. ${n.reps}.`; return `${kind}${n.name}, ${w}.`; }
  tick(dt) {
    const out = []; this.t += dt; if (this.talking) this.quiet = 0; else this.quiet += dt;
    if (this.phase === 'done') return out;
    if (this.phase === 'set') {
      const s = this.now, was = this.setT; this.setT += dt; const n = Math.floor(this.setT / s.rep), old = Math.floor(was / s.rep);
      if (n !== old && n > 0) { this.n = n; out.push({ beep: n < s.reps ? 'rep' : n === s.reps ? 'last' : 'rep', n }); }
      if (this.o.autoDone && !s.open && this.setT > s.reps * s.rep + this.o.autoDone) out.push(...this.end(0));
      return out;
    }
    this.restT += dt; const o = this.o, n = this.next, gate = n?.gate ?? o.gate;
    if (this.held === 'talk' && !this.talking && this.quiet >= o.talkQuiet) this.held = null;
    if (this.held) return out;
    if (!this.saidNext && (o.sayNextAt === 'start' ? this.restT >= 1.2 : this.left <= 20) && !this.talking) { this.saidNext = true; const l = this.nextLine(); if (l) out.push(this.say(l, 'next')); }
    const to = this.left - dt;
    if (to <= LEAD && this.left > LEAD) { // the line before the beeps
      if (o.talkHold && (this.talking || this.quiet < o.talkQuiet)) { this.left = LEAD + 0.01; this.held = 'talk'; out.push({ held: 'talk' }); return out; }
      if (!this.sure && (gate === 'ready' || (gate === 'gear' && isGear(this.now, n) && n.side !== 'right'))) { this.left = LEAD + 0.01; this.held = 'gear'; out.push({ held: 'gear' }); if (!this.talking) out.push(this.say('Say ready.', 'gate')); return out; }
    }
    if (o.askSet && gate === 'gear' && !this.sure && isGear(this.now, n) && n.side !== 'right' && !this.askedSet && this.left <= o.askSet && !this.talking && this.quiet > 1) { this.askedSet = true; out.push(this.say('Set?', 'gate')); } // never over their voice
    for (const m of [30, 10]) if (o.marks && this.left > m && to <= m && this.total > m + 4) out.push({ beep: 'mark', at: m });
    this.left = to; const b = Math.ceil(this.left);
    if (this.left <= LEAD && b < this.beeped && b > 0) { this.beeped = b; out.push({ beep: 'lead', at: b }); }
    if (this.left <= 0) { this.i += 1; this.phase = 'set'; this.setT = -this.left; this.n = 0; this.q = null; out.push({ beep: 'go' }); }
    return out;
  }
  end(gone = 0) {
    const s = this.now; const reps = s.open ? Math.max(this.n, 1) : Math.min(this.n || s.reps, s.reps); this.log.push({ name: s.name, lb: s.lb, reps, of: s.reps, warm: !!s.warm, side: s.side, more: null });
    const out = [{ beep: 'rest' }];
    if (!this.next) { this.phase = 'done'; this.q = 'left'; return out; }
    this.begin(restSec(s, this.next, this.o), gone); this.q = s.warm || this.next.side === 'right' ? null : 'left'; this.qT = this.t;
    return out;
  }
  act(name, v) {
    const out = [], o = this.o;
    if (name === 'talk') { this.talking = !!v; return out; }
    if (name === 'left') { const l = [...this.log].reverse().find((x) => !x.warm); if (l) { l.more = v; if (v < 0) l.reps = Math.max(0, l.of + v); else if (l.reps < l.of) l.reps = l.of; } this.q = null; return [{ ok: 'left' }]; }
    if (this.phase === 'done') return out;
    if (this.phase === 'set') { if (name === 'done') return this.end(0); if (name === 'wait' && this.setT < 4) { this.i -= 1; const t = this.total; this.begin(t); this.left = LEAD + 0.01; this.held = 'wait'; return [{ held: 'wait' }]; } return out; }
    if (name === 'wait') { if (o.wait === 'add') { this.add(o.more); return [{ added: o.more }]; } if (this.left < LEAD) this.left = LEAD + 0.01; this.beeped = 99; this.held = 'wait'; return [{ held: 'wait' }]; }
    if (name === 'go on') { this.held = null; return out; }
    if (name === 'more') { this.add(o.more); if (this.held !== 'wait') this.held = null; return [{ added: o.more }]; }
    if (name === 'ready' && o.ready === 'set' && !this.held && this.restT < this.total - 6 && this.left > LEAD) { this.sure = true; return [{ ok: 'set' }]; }
    if (name === 'ready' || name === 'go') { this.sure = true; this.held = null; this.talking = false; this.quiet = 99; this.left = Math.min(this.left, LEAD + 0.05); return out; }
    if (name === 'weight') { const n = this.next; if (!n) return out; const d = v - n.lb, was = n.lb; for (const s of this.plan.slice(this.i + 1)) if (s.ex === n.ex && !!s.warm === !!n.warm && s.lb === was) s.lb = Math.max(0, s.lb + d);
      if (o.fitGear) { const need = gearSec(this.now, n) + (n.getIn ?? 6) + LEAD; if (isGear(this.now, n) && this.left < need) { this.total += need - this.left; this.left = need; this.beeped = 99; } } else if (this.left < LEAD) { this.left = LEAD + 0.01; this.beeped = 99; }
      return [{ ok: 'weight', lb: n.lb }]; }
    return out;
  }
  add(s) { if (this.left < LEAD) this.left = LEAD; this.left += s; this.total += s; this.beeped = 99; }
}
/** Made up. Rests and sets are cut short, so that the whole thing takes about four minutes. gate: both answers to "count in, or hold for ready?" in one run. */
export const PLAN = [
  { ex: 'press', name: 'Bench press', pic: 'press', lb: 10, hands: 'each hand', reps: 5, rep: 3, rest: 20, warm: true, getIn: 8, gear: 14, gate: 'auto', bench: 'Bench flat', cue: 'Elbows in, not wide.' },
  { ex: 'press', name: 'Bench press', pic: 'press', lb: 20, hands: 'each hand', reps: 5, rep: 3, rest: 25, getIn: 8, gear: 14, gate: 'auto', cue: 'Elbows in, not wide.', last: 5 },
  { ex: 'press', name: 'Bench press', pic: 'press', lb: 20, hands: 'each hand', reps: 5, rep: 3, rest: 45, getIn: 8, gear: 14, last: 5 },
  { ex: 'row', name: 'One-arm row', pic: 'row', lb: 35, hands: 'one hand', reps: 5, rep: 3, rest: 30, side: 'left', getIn: 5, gear: 18, gate: 'gear', bench: 'Bench flat, one knee on it', cue: 'Pull your elbow back, not up.', last: 5 },
  { ex: 'row', name: 'One-arm row', pic: 'row', lb: 35, hands: 'one hand', reps: 5, rep: 3, rest: 25, side: 'right', getIn: 3, gear: 18, last: 5 },
  { ex: 'curl', name: 'Curl', pic: 'curl', lb: 20, hands: 'each hand', reps: 5, rep: 3, rest: 18, getIn: 3, gear: 12, gate: 'auto', pair: true, cue: 'Elbows stay still.', last: 6 },
  { ex: 'raise', name: 'Lateral raise', pic: 'raise', lb: 8, hands: 'each hand', reps: 6, rep: 3, rest: 0, getIn: 3, gear: 8, gate: 'gear', pair: true, open: true, cue: 'Lead with your elbows.', last: 7 },
];
