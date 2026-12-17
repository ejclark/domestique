/**
 * Coach settings on the page: which metric to coach, a band per metric
 * (kept on the phone so each mode remembers its own), and the Easier /
 * Harder buttons.
 */

import { Coach, DEFAULT_BAND } from './coach.js';

const KEY = 'ride-coach:coach';
const $ = (id) => document.getElementById(id);

/**
 * Build the coach from saved settings.
 * @param {Storage} storage
 * @returns {Coach} with a `bands` map of the band per mode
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
  return coach;
}

/** @param {Storage} storage @param {Coach} coach */
export function saveCoach(storage, coach) {
  coach.bands[coach.mode] = [coach.low, coach.high];
  storage.setItem(KEY, JSON.stringify({ mode: coach.mode, bands: coach.bands }));
}

/** Show the coach's mode and band in the settings boxes. @param {Coach} coach */
export function showCoachSettings(coach) {
  $('coach-mode').value = coach.mode;
  $('band-low').value = coach.low;
  $('band-high').value = coach.high;
  $('band-unit').textContent = coach.mode === 'hr' ? 'bpm' : 'watts';
}

/**
 * @param {Coach} coach
 * @param {{onNudge: (dir: 1|-1) => void, onChange: () => void}} handlers
 */
export function wireCoachControls(coach, { onNudge, onChange }) {
  $('easier').addEventListener('click', () => onNudge(-1));
  $('harder').addEventListener('click', () => onNudge(1));
  $('coach-mode').addEventListener('change', () => {
    const mode = $('coach-mode').value;
    coach.setBand(mode, ...coach.bands[mode]);
    onChange();
  });
  for (const id of ['band-low', 'band-high']) {
    $(id).addEventListener('change', () => {
      const low = Number($('band-low').value);
      const high = Number($('band-high').value);
      if (low > 0 && high > 0) coach.setBand(coach.mode, low, high);
      onChange();
    });
  }
}
