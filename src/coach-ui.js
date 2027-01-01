/**
 * Coach settings on the page: which metric to coach, a band per metric
 * (kept on the phone so each mode remembers its own), max heart rate and
 * FTP for the effort dial's percent, the slim inline effort bar, and the
 * Adjust panel (full dial, coach by, band width, status cue interval).
 * Every + and − keeps stepping while held (kit/hold/repeat.js).
 */

import { stampAnchor } from './baseline.js';
import { Coach, DEFAULT_BAND } from './coach.js';
import { Gauge, bandAt, effortPct, SCALE } from './gauge.js';
import { holdToRepeat } from './kit/hold/repeat.js';
import { sayWrong } from './kit/type/field.js';
import { tracker } from './close-reasons.js';
import { K } from './saved-keys.js';

const KEY = K.coach;
/** Starting guesses until the rider enters their own. */
export const DEFAULT_ANCHORS = { hr: 190, power: 200 };
const $ = (id) => document.getElementById(id);
/** Band width change per tap, and the narrowest allowed. */
const WIDTH = { hr: { step: 2, min: 6 }, power: { step: 10, min: 20 } };

/**
 * Build the coach from saved settings.
 * @param {Storage} storage
 * @returns {Coach} with `bands` (band per mode) and `anchors` (max HR, FTP)
 */
export function loadCoach(storage) {
  const saved = held(storage) ?? {};
  const bands = { ...DEFAULT_BAND, ...saved.bands };
  const mode = saved.mode === 'power' ? 'power' : 'hr';
  const coach = new Coach({ mode, low: bands[mode][0], high: bands[mode][1] });
  coach.bands = bands;
  coach.anchors = { ...DEFAULT_ANCHORS, ...saved.anchors };
  coach.anchorsAt = { ...saved.anchorsAt }; // the day FTP and threshold heart rate were last set (baseline.js)
  coach.read = { anchors: { ...coach.anchors }, at: { ...coach.anchorsAt } }; // to tell what this page changes from what it only read
  return coach;
}

/** What the phone holds, or null: nothing, or not to be read. */
function held(storage) {
  try {
    return JSON.parse(storage.getItem(KEY)) ?? null;
  } catch {
    return null;
  }
}

/**
 * The numbers this page didn't change follow what the phone holds: another tab, or another device (home/sets.js), may have set them since.
 * @param {Coach} coach @param {object|null} now what the phone holds @returns {boolean} whether this page changed one
 */
export function followNumbers(coach, now) {
  if (!coach.read) return true;
  const at = (coach.anchorsAt ??= {});
  let mine = false;
  for (const k of new Set([...Object.keys(coach.anchors), ...Object.keys(now?.anchors ?? {})])) {
    if (coach.anchors[k] !== coach.read.anchors[k] || at[k] !== coach.read.at[k]) mine = true;
    else if (now?.anchors) {
      coach.anchors[k] = now.anchors[k] ?? DEFAULT_ANCHORS[k];
      if (coach.anchors[k] === undefined) delete coach.anchors[k]; // taken back there, so it isn't one here either
      if (now.anchorsAt?.[k]) at[k] = now.anchorsAt[k];
      else delete at[k];
    }
  }
  coach.read = { anchors: { ...coach.anchors }, at: { ...at } };
  return mine;
}

/** Read the numbers again. @param {Storage} storage @param {Coach} coach */
export const readNumbers = (storage, coach) => followNumbers(coach, held(storage));

/**
 * fresh: nobody has set a number here since the phone held none, so these are the app's guesses. by: the page that set them knows of
 * other devices (2); one from before that writes none, so what it writes over newer numbers can be told (home/sets.js).
 * @param {Storage} storage @param {Coach} coach
 */
export function saveCoach(storage, coach) {
  coach.bands[coach.mode] = [coach.low, coach.high];
  const now = held(storage);
  const mine = followNumbers(coach, now);
  const [fresh, by] = [!mine && (now ? now.fresh : true), mine || !now ? 2 : now.by];
  try {
    storage.setItem(KEY, JSON.stringify({ mode: coach.mode, bands: coach.bands, anchors: coach.anchors, anchorsAt: coach.anchorsAt ?? {}, ...(fresh && { fresh }), ...(by && { by }) }));
  } catch { /* storage full: ending the ride matters more */ }
}

/** The dial's 100%: max heart rate or FTP. @param {Coach} coach */
export const anchorOf = (coach) => coach.anchors[coach.mode];

/**
 * What to say once the rider stops turning the dial.
 * @param {Coach} coach
 * @param {number} pct
 * @returns {string} e.g. "Effort 74 percent. Heart rate 136 to 146."
 */
export function effortCue(coach, pct) {
  return `Effort ${pct} percent. ${coach.mode === 'hr' ? 'Heart rate' : 'Power'} ${coach.bandText()}.`;
}

/**
 * New band one width step narrower or wider, keeping its center.
 * @param {'hr'|'power'} mode
 * @param {number} low
 * @param {number} high
 * @param {1|-1} dir 1 = wider
 * @returns {[number, number]}
 */
