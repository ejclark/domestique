/**
 * The Lab: experiments kept out of the main design until they earn a place.
 * Each is off by default, switched on in the Lab group under the start
 * screen, remembered on this phone, and mirrored on <body> as
 * data-lab-<id>="on" so its pieces can show only when it's on.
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
import { partnerPacket, PARTNER } from './partner.js';
import { createRoom, makePacket, readPacket, rows } from './duo.js';
import { peer } from './link.js';
import { simPeer } from './link-sim.js';
import { riderName, currentLink } from './link-ui.js';
import { K, phone } from './saved.js';

const KEY = K.lab;
/** The pretend headwind Simulate rides into, in mph. */
export const SIM_WIND_MPH = 8;

export const EXPERIMENTS = [
  { id: 'wind', name: 'Headwind cost', purpose: `How much speed and power the wind takes. Outdoors it needs a wheel sensor; in Simulate it pretends an ${SIM_WIND_MPH} mph headwind.`, exit: 'a wheel sensor rides outdoors.' },
  { id: 'partner', name: 'Group ride (pretend partner)', purpose: `${PARTNER.name}, FTP ${PARTNER.ftp} W, joins your ride: both of you show in Riders, the view after Dial. Stands in when no friend's phone is linked.`, exit: 'a peer watching a demo reads both riders at a glance.' },
  { id: 'stroke', name: 'Pedal stroke', purpose: 'Where in each pedal stroke you push hardest, in degrees past the top. The green arc is where most riders peak, about 80 to 120 degrees. Shows only with pedals that send stroke angles, or in Simulate.', exit: 'pedals that send stroke angles ride.' },
  { id: 'ghost', name: 'Ghost of your last interval', purpose: 'From interval 2 on, the last interval\'s power runs as a faint dashed line behind yours in the trace, so you can pace against yourself. A ghost rider that needs no ride history.', exit: 'riders pace against it, not mistake it for a second rider.' },
  { id: 'drift', name: 'Heart-rate creep tip', purpose: 'On a ride with no plan, after 20 minutes: when heart rate climbs 5% or more for the same power, say so with a tip. Coaching research (TrainingPeaks decoupling) compares the two halves of a long steady ride after it ends, so this live tip stays here.', exit: 'a live tip beats the after-ride compare.' },
  { id: 'lanes', name: '90-second lanes in Focus', purpose: 'Puts the previous Focus back: power, heart rate and cadence as lines over the last 90 seconds with targets coming up, in place of the zone bars. The lanes now lead the Workout view; this compares the two from the saddle.', exit: 'riders pick lanes over zone bars in Focus.' },
  { id: 'facts', name: 'Learn the zones as you ride', purpose: 'On an easy stretch the coach says one short fact about a zone, from Coggan\'s power levels: in a workout, the zone of the next interval during the warm-up or rest before it; on a free ride, a zone you\'ve held for two minutes. Each zone once a ride.', exit: 'riders recall a fact after the ride, and talk time stays low.' },
  { id: 'records', name: 'Call out new bests', purpose: 'When the last 1, 3, 10, 20 or 60 minutes beat your best for that length, the coach says so: "New 3-minute best: 265 watts, up from 251." The same records as the power curve after the ride. Efforts of a minute or more only, so it never cheers a short all-out burst. Each length once a ride. In Simulate it races pretend bests.', exit: 'a real ride shows callouts land on real efforts, not noise.' },
  { id: 'pivots', name: 'Mid-interval choices', purpose: 'Offers a choice at key moments: add a minute when strong, rest now when the reserve runs low, rest longer when heart rate stays high. Answer with your legs or a tap. Our own rules, not yet backed by a source.', exit: 'each choice has a published source and riders take it.' },
  { id: 'carry', name: 'Carry difficulty to next ride', purpose: 'Starts a workout at the level your last ride of it ended on (85 to 115%). Training apps that adapt ask you to accept the change after the ride; this one does not ask yet.', exit: 'riders accept the change before it applies, and a source backs the range.' },
  { id: 'link', name: 'Group ride with a friend', purpose: "Link two phones on the same Wi-Fi by scanning each other's codes: no accounts, no servers. You both show in Riders, the view after Dial.", exit: 'two real phones finish a ride linked.' },
];

