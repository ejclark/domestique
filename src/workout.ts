/**
 * Runs a structured workout on top of the coach: moves the coach's band
 * at each step, says what's next, draws the workout strip, calls out a
 * rest ridden too hard, and puts pivot choices on screen (in place of the
 * watch line) with big tap buttons. If nobody taps, the plan carries on.
 *
 * Choices are answered by the legs too (pivots.ts), and every answer and
 * finished interval nudges the difficulty of the rest of the ride
 * (difficulty.ts). An interval's own verdict is said as the rest starts,
 * with its numbers ("Strong one: it averaged 249 watts, 9 over the band,
 * so targets go up 1 percent."); a choice's shift is said as the next
 * interval starts.
 *
 * Like car navigation, each change gets a heads-up 10 s before ("Interval
 * 2 in 10 seconds, 212 to 240 watts"), a countdown tick into an interval,
 * and a short line with a chime as it starts ("Go. 212 to 240 watts.").
 * Each of those also buzzes (haptics.ts), so a step change can be felt.
 *
 * The rider's own steady band is kept aside while a plan runs and put
 * back when the ride ends.
 */

import { effortKind } from './heart-guard.ts';
import { PLANS, Plan, bandOf, stepName, targetOf, quickSteps, QUICK_PACE } from './plan.ts';
import { workoutStartLead } from './bookends.ts';
import { pivotFor, hotInRest, legsAnswer } from './pivots.ts';
import { PlanStrip } from './strip.ts';
import { reservePct, vo2Ms } from './zone-panel.ts';
import { clock } from './zones.ts';
import { Difficulty, repVerdict, shiftText, reasonText } from './difficulty.ts';
import { startLevel, useCarry } from './carry.ts';
import { says } from './says.ts';
import { buzz, stepBuzz } from './haptics.ts';
import { speechMs } from './director.ts';
import { StepLog, storyRows, storyHtml, freeRows, BLOCK_MS, stepVerdict } from './story.ts';
import { missAfter, missSpoken } from './missed.ts';
import { effortWords } from './instructions.ts';
import { fading, FADE_LEFT_MS, FADING_SAID, headsUpName, roomLeft, learnedSaid, RecoveryWatch, halfwaySaid, midDue, LAST_MINUTE_SAID } from './arc.ts';
import { restCard, renderRest } from './rest-view.ts';
import { finishedWork, knownPlace, putBack } from './ride-place.ts';
import { ridePick, pickRide } from './ride-pick.ts';


const $ = (id) => document.getElementById(id);
const OFFER_MS = 20000; // a choice stays up this long, then the plan carries on
const HOT_CUE_AFTER = 8000; // a rest ridden hard this long gets called out
const HOT_CUE_GAP = 45000;

/** "3 minutes", "90 seconds" (short odd lengths stay in seconds). */
export const mins = (ms) => {
  const sec = Math.round(ms / 1000);
  if (sec < 120 && sec % 60) return `${sec} seconds`;
  const m = Math.round(sec / 60);
  return `${m} minute${m === 1 ? '' : 's'}`;
};

/**
 * Heart rate takes 90-120 s to answer an effort (TrainerRoad, Power vs Heart
 * Rate; coach.ts), so by heart rate a work step is said as how it should
 * feel (Coggan's perceived exertion, instructions.ts effortWords) with the
 * band's top as the ceiling, and a rest is "spin easy" with no ceiling it can't
 * meet yet (H3: "Ease under 137 beats" was said 30 s after 171).
 */
const feelSaid = (step) => effortWords(step).replace('\u2013', ' to ');

const cap = (t) => t[0].toUpperCase() + t.slice(1);
/** "by feel: 4 to 5 out of 10", what to ride by while the coached sensor is lost, inside a longer line. */
const bySaid = (lost: {say: string}) => lost.say.replace(/^Go by/, 'by');

/** A rest's own line. @param hi the rest's ceiling */
export const restLine = (mode: 'hr'|'power', hi: number) => (mode === 'hr' ? 'Rest. Spin easy.' : `Rest. Ease under ${hi} watts.`);

/**
 * The "Go." line as an interval starts (after a heads-up), or a rest's line.
 * @param room by heart rate, the last one stayed well under its ceiling (arc.ts roomLeft)
 * @param lost what to ride by with the coached sensor gone: the screen shows that, so it is said too
 */
export function goLine(step: Loose, mode: 'hr'|'power', lo: number, hi: number, room: boolean = false, lost: ReturnType<typeof import('./spotlight.ts').fallbackTarget> = null) {
  if (lost) return step.kind === 'rest' && lost.by === 'feel' ? 'Rest. Spin easy.' : `${step.kind === 'rest' ? 'Rest' : 'Go'}. ${cap(bySaid(lost))}.`;
  if (step.kind === 'rest') return restLine(mode, hi);
  const feel = mode === 'hr' ? feelSaid(step) : '';
  // a ceiling, not a goal: "heart rate up to 181" is heard as "bring it up to 181" (critics, ADR 0094)
  if (feel) return `Go. ${room ? 'A bit harder than the last one' : `Feel ${feel}`}. Stay under ${hi} beats.`;
  return `Go. ${lo} to ${hi} ${mode === 'hr' ? 'beats' : 'watts'}.`;
}

/** An interval with this many seconds of silent strap has no peak to go by. */
const DEAF_REP_S = 10;
/** An interval with more than this share of it unread has no average to grade. A design choice, not a sourced number. */
const BLIND_REP = 0.25;

