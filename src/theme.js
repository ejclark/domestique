/**
 * Day and night (Wind Tunnel brand). Day is high contrast for a bright
 * room or the sun; night is dim, with no pure white, for an evening ride.
 *
 * Auto follows the phone's dark mode and, when the phone has no
 * preference, the clock (night from 7 PM to 7 AM). A tap on the ride clock
 * cycles auto, day, night; the pick is kept on this phone.
 *
 * Sets <html data-theme="day|night" data-theme-pick="auto|day|night"> and
 * the browser's theme color. pickTheme is pure and tested.
 */

import { phone } from './saved.js';
import { K } from './saved-keys.js';

const KEY = K.theme;
export const PICKS = ['auto', 'day', 'night'];
const BAR = { day: '#f3f6fb', night: '#040a16' };

/**
 * The theme to show.
 * @param {'auto'|'day'|'night'} pick
 * @param {'dark'|'light'|null} system the phone's preference, or null for none
 * @param {number} hour 0 to 23, local
 * @returns {'day'|'night'}
 */
export function pickTheme(pick, system, hour) {
  if (pick === 'day' || pick === 'night') return pick;
  if (system === 'dark') return 'night';
  if (system === 'light') return 'day';
  return hour >= 19 || hour < 7 ? 'night' : 'day';
}

/** The pick after this one, for the tap on the clock. @param {string} pick */
export const nextPick = (pick) => PICKS[(PICKS.indexOf(pick) + 1) % PICKS.length];

function system() {
  if (!globalThis.matchMedia) return null;
  if (matchMedia('(prefers-color-scheme: dark)').matches) return 'dark';
  if (matchMedia('(prefers-color-scheme: light)').matches) return 'light';
  return null;
}

function read() {
  try {
    const v = phone.getItem(KEY);
    return PICKS.includes(v) ? v : 'auto';
  } catch {
    return 'auto';
  }
}

/** Apply the current pick to the page. */
export function applyTheme(pick = read()) {
  const theme = pickTheme(pick, system(), new Date().getHours());
  const root = document.documentElement;
  root.dataset.theme = theme;
  root.dataset.themePick = pick;
  document.querySelector('meta[name="theme-color"]')?.setAttribute('content', BAR[theme]);
  const btn = document.getElementById('day-night');
  btn?.setAttribute('aria-label', `Screen: ${pick === 'auto' ? `auto (${theme})` : pick}. Tap to change.`);
  return theme;
}

if (globalThis.document) {
  applyTheme();
  globalThis.matchMedia?.('(prefers-color-scheme: dark)').addEventListener?.('change', () => applyTheme());
  setInterval(() => applyTheme(), 5 * 60 * 1000); // auto crosses 7 PM / 7 AM mid-ride
  document.addEventListener('click', (e) => {
    if (!e.target.closest?.('#day-night')) return;
    const pick = nextPick(read());
    try { phone.setItem(KEY, pick); } catch { /* private mode: this ride only */ }
    applyTheme(pick);
  });
}
