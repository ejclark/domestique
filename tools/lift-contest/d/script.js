/**
 * The workout as a script: every line the coach says, when, and what the one lane of words holds meanwhile.
 * The voice and the screen both read from here, so they can't say different things. No drawing in this file.
 *
 * Three layers, highest first: EVERY lift (the lines below), a FAMILY (standing, on a bench), one LIFT (content.js only).
 * A third lift needs content.js, and nothing here unless it brings a new family.
 */
import { clock } from '../core.js';
import { EVERY, FAMILY, LIFT } from '../content.js';

/** What a family adds: how to get up for the next set, and a question worth asking about it. */
const FAMILY_LINES = {
  standing: { up: 'On your feet.', ask: 'how deep do I go?' },
  bench: { up: 'Lie back, dumbbells up.', ask: 'where do my elbows go?' },
};
const fam = (v) => ({ ...FAMILY[v.lift.family], ...FAMILY_LINES[v.lift.family] });

const WORD = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight', 'Nine', 'Ten', 'Eleven', 'Twelve', 'Thirteen', 'Fourteen', 'Fifteen', 'Sixteen', 'Seventeen', 'Eighteen', 'Nineteen', 'Twenty'];
const word = (n) => WORD[n] ?? String(n);
const low = (n) => word(n).toLowerCase();
const spoken = (s) => s.replace(/(\d) lb/g, '$1 pounds');
const long = (sec) => (sec === 60 ? 'One minute' : `${sec} seconds`);
const some = (n, one) => `${word(n)} ${one}${n === 1 ? '' : 's'}`;
const the = (v) => `the ${v.lift.name.toLowerCase()}`;

/** Which kind of change comes next. The screen keys its whole picture on this one word. */
export const change = (v) => (v.phase === 'setup' ? 'lift' : v.phase !== 'rest' ? null : !v.sameLift ? 'lift' : v.needsReady ? 'weight' : 'same');
/** Is the question about reps in the tank still open? It gives way to what's next after a while, answered or not. */
export const asking = (v) => v.askLeft && v.inPhase < 16 && !v.choice;
const fresh = (v) => v.stage === 'new';
/** The one thing to aim for in the next set of the same lift: the cues in turn, while the lift is new. */
const aim = (v) => (fresh(v) && v.sameLift && v.ahead.kind === 'work' && !v.gear ? v.cues[(v.ahead.set - 1) % v.cues.length] : null);
/** In the first set of a new lift, the coach's one cue takes this rep's place in the count. */
const CUE_REP = 3;
const firstStill = (v) => v.stills.findIndex((s) => s.say === v.lift.first);

/**
 * Lines the coach starts by itself while the lifter gets ready. In order; one waits for the last to end, then `gap`
 * seconds of silence. A line that would run into the count-in is dropped, not hurried.
 */
const prompt = (v, what) => (v.mic ? `Say: coach, ${what}.` : `Press ${what}.`);
const BEATS = {
  setup: [
    { id: 'lift', gap: 0.3, say: (v) => `First, ${the(v)}.` },
    { id: 'gear', gap: 0.3, when: (v) => v.ahead.weight, say: (v) => v.gear },
    { id: 'hold', gap: 0.4, when: (v) => v.stage !== 'seasoned', say: (v) => v.lift.hold },
    { id: 'place', gap: 0.8, when: fresh, say: (v) => fam(v).place },
    { id: 'first', gap: 0.8, when: (v) => v.stage === 'getting', say: (v) => `${v.lift.first}.` },
    { id: 'ready', gap: 1.5, when: (v) => v.stage !== 'seasoned', say: (v) => prompt(v, 'ready') },
    { id: 'again', gap: 30, say: (v) => prompt(v, 'ready') },
  ],
  rest: [
    { id: 'tank', gap: 0.5, when: asking, say: () => 'How many left in the tank?' },
    { id: 'next', gap: 0.5, when: (v) => !asking(v), say: (v) => ({
      lift: `Next, ${the(v)}.`,
      weight: `Same lift, ${v.ahead.weight > v.step.weight ? 'heavier' : 'lighter'}.`,
      same: v.ahead.set === v.ahead.of ? `One more set: ${v.target}.` : `Same again: ${v.target}.`,
    })[change(v)] },
    { id: 'gear', gap: 0.6, when: (v) => v.gear && v.ahead.weight && !v.readyNoted, say: (v) => v.gear },
    { id: 'place', gap: 2, when: (v) => !v.sameLift && fresh(v), say: (v) => fam(v).place },
    { id: 'hold', gap: 2, when: (v) => !v.sameLift && v.stage !== 'seasoned', say: (v) => v.lift.hold },
    { id: 'reps', gap: 1.5, when: (v) => v.needsReady && !v.readyNoted, say: (v) => (v.ahead.kind === 'warmup' ? `Just a warm-up: ${low(v.target)}.` : `${word(v.target)} reps.`) },
    { id: 'ready', gap: 2, when: (v) => v.needsReady && !v.readyNoted, say: (v) => (change(v) === 'weight' && v.ahead.pair === 'dials' ? `When both read ${v.ahead.weight}, ${v.mic ? 'say: coach, ready' : 'press ready'}.` : prompt(v, 'ready')) },
    { id: 'aim', gap: 1.5, when: (v) => aim(v) && v.restLeft <= 24 && !v.answer && !v.asked && !asking(v), say: (v) => `This time: ${aim(v).toLowerCase()}.` },
    { id: 'over', gap: 1, when: (v) => v.needsReady && v.inPhase > v.restSec + 60 && !v.choice, say: (v) => `A minute over. ${prompt(v, 'ready')}` },
  ],
};