/**
 * The heads-up's "then ..." for the next step: what to do, not only the numbers.
 * "then" ties the action to the change, so nobody eases off 10 s early (round 4 check);
 * A rest says how long it is, so the rider can decide what to spend now; its ceiling waits for its own line ten seconds later.
 */
export function headsUpRange(next, mode, lo, hi, lost = null) {
  const unit = mode === 'hr' ? 'beats' : 'watts';
  if (next.kind === 'rest') return next.ms >= 1000 ? `You get ${mins(next.ms)}.` : '';
  const feel = next.kind === 'work' && mode === 'hr' ? feelSaid(next) : '';
  // how long, because the rider paces by it: neither line of a 20-minute effort said it was one (critics, ADR 0094)
  const long = next.kind === 'work' && next.ms >= 1000 ? `, for ${mins(next.ms)}` : '';
  if (lost) return `Then ${bySaid(lost)}${long}.`;
  if (feel) return `Then ${feel.replace(' of ', ' out of ')}${long}.`;
  return `Then ${lo} to ${hi} ${unit}${long}.`;
}

/**
 * The workout's last line reports what was done, never praises (H3: "Nice
 * work" at 31% in band). By power, how many finished intervals hit their
 * band (story.ts stepVerdict); by heart rate, how many were ridden, since
 * heart rate lags too much to grade an interval.
 * learned (arc.ts learnedSaid) adds one thing from this ride's own numbers.
 * */
export function doneLine({ mode, checks, ridden = checks.length, reps, learned = '' }: {mode: 'hr'|'power', checks: {watts: number, band: [number, number]}[], ridden?: number, reps: number, learned?: string}) {
  const close = `${learned} Ride easy as long as you like.`;
  const of = (n) => (n < reps ? `, of ${reps} planned` : '');
  if (mode === 'power' && checks.length) {
    const n = checks.length;
    const ok = checks.filter((c) => stepVerdict('work', c.watts, c.band) === 'ok').length;
    return `Workout done: ${ok === n ? `all ${n}` : `${ok} of ${n}`} interval${n === 1 ? '' : 's'} on target${of(n)}.${close}`;
  }
  if (!ridden) return `Workout done.${close}`;
  return `Workout done: ${ridden === reps ? `all ${ridden}` : `${ridden} of ${reps}`} interval${reps === 1 ? '' : 's'} ridden.${close}`;
}

export class Workout {
  declare lost: any; declare say: any; declare tone: any; declare onBand: any; declare storage: any; declare key: string;
  declare plan: any; declare strip: any; declare stopped: any; declare coach: any; declare demo: boolean;
  declare running: string; declare saved: any; declare trace: any[]; declare log: any; declare free: any;
  declare freeMs: number; declare lastAt: number; declare hotSince: any; declare lastHotCue: any; declare offered: Set<any>;
  declare gained: any; declare recovery: any; declare repHrMax: any; declare hrPeak: any; declare roomy: boolean;
  declare lastVerdict: string; declare streak: any; declare level: any; declare shift: number; declare why: any;
  declare whyLabel: any; declare whyText: string; declare lastDelta: any; declare restFrom: any; declare repSum: number;
  declare repN: number; declare repW: any[]; declare repDeaf: number; declare repBlind: number; declare mid: any;
  declare vo2At: number; declare warned: boolean; declare lastTick: any; declare stepUntil: any; declare lastLive: any;
  declare liveHr: any; declare offer: any; declare offerUntil: any; declare held: number[];
  /**
   * @param hooks lost: what a step is ridden by while the coached sensor is gone, else null
   */
  constructor({ say, tone = () => {}, onBand, storage, lost = () => null }: {say: (text: string, kind?: string) => boolean, tone?: (kind: string) => void, onBand: () => void, storage: Storage,   lost?: (step: Loose) => ReturnType<typeof import('./spotlight.ts').fallbackTarget>|null}) {
    this.lost = lost;
    this.say = say;
    this.tone = tone;
    this.onBand = onBand;
    this.storage = storage;
    this.key = ridePick(storage).key;
    this.plan = null;
    this.strip = $('plan-strip') ? new PlanStrip($('plan-strip')) : null;
    this.wire();
    this.showPicker();
    // he took the ride that last night's sleep offers (start-steps.ts); a ride under way keeps its workout
    globalThis.addEventListener?.('ride-pick', () => { if (!this.coach) { this.key = ridePick(storage).key; this.showPicker(); } });
    globalThis.addEventListener?.('ride-view', () => this.renderStory(false, this.lastLive));
  }

  /** Plan picker buttons in the Adjust panel, and the pivot buttons. */
  wire() {
    document.querySelectorAll('[data-plan]').forEach((b) =>
      b.addEventListener('click', () => {
        this.key = b.dataset.plan;
        pickRide(this.storage, this.key);
        this.showPicker();
        if (this.coach) this.start(this.coach, Date.now(), this.demo);
      }),
    );
    ['a', 'b'].forEach((k, i) => $(`pivot-${k}`)?.addEventListener('click', () => this.choose(i)));
    $('plan-level')?.addEventListener('click', () => this.resetLevel());
  }

  showPicker() {
    document.querySelectorAll('[data-plan]').forEach((b) => (b.dataset.on = String(b.dataset.plan === this.key)));
  }

