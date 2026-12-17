/**
 * Runs a structured workout on top of the coach: moves the coach's band
 * at each step, says what's next, draws the workout strip, calls out a
 * rest ridden too hard, and puts pivot choices on screen (in place of the
 * watch line) with big tap buttons. If nobody taps, the plan carries on.
 *
 * Choices are answered by the legs too (pivots.js), and every answer and
 * finished interval nudges the difficulty of the rest of the ride
 * (difficulty.js). The new level is said as the next interval starts.
 *
 * The rider's own steady band is kept aside while a plan runs and put
 * back when the ride ends.
 */

import { PLANS, Plan, bandOf, stepName } from './plan.js';
import { pivotFor, hotInRest, legsAnswer } from './pivots.js';
import { PlanStrip } from './strip.js';
import { reservePct } from './zone-panel.js';
import { clock } from './zones.js';
import { Difficulty, repVerdict, shiftText } from './difficulty.js';

const $ = (id) => document.getElementById(id);
const KEY = 'ride-coach:plan';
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

export class Workout {
  /**
   * @param {{say: (text: string) => void, onBand: () => void, storage: Storage}} hooks
   */
  constructor({ say, onBand, storage }) {
    this.say = say;
    this.onBand = onBand;
    this.storage = storage;
    this.key = PLANS[storage.getItem(KEY)] ? storage.getItem(KEY) : 'steady';
    this.plan = null;
    this.strip = $('plan-strip') ? new PlanStrip($('plan-strip')) : null;
    this.wire();
    this.showPicker();
  }