const EFFORT = (n) => (n <= 1 ? [`${word(n)} left.`, EVERY.effort] : n >= 4 ? [`${word(n)} left. Slow it down.`, EVERY.tempo] : [`${word(n)} left.`]);

/** The coach: says the script through the workout's own voice, and keeps the same time when the voice is off. */
export class Coach {
  constructor() { this.until = 0; this.said = new Set(); this.place = ''; this.last = null; this.held = null; }

  /** One or more lines, one after the other. cut: drop what is being said; the moment matters more. */
  say(w, lines, { cut = false } = {}) {
    for (const [k, line] of [lines].flat().entries()) {
      const text = spoken(line);
      w.say(text, { cut: cut && k === 0 });
      const from = cut && k === 0 ? w.ms : Math.max(w.ms, this.until);
      this.until = from + 300 + (text.length / 14) * 1000; // how long core gives it
      this.last = { text, from, to: this.until };
    }
  }

  /** Stop talking: the lifter is. */
  hush(w) { w.queue = []; w.saying = null; globalThis.speechSynthesis?.cancel?.(); this.until = w.ms; this.last = null; }

  /** What an event of the workout makes the coach say. */
  hear(e, w) {
    const v = w.view();
    const cut = { cut: true };
    const on = {
      open: () => this.say(w, `${some(v.setsTotal, 'set')}. Done by ${v.finishWall}.`),
      learn: () => this.say(w, [...(e.k === 0 ? ['Slowly, with me.'] : []), `${v.stills[e.k].say}.`, ...(e.k === v.stills.length - 1 ? [`Now ${low(v.target)}.`] : [])], cut),
      count: () => this.say(w, `${word(e.n)}.`, cut),
      go: () => this.say(w, 'Go.', cut),
      hold: () => { if (this.cueRep(v, e.rep) && e.still === firstStill(v)) this.say(w, `${v.lift.first}.`, cut); },
      rep: () => {
        if (e.n >= e.of || (this.cueRep(v, e.n) && e.n < e.of - 1)) return; // the last number belongs to "finished"
        this.say(w, e.n === e.of - 1 ? `${word(e.n)}. Last one.` : `${word(e.n)}.`, cut);
      },
      finished: () => {
        this.say(w, `${word(v.target)}. ${v.next ? "That's the set." : "That's the last one."}`, cut);
        if (v.i === 0 && v.stage === 'new') this.say(w, prompt(v, 'done'));
        if (this.held) { this.say(w, this.held); this.held = null; }
      },
      'still-there': () => this.say(w, `Finished? ${prompt(v, 'done')}`),
      rest: () => this.say(w, v.sameLift ? `Rest. ${long(v.restSec)}.` : `${LIFT[v.step.ex].name} done. Rest, ${long(v.restSec)}.`, cut),
      'left-logged': () => this.say(w, EFFORT(e.n), cut),
      ten: () => { if (!v.needsReady) this.say(w, `Ten seconds. ${fam(v).up}`); else if (v.readyNoted && w.ms - this.noted > 4000) this.say(w, 'Ten seconds.'); },
      waiting: () => this.say(w, `That's your rest. ${prompt(v, 'ready')}`),
      'ready-early': () => { this.noted = w.ms; this.say(w, `${v.restLeft <= 20 ? some(Math.max(1, v.restLeft), 'second') : long(v.restLeft)}, then we go.`, cut); },
      behind: () => this.say(w, `${some(e.min, 'minute')} behind. Shorter rests, or keep going?`, cut),
      settled: () => this.say(w, `${e.how === 'shorter' ? 'Shorter rests' : 'Keep going'}. Done by ${v.finishWall}.`, cut),
      asked: () => { if (v.phase !== 'set') { this.hush(w); } },
      answer: () => { if (v.phase === 'set' || v.phase === 'count') this.held = e.a; else this.say(w, e.a); },
      show: () => { this.shownAt = w.ms; if (e.on) this.say(w, v.cues.map((c) => `${c}.`), cut); },
      end: () => this.say(w, e.early ? `Stopping there. ${some(v.setsDone, 'set')} done.` : `All ${low(v.setsDone)} sets done. ${minutes(v)}.`, cut),
    }[e.type];
    on?.();
  }

  cueRep(v, n) { return fresh(v) && v.step.new && n === CUE_REP; }