  /**
   * Start the chosen plan (Steady runs none).
   * @param demo demo rides run the quick version of the plan
   * @param key plan to run; the picked one by default
   * @param played a demo that stops early: how many intervals it plays
   * @returns true when a plan is running
   */
  start(coach: import('./coach.ts').Coach, now: number, demo: boolean = false, key: string = this.key, played?: number): boolean {
    const again = this.saved && this.plan && this.running === key ? this.level.start : null; // the same workout begun over mid-ride starts where it did
    this.stopped = null;
    this.coach = coach;
    this.demo = demo;
    this.running = key;
    if (globalThis.document?.body) document.body.dataset.wtype = PLANS[key]?.type ?? 'free'; // views can tune per workout type (plan.ts WORKOUT_TYPES)
    this.saved ??= { low: coach.low, high: coach.high };
    this.clearOffer();
    const full = PLANS[key].steps;
    this.plan = !full.length ? null : demo ? new Plan(quickSteps(full), QUICK_PACE) : new Plan(full);
    this.trace = [];
    this.log = new StepLog(); // Data's interval-by-interval story
    this.free = new StepLog(); // or, with no plan, the ride ten minutes at a time
    this.freeMs = 0;
    this.lastAt = now;
    this.hotSince = null;
    this.lastHotCue = -Infinity;
    this.offered = new Set();
    this.gained = '';
    this.recovery = new RecoveryWatch(); // heart rate coming down in each rest, said by beats (arc.ts)
    this.repHrMax = 0;
    this.hrPeak = 0;
    this.roomy = false;
    this.lastVerdict = null;
    this.streak = 1;
    const last = $('m-vo2-last');
    if (last) last.textContent = '';
    // demo rides start as written and leave no level behind
    // where the last ride of it ended is used only when the rider said so on its card (carry.ts)
    this.level = new Difficulty(demo ? 1 : again ?? startLevel(this.storage, key));
    if (!demo) useCarry(this.storage, key);
    this.shift = 0;
    // a carried level says so on screen, not only in the start line (H4)
    this.why = this.level.level === 1 ? null : 'carried';
    this.whyLabel = null;
    this.whyText = null;
    this.lastDelta = undefined;
    this.plan?.setLevel(this.level.level, true);
    document.body.dataset.plan = this.plan ? 'on' : 'off';
    if (!this.plan) {
      this.restoreBand(now);
      return false;
    }
    const carried = this.level.level === 1 ? '' : `Starting at ${this.level.label().replace('%', ' percent')}, where your last one ended. `;
    this.enterStep(now, workoutStartLead(demo ? demoLead(this.plan.reps(), played) : `${PLANS[key].name}. ${carried}`));
    return true;
  }

  /** The running workout's name ("3 × 8 min threshold"), or null on a free ride. */
  planName() {
    return this.plan && this.running ? PLANS[this.running]?.name ?? null : null;
  }

  /** Average watts of each finished work interval, in order (to race next time; last-time.ts). */
  intervalAverages() {
    return this.plan && this.log ? finishedWork(this.plan, this.log).map((d) => d.watts) : [];
  }

  /**
   * Each finished work interval's average watts and its power target, in
   * order: the "productive" headline counts how many hit it (purpose.ts).
   * */
  intervalChecks(ftp: number): {watts: number, band: [number, number]}[] {
    return this.plan && this.log ? finishedWork(this.plan, this.log).map(({ step, watts }) => ({ watts, band: bandOf(step, 'power', ftp) })) : [];
  }

  /** The workout's closing report (doneLine), from the intervals finished. */
  doneText() {
    const ridden = this.plan.steps.filter((st, i) => st.kind === 'work' && (this.plan.done || i < this.plan.idx)).length;
    const checks = this.intervalChecks(this.coach.anchors.power);
    const learned = learnedSaid({ mode: this.coach.mode, checks, fastest: this.recovery?.fastest() ?? null, peak: this.hrPeak });
    return doneLine({ mode: this.coach.mode, checks, ridden, reps: this.plan.reps(), learned });
  }

  /** The rep of the last interval before the current step, or 0. */
  lastRep() {
    for (let i = this.plan.idx - 1; i >= 0; i--) if (this.plan.steps[i].kind === 'work') return this.plan.steps[i].rep ?? 0;
    return 0;
  }

  /** The ride ended: put the rider's own band back. What was running is kept a while, for a Stop taken back (carryOn). */
  stop() {
    const { coach } = this;
    this.stopped = coach && {
      own: { coach, plan: this.plan, saved: this.saved, free: this.free },
      band: [coach.low, coach.high],
      step: { ceilingOnly: coach.ceilingOnly, effort: coach.effort, step: coach.step },
      wtype: document.body.dataset.wtype,
    };
    if (this.coach) this.restoreBand(Date.now());
    if (this.plan && !this.demo) this.level.save(this.storage, this.running);
    this.coach = null;
    this.plan = null;
    this.saved = null;
    this.clearOffer();
    document.body.dataset.plan = 'off';
    const chip = $('level-chip');
    if (chip) chip.textContent = '';
    const story = $('story');
    if (story) story.innerHTML = '';
    this.free = null;
    if (globalThis.document?.body) delete document.body.dataset.wtype;
    renderRest(null);
  }

  /** Stop was an accident: the same step, band and intervals go on from here. @returns false with nothing to carry on */
  carryOn(now: number): boolean {
    const was = this.stopped;
    if (!was) return false;
    this.stopped = null;
    Object.assign(this, was.own, { lastAt: now });
    Object.assign(this.coach, was.step);
    this.coach.retarget(...was.band, now);
    this.onBand();
    document.body.dataset.wtype = was.wtype;
    document.body.dataset.plan = this.plan ? 'on' : 'off';
    return true;
  }

