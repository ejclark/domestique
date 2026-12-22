/**
 * The top right corner of every ride view: the microphone and the coach's voice, a button each, and any sensor that has
 * dropped out.
 *
 * Two switches, each its own sign (Eric, Dec 22: "the ability to click the mic to mute it is pretty standard"): lit it is
 * on, crossed out it is off, amber with a mark it is on and can't hear. A tap changes it; so do the words, and the icon
 * follows either way. A healthy sensor shows nothing, since its number says so. One that has read this ride and fell silent
 * takes the place of the view's name: filled amber, its own icon and the word "lost", so it never hangs on color alone.
 * The number itself says it too (cluster-draw.js), and the coach says it aloud.
 *
 * The icon answers the rider as well: a ring while his words come in, a question mark when he called the coach and it
 * couldn't make out the rest.
 */
import { setupIcons } from './icons.js';

/** What can be switched, and what each state is called. A tap area wider than the icon: gear.css. */
export const SWITCHES = [
  { kind: 'mic', said: { on: 'Microphone on. Tap to mute', off: 'Microphone off. Tap to turn it on', lost: 'Microphone on, but it can\'t hear. Tap to mute' } },
  { kind: 'voice', said: { on: 'Coach\'s voice on. Tap to hush', off: 'Coach hushed. Tap to hear the coach' } },
];

/** What can drop out. Cadence comes from the power pedals, so their icon stands for both. */
export const SENSORS = [
  { kind: 'hr', name: 'Heart rate strap' },
  { kind: 'power', name: 'Power pedals' },
  { kind: 'speed', name: 'Speed sensor' },
];

/** How long a sign stays: his words coming in, and "say that again?". */
export const SIGN_MS = { you: 1200, missed: 4000 };

/** The sensors to show: each one that read this ride and went silent (SensorWatch in sensors.js). @param {string[]} lost */
export const lostSensors = (lost = []) => SENSORS.filter((s) => lost.includes(s.kind));

/** The lost ones in words, for a screen reader: "Heart rate strap lost, no signal". */
export const lostSaid = (list) => (list.length ? `${list.map((s) => s.name).join(' and ')} lost, no signal` : '');

const switchHtml = ({ kind, said }) => `<button type="button" class="gear-sw" id="gear-${kind}" data-gear="${kind}" data-state="on" aria-label="${said.on}"></button>`;

/** The lost sensors as one mark: their icons, and the word when there is room for it (one). */
export const lostHtml = (list) => `${list.map((s) => `<i class="gear" data-gear="${s.kind}"></i>`).join('')}${list.length === 1 ? 'lost' : list.length ? '!' : ''}`;

/** The whole corner, as it is before the first second. */
export const gearRow = () => `<span class="gear-lost" role="status" hidden></span>${SWITCHES.map(switchHtml).join('')}`;

/**
 * Fill the corner on the page.
 * @param {HTMLElement} box @param {Record<string, () => void>} [taps] what a tap on each switch does
 * @returns {{paint: (s: {mic: string, voice: string, lost: string[]}) => void, sign: (sign: 'you'|'missed') => void}}
 *   paint touches only what changed; sign: the mic's icon answers him
 */
export function setupGear(box, taps = {}) {
  if (!box) return { paint() {}, sign() {} };
  setupIcons();
  box.innerHTML = gearRow();
  const [mark, ...buttons] = box.children;
  SWITCHES.forEach((s, i) => buttons[i].addEventListener('click', () => taps[s.kind]?.()));
  let was = '';
  let timer = null;
  return {
    paint({ lost = [], ...states }) {
      SWITCHES.forEach((s, i) => {
        const state = states[s.kind] ?? 'off';
        if (buttons[i].dataset.state === state) return;
        buttons[i].dataset.state = state;
        buttons[i].setAttribute('aria-label', s.said[state] ?? s.said.on);
      });
      const list = lostSensors(lost);
      const now = list.map((s) => s.kind).join();
      if (now === was) return;
      was = now;
      mark.innerHTML = lostHtml(list);
      mark.setAttribute('aria-label', lostSaid(list));
      mark.hidden = !list.length;
    },
    sign(sign) {
      const mic = buttons[0];
      if (mic.dataset.sign === 'missed' && sign === 'you' && timer) return; // "say that again" is not wiped by the class talking on
      clearTimeout(timer);
      mic.dataset.sign = sign;
      timer = setTimeout(() => { timer = null; delete mic.dataset.sign; }, SIGN_MS[sign]);
    },
  };
}