  /** Between events: the next line of the script that fits here. Called with every view; the clock is the workout's. */
  tick(v, w) {
    const place = `${v.phase}${v.i}`;
    if (place !== this.place) { this.place = place; this.said.clear(); }
    const quiet = (w.ms - this.until) / 1000;
    if (quiet < 0 || v.asked || v.showing) return;
    const room = v.phase === 'rest' && !v.needsReady ? v.restLeft - 10.5 : 99; // "ten seconds" always has its place
    const beat = (BEATS[v.phase] ?? []).find((b) => !this.said.has(b.id) && (!b.when || b.when(v)));
    if (!beat || quiet < beat.gap || (v.phase === 'rest' && asking(v) && beat.id !== 'tank') || (v.choice && beat.id !== 'over')) return;
    const text = beat.say(v);
    if (text.length / 14 > room) return;
    this.said.add(beat.id);
    this.say(w, text);
  }

  /** What is being said now, with how far through it is (0 to 1), or null. */
  now(ms) { const l = this.last; return l && ms >= l.from && ms < l.to ? { ...l, k: (ms - l.from) / (l.to - l.from) } : null; }
}
const minutes = (v) => some(Math.max(1, Math.round(v.elapsed / 60)), 'minute');

/** The one lane for words: { q: the lifter's question, main, sub }. Never more than the moment needs; a set has one cue at most. */
export function lane(v, shownAt = 0) {
  if (v.choice) return { main: `${v.behindMin} minutes behind. Shorter rests, or keep going?`, tone: 'act' };
  if (v.phase !== 'set' && v.asked) return { q: v.asked, main: '' };
  const reps = `${v.target} reps`;
  if (v.showing && !(v.answer?.at > shownAt)) return { main: v.cues.map((c) => `${c}.`).join(' ') };
  if (v.phase !== 'set' && v.phase !== 'count' && v.answer) return { q: v.answer.q, main: v.answer.a };
  switch (v.phase) {
    case 'setup': return v.stage === 'seasoned' ? { main: `${v.gear} ${reps}.` } : { main: `${v.ahead.weight ? `${v.gear} ` : ''}${v.lift.hold}`, sub: fresh(v) ? fam(v).place : `${v.lift.first}.` };
    case 'learn': return { main: v.stills[v.learnAt].say, big: true };
    case 'count': return { main: reps, big: true };
    case 'set':
      if (v.rep === v.target && v.target > 1) return { main: 'Last one', big: true };
      return fresh(v) && v.step.new ? { main: v.lift.first, big: true, quiet: v.atStill !== firstStill(v) } : { main: '' };
    case 'finished': return v.inPhase >= 20 ? { main: 'Finished?', big: true } : { main: v.next ? "That's the set." : "That's the last one.", big: true };
    case 'rest':
      if (asking(v)) return { main: 'How many left in the tank?' };
      if (v.readyNoted) return { main: `Ready. ${reps}${v.ahead.weight ? ` at ${v.ahead.weight} lb` : ''}.` };
      if (change(v) === 'same') return { main: `${v.ahead.set === v.ahead.of ? 'One more set' : 'Same again'}: ${reps}.`, sub: aim(v) };
      return { main: v.gear, sub: change(v) === 'weight' ? `Then ${reps}.` : v.stage === 'seasoned' ? `Then ${reps}.` : `${v.lift.hold} ${fresh(v) ? fam(v).place : `${v.lift.first}.`}` };
    default: return { main: v.setsDone === v.setsTotal ? `All ${low(v.setsDone)} sets done.` : `${some(v.setsDone, 'set')} done.` };
  }
}

/**
 * What the lifter can say now. The label IS the line: say what you see, or press it. `lead` is the one expected.
 */
export function replies(v) {
  if (v.choice) {
    const saves = Math.round((v.finishAt - v.finishShort) / 1000);
    return [{ do: 'shorter', label: 'shorter rests', note: saves >= 5 ? `\u2212${clock(saves)}` : '', lead: true }, { do: 'keep', label: 'keep going', lead: true }];
  }
  const show = { do: 'show', label: v.showing ? 'hide' : 'show me' };
  switch (v.phase) {
    case 'setup': return [{ do: 'ready', label: 'ready', lead: true }, show];
    case 'learn': return [{ do: 'next', label: 'next' }];
    case 'set': return [{ do: 'done', label: 'done', plain: 'Set done' }];
    case 'finished': return [{ do: 'done', label: 'done', plain: 'Set done', lead: true }];
    case 'rest':
      if (asking(v)) return [0, 1, 2, 3, 4].map((n) => ({ do: 'left', n, label: n === 4 ? '4+' : String(n), bare: true }));
      return [...(v.readyNoted ? [] : [{ do: 'ready', label: 'ready', plain: v.needsReady ? 'Ready' : 'Go now', lead: v.needsReady }]), show];
    default: return [];
  }
}
/** A question worth asking, offered once the coach has said its piece. Only where it can be heard. */
export const hint = (v) => (v.mic && v.phase === 'rest' && !asking(v) && !v.choice && !v.asked && !v.answer && !v.waiting && v.sameLift && v.stage !== 'seasoned' ? fam(v).ask : null);