  /**
   * Resume after the page closed: the workout goes on in the step, and with the intervals, it stood in. Nothing is
   * said here; the caller says where the ride stands. A free ride, or a place this app no longer knows, starts free.
   * @param samples the ride so far
   * @returns true with a workout running again
   */
  pickUp(coach: import('./coach.ts').Coach, now: number, place: ReturnType<typeof import('./ride-place.ts').placeOf>, samples: Loose[]): boolean {
    const { say } = this;
    const known = knownPlace(place);
    this.say = () => false;
    if (place?.own) this.saved = { low: place.own[0], high: place.own[1] }; // theirs to go back to, whether or not the workout is still known
    try {
      this.start(coach, now, Boolean(place?.quick), known ? place.plan : 'steady');
      if (known) putBack(this, now, place, samples);
      if (!this.plan) this.freeRidden(samples);
    } finally {
      this.say = say;
    }
    return known;
  }

  /** A free ride's story so far, ten minutes at a time. */
  freeRidden(samples) {
    for (const s of samples.filter((x) => !x.held)) {
      this.freeMs += 1000; // one reading a second
      const i = Math.floor(this.freeMs / BLOCK_MS);
      this.free.add(i, s, [0, Infinity], 'free', this.freeMs - i * BLOCK_MS);
    }
  }

  restoreBand(now) {
    if (this.coach) {
      this.coach.ceilingOnly = false;
      this.coach.effort = 'steady'; // back to a steady ride (heart-guard.ts effortKind)
      this.coach.step = null;
    }
    if (!this.saved || !this.coach) return;
    this.coach.retarget(this.saved.low, this.saved.high, now);
    this.onBand();
  }

  /** Point the coach at the current step's band and say it. */
  enterStep(now, lead = '') {
    const step = this.plan.current();
    if (!step) return;
    // the rest view's facts about the interval just ridden, kept before its counters reset (rest-view.ts)
    const before = this.plan.steps[this.plan.idx - 1];
    this.restFrom = step.kind === 'rest' && before?.kind === 'work'
      ? { rep: before.rep, watts: this.log?.avg(this.plan.idx - 1)?.watts ?? null, band: bandOf(before, 'power', this.coach.anchors.power), peak: this.repHrMax || null, hrEnd: this.liveHr ?? null }
      : null;
    this.repSum = 0;
    this.repN = 0;
    this.repW = []; // this interval's power, one a second (arc.ts fading)
    this.repHrMax = 0;
    this.repDeaf = 0; // its seconds with no heart rate read
    this.repBlind = 0; // and with no power read
    this.mid = { half: false, last: false }; // the in-interval lines said this step (arc.ts midDue)
    this.vo2At = vo2Ms();
    const gained = this.gained ?? '';
    this.gained = '';
    if (step.kind === 'work') {
      this.plan.setLevel(this.level.level, true);
      lead += shiftText(this.shift);
      this.shift = 0;
    }
    const anchor = this.coach.mode === 'hr' ? this.coach.anchors.hr : this.coach.anchors.power;
    const [lo, hi] = bandOf(step, this.coach.mode, anchor);
    this.coach.ceilingOnly = step.kind === 'rest';
    this.coach.effort = effortKind(step); // what a heart rate near max means in this step (heart-guard.ts)
    this.coach.step = step;
    this.coach.retarget(lo, hi, now);
    this.onBand();
    // by heart rate, each rest reports how fast the beats came down (A-3)
    if (this.coach.mode === 'hr' && step.kind === 'rest') this.recovery?.start(this.lastRep(), hi, step.ms);
    else this.recovery?.stop();
    this.offered = new Set();
    this.hotSince = null;
    const mode = this.coach.mode;
    const lost = this.lost(step);
    const warned = this.warned;
    this.warned = false;
    this.lastTick = null;
    buzz(stepBuzz(step.kind));
    if (warned) {
      // the heads-up said what's coming: now just the go
      this.tone('go');
      const go = step.kind === 'work' || step.kind === 'rest' ? goLine(step, mode, lo, hi, this.roomy, lost) : `${stepName(step, this.plan.reps())}. ${lost ? cap(bySaid(lost)) : `${lo} to ${hi} ${mode === 'hr' ? 'beats' : 'watts'}`}.`;
      this.sayStep(now, `${lead}${go}${gained}`);
      return;
    }
    const name = stepName(step, this.plan.reps());
    if (lost) return this.sayStep(now, `${lead}${name}. ${mins(step.ms)}, ${bySaid(lost)}.${gained}`);
    // by heart rate an interval is said by feel with its ceiling, a rest with heart rate's window to come down (H3)
    const feel = mode === 'hr' && step.kind === 'work' ? feelSaid(step) : '';
    if (feel) return this.sayStep(now, `${lead}${name}. ${mins(step.ms)}, feel ${feel}. Stay under ${hi} beats.${gained}`);
    if (mode === 'hr' && step.kind === 'rest') return this.sayStep(now, `${lead}${name}, ${mins(step.ms)}. Spin easy.${gained}`);
    const what = mode === 'hr' ? `heart rate ${lo} to ${hi}` : `${lo} to ${hi} watts`;
    this.sayStep(now, `${lead}${name}. ${mins(step.ms)} at ${what}.${gained}`);
  }

  /**
   * A step's own line. A rest ridden hot waits for it to finish rather than
   * trying each second over it (each try a dropped line); it's heard as soon
   * as this line ends, as before.
   */
  sayStep(now, text) {
    if (this.say(text)) this.stepUntil = now + speechMs(text);
  }

