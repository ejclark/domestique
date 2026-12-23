/**
 * The Lab: experiments kept out of the main design until they earn a place. Each has its own page and switch in Settings
 * (experiments.js, ADR 0068), and shows in the spot it would live in; the list a ride screen's beaker opens (lab-list.js)
 * can switch one off mid-ride. What runs is mirrored on <body> as data-lab-<id>="on", and data-lab="on" while any does.
 *
 *   wind    headwind cost: speed and watts the wind takes (wind.js), from a
 *           wheel sensor outdoors, or a pretend headwind in Simulate
 *   partner group ride, with a pretend partner standing in for a rider who
 *           joined (partner.js): both of you show in the Riders view
 *           (duo.js, riders-draw.js)
 *   stroke  pedal stroke: where in the stroke you push hardest (stroke.js),
 *           moved here from Data after a new rider couldn't read it (Dec 18)
 *   link    group ride with a friend's phone, linked by scanning codes
 *           (link.js, link-ui.js); a linked friend replaces the pretend one
 *
 * setupLab builds the switches; renderLab runs once a second from the
 * dial's render (dial-target.js).
 */

import { speedFor, windCost } from './wind.js';
import { partnerPacket } from './partner.js';
import { EXPERIMENTS, WAITING, labPicks, running, savePicks } from './lab-state.js';
import { nowHtml, pageFor, pagesHtml, rowsHtml } from './experiments.js';
import { showLive } from './lab-list.js';
import { goPage } from './start-pages.js';
import { createRoom, makePacket, readPacket, rows } from './duo.js';
import { peer } from './link.js';
import { simPeer } from './link-sim.js';
import { riderName, currentLink } from './link-ui.js';

/** The pretend headwind Simulate rides into, in mph. */
export const SIM_WIND_MPH = 8;

const attr = (id) => `lab${id[0].toUpperCase()}${id.slice(1)}`;

/**
 * Draw the experiments in Settings and on their pages, and wire every switch on the page to one state: a change in one
 * shows in all, is kept on this phone, and is mirrored on <body>. "ride-lab" tells the views (views.js).
 */
export function setupLab() {
  const [list, pages, now] = ['lab-list', 'try', 'lab-rows'].map((id) => document.getElementById(id));
  if (!list || !pages || !now) return;
  let picks = labPicks();
  savePicks(picks); // carried over from an older version: keep it, whatever view comes next
  const show = () => {
    const on = running(picks);
    document.body.dataset.lab = WAITING.some((e) => on[e.id]) ? 'on' : 'off';
    for (const e of EXPERIMENTS) document.body.dataset[attr(e.id)] = on[e.id] ? 'on' : 'off';
    document.querySelectorAll('input[data-lab]').forEach((box) => { box.checked = on[box.dataset.lab] === true; });
    list.innerHTML = rowsHtml(on);
  };
  const pick = (id, yes) => {
    picks = { ...picks, [id]: yes };
    savePicks(picks);
    show();
    globalThis.dispatchEvent?.(new CustomEvent('ride-lab', { detail: { id, picked: yes } }));
  };
  pages.innerHTML = pagesHtml(running(picks));
  for (const at of [pages, now]) at.addEventListener('change', (e) => e.target?.dataset?.lab && pick(e.target.dataset.lab, e.target.checked));
  // a row switched off stays, to be switched on again, until the list closes: it is drawn as the list opens
  globalThis.addEventListener?.('ride-lab-open', () => { now.innerHTML = nowHtml(running(picks)); });
  // two phones have to be linked before they can ride together, so its page leads there
  document.getElementById('link-first')?.addEventListener('click', () => {
    if (!picks.link) pick('link', true);
    goPage(pageFor('link'), 'link');
  });
  show();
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

export { EXPERIMENTS, GRADUATED, RETIRED, CHOICES, loadLab } from './lab-state.js';

/** This phone's group ride room; the pretend partner joins it like a phone would. */
const room = createRoom('me');
/** This phone's rider id on the link, new each time the page opens. */
const PARTNER_ID = 'alex';
const LINK_ID = `r${Math.random().toString(36).slice(2, 10)}`;

/** A linked friend's packets go into the room as they arrive. */
const heard = (raw) => {
  const p = readPacket(raw);
  if (p && p.id !== 'me' && p.id !== PARTNER_ID) room.hear(p, Date.now());
};
peer.onMessage = heard;
simPeer.onMessage = heard;

/**
 * Once a second: your packet into the room and out over the link, the
 * pretend partner's when no friend is linked. The Riders view draws them.
 */
function renderGroup(live, coach, now = Date.now()) {
  room.hear(makePacket('me', 'You', live, coach.anchors, now), now);
  const link = currentLink();
  if (link.open) {
    link.send(JSON.stringify(makePacket(LINK_ID, riderName(), live, coach.anchors, now)));
    room.riders.delete(PARTNER_ID);
  } else if (globalThis.document?.body?.dataset?.labPartner === 'on') {
    room.hear(readPacket(partnerPacket(live, coach, now)), now);
  }
  room.sweep(now);
}

/** Everyone on the group ride as rows, you first, the pretend partner marked as the Lab's; none when no group ride is on. @param {number} [now] ms */
export const groupRows = (now = Date.now()) => (globalThis.document?.body?.dataset?.group === 'on' ? rows(room, now).map((r) => (r.id === PARTNER_ID ? { ...r, lab: true } : r)) : []);

/**
 * Once a second: fill the Lab pieces that are switched on.
 * @param {{watts: number|null, hr: number|null, mph: number|null, speedSource: string|null}} live
 * @param {{anchors: {power: number, hr: number}}} [coach]
 */
export function renderLab(live, coach) {
  showLive(live);
  const body = globalThis.document?.body;
  const group = body?.dataset?.labPartner === 'on' || currentLink().open;
  if (body?.dataset && body.dataset.group !== (group ? 'on' : 'off')) {
    body.dataset.group = group ? 'on' : 'off';
    globalThis.dispatchEvent?.(new Event('ride-group')); // Riders joins or leaves the views (views.js)
  }
  if (group && coach) renderGroup(live, coach);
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
