/**
 * Overview, Power and Heart rate: three one-screen ride views built from the clusters (clusters.js,
 * cluster-draw.js), live in the app beside Bars (Eric, Dec 22: "a good foundation to build from ... I would like
 * to see these views kind of integrated"). Overview: the four core numbers, two with a zone strip. Power: the
 * power cluster open, heart rate folded to its raw numbers, cadence and speed below. Heart rate: the reverse.
 *
 * Fed by the app's live readings once a second of ride time, so a pause stops the record; a new ride starts a
 * new record. The zone to chase (cyan tab) comes from the workout's current step: the coaching number's target
 * always, the other number's only when the step sets one; a free ride shows no aim, just your zone. The views
 * size themselves to the room left between the view switcher and the controls below, so nothing scrolls.
 */
import { Ride, powerCluster, hrCluster, coreStrip } from './clusters.js';
import { powerClusterSvg, hrClusterSvg, coreSvg, overviewSvg } from './cluster-draw.js';
import { POWER_ZONES, HR_ZONES, zoneIndex } from './zones.js';
import { targetOf } from './plan.js';
import { morph } from './svg-morph.js';

/** The view ids (views.js) these draw, and their names. */
export const CLUSTER_VIEWS = { overview: 'Overview', pwr: 'Power', heart: 'Heart rate' };

/**
 * The zone each cluster should chase this step, or -1: the coaching number's target always, the other's only
 * when the step sets its own target. Zones of the target's middle.
 * @param {object|null} step the plan's current step, or null on a free ride
 * @param {'power'|'hr'} mode what the coach is coaching by
 * @param {{power: number, hr: number}} anchors FTP and max heart rate
 * @returns {[number, number]} [power aim, heart aim]
 */
export function aimsFor(step, mode, anchors) {
  if (!step) return [-1, -1];
  const zoneOfTarget = (m, zones, anchor) => {
    const [lo, hi] = targetOf(step, m);
    return Number.isFinite(lo) && Number.isFinite(hi) && hi > 0 ? zoneIndex(((lo + hi) / 2) * anchor, anchor, zones) : -1;
  };
  const p = mode === 'power' || step.target ? zoneOfTarget('power', POWER_ZONES, anchors.power) : -1;
  const h = mode === 'hr' || step.hrTarget ? zoneOfTarget('hr', HR_ZONES, anchors.hr) : -1;
  return [p, h];
}

let ride = null;
const open = { power: true, hr: true };

/** Feed the record up to this second of ride time; a clock that went back means a new ride. */
export function feed(live, elapsedMs, anchors) {
  const sec = Math.floor((elapsedMs ?? 0) / 1000);
  if (!ride || sec < ride.sec - 2 || ride.ftp !== anchors.power || ride.maxHr !== anchors.hr) {
    ride = new Ride({ ftp: anchors.power, maxHr: anchors.hr, smoothSec: 1 });
    ride.sec = Math.max(0, sec - 1);
  }
  const reading = { watts: live.watts ?? null, hr: live.hr ?? null, rpm: live.rpm ?? null, mph: Number.isFinite(live.mph) ? live.mph : null };
  // catch up at most a few seconds (a backgrounded tab), never replay minutes
  for (let n = 0; ride.sec < sec && n < 5; n++) ride.add(reading);
  if (ride.sec < sec) ride.sec = sec;
  return ride;
}

/** Room for the views: from the section's top down to the coach's strip (ADR 0037), less the target bar and controls under it. */
function fit(el) {
  const r = el.getBoundingClientRect();
  const controls = document.querySelector('main.ride > .controls')?.getBoundingClientRect();
  const below = controls ? Math.max(0, controls.bottom - r.bottom) : 0;
  const strip = document.getElementById('talk-bar')?.getBoundingClientRect();
  const foot = strip?.height ? strip.top : innerHeight; // to the page's foot, Pause and Stop ended under the strip
  const room = Math.floor(foot - r.top - below - 8);
  if (room >= 240 && Math.abs(room - el.clientHeight) > 1) el.style.height = `${room}px`;
}

/** Draw the view showing, if it is one of the three. */
export function renderClusters({ live, snap, plan, mode, anchors }) {
  const r = feed(live, snap?.elapsedMs, anchors);
  if (typeof document === 'undefined') return;
  const view = document.body.dataset.lens;
  const el = document.getElementById('cluster-view');
  if (!el || !(view in CLUSTER_VIEWS) || document.body.dataset.riding !== 'true') return;
  if (!el.firstElementChild) el.innerHTML = '<div class="cv-a"></div><div class="cv-b"></div><div class="cv-c"></div>';
  fit(el);
  const [pa, ha] = aimsFor(plan && !plan.done ? plan.current() : null, mode, anchors);
  const pw = powerCluster(r, pa);
  const hc = hrCluster(r, ha);
  const cells = coreStrip(r);
  const [a, b, c] = el.children;
  el.dataset.view = view;
  const put = (slot, html) => { if (html) morph(slot, html); else slot.replaceChildren(); };
  const rest = cells.filter((x) => x.key !== 'power' && x.key !== 'hr');
  if (view === 'overview') {
    const h = Math.max(320, Math.floor(a.clientHeight * (412 / Math.max(1, a.clientWidth))) - 2);
    put(a, overviewSvg({ power: pw, hr: hc, cells, h }));
    put(b, '');
    put(c, '');
  } else if (view === 'pwr') {
    put(a, powerClusterSvg(pw, open.power));
    put(b, hrClusterSvg(hc, false));
    put(c, coreSvg(rest));
  } else {
    put(a, hrClusterSvg(hc, open.hr));
    put(b, powerClusterSvg(pw, false));
    put(c, coreSvg(rest));
  }
}

/** A tap on a cluster's top row folds or opens it (the open one) or switches to its view (the folded one). */
export function setupClusterTaps(go) {
  const el = typeof document !== 'undefined' ? document.getElementById('cluster-view') : null;
  el?.addEventListener('click', (e) => {
    const f = e.target.closest('[data-fold]');
    if (!f) return;
    const k = f.dataset.fold;
    const view = document.body.dataset.lens;
    if ((view === 'pwr' && k === 'power') || (view === 'heart' && k === 'hr')) open[k] = !open[k];
    else go(k === 'power' ? 'pwr' : 'heart');
  });
}
