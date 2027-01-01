/**
 * Show mode: a two-minute guided ride for someone holding the phone for the
 * first time, with no sensors, on any phone (iPhone Safari has no Web
 * Bluetooth, and it doesn't need any).
 *
 * It runs the real ride: the real coach, workout, voice and after-ride
 * summary, fed by ShowRide, a scripted rider on the quick VO2 workout
 * (plan.js quickSteps, played fast). The script is chosen so two minutes
 * hold the four moments that explain the app:
 *
 *   0:20  a step change    "Go. 212 to 240 watts."
 *   0:55  on target        the first interval ridden in the band, and the
 *                          voice says so ("averaged 214 watts, on target")
 *   1:03  an off-target    the rest ridden too hard: the screen turns amber
 *         nudge            and the voice asks to ease, then it eases
 *   ~1:10 a rest           easy spinning, back in the band
 *
 * then it ends after the second interval's verdict, on the real summary.
 * Practice data: nothing is saved to history (app.js demo rides).
 *
 * It coaches by power for the show (heart rate can't move in a 35 s
 * interval, so a heart-rate show stays on "settling") and puts the rider's
 * own mode back afterwards, even if the page was closed mid-show.
 *
 * ShowRide, SHOW_SEC and showNote are pure and tested
 * (test/acceptance/s2.test.js); setupShow wires the page.
 */

import { DemoRide } from './demo.js';
import { goPage } from './start-pages.js';
import { PLANS, planSec, quickSteps } from './plan.js';
import { phone } from './saved.js';
import { K } from './saved-keys.js';
import { say } from './kit/say/said.js';

/** Seconds the show ride lasts: through the second interval's verdict (0:55 + 65 s) and a breath of rest. */
export const SHOW_SEC = 130;

/** The workout the show previews: its quick version is what plays. */
export const SHOW_PLAN = 'vo2';

/**
 * How many intervals of the quick plan start before the show ends, so the
 * opening line promises only what the show plays (P-236).
 * @param {number} [sec] how long the show lasts
 * @returns {number}
 */
export function showReps(sec = SHOW_SEC) {
  let t = 0;
  let n = 0;
  for (const st of quickSteps(PLANS[SHOW_PLAN].steps)) {
    if (st.kind === 'work' && t < sec) n++;
    t += st.sec;
  }
  return n;
}

/** Seconds into the first rest the show rider keeps riding too hard: past the 8 s it takes to be called out. */
const HOT_SEC = 14;

const RESTORE_KEY = K.showRestore;

/**
 * What the show rider aims for: on target, except the first rest, ridden
 * too hard for its first HOT_SEC seconds (the off-target moment), then
 * eased off as asked.
 * @param {{watts: number, kind: string, rep: number, left?: number, ms?: number}} t workout.targetWatts()
 * @returns {number} watts
 */
export function showAim(t) {
  const into = (t.ms ?? 0) - (t.left ?? 0);
  if (t.kind === 'rest' && t.rep === 1 && into < HOT_SEC * 1000) return t.watts * 1.6;
  return t.watts;
}

/**
 * The scripted show rider. Same readings as the demo ride (heart rate that
 * lags power, a little wobble), aimed by showAim, and finished after
 * SHOW_SEC: next() then returns null, which stops the ride (app.js
 * feedDemo) and opens the summary.
 */
export class ShowRide extends DemoRide {
  constructor() {
    super({ aim: showAim });
    this.kind = 'show';
    this.ended = false;
    /** Intervals the show plays before it stops (the opening line says so). */
    this.played = showReps();
  }

  /**
   * The next 1 s reading, or null once the show is over.
   * @param {object} [target] the step to follow (the replay harness passes it here; app.js calls follow first)
   * @returns {{hr: number, watts: number, rpm: number, leftPct: number|null}|null}
   */
  next(target) {
    if (target !== undefined) this.follow(target);
    if (this.sec >= SHOW_SEC) {
      this.ended = true;
      return null;
    }
    return super.next();
  }

  /** The show rider follows the script, not the voice (the replay harness calls this). */
  hear() {}
}

