/**
 * The group ride table as the frozen task bank's screens describe it (screens.mjs): the riders' shares, zones and
 * numbers in rows under the old Focus panels. The app drew it on every one-screen view until Dec 22, when riders got
 * a view of their own (src/riders-draw.js, ADR 0050); the bank's keys were written against this text, so it stays here.
 */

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