  /**
   * The ghost (Lab): the previous interval's power, by ms into the step, and how
   * far into this interval you are. Null outside an interval or on the first.
   * */
  ghost(): {pts: [number, number|null, number|null][], at: number}|null {
    const step = this.plan?.current();
    if (!step || step.kind !== 'work' || !this.log) return null;
    let prev = -1;
    for (let i = this.plan.idx - 1; i >= 0; i--) if (this.plan.steps[i].kind === 'work') { prev = i; break; }
    if (prev < 0) return null;
    return { pts: this.log.points(prev), at: step.ms - this.plan.left() };
  }

  /** The interval's target as the screen has it, his own changes in it, in words: "190 to 210 watts"; '' in a rest, and once the next step has been named: then that one is the news. */
  target() {
    const step = this.plan && !this.plan.done && !this.warned ? this.plan.current() : null;
    if (step?.kind !== 'work') return '';
    const { mode, low, high } = this.coach;
    return mode === 'hr' ? `under ${high} beats` : `${low} to ${high} watts`;
  }

  /** Target watts for the demo rider to follow, or null with no plan. */
  targetWatts() {
    const step = this.plan?.current();
    if (!step || !this.coach) return null;
    const mid = (s) => bandOf(s, 'power', this.coach.anchors.power).reduce((a, b) => a + b) / 2;
    const next = this.plan.next();
    return {
      watts: mid(step), kind: step.kind, rep: step.rep ?? 0, reps: this.plan.reps(),
      left: this.plan.left(), ms: step.ms, nextWatts: next?.kind === 'work' ? mid(next) : null,
    };
  }

  /**
   * Once a second while riding.
   * */
  tick({ now, live, phase }: {now: number, live: Loose, phase: string}) {
    if (!this.plan && this.coach && this.free) {
      // a free ride: no plan, but the same story in ten-minute blocks (how Eric rides)
      const dt = Math.min(now - (this.lastAt ?? now), 5000);
      this.lastAt = now;
      if (phase !== 'stopped') {
        this.freeMs += dt;
        const i = Math.floor(this.freeMs / BLOCK_MS);
        this.free.add(i, live, [0, Infinity], 'free', this.freeMs - i * BLOCK_MS);
      }
      this.lastLive = live;
      this.renderStory(false, live);
      return;
    }
    if (!this.plan || !this.coach) return;
    const dt = Math.min(now - this.lastAt, 5000);
    this.lastAt = now;
    const moving = phase !== 'stopped';
    const wasDone = this.plan.done;
    const prev = this.plan.current();
    // an open choice is answered by the legs (a tap still works)
    if (this.offer && moving) {
      const ending = this.plan.left() <= dt;
      const answer = legsAnswer(this.offer, this.held, live.watts, ending);
      if (answer !== null) this.choose(answer, false, true);
    }
    if (this.plan.tick(dt, moving)) {
      this.clearOffer();
      this.finishStep(prev);
      if (this.plan.done && !wasDone) {
        // ridden on after the plan: a steady ride for a heart rate near max, as the watch line judges it (the
        // spotlight reads no step), so the coach, the voice and the screen agree on easing off
        this.coach.effort = effortKind(null);
        this.coach.step = null;
        buzz('done');
        this.say(this.doneText());
      }
      else this.enterStep(now);
    }
    const anchors = this.coach.anchors;
    const step = this.plan.current();
    if (moving && step?.kind === 'work' && Number.isFinite(live.watts)) {
      this.repSum += live.watts;
      this.repN += 1;
      this.repW.push(live.watts);
    }
    if (!moving) this.repW = []; // seconds from before a stop say nothing about fading after it
    if (moving && step?.kind === 'work' && !Number.isFinite(live.hr)) this.repDeaf += 1;
    if (moving && step?.kind === 'work' && !Number.isFinite(live.watts)) this.repBlind += 1;
    if (moving && step?.kind === 'work' && Number.isFinite(live.hr)) {
      this.repHrMax = Math.max(this.repHrMax, live.hr);
      this.hrPeak = Math.max(this.hrPeak, live.hr);
    }
    if (Number.isFinite(live.hr)) this.liveHr = live.hr;
    const rf = !this.plan.done && step?.kind === 'rest' ? this.restFrom : null;
    renderRest(rf ? restCard({ kind: 'rest', mode: this.coach.mode, ...rf, reps: this.plan.reps(), ceiling: bandOf(step, 'hr', anchors.hr)[1], hrNow: live.hr }) : null);
    if (moving && step?.kind === 'work' && !this.plan.done && this.mid) {
      // inside a long interval: halfway with time left, and the last minute of the last one (round 2 listeners)
      const due = says('mid', this.storage) && midDue({ ms: step.ms, leftMs: this.plan.left(), last: step.rep === this.plan.reps() && this.plan.reps() > 1, saidHalf: this.mid.half, saidLast: this.mid.last });
      // out of the band, the nudge is the line that matters: a halfway would hold it back 15 s (voice eval V-4)
      const inBand = this.coach.zoneOf(this.coach.mode === 'hr' ? live.hr : live.watts) === 'in';
      if (due === 'half' && inBand && this.say(halfwaySaid({ leftMs: this.plan.left() }), 'report')) this.mid.half = true;
      if (due === 'last' && this.say(LAST_MINUTE_SAID, 'report')) this.mid.last = true;
      // by heart rate the legs can fade a minute before the beats show it; with the heart near its ceiling, easing is right
      const room = this.coach.mode === 'hr' && !this.coach.hot && roomLeft(live.hr, bandOf(step, 'hr', anchors.hr)[1]);
      if (room && !this.mid.fade && this.plan.left() > FADE_LEFT_MS && fading(this.repW) && this.say(FADING_SAID, 'nudge')) this.mid.fade = true;
    }
    // the recovery report belongs before the heads-up: after it, the next interval is the only news (quick demo)
    if (step?.kind === 'rest' && !this.plan.done && this.plan.left() > 12000) {
      const back = this.recovery?.tick(dt, live.hr);
      if (back) this.say(back, 'report');
    }
    if (moving && step) {
      const f = live.watts !== null && live.watts !== undefined ? live.watts / anchors.power : live.hr ? (live.hr / anchors.hr) * 1.2 : null;
      if (f !== null) this.trace.push({ t: this.plan.elapsed(), f, step: this.plan.idx });
    }
    if (moving && step && !this.plan.done) this.log.add(this.plan.idx, live, bandOf(step, 'power', anchors.power), step.kind, step.ms - this.plan.left());
    this.watchHot(now, live, step);
    // mid-interval choices are unsourced coaching, so they wait in Lab
    if (!this.offer && moving && !this.plan.done && document.body.dataset.labPivots === 'on') {
      const hotMs = this.hotSince === null ? 0 : now - this.hotSince;
      const offer = pivotFor({ plan: this.plan, live, anchors, reservePct: reservePct(), hotMs, offered: this.offered });
      if (offer) this.showOffer(offer, now);
    }
    if (this.offer && now > this.offerUntil) this.choose(1, true);
    if (moving) this.headsUp(); // after the offers: a choice near the end comes first
    this.render(step, live);
  }

