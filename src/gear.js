/**
 * The hardware row: one small icon for each piece of gear the ride can use, on top of every ride view (Eric, Dec 22:
 * "we have the mic icon, we have probably a heart rate monitor, power, like a lightning bolt, pedals ... and any other
 * sensors"). Quiet when all is well. One that is off is crossed out; one that dropped out mid-ride turns amber and
 * carries an exclamation mark, so its state never hangs on color alone, and says so in words to a screen reader.
 *
 * One part, drawn from this list, so a hardware page can show the same icons with the same states later on.
 * The pictures are icons.js's (heart, bolt, crank) and the mic's own (talk.css), as masks: gear.css.
 */

import { setupIcons } from './icons.js';

/** @type {{kind: string, name: string, spare?: boolean}[]} spare: shown only once it has been connected */
export const GEAR = [
  { kind: 'mic', name: 'Microphone' },
  { kind: 'hr', name: 'Heart rate strap' },
  { kind: 'power', name: 'Power pedals' },
  { kind: 'cadence', name: 'Cadence' },
  { kind: 'speed', name: 'Speed sensor', spare: true },
];

/** The states a piece of gear can be in, and how each is said. */
export const GEAR_SAID = { on: 'on', off: 'off', lost: 'lost, no signal' };

/** A sensor's own status (sensors.js) as one of the three. @param {string} status */
export const gearState = (status) => (status === 'connected' ? 'on' : ['dropped', 'retrying', 'connecting'].includes(status) ? 'lost' : 'off');

/**
 * Every piece's state this second. A sensor still linked but silent counts as lost, and a demo's readings as on.
 * @param {{status?: Record<string, string>, lost?: string[], live?: {hr?: number|null, watts?: number|null, rpm?: number|null}, turned?: boolean, mic?: 'on'|'off'|'lost'}} o
 *   status: each sensor's own (sensors.js); lost: the ones gone quiet (SensorWatch); turned: a cadence has been read this ride
 */
export function gearStates({ status = {}, lost = [], live = {}, turned = false, mic = 'off' }) {
  const of = (kind, reads) => (lost.includes(kind) ? 'lost' : reads ? 'on' : gearState(status[kind]));
  const power = of('power', Number.isFinite(live.watts));
  return { mic, hr: of('hr', live.hr > 0), power, cadence: live.rpm > 0 || (turned && power === 'on') ? 'on' : turned && power === 'lost' ? 'lost' : 'off', speed: of('speed', false) };
}

/** One icon. @param {{kind: string, name: string, spare?: boolean}} g @param {'on'|'off'|'lost'} [state] */
export const gearIcon = (g, state = 'off') => `<span class="gear" data-gear="${g.kind}" data-state="${state}" role="img" aria-label="${g.name}: ${GEAR_SAID[state]}"${g.spare && state === 'off' ? ' hidden' : ''}></span>`;

/** The whole row. */
export const gearRow = (states = {}) => GEAR.map((g) => gearIcon(g, states[g.kind])).join('');

/** Fill a row on the page. @param {HTMLElement} box @returns {(states: ReturnType<typeof gearStates>) => void} repaint: touches only what changed */
export function setupGear(box) {
  if (!box) return () => {};
  setupIcons();
  box.innerHTML = gearRow();
  return (states) => {
    for (const g of GEAR) {
      const state = states[g.kind] ?? 'off';
      const el = box.querySelector(`[data-gear="${g.kind}"]`);
      if (el.dataset.state === state) continue;
      el.dataset.state = state;
      el.setAttribute('aria-label', `${g.name}: ${GEAR_SAID[state]}`);
      el.hidden = Boolean(g.spare) && state === 'off';
    }
  };
}