/**
 * The line on screen while the show plays: what it is and that it's sped up.
 * @param {number} [fullSec] the full workout's length
 * @returns {string}
 */
export function showNote(fullSec = planSec(PLANS[SHOW_PLAN].steps)) {
  // name the short version's interval count, so "Interval 1 of 3" under "5 × 3 min" reads as intended (UI audit Dec 20)
  const shown = quickSteps(PLANS[SHOW_PLAN].steps).filter((st) => st.kind === 'work').length;
  return `2-minute preview of a ${Math.round(fullSec / 60)}-minute workout (${PLANS[SHOW_PLAN].name}) as ${shown} short intervals, played fast on made-up data. Not saved.`;
}

/**
 * Let speech start from this tap: iPhone Safari and Chrome only speak
 * after a user gesture, and the first coach line comes from a timer.
 * An empty utterance spoken inside the tap unlocks the voice for the ride.
 * @param {object} [g] global object (tests pass a fake)
 * @returns {boolean} true when the voice was primed
 */
export function primeSpeech(g = globalThis) {
  if (!g.speechSynthesis || !g.SpeechSynthesisUtterance) return false;
  const u = new g.SpeechSynthesisUtterance(' ');
  u.volume = 0;
  g.speechSynthesis.speak(u);
  return true;
}

/**
 * Switch the coach to power for the show, remembering the rider's mode so
 * it comes back after (or on the next load, if the page closed mid-show).
 * @param {{value: string, dispatchEvent: Function}|null} select #coach-mode
 * @param {Storage} storage
 */
export function borrowPower(select, storage) {
  if (!select || select.value === 'power') return;
  storage.setItem(RESTORE_KEY, select.value);
  select.value = 'power';
  select.dispatchEvent(new Event('change'));
}

/**
 * Put back the mode borrowPower took, if any.
 * @param {{value: string, dispatchEvent: Function}|null} select
 * @param {Storage} storage
 * @returns {boolean} true when a mode was put back
 */
export function returnMode(select, storage) {
  const mode = storage.getItem(RESTORE_KEY);
  if (!mode) return false;
  storage.removeItem(RESTORE_KEY);
  if (!select || select.value === mode) return false;
  select.value = mode;
  select.dispatchEvent(new Event('change'));
  return true;
}

/**
 * Wire the page: the Show me button starts the show ride through app.js's
 * demo path (it listens for domestique:show), the note says what's playing,
 * and when the ride stops the rider's mode comes back and the summary,
 * with its feedback offer, is scrolled into view.
 */
function setupShow() {
  const $ = (id) => document.getElementById(id);
  const body = document.body;
  const note = $('show-note');
  say(note, showNote());
  // a show cut off by a closed page left the coach in power: put the rider's mode back once the page is wired
  // (not when the show itself has just come back from picking up a newer version, swap.js: it is still riding)
  window.addEventListener('domestique:booted', () => body.dataset.riding !== 'true' && returnMode($('coach-mode'), phone), { once: true });
  $('show-ride')?.addEventListener('click', () => {
    if (body.dataset.riding === 'true') return;
    primeSpeech();
    borrowPower($('coach-mode'), phone);
    body.dataset.show = 'true';
    say(note, note?.textContent, { again: true }); // it is to be seen from now on
    window.dispatchEvent(new CustomEvent('domestique:show', { detail: { source: new ShowRide(), plan: SHOW_PLAN } }));
    window.scrollTo?.({ top: 0, behavior: 'smooth' });
  });
  new MutationObserver(() => {
    if (body.dataset.show === 'done' && body.dataset.riding === 'true') delete body.dataset.show; // a later ride is its own
    if (body.dataset.show !== 'true' || body.dataset.riding === 'true') return;
    body.dataset.show = 'done'; // the summary of a show ride: feedback.js offers the sheet
    returnMode($('coach-mode'), phone);
    goPage('ride');
  }).observe(body, { attributes: true, attributeFilter: ['data-riding'] });
}

if (globalThis.document?.getElementById('show-ride')) setupShow();
