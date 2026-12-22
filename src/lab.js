/**
 * The Lab: experiments kept out of the main design until they earn a place.
 * A mode over every ride screen (lab-state.js, ADR 0064): on, each picked
 * experiment shows in the spot it would live in; off, none does. Its switches
 * are on the start screen, in the list a ride screen opens (lab-list.js) and on the
 * Lab stop (lab-stop.js), and what runs is mirrored on <body> as
 * data-lab-<id>="on" so a piece can show only when it's on.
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
import { EXPERIMENTS, GRADUATED, RETIRED, WAITING, labState, running, saveLab, tapped } from './lab-state.js';
import { rowsHtml, tilesHtml } from './lab-stop.js';
import { showLive } from './lab-list.js';
import { createRoom, makePacket, readPacket, rows } from './duo.js';
import { peer } from './link.js';
import { simPeer } from './link-sim.js';
import { riderName, currentLink } from './link-ui.js';

/** The pretend headwind Simulate rides into, in mph. */
export const SIM_WIND_MPH = 8;

const attr = (id) => `lab${id[0].toUpperCase()}${id.slice(1)}`;

/**
 * Wire every Lab switch on the page (the start screen's group, the list any
 * ride screen opens, the Lab stop's tiles) to one state: a change in one shows
 * in all, is kept on this phone, and is mirrored on <body> as data-lab="on"
 * and data-lab-<id>="on". "ride-lab" tells the views (views.js).
 */
export function setupLab() {
  const lists = [...document.querySelectorAll('#lab-list, .lab-list')];
  if (!lists.length) return;
  let state = labState();
  if (state.on) saveLab(state); // carried over from before the Lab was a mode: keep it, whatever view comes next
  const show = () => {
    const on = running(state);
    document.body.dataset.lab = state.on ? 'on' : 'off';
    for (const e of EXPERIMENTS) document.body.dataset[attr(e.id)] = on[e.id] ? 'on' : 'off';
    document.querySelectorAll('input[data-lab]').forEach((box) => { box.checked = on[box.dataset.lab] === true; });
    document.querySelectorAll('input[data-lab-mode]').forEach((box) => { box.checked = state.on; });
  };
  for (const list of new Set(lists)) {
    list.innerHTML = labHtml(list.dataset.labKind, state);
    list.addEventListener('change', (ev) => {
      const { lab, labMode } = ev.target?.dataset ?? {};
      if (lab) state = tapped(state, lab);
      else if (labMode !== undefined) state = { ...state, on: ev.target.checked };
      else return;
      saveLab(state);
      show();
      globalThis.dispatchEvent?.(new CustomEvent('ride-lab', { detail: { on: state.on, id: lab ?? null, picked: lab ? state.picks[lab] : null } }));
    });
  }
  show();
}

/** The switches in the form their place needs: tiles on the Lab stop, short rows in the ride's list, every word on the start screen. */
const labHtml = (kind, state) => (kind === 'tiles' ? tilesHtml(running(state)) : kind === 'rows' ? rowsHtml(running(state), state.on) : labListHtml(running(state), state.on));

/**
 * The start screen's list: the one switch, then the experiments still in the
 * lab, each with what it tests and what would graduate it, then one line
 * naming what already left by each door.
 * @param {Record<string, boolean>} on @param {boolean} [mode] the Lab itself is on
 */
export function labListHtml(on, mode = false) {
  const names = (set) => EXPERIMENTS.filter((e) => set.has(e.id)).map((e) => e.name).join(', ');
  const all = `<label class="lab-x"><input type="checkbox" data-lab-mode${mode ? ' checked' : ''}><span><b>Lab</b><small>Off, the ride screens show none of these. Your picks are kept for next time.</small></span></label>`;
  const rows = WAITING.map((e) => `<label class="lab-x"><input type="checkbox" data-lab="${e.id}"${on[e.id] ? ' checked' : ''}><span><b>${e.name}</b><small>${e.purpose}</small><small class="lab-exit">Joins the app when ${e.exit}</small></span></label>`).join('');
  const left = `<p class="lab-left"><small><b>Now in the app:</b> ${names(GRADUATED)}.</small><small><b>Dropped:</b> ${names(RETIRED)}.</small></p>`;
  return all + rows + left;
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

export { EXPERIMENTS, GRADUATED, RETIRED, loadLab } from './lab-state.js';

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