  /** Plan picker buttons in the Adjust panel, and the pivot buttons. */
  wire() {
    document.querySelectorAll('[data-plan]').forEach((b) =>
      b.addEventListener('click', () => {
        this.key = b.dataset.plan;
        this.storage.setItem(KEY, this.key);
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
   * @param {import('./coach.js').Coach} coach
   * @param {number} now
   * @param {boolean} demo demo rides run a shortened plan
   * @returns {boolean} true when a plan is running
   */
  start(coach, now, demo = false) {
    this.coach = coach;
    this.demo = demo;
    this.saved ??= { low: coach.low, high: coach.high };
    this.clearOffer();
    // demo rides squeeze the plan: one-minute warm-up and cool-down, half-length reps
    const steps = PLANS[this.key].steps.map((s) => (demo ? { ...s, sec: s.kind === 'work' || s.kind === 'rest' ? s.sec / 2 : 60 } : s));
    this.plan = steps.length ? new Plan(steps) : null;
    this.trace = [];
    this.lastAt = now;
    this.hotSince = null;
    this.lastHotCue = -Infinity;
    this.offered = new Set();
    // demo rides start as written and leave no level behind
    this.level = new Difficulty(demo ? 1 : Difficulty.load(this.storage, this.key));
    this.shift = 0;
    this.plan?.setLevel(this.level.level, true);
    document.body.dataset.plan = this.plan ? 'on' : 'off';
    if (!this.plan) {
      this.restoreBand(now);
      return false;
    }
    const carried = this.level.level === 1 ? '' : `Starting at ${this.level.label().replace('%', ' percent')}, where your last one ended. `;
    this.enterStep(now, `${PLANS[this.key].name}. ${carried}`);
    return true;
  }

  /** The ride ended: put the rider's own band back. */
  stop() {
    if (this.coach) this.restoreBand(Date.now());
    if (this.plan && !this.demo) this.level.save(this.storage, this.key);
    this.coach = null;
    this.plan = null;
    this.saved = null;
    this.clearOffer();
    document.body.dataset.plan = 'off';
  }

  restoreBand(now) {
    if (!this.saved || !this.coach) return;
    this.coach.retarget(this.saved.low, this.saved.high, now);
    this.onBand();
  }

  /** Point the coach at the current step's band and say it. */
  enterStep(now, lead = '') {
    const step = this.plan.current();
    if (!step) return;
    this.repSum = 0;
    this.repN = 0;
    if (step.kind === 'work') {
      this.plan.setLevel(this.level.level, true);
      lead += shiftText(this.shift);
      this.shift = 0;
    }
    const anchor = this.coach.mode === 'hr' ? this.coach.anchors.hr : this.coach.anchors.power;
    const [lo, hi] = bandOf(step, this.coach.mode, anchor);
    this.coach.retarget(lo, hi, now);
    this.onBand();
    this.offered = new Set();
    this.hotSince = null;
    const what = this.coach.mode === 'hr' ? `heart rate ${lo} to ${hi}` : `${lo} to ${hi} watts`;
    this.say(`${lead}${stepName(step, this.plan.reps())}. ${mins(step.ms)} at ${what}.`);
  }

  /** Target watts for the demo rider to follow, or null with no plan. */
  targetWatts() {
    const step = this.plan?.current();
    if (!step || !this.coach) return null;
    const mid = (s) => bandOf(s, 'power', this.coach.anchors.power).reduce((a, b) => a + b) / 2;
    const next = this.plan.next();
    return { watts: mid(step), kind: step.kind, rep: step.rep ?? 0, left: this.plan.left(), nextWatts: next?.kind === 'work' ? mid(next) : null };
  }

  /**
   * Once a second while riding.
   * @param {{now: number, live: object, phase: string}} s
   */
  tick({ now, live, phase }) {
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
      if (this.plan.done && !wasDone) this.say('Workout done. Nice work. Ride easy as long as you like.');
      else this.enterStep(now);
    }
    const anchors = this.coach.anchors;
    const step = this.plan.current();
    if (moving && step?.kind === 'work' && Number.isFinite(live.watts)) {
      this.repSum += live.watts;
      this.repN += 1;
    }
    if (moving && step) {
      const f = live.watts !== null && live.watts !== undefined ? live.watts / anchors.power : live.hr ? (live.hr / anchors.hr) * 1.2 : null;
      if (f !== null) this.trace.push({ t: this.plan.elapsed(), f, step: this.plan.idx });
    }
    this.watchHot(now, live, step);
    if (!this.offer && moving && !this.plan.done) {
      const hotMs = this.hotSince === null ? 0 : now - this.hotSince;
      const offer = pivotFor({ plan: this.plan, live, anchors, reservePct: reservePct(), hotMs, offered: this.offered });
      if (offer) this.showOffer(offer, now);
    }
    if (this.offer && now > this.offerUntil) this.choose(1, true);
    this.render(step, live);
  }

  /** A step just ended: an interval's average nudges the level. */
  finishStep(step) {
    if (step?.kind !== 'work' || !this.repN) return;
    const band = bandOf(step, 'power', this.coach.anchors.power);
    this.bump(repVerdict(this.repSum / this.repN, band));
  }

  /** Move the level and the intervals still to come; said when the next one starts. */
  bump(kind) {
    const delta = this.level.nudge(kind);
    if (!delta) return;
    this.plan.setLevel(this.level.level);
    this.shift += delta;
  }

  /** Tap on the level: back to the plan as written. */
  resetLevel() {
    if (!this.plan || this.level.level === 1) return;
    this.level = new Difficulty(1);
    this.shift = 0;
    this.plan.setLevel(1);
    if (!this.demo) this.level.save(this.storage, this.key);
    this.say('Back to the plan as written.');
  }

  /** A rest ridden too hard: called out sooner and plainer than a normal correction. */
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
    if (now - this.hotSince >= HOT_CUE_AFTER && now - this.lastHotCue >= HOT_CUE_GAP && !this.offer) {
      this.lastHotCue = now;
      this.coach.lastCueAt = now; // the coach's own correction waits its turn
      this.coach.corrected = true;
      const cap = bandOf(step, 'power', this.coach.anchors.power)[1];
      this.say(`This is your rest, and you're running hot. Ease off under ${cap} watts so the next interval counts.`);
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
    navigator.vibrate?.([30, 60, 30]);
    this.say(offer.say);
  }

  /**
   * Act on a choice. @param {0|1} i 0 = the change, 1 = keep the plan
   * @param {boolean} [timedOut] nobody answered: carry on quietly
   * @param {boolean} [byLegs] the power answered, so say which way it went
   */
  choose(i, timedOut = false, byLegs = false) {
    const offer = this.offer;
    if (!offer || !this.plan) return;
    const { key, effort } = offer.options[i];
    const step = this.plan.current()?.kind;
    this.clearOffer();
    if (!timedOut) this.bump(effort);
    navigator.vibrate?.(12);
    if (key === 'extend') {
      this.plan.extend(60);
      this.say(byLegs ? `${step === 'rest' ? 'Resting' : 'Going'} one more minute.` : 'One more minute.');
    } else if (key === 'end') {
      const prev = this.plan.current();
      this.plan.endNow();
      this.finishStep(prev);
      if (this.plan.done) this.say('Workout done.');
      else this.enterStep(Date.now(), byLegs ? (step === 'work' ? 'Easing off. ' : 'Going now. ') : '');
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

  /** Step name, time left, what's next, and the strip. */
  render(step, live) {
    if (!step) return;
    const reps = this.plan.reps();
    const set = (id, text) => {
      const el = $(id);
      if (el && el.textContent !== text) el.textContent = text;
    };
    set('plan-step', this.plan.done ? 'Done' : stepName(step, reps));
    set('plan-left', this.plan.done ? '' : `${clock(this.plan.left())} left`);
    const next = this.plan.next();
    set('plan-next', this.plan.done || !next ? '' : `next: ${stepName(next, reps)}`);
    const head = $('plan');
    if (head) head.dataset.kind = this.plan.done ? 'done' : step.kind;
    const lvl = $('plan-level');
    if (lvl) {
      set('plan-level', this.level.label());
      lvl.dataset.dir = this.level.level > 1 ? 'up' : this.level.level < 1 ? 'down' : 'flat';
    }
    this.strip?.draw(this.plan, this.trace, live);
  }
}