  /** Heads-up 10 s before a change, and a countdown tick into an interval. */
  headsUp() {
    const next = this.plan.next();
    if (this.plan.done || !next || this.offer) return;
    const left = this.plan.left();
    if (!this.warned && left <= 10000 && left > 4000) {
      this.warned = true;
      const anchor = this.coach.mode === 'hr' ? this.coach.anchors.hr : this.coach.anchors.power;
      const lift = next.kind === 'work' && next.lift === undefined ? { ...next, lift: this.level.level } : next;
      const [lo, hi] = bandOf(lift, this.coach.mode, anchor);
      const range = headsUpRange(lift, this.coach.mode, lo, hi, this.lost(lift));
      this.tone('heads');
      buzz('heads');
      this.say(`${headsUpName(next, this.plan.reps())} in ${Math.round(left / 1000)} seconds. ${range}`.trim());
    }
    const sec = Math.ceil(left / 1000);
    if (next.kind === 'work' && sec <= 3 && sec >= 1 && sec !== this.lastTick) {
      this.lastTick = sec;
      this.tone('tick');
      buzz('tick');
    }
  }

  /**
   * A step just ended: an interval's average nudges the level. Coached by
   * heart rate, the rider rode the beats on the screen, so a watts verdict
   * ("under target") and a level change from it would grade them against a
   * target they weren't shown; only the VO2 credit is said.
   */
  finishStep(step) {
    if (step?.kind !== 'work') return;
    this.creditVo2(step);
    if (this.coach.mode !== 'hr' && this.repBlind > (this.repN + this.repBlind) * BLIND_REP) this.repN = 0; // ridden by feel: nobody knows how it went, so it moves no target and gets no verdict
    if (!this.repN && this.coach.mode !== 'hr') this.gained = '';
    if (!this.repN || this.coach.mode === 'hr') return;
    const band = bandOf(step, 'power', this.coach.anchors.power);
    const avg = this.repSum / this.repN;
    const kind = repVerdict(avg, band);
    // an interval's verdict moves the plan within the caps; two strong ones earn a kept raise (difficulty.ts)
    const delta = this.bump(kind, null, reasonText(kind, avg, band), true);
    const ftp = this.coach.anchors.power;
    // F-27, F-42: under its band, say whether it still counts and what to do next (missed.ts), so a rough one isn't left hanging
    const miss = missSpoken(avg, band, ftp, missAfter(this.plan.steps, this.plan.idx, (st) => bandOf(st, 'power', ftp)));
    // the VO2 credit's "stayed under, so it added little" says what the miss line just said
    const credit = miss && /stayed under/.test(this.gained ?? '') ? '' : (this.gained ?? '').replace(' That one', ' It');
    const more = this.plan.steps.slice(this.plan.idx + 1).some((s) => s.kind === 'work');
    if (delta && more) {
      // the plan moved: say why, in the interval's own numbers, as the change happens (task live-14)
      const pct = Math.round(Math.abs(delta) * 100);
      const why = `${kind === 'strong' ? 'Strong one' : 'Missed one'}: ${reasonText(kind, avg, band, 'voice')}, so targets ${delta > 0 ? 'go up' : 'ease'} ${pct} percent.`;
      this.gained = ` ${why}${miss}${credit}`;
      return;
    }
    // the interval's average, said with the next line, as TrainerRoad shows after each interval
    const v = stepVerdict('work', avg, band);
    // the same miss again is a pattern: count it, so the third "just under" isn't heard word for word (A-4)
    this.streak = v !== 'ok' && v === this.lastVerdict ? (this.streak ?? 1) + 1 : 1;
    this.lastVerdict = v;
    const how = ({ ok: ', on target', low: ', just under target', high: ', just over target', under: ', under target', over: ', over target' }[v] ?? '') + (this.streak > 1 ? `, ${this.streak} in a row` : '');
    this.gained = ` That one averaged ${Math.round(avg)} watts${how}.${miss}${credit}`;
  }

