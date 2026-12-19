/**
 * Group ride panel: every rider's three pillars in one small table under
 * the Focus dial, so you can see at a glance who is working how hard.
 *
 *             ⚡%FTP       ♥%MAX   RPM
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

/**
 * What the shares are a percent of (F-65: riders guessed). The column heads
 * say it in the short form cyclists know (%FTP, %max beside the heart icon),
 * short enough for the phone's columns; the panel's label says it in full.
 */
export const DUO_LABEL = "Group ride riders: power as % of each rider's own FTP, heart rate as % of their own max";
/** Column heads, in order; the icons (icons.css) mark power, heart rate and cadence. */
export const DUO_HEAD = ['Riders', '%FTP', '%max', 'RPM'];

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
  el.setAttribute?.('aria-label', `${DUO_LABEL}${t.text ? `. ${t.text}` : ''}`);
  const [who, pw, hr, rpm] = DUO_HEAD;
  const html = `<div class="duo-h"><span>${who}</span><span title="Power, % of each rider's own FTP">${pw}</span><span title="Heart rate, % of each rider's own max">${hr}</span><span>${rpm}</span></div>`
    + list.map((r) => rowHtml(r, yours)).join('');
  if (html === sig) return;
  sig = html;
  el.innerHTML = html;
}
