/**
 * The Lab: experiments kept out of the main design until they earn a place.
 * Each is off by default, switched on in the Lab group under the start
 * screen, remembered on this phone, and mirrored on <body> as
 * data-lab-<id>="on" so its pieces can show only when it's on.
 *
 *   glance  a two-minute test of which dial readings you can read in one
 *           second from the saddle (glance.js, glance-ui.js)
 *   wind    headwind cost: speed and watts the wind takes (wind.js), from a
 *           wheel sensor outdoors, or a pretend headwind in Simulate
 *   partner a simulated riding partner with a different FTP (partner.js),
 *           to learn which numbers two riders should share
 *
 * setupLab builds the switches; renderLab runs once a second from the
 * dial's render (dial-target.js).
 */

import { speedFor, windCost } from './wind.js';
import { renderPartner, PARTNER } from './partner.js';

const KEY = 'ride-coach:lab';
/** The pretend headwind Simulate rides into, in mph. */
export const SIM_WIND_MPH = 8;

export const EXPERIMENTS = [
  { id: 'glance', name: 'Glance test', purpose: 'Which readings can you read in one second from the saddle? A Test button shows on the dial during a ride: ten quick rounds, about two minutes.' },
  { id: 'wind', name: 'Headwind cost', purpose: `How much speed and power the wind takes. Outdoors it needs a wheel sensor; in Simulate it pretends an ${SIM_WIND_MPH} mph headwind.` },
  { id: 'partner', name: 'Riding partner (pretend)', purpose: `${PARTNER.name}, FTP ${PARTNER.ftp} W, rides your effort beside you: a cyan mark on the dial and a line comparing you two. Shows which numbers two riders should share.` },
];

/** The switches as saved, every experiment off unless turned on. */
export function loadLab(storage = globalThis.localStorage) {
  try {
    const saved = JSON.parse(storage?.getItem(KEY) ?? '{}');
    return Object.fromEntries(EXPERIMENTS.map((e) => [e.id, saved[e.id] === true]));
  } catch {
    return Object.fromEntries(EXPERIMENTS.map((e) => [e.id, false]));
  }
}

const attr = (id) => `lab${id[0].toUpperCase()}${id.slice(1)}`;

/** Build the Lab's switches into #lab-list and mirror them on <body>. */
export function setupLab() {
  const list = document.getElementById('lab-list');
  if (!list) return;
  const on = loadLab();
  list.innerHTML = EXPERIMENTS.map((e) => `<label class="lab-x"><input type="checkbox" data-lab="${e.id}"${on[e.id] ? ' checked' : ''}><span><b>${e.name}</b><small>${e.purpose}</small></span></label>`).join('');
  const mirror = () => {
    for (const e of EXPERIMENTS) document.body.dataset[attr(e.id)] = on[e.id] ? 'on' : 'off';
  };
  list.addEventListener('change', (ev) => {
    const id = ev.target?.dataset?.lab;
    if (!id) return;
    on[id] = ev.target.checked;
    localStorage.setItem(KEY, JSON.stringify(on));
    mirror();
  });
  mirror();
}

/**
 * The wind readout for this second, or null when there's nothing to show.
 * @param {{watts: number|null, mph: number|null, speedSource: string|null}} live
 * @param {boolean} sim Simulate is on (rides into SIM_WIND_MPH)
 * @returns {{text: string, note: string, level: number}|null}
 *   level 0 to 3: how hard the wind is pushing, for the streaks
 */
export function windReadout(live, sim) {
  const actual = sim ? speedFor(live.watts, SIM_WIND_MPH) : live.speedSource === 'wheel' ? live.mph : null;
  if (actual === null) return { text: 'Wind: needs a wheel sensor', note: '', level: 0 };
  const c = windCost(live.watts, actual);
  if (!c) return null;
  const sign = c.deltaMph < 0 ? '−' : '+';
  const w = Math.round(Math.abs(c.wattsToWind));
  return {
    text: `Wind ${sign}${Math.abs(c.deltaMph).toFixed(1)} mph · ${c.headwindMph >= 0 ? 'costs' : 'gives'} ${w} W`,
    note: sim ? `pretend ${SIM_WIND_MPH} mph headwind` : `about ${Math.round(Math.abs(c.headwindMph))} mph ${c.headwindMph >= 0 ? 'headwind' : 'tailwind'}`,
    level: Math.min(3, Math.round(Math.abs(c.headwindMph) / 5)),
  };
}

/**
 * Once a second: fill the Lab pieces that are switched on.
 * @param {{watts: number|null, hr: number|null, mph: number|null, speedSource: string|null}} live
 * @param {{anchors: {power: number, hr: number}}} [coach]
 */
export function renderLab(live, coach) {
  const body = globalThis.document?.body;
  if (body?.dataset?.labPartner === 'on' && coach) renderPartner(live, coach);
  if (body?.dataset?.labWind !== 'on') return;
  const el = document.getElementById('lab-wind');
  if (!el) return;
  const r = windReadout(live, body.dataset.sim === 'true');
  el.hidden = !r;
  if (!r) return;
  el.dataset.level = String(r.level);
  const [t, n] = el.children ?? [];
  if (t && t.textContent !== r.text) t.textContent = r.text;
  if (n && n.textContent !== r.note) n.textContent = r.note;
}