  /** What the interval just ridden added to VO2 work: shown on the chip, and said only when it added next to none. */
  creditVo2(step) {
    const sec = Math.round((vo2Ms() - this.vo2At) / 1000);
    const el = $('m-vo2-last');
    if (el) {
      el.textContent = `+${clock(sec * 1000)}`;
      el.dataset.new = 'false';
      void el.offsetWidth; // restart the flash
      el.dataset.new = 'true';
    }
    // a VO2 interval that never got there is worth a word too: that's the lesson
    const vo2Step = targetOf(step, 'power')[0] >= 1.06;
    const floor = Math.round(1.06 * this.coach.anchors.power);
    if (this.coach.mode === 'hr') {
      // coached by beats, graded in beats: the peak against the ceiling said, never watts the rider wasn't shown (A-2)
      const hi = bandOf(step, 'hr', this.coach.anchors.hr)[1];
      this.gained = '';
      this.roomy = roomLeft(this.repHrMax, hi) && !this.mid?.fade && this.repDeaf < DEAF_REP_S; // a peak nobody read is no room; told they were fading, nobody is asked for more next time
      return;
    }
    this.gained = sec < 10 && vo2Step ? ` That one stayed under ${floor} watts, so it added little VO2 work.` : '';
  }

  /**
   * Move the level and the intervals still to come. A choice's shift is said
   * when the next interval starts; an interval's verdict (reason given) is
   * said by finishStep with its numbers, so it isn't said again.
   * @param rep an interval's verdict (counted for a kept raise), not a choice
   * @returns the change applied
   */
  bump(kind, label, reason = '', rep: boolean = false): number {
    const delta = rep ? this.level.interval(kind) : this.level.nudge(kind);
    if (!delta) return 0;
    this.why = kind; // the plan note says why the plan moved
    this.lastDelta = delta; // and by how much this time, apart from the running total
    this.whyLabel = label ?? null; // and names the choice, so the rider can place it
    this.whyText = reason || null; // and an interval's numbers: what made it strong or missed
    this.plan.setLevel(this.level.level);
    if (!reason) this.shift += delta;
    return delta;
  }

  /** Tap on the level: back to the plan as written. */
  /* (this.why is cleared on reset below) */
  resetLevel() {
    if (!this.plan || this.level.level === 1) return;
    this.level = new Difficulty(1);
    this.why = null;
    this.whyText = null;
    this.shift = 0;
    this.plan.setLevel(1);
    if (!this.demo) this.level.save(this.storage, this.running);
    this.say('Back to the plan as written.', 'info');
  }

  /** A rest ridden too hard: called out sooner and plainer than a normal correction, but not until the rest's own line has had time to work. */
  watchHot(now, live, step) {
    // the last 15 s of a rest is for spinning up: not called out
    const spinUp = this.plan.left() <= 15000 && this.plan.next()?.kind === 'work';
    const hot = !spinUp && hotInRest(step, live, this.coach.anchors);
    document.body.dataset.hot = hot ? 'true' : 'false';
    if (!hot) {
      this.hotSince = null;
      return;
    }
    this.hotSince ??= now;
    if (now - this.hotSince >= HOT_CUE_AFTER && now - this.lastHotCue >= HOT_CUE_GAP && !this.offer && now >= (this.stepUntil ?? 0) + HOT_CUE_AFTER) {
      // the target, not the gap: the band top stays true while the live number moves (task live-07).
      // By heart rate the screen coaches beats, so no watts number; just ease right off
      const byPower = this.coach.mode === 'power' && Number.isFinite(live.watts);
      // only once it's heard: a longer line still playing drops it, and it tries again next second
      if (!this.say(byPower ? `It's a rest. Ease under ${this.coach.high} watts.` : "It's a rest. Ease right off.", 'warn')) return;
      this.tone('warn');
      buzz('ease');
      this.lastHotCue = now;
      this.coach.lastCueAt = now; // the coach's own correction waits its turn
      this.coach.corrected = true;
    }
  }

  showOffer(offer, now) {
    this.offer = offer;
    // a choice read at the step's end stays up until then
    const atEnd = offer.legs?.some((l) => l.atEnd);
    this.offerUntil = now + Math.max(OFFER_MS, atEnd ? this.plan.left() + 1500 : 0);
    this.held = [0, 0];
    this.lastHotCue = now; // the offer says it already; no hot call right after
    this.offered.add(offer.id);
    const el = $('pivot');
    if (el) el.hidden = false;
    document.body.dataset.pivot = 'on';
    $('pivot-title').textContent = offer.title;
    $('pivot-a').textContent = offer.options[0].label;
    $('pivot-b').textContent = offer.options[1].label;
    buzz('choice');
    this.tone('heads');
    this.say(offer.say, 'choice');
  }

  /**
   * Act on a choice. @param i 0 = the change, 1 = keep the plan
   * @param timedOut nobody answered: carry on quietly
   * @param byLegs the power answered, so say which way it went
   */
  choose(i: 0|1, timedOut: boolean = false, byLegs: boolean = false) {
    const offer = this.offer;
    if (!offer || !this.plan) return;
    const { key, effort } = offer.options[i];
    const step = this.plan.current()?.kind;
    this.clearOffer();
    if (!timedOut) this.bump(effort, choiceWords(key, step));
    buzz('tap');
    if (key === 'extend') {
      this.plan.extend(60);
      const more = this.plan.pace === 1 ? 'one more minute' : `${Math.round(this.plan.stretchMs(60) / 1000)} seconds more`;
      this.say(byLegs ? `${step === 'rest' ? 'Resting' : 'Going'} ${more}.` : `${more[0].toUpperCase()}${more.slice(1)}.`);
    } else if (key === 'end') {
      const prev = this.plan.current();
      this.plan.endNow();
      this.finishStep(prev);
      if (this.plan.done) {
        buzz('done');
        this.say(this.doneText());
      }
      else {
        this.warned = byLegs; // the choice was the heads-up: a short go line
        this.enterStep(Date.now());
      }
    } else if (!timedOut && !byLegs) {
      this.say('Sticking with the plan.');
    }
  }