/**
 * The switches as saved, every experiment off unless turned on. A graduated
 * experiment reads on and a retired one off, whatever the phone saved.
 */
export function loadLab(storage = phone) {
  let saved = {};
  try { saved = JSON.parse(storage?.getItem(KEY) ?? '{}') ?? {}; } catch { saved = {}; }
  return Object.fromEntries(EXPERIMENTS.map((e) => [e.id, GRADUATED.has(e.id) || (!RETIRED.has(e.id) && saved[e.id] === true)]));
}

const attr = (id) => `lab${id[0].toUpperCase()}${id.slice(1)}`;

/**
 * The lab exists to find the pieces to adopt and the pieces to drop (Eric,
 * Dec 20), so every experiment leaves by one of two doors, each verdict
 * dated with its evidence in docs/adr/0027-lab-exits.md:
 *   GRADUATED  earned a place: always on, switch gone
 *   RETIRED    dropped: always off, switch gone, code kept until a cleanup
 * Every experiment still in the lab names its `exit`: what would graduate it.
 */
export const GRADUATED = new Set(['ghost', 'facts']);
export const RETIRED = new Set(['wind', 'stroke', 'drift', 'lanes']);

/**
 * Build the Lab's switches into every .lab-list (the start screen's Lab
 * group and the Lab view during a ride), keep the copies in step, and
 * mirror them on <body>.
 */
export function setupLab() {
  const lists = [...document.querySelectorAll('#lab-list, .lab-list')];
  if (!lists.length) return;
  const on = loadLab();
  const html = labListHtml(on);
  for (const list of new Set(lists)) list.innerHTML = html;
  const mirror = () => {
    for (const e of EXPERIMENTS) document.body.dataset[attr(e.id)] = on[e.id] ? 'on' : 'off';
  };
  const change = (ev) => {
    const id = ev.target?.dataset?.lab;
    if (!id) return;
    on[id] = ev.target.checked;
    document.querySelectorAll(`input[data-lab="${id}"]`).forEach((box) => { box.checked = on[id]; });
    phone.setItem(KEY, JSON.stringify(on));
    mirror();
  };
  for (const list of new Set(lists)) list.addEventListener('change', change);
  mirror();
}

/**
 * The switches still in the lab, each with what it tests and what would
 * graduate it, then one line naming what already left by each door.
 * @param {Record<string, boolean>} on
 */
export function labListHtml(on) {
  const live = EXPERIMENTS.filter((e) => !GRADUATED.has(e.id) && !RETIRED.has(e.id));
  const names = (set) => EXPERIMENTS.filter((e) => set.has(e.id)).map((e) => e.name).join(', ');
  const rows = live.map((e) => `<label class="lab-x"><input type="checkbox" data-lab="${e.id}"${on[e.id] ? ' checked' : ''}><span><b>${e.name}</b><small>${e.purpose}</small><small class="lab-exit">Joins the app when ${e.exit}</small></span></label>`).join('');
  const left = `<p class="lab-left"><small><b>Now in the app:</b> ${names(GRADUATED)}.</small><small><b>Dropped:</b> ${names(RETIRED)}.</small></p>`;
  return rows + left;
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

/** Everyone on the group ride as rows, you first; none when no group ride is on. @param {number} [now] ms */
export const groupRows = (now = Date.now()) => (globalThis.document?.body?.dataset?.group === 'on' ? rows(room, now) : []);

/**
 * Once a second: fill the Lab pieces that are switched on.
 * @param {{watts: number|null, hr: number|null, mph: number|null, speedSource: string|null}} live
 * @param {{anchors: {power: number, hr: number}}} [coach]
 */
export function renderLab(live, coach) {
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