export function resizeBand(mode, low, high, dir) {
  const { step, min } = WIDTH[mode];
  const width = Math.max(min, high - low + step * dir);
  const center = (low + high) / 2;
  const lo = Math.round(center - width / 2);
  return [lo, lo + width];
}

/**
 * Paint the dial, the inline bar and the Adjust panel's choices.
 * @param {Gauge} gauge
 * @param {Coach} coach
 * @param {number|null} value live reading for the needle
 * @param {string|null} zone
 * @param {boolean} [gone] the coached sensor went quiet: its band waits, so the bar says so instead of a
 *   target nobody can ride to (held-out ho-08)
 */
/**
 * The effort control's target words: the step's band, "no signal" with the
 * coached sensor lost, and with heart rate near max on a steady effort where
 * to ease to (heart-guard.js easeTarget), so it never shows the interval's
 * band while every other line says ease off (F-35).
 * @param {{mode: 'hr'|'power', low: number, high: number, hot?: {kind: string, to?: {effort: string}}|null}} coach
 * @param {boolean} [gone] the coached sensor is lost
 * @param {string} [kind] the step's kind (instructions.js sets it on #plan): a rest shows its ceiling
 */
export function effortBandText(coach, gone = false, kind = '') {
  if (!coach.paused && coach.hot?.kind === 'ease' && coach.hot.to) return coach.hot.to.effort; // "ease to 150 W", under its own label (views.css)
  if (gone) return 'no signal';
  const unit = coach.mode === 'hr' ? 'bpm' : 'W';
  // a rest names its ceiling, as the step header and the voice do ("Under 110 W"), not a band (P-311)
  if (kind === 'rest') return `under ${coach.high} ${unit}`;
  return `${coach.low}\u2013${coach.high} ${unit}`;
}

export function renderEffort(gauge, coach, value, zone, gone = false) {
  const anchor = anchorOf(coach);
  document.body.dataset.mode = coach.mode;
  gauge.update({ mode: coach.mode, low: coach.low, high: coach.high, anchor, value, zone });
  const unit = coach.mode === 'hr' ? 'bpm' : 'W';
  // "118% FTP" on the big number, its watts beside it, so the percent says what it's a percent of
  const pctEl = $('effort-pct');
  pctEl.textContent = `${effortPct(coach.low, coach.high, anchor)}%`;
  pctEl.dataset.of = coach.mode === 'hr' ? 'max HR' : 'FTP';
  $('effort-band').textContent = effortBandText(coach, gone, $('plan')?.dataset.kind ?? '');
  // One tap moves the step's target 1% of FTP (or max HR): say it in the target's own unit
  const tap = Math.max(1, Math.round(anchor / 100));
  for (const [id, sign] of [['effort-down', '−'], ['effort-up', '+']]) {
    const btn = $(id);
    // the unit small under the number, so "−2 bpm" fits the button as "−2 W" does
    const text = `${sign}${tap}${unit}`;
    if (btn && btn.textContent !== text) {
      btn.innerHTML = `${sign}${tap}<span class="effort-u">${unit}</span>`;
    }
  }
  nameSteps((word) => `This step only, ${tap} ${unit} ${word}`);
  const bar = document.querySelector('.effort-bar');
  if (bar) {
    // Track: the band and a live dot on the dial's scale, 0 to 100
    const [min, max] = SCALE[coach.mode];
    const at = (v) => Math.min(100, Math.max(0, ((v / anchor) * 100 - min) / (max - min) * 100)).toFixed(1);
    bar.dataset.zone = value === null ? '' : zone ?? '';
    // near max the track shows the easy band to ride to (F-35); the label above it says so (views.css)
    const hot = !coach.paused && coach.hot?.kind === 'ease'; // a pause asks nobody to ease off
    const ease = hot && coach.mode === 'power' ? coach.hot.to?.band : null;
    bar.dataset.hot = String(hot);
    bar.style.setProperty('--b0', at(ease ? ease[0] : coach.low));
    bar.style.setProperty('--b1', at(ease ? ease[1] : coach.high));
    bar.style.setProperty('--v', value === null ? '-1' : at(value));
  }
  $('adj-width').textContent = `${coach.high - coach.low} ${unit}`;
  $('adj-hr').dataset.on = String(coach.mode === 'hr');
  $('adj-power').dataset.on = String(coach.mode === 'power');
  const cue = $('cue-sec').value;
  document.querySelectorAll('[data-cue]').forEach((b) => (b.dataset.on = String(b.dataset.cue === cue)));
}

/** Show the coach's settings in the settings boxes. @param {Coach} coach */
export function showCoachSettings(coach) {
  $('coach-mode').value = coach.mode;
  $('band-low').value = coach.low;
  $('band-high').value = coach.high;
  $('band-unit').textContent = coach.mode === 'hr' ? 'bpm' : 'watts';
  $('max-hr').value = coach.anchors.hr;
  $('lthr').value = coach.anchors.lthr || '';
  $('ftp').value = coach.anchors.power;
}