  clearOffer() {
    this.offer = null;
    const el = $('pivot');
    if (el) el.hidden = true;
    document.body.dataset.pivot = 'off';
  }

  /** The ride level (in the session control and the Adjust panel) and the strip. Words: instructions.ts. */
  render(step, live) {
    if (!step) return;
    const dir = this.level.level > 1 ? 'up' : this.level.level < 1 ? 'down' : 'flat';
    for (const id of ['plan-level', 'level-chip']) {
      const el = $(id);
      if (!el) continue;
      const chip = id === 'level-chip'; // the plan note in the workout panel
      // The note says who moved the plan, by how much and why, away from the step buttons
      // so it never reads as the result of a tap (scorecard round 1)
      const delta = Math.round(Math.abs(this.level.level - 1) * 100);
      const text = chip ? planNote(dir, delta, this.why, this.whyLabel, this.lastDelta, this.whyText) : this.level.label();
      if (el.textContent !== text) el.textContent = text;
      el.dataset.dir = dir;
    }
    this.strip?.draw(this.plan, this.trace, live);
    this.lastLive = live;
    this.renderStory(false, live);
  }

  /** Data's story card, drawn only while Data is showing (it rebuilds each second). */
  renderStory(force = false, live = null) {
    const el = $('story');
    if (!el || !this.coach) return;
    if (!force && document.body.dataset.view !== 'all') return;
    const { power, hr } = this.coach.anchors;
    if (this.plan && this.log) el.innerHTML = storyHtml(storyRows(this.plan, this.log, power, hr, live), power, hr, undefined, this.coach.paused);
    else if (this.free) el.innerHTML = storyHtml(freeRows(this.free, this.freeMs, live), power, hr, this.coach.mode);
  }
}

/** Why the plan last moved, in the rider's terms. */
const WHY = { strong: 'after a strong interval', weak: 'after a missed interval', harder: 'when you chose harder', easier: 'when you chose easier' };

/**
 * The plan note: what the coach did last and why, then the running total, so a
 * rest that eased the plan never reads as "raised after you took more rest":
 * "Coach eased the plan 3% after you took more rest · now +1% overall".
 * @param dir the running total's direction
 * @param delta the running total, whole percent from the plan as written
 * @param why the last nudge's kind
 * @param label what the rider did, from choiceWords
 * @param last the last nudge as a share (0.02 = 2%); the total alone when missing
 * @param reason an interval's numbers (reasonText), so the note says what made it
 *   strong or missed and what moved: "Strong interval: averaged 249 W, 9 W over its 212–240 W band,
 *   so targets go up 1%" (task live-14)
 */
export function planNote(dir: 'up'|'down'|'flat', delta: number, why: string|null|undefined, label: string|null = null, last: number = undefined, reason: string|null = null) {
  if (dir === 'flat' || !delta) return '';
  // a level kept from the last ride (Lab): say where it came from and how to drop it (H4)
  if (why === 'carried') return `Started ${delta}% ${dir}, carried from your last ride \u00b7 tap the level to ride it as written`;
  const total = `${dir === 'up' ? '+' : '\u2212'}${delta}%`;
  const lastPct = Math.round(Math.abs(last ?? 0) * 100);
  if (reason && lastPct && (why === 'strong' || why === 'weak')) {
    const said = `${why === 'strong' ? 'Strong' : 'Missed'} interval: ${reason}, so targets ${last > 0 ? 'go up' : 'ease'} ${lastPct}%`;
    return lastPct === delta && (last > 0) === (dir === 'up') ? said : `${said} \u00b7 now ${total} overall`;
  }
  const picked = (why === 'harder' || why === 'easier') && label ? label : WHY[why];
  const after = picked ? ` ${picked}` : '';
  if (!lastPct) return `Coach ${dir === 'up' ? 'raised' : 'eased'} the plan ${delta}%${after}`;
  const step = lastPct;
  const said = `Coach ${last > 0 ? 'raised' : 'eased'} the plan ${step}%${after}`;
  return step === delta && (last > 0) === (dir === 'up') ? said : `${said} \u00b7 now ${total} overall`;
}

/**
 * A choice said as what the rider did, so the plan note can be placed
 * ("after you cut a rest short"), not a button label out of context.
 * @param key the option's key: extend, end or keep
 * @param kind the step it was offered in
 */
export function choiceWords(key: string, kind: string|undefined) {
  const work = kind !== 'rest';
  if (key === 'extend') return work ? 'after you added time to an interval' : 'after you took more rest';
  if (key === 'end') return work ? 'after you ended an interval early' : 'after you cut a rest short';
  if (key === 'keep') return work ? 'after you pushed on' : 'after you kept resting';
  return null;
}

/**
 * The quick demo's first words: the whole plan, or the part a show plays
 * when it stops early, so it never promises an interval it won't reach (P-236).
 * @param reps intervals in the quick plan
 * @param played intervals the show plays
 * */
export function demoLead(reps: number, played?: number): string {
  return played && played < reps ? `Quick demo, the first ${played} of ${reps} short intervals. ` : `Quick demo, ${reps} short intervals. `;
}
