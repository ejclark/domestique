/**
 * Group ride panel: every rider's three pillars in one small table under
 * the Focus dial, so you can see at a glance who is working how hard.
 *
 *             Power        HR     Cadence
 *   ▲ You     104%  Z4    87%     92
 *   ▲ Alex    110%  Z5    89%     88
 *
 * Shares of each rider's own FTP and max heart rate come first, big,
 * because they compare fairly; a friend's watts and bpm sit small beneath.
 * Your own watts, bpm and cadence are left out: the dial shows them. Each
 * rider's marker matches their mark on the ring (yours is the needle,
 * Alex's the cyan triangle). A friend's zone tag is lime when it matches
 * yours and amber when it doesn't (lime means on target, amber act now);
 * the same summary in words ("Sam 1 zone harder") goes to screen readers.
 * A line of text for it cost the dial room on a phone (persona audit). A rider whose
 * packets stop arriving dims and reads "signal lost · your ride carries on":
 * only their link dropped, so nobody stops for it (held-out ho-05).
 *
 * renderDuo runs once a second from renderLab (lab.js) and rebuilds only
 * when a row's text changes.
 */

import { rows, together } from './duo.js';

const esc = (s) => String(s).replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

/**
 * One rider's row as markup.
 * @param {object} r a row from rows() (duo.js)
 * @param {number} [yourZone] your zone index: a friend's zone tag goes lime
 *   when it matches yours and amber when it doesn't, so "are we together?"
 *   reads from colour without a line of text
 */
export function rowHtml(r, yourZone = -1) {
  // Your watts, bpm and cadence are already on the dial; the persona audit's
  // repeats check fails if they show twice, so your row keeps only the
  // shares, which the dial doesn't show.
  const small = (v) => (r.you ? '' : `<small>${esc(v)}</small>`);
  const z = r.zone >= 0 ? `Z${r.zone + 1}` : '';
  const match = !r.you && r.zone >= 0 && yourZone >= 0 ? ` data-match="${r.zone === yourZone ? 'same' : 'off'}"` : '';
  return `<div class="duo-r" data-you="${r.you}" data-stale="${r.stale}">`
    + `<span class="duo-n"><i aria-hidden="true"></i>${esc(r.name)}</span>`
    + (r.stale
      ? '<span class="duo-lost">signal lost \u00b7 your ride carries on</span>'
      : `<span><b>${esc(r.pct)}</b><em${match}>${esc(z)}</em>${small(r.watts)}</span>`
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
  const yours = list.find((r) => r.you)?.zone ?? -1;
  el.setAttribute?.('aria-label', `Group ride riders${t.text ? `. ${t.text}` : ''}`);
  const html = `<div class="duo-h"><span>Riders</span><span>Power</span><span>HR</span><span>RPM</span></div>`
    + list.map((r) => rowHtml(r, yours)).join('');
  if (html === sig) return;
  sig = html;
  el.innerHTML = html;
}