/** Says anew what the two steps under the big number come to, once they are wired (holdToRepeat). */
let nameSteps = () => {};
/** A word that starts a name. */
const first = (word) => word[0].toUpperCase() + word.slice(1);

/**
 * Wire the effort dial, its buttons and the settings boxes.
 * @param {Coach} coach
 * @param {{onChange: () => void, onSettle: (said: string) => void}} handlers
 *   onChange after any change, onSettle with the line to speak once the dial rests
 * @returns {Gauge}
 */
export function wireCoachControls(coach, { onChange, onSettle }) {
  const gauge = new Gauge($('gauge'), {
    onStep: (pct) => {
      coach.retarget(...bandAt(pct, coach.high - coach.low, anchorOf(coach)), Date.now());
      onChange();
    },
    onSettle: (pct) => onSettle(effortCue(coach, pct)),
  });
  const nudge = (by) => gauge.nudge(by);
  nameSteps = holdToRepeat($('effort-down'), $('effort-up'), { turns: 'effort', name: (word) => `This step 1 percent ${word}`, shows: 'effort-pct', step: nudge });
  holdToRepeat($('sheet-down'), $('sheet-up'), { turns: 'effort', name: (word) => `${first(word)} by 1 percent`, shows: 'gauge', step: nudge });
  wireAdjustPanel(coach, onChange, gauge);
  $('coach-mode').addEventListener('change', () => {
    const mode = $('coach-mode').value;
    coach.setBand(mode, ...coach.bands[mode]);
    onChange();
  });
  for (const id of ['band-low', 'band-high']) {
    $(id).addEventListener('change', () => {
      const low = Number($('band-low').value);
      const high = Number($('band-high').value);
      if (high > low) coach.setBand(coach.mode, low, high);
      onChange(); // draws the band that holds: the old one, when these two cross
      sayWrong($(id), high > low ? null : `The first number has to be the lower one. Still ${coach.low} to ${coach.high}.`);
    });
  }
  $('lthr').addEventListener('change', () => {
    const v = Number($('lthr').value);
    coach.anchors.lthr = v >= 80 ? v : 0; // empty clears it: zones go back to max heart rate
    stampAnchor((coach.anchorsAt ??= {}), 'lthr', Date.now());
    onChange();
  });
  for (const [id, mode] of [['max-hr', 'hr'], ['ftp', 'power']]) {
    $(id).addEventListener('change', () => {
      const v = Number($(id).value);
      if (v >= 60) {
        coach.anchors[mode] = v;
        stampAnchor((coach.anchorsAt ??= {}), mode, Date.now());
      }
      onChange();
    });
  }
  return gauge;
}

/**
 * Open and close the Adjust sheet: the effort bar opens it, Done or a tap
 * on the backdrop closes it (slides out, hidden after 280 ms). Each close
 * records why (close-reasons.js: close-button or backdrop); recording only.
 * @param {{sheet: HTMLElement, opener: EventTarget, done: EventTarget, backdrop: EventTarget}} els
 * @param {{onOpen?: () => void, track?: ReturnType<typeof tracker>, frame?: (fn: () => void) => void, later?: (fn: () => void, ms: number) => void}} [o]
 */
export function wireAdjustSheet({ sheet, opener, done, backdrop }, {
  onOpen = () => {},
  track = tracker('adjust'),
  frame = (fn) => requestAnimationFrame(fn),
  later = (fn, ms) => setTimeout(fn, ms),
} = {}) {
  const open = () => {
    sheet.hidden = false;
    frame(() => {
      sheet.dataset.open = 'true';
      onOpen();
    });
    track.open();
  };
  const close = (reason) => {
    sheet.dataset.open = 'false';
    later(() => (sheet.hidden = true), 280);
    track.close(reason);
  };
  opener.addEventListener('click', open);
  done.addEventListener('click', () => close('close-button'));
  backdrop.addEventListener('click', () => close('backdrop'));
}

/** Open and close the Adjust panel, and wire its choices. */
function wireAdjustPanel(coach, onChange, gauge) {
  wireAdjustSheet(
    { sheet: $('adjust'), opener: $('effort-open'), done: $('adjust-done'), backdrop: $('adjust-backdrop') },
    { onOpen: () => gauge.teach() }, // show the band can be dragged, until it has been
  );
  for (const mode of ['hr', 'power']) {
    $(`adj-${mode}`).addEventListener('click', () => {
      coach.setBand(mode, ...coach.bands[mode]);
      onChange();
    });
  }
  const resize = (by) => {
    coach.retarget(...resizeBand(coach.mode, coach.low, coach.high, by), Date.now());
    onChange();
  };
  holdToRepeat($('adj-narrow'), $('adj-widen'), { turns: 'width', name: (word) => `${first(word)} band`, shows: 'adj-width', step: resize });
  document.querySelectorAll('[data-cue]').forEach((b) =>
    b.addEventListener('click', () => {
      $('cue-sec').value = b.dataset.cue;
      $('cue-sec').dispatchEvent(new Event('change'));
      onChange();
    }),
  );
}
