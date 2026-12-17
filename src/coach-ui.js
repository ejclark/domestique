/**
 * Coach settings on the page: which metric to coach, a band per metric
 * (kept on the phone so each mode remembers its own), max heart rate and
 * FTP for the effort dial's percent, and the dial itself with its big
 * minus and plus buttons.
 */

import { Coach, DEFAULT_BAND } from './coach.js';
import { Gauge, bandAt } from './gauge.js';

const KEY = 'ride-coach:coach';
/** Starting guesses until the rider enters their own. */
export const DEFAULT_ANCHORS = { hr: 190, power: 200 };
const $ = (id) => document.getElementById(id);

/**
 * Build the coach from saved settings.
 * @param {Storage} storage
 * @returns {Coach} with `bands` (band per mode) and `anchors` (max HR, FTP)
 */
export function loadCoach(storage) {
  let saved = {};
  try {
    saved = JSON.parse(storage.getItem(KEY)) ?? {};
  } catch {
    /* bad JSON: start fresh */
  }
  const bands = { ...DEFAULT_BAND, ...saved.bands };
  const mode = saved.mode === 'power' ? 'power' : 'hr';
  const coach = new Coach({ mode, low: bands[mode][0], high: bands[mode][1] });
  coach.bands = bands;
  coach.anchors = { ...DEFAULT_ANCHORS, ...saved.anchors };
  return coach;
}

/** @param {Storage} storage @param {Coach} coach */
export function saveCoach(storage, coach) {
  coach.bands[coach.mode] = [coach.low, coach.high];
  storage.setItem(KEY, JSON.stringify({ mode: coach.mode, bands: coach.bands, anchors: coach.anchors }));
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

/** Show the coach's settings in the settings boxes. @param {Coach} coach */
export function showCoachSettings(coach) {
  $('coach-mode').value = coach.mode;
  $('band-low').value = coach.low;
  $('band-high').value = coach.high;
  $('band-unit').textContent = coach.mode === 'hr' ? 'bpm' : 'watts';
  $('max-hr').value = coach.anchors.hr;
  $('ftp').value = coach.anchors.power;
}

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
  $('effort-down').addEventListener('click', () => gauge.nudge(-1));
  $('effort-up').addEventListener('click', () => gauge.nudge(1));
  $('coach-mode').addEventListener('change', () => {
    const mode = $('coach-mode').value;
    coach.setBand(mode, ...coach.bands[mode]);
    onChange();
  });
  for (const id of ['band-low', 'band-high']) {
    $(id).addEventListener('change', () => {
      const low = Number($('band-low').value);
      const high = Number($('band-high').value);
      if (low > 0 && high > low) coach.setBand(coach.mode, low, high);
      onChange();
    });
  }
  for (const [id, mode] of [['max-hr', 'hr'], ['ftp', 'power']]) {
    $(id).addEventListener('change', () => {
      const v = Number($(id).value);
      if (v >= 60) coach.anchors[mode] = v;
      onChange();
    });
  }
  return gauge;
}
