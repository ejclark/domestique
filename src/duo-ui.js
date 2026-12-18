/**
 * Group ride panel: every rider's three pillars in one small table under
 * the Focus dial, so you can see at a glance who is working how hard.
 *
 *             Power        HR     Cadence
 *   ▲ You     104%  Z4    87%     92
 *   ▲ Alex    110%  Z5    89%     88
 *   Together in Z4
 *
 * Shares of each rider's own FTP and max heart rate come first, big,
 * because they compare fairly; a friend's watts and bpm sit small beneath.
 * Your own watts, bpm and cadence are left out: the dial shows them. Each
 * rider's marker matches their mark on the ring (yours is the needle,
 * Alex's the cyan triangle). The note under the rows turns lime when
 * everyone is in your zone, since lime means on target. A rider whose
 * packets stop arriving dims and reads "signal lost".
 *
 * renderDuo runs once a second from renderLab (lab.js) and rebuilds only
 * when a row's text changes.
 */

import { rows, together } from './duo.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/** One rider's row as markup. */
export function rowHtml(r) {
  // Your watts, bpm and cadence are already on the dial; the persona audit's
  // repeats check fails if they show twice, so your row keeps only the
  // shares, which the dial doesn't show.
  const small = (v) => (r.you ? '' : `<small>${esc(v)}</small>`);
  const z = r.zone >= 0 ? `Z${r.zone + 1}` : '';
  return `<div class="duo-r" data-you="${r.you}" data-stale="${r.stale}">`
    + `<span class="duo-n"><i aria-hidden="true"></i>${esc(r.name)}</span>`
    + (r.stale
      ? '<span class="duo-lost">signal lost</span>'
      : `<span><b>${esc(r.pct)}</b><em>${esc(z)}</em>${small(r.watts)}</span>`
        + `<span><b>${esc(r.hr)}</b>${small(r.bpm)}</span>`
        + (r.you ? '<span></span>' : `<span><b>${esc(r.rpm)}</b><small>rpm</small></span>`))
    + '</div>';
}

let sig = '';

/**
 * Fill #duo from the room.
 * @param {ReturnType<import('./duo.js').createRoom>} room
 * @param {number} [now] ms
 */
export function renderDuo(room, now = Date.now()) {
  const el = globalThis.document?.getElementById('duo');
  if (!el) return;
  const list = rows(room, now);
  const t = together(list);
  el.hidden = list.length < 2;
  el.dataset.together = String(t.all);
  const html = `<div class="duo-h"><span>Riders</span><span>Power</span><span>HR</span><span>Cadence</span></div>`
    + list.map(rowHtml).join('')
    + `<p class="duo-note">${esc(t.text)}</p>`;
  if (html === sig) return;
  sig = html;
  el.innerHTML = html;
}
