/**
 * Screens as plain text, built with the app's own code, for blind-rider
 * prompts (tools/ux-eval). Each builder returns what a rider would read on
 * that screen and, for the live ride, what they just heard.
 *
 * - live: rides the real Coach, Workout and Director on a virtual clock with
 *   a replay persona (tools/replay/riders.mjs) up to a chosen second, then
 *   reads the workout panel, the watch line and the zone bars (or the
 *   Workout view's lanes and story): the panels the frozen bank's keys were
 *   written against. With `glance`, it reads the view a ride opens on,
 *   Overview, as the page draws it. Options: a sensor that goes silent from a
 *   given second (`drop`), and a linked riding partner (`partner`).
 * - summary: rideSummary + summaryParts on a made-up ride (sample-rides.js
 *   or a plain synthetic one), the same call the app's sample buttons make.
 *   The workout ride takes `fade` and `reps` to vary how it went.
 * - history: the past-rides list lines; `rides` and `gapDays` vary how many
 *   and how long ago.
 * - start / settings: ride.html's own markup for those parts, with the
 *   preflight rows and workout cards filled in as their modules word them.
 */
import { readFileSync } from 'node:fs';
import { installFakeDom, memoryStorage } from '../replay/fake-dom.mjs';
import { Rider } from '../replay/riders.mjs';
import { Coach, DEFAULT_BAND } from '../../src/coach.js';
import { Director } from '../../src/director.js';
import { Workout } from '../../src/workout.js';
import { PLANS, planSec } from '../../src/plan.js';
import { closingLine } from '../../src/bookends.js';
import { minuteCue } from '../../src/cue.js';
import { RideStats } from '../../src/metrics.js';
import { renderInstructions } from '../../src/instructions.js';
import { watchItems, watchText, lossLine, fallbackTarget, recentAvg, spotlightSpeech, speechMemory } from '../../src/spotlight.js';
import { SILENT_MS } from '../../src/sensors.js';
import { shownZone } from '../../src/ride-state.js';
import { TraceView } from '../../src/trace.js';
import { applyHrThreshold } from '../../src/zones.js';
import { rideSummary, summaryParts, closingTomorrow } from '../../src/summary.js';
import { listLine } from '../../src/history.js';
import { fitnessTrend, trendText, gapText } from '../../src/trend.js';
import { virtualMph } from '../../src/rates.js';
import { freeRide, strapOnlyRide, vo2Workout } from '../../src/sample-rides.js';
import { TARGETS } from '../../src/plan.js';
import { lastRunOf } from '../../src/last-time.js';
// W3 reshapes the start screen often: namespace imports, so a renamed export blanks one line instead of breaking every prompt
import * as preflight from '../../src/preflight.js';
import * as steps from '../../src/start-steps.js';
import { menuHtml } from '../../src/start-pages.js';
import { clock } from '../../src/zones.js';
import { createRoom, makePacket, readPacket, rows as duoRows, VERSION } from '../../src/duo.js';
import { rowHtml, DUO_LABEL, DUO_HEAD } from './group-panel.mjs';
import { createPartner, stepPartner } from '../../src/partner.js';
import { FRIEND } from '../../src/link-sim.js';
import { seeded } from '../replay/riders.mjs';
import { htmlToText, svgToText, splitFolds, foldsText } from './text.mjs';
import { renderClusters, catchUpClusters } from '../../src/cluster-views.js';
import { SENSORS } from '../../src/gear.js';
import { effortBandText } from '../../src/coach-ui.js';
import { PAUSE_HINT } from '../../src/start-stop.js';

const START = Date.UTC(2026, 0, 1, 12);
const T0 = Date.UTC(2026, 11, 18, 23, 0);
const TZ = 'America/Chicago';

/**
 * Rider profiles a task can name: what the app knows (ftp, maxHr, lthr) and the
 * body the simulated rider rides with (heartLthr: its own threshold heart rate,
 * which a new rider has even before telling the app; riders.mjs heartAt).
 */
export const PROFILES = {
  owner: { ftp: 200, maxHr: 190, lthr: 173, heartLthr: 173 },
  new: { ftp: 200, maxHr: 190, lthr: null, heartLthr: 173 },
};

/** A sensor's icon on the ride bar: quiet, or amber with a mark once it has gone silent (gear.js). The frozen tasks keep their words for it. */
const SENSOR_DOTS = { hr: 'HR', power: 'PWR' };

/**
 * The group ride panel's text: each rider's row as group-panel.mjs writes it, with
 * a friend's zone tag colour named (lime same zone as you, amber not).
 * @param {ReturnType<typeof createRoom>} room
 * @param {number} now ms
 */
function duoText(room, now) {
  const list = duoRows(room, now);
  const yours = list.find((r) => r.you)?.zone ?? -1;
  const html = list.map((r) => rowHtml(r, yours))
    .join('')
    .replace(/<em data-match="(same|off)">([^<]*)<\/em>/g, (m, k, z) => `<em>${z} (${k === 'same' ? 'lime' : 'amber'})</em>`)
    .replace(/<\/span>/g, '</span> ');
  // the heads as the screen reads them, each icon named (power, heart rate)
  const [who, pw, hr, rpm] = DUO_HEAD;
  // DUO_LABEL is the panel's aria-label: heard, never seen, so it is marked (review 8104a0e)
  return `[Group ride panel]\n(screen reader only: ${DUO_LABEL})\n${who}   Power ${pw}   HR ${hr}   ${rpm}\n${htmlToText(html)}`;
}

/**
 * The live ride at one second.
 * @param {{plan?: string, mode?: 'hr'|'power', persona?: string, at: number, profile?: string, view?: 'focus'|'workout', seed?: number,
 *   drop?: {hr?: number, power?: number}, partner?: boolean|{name?: string, ftp?: number, maxHr?: number, restHr?: number, lostAt?: number},
 *   heart?: {hrShift?: number, driftPct?: number}}} o
 *   glance: the page's own first view, Overview, drawn by the page's own code (render.mjs --page); off, the old panels,
 *   which the frozen bank's live keys were written against. A ride with a partner adds Riders, which is a swipe away.
 *   heart: a rider whose heart runs hotter than their usual line (riders.mjs): hrShift bpm over it from the
 *   start (heat, fatigue), driftPct % an hour of creep at the same power. A task that shows near max, drift
 *   or a hot heart names it here, so the state is on purpose, not a side effect of the rider model.
 *   drop: the second from which that sensor sends nothing (power pedals carry cadence, so it goes too).
 *   partner: a linked rider (default the app's simulated friend) riding your share of FTP; lostAt is
 *   the second their packets stop arriving.
 */
export function liveScreen(o) {
  const { plan = 'vo2', mode = 'power', persona = 'steady', at, profile = 'owner', view = 'focus', seed = 7, drop = {}, partner = null, heart = {}, glance = false } = o;
  const mate = partner ? { ...FRIEND, ...(partner === true ? {} : partner) } : null;
  const p = PROFILES[profile];
  applyHrThreshold(p.lthr, p.maxHr);
  const restore = installFakeDom();
  const realNow = Date.now;
  let vt = START;
  Date.now = () => vt;
  try {
    globalThis.document.body.dataset.view = view === 'workout' ? 'all' : 'focus';
    const heard = [];
    const rider = new Rider(persona, { seed, ftp: p.ftp, maxHr: p.maxHr, lthr: p.heartLthr, ...heart });
    const director = new Director({ speak() {}, chime() {}, now: () => vt });
    const say = (text, kind = 'info') => {
      if (!text) return false;
      const spoken = director.say(text, kind);
      if (spoken) { heard.push({ t: vt, text }); rider.hear(text); }
      return spoken;
    };
    const coach = new Coach({ mode });
    coach.bands = { ...DEFAULT_BAND };
    coach.anchors = { hr: p.maxHr, power: p.ftp, lthr: p.lthr };
    const workout = new Workout({ say: (t, k = 'step') => say(t, k), tone: () => {}, onBand() {}, storage: memoryStorage() });
    workout.strip = null; // a canvas: nothing a text prompt can show, and drawing it on the fake DOM is most of the run time
    if (!workout.start(coach, vt, false, plan)) say(`Coach is ready. ${mode === 'hr' ? 'Heart rate' : 'Power'} band ${coach.bandText()}.`, 'step');
    const stats = new RideStats();
    const trace = new TraceView(null); // drawn only on the last second; earlier ones just count history and zone time
    let live = null;
    let phase = 'rolling';
    const room = createRoom('me');
    const mateState = mate ? createPartner(seeded(seed + 1), mate) : null;
    // a dropped sensor is lost once silent SILENT_MS, as the app's SensorWatch (app.js tick): then the
    // voice says what to ride by and every surface gets the same fallback
    const samples = [];
    const lostAt = (k) => (drop[k] ? drop[k] + SILENT_MS / 1000 : Infinity);
    const lostNow = (sec) => ['hr', 'power'].filter((k) => sec >= lostAt(k));
    let lostW = null;
    let lostHr = null;
    let fallback = null;
    const spot = speechMemory();
    const board = glance && view === 'focus' ? clusterBoard() : null;
    // what the one-screen views draw from this second (app.js `shown`)
    const shown = () => {
      const easing = coach.hot?.kind === 'ease';
      return { live, snap: stats.snapshot(), plan: workout.plan, mode, anchors: coach.anchors, band: easing ? null : [coach.low, coach.high], ease: easing ? coach.hot.to?.effort : null, held: coach.paused, lost: lostNow((vt - START) / 1000) };
    };
    if (board) catchUpClusters([], coach.anchors); // a new ride's record, whatever this process rode before
    const stepNow = () => (workout.plan && !workout.plan.done ? workout.plan.current() : null);
    for (let sec = 1; sec <= at; sec++) {
      vt += 1000;
      const t = workout.plan && !workout.plan.done ? workout.targetWatts() : null;
      const mid = (coach.low + coach.high) / 2;
      live = rider.next(t ?? { watts: coach.mode === 'power' ? mid : rider.wattsFor(mid), kind: 'steady', ms: 0 });
      // the replay rider's heart rate can run past max; a real heart can't, so a prompt never shows it
      if (live.hr != null) live = { ...live, hr: Math.min(live.hr, p.maxHr - 1) };
      if (drop.hr && sec >= drop.hr) live = { ...live, hr: null };
      if (drop.power && sec >= drop.power) live = { ...live, watts: null, rpm: null };
      if (mate) {
        room.hear(makePacket('me', 'You', live, coach.anchors, vt), vt);
        if (!mate.lostAt || sec < mate.lostAt) {
          const yourPct = live.watts && p.ftp ? live.watts / p.ftp : null;
          stepPartner(mateState, yourPct, 1, live.rpm, mate);
          const on = Boolean(yourPct);
          room.hear(readPacket({ v: VERSION, id: mate.id, n: mate.name, t: vt, p: on ? Math.round(mateState.pct * 100) / 100 : null, w: on ? mateState.watts : null, h: Math.round((mateState.hr / mate.maxHr) * 100) / 100, b: Math.round(mateState.hr), c: mateState.rpm || null }), vt);
        }
      }
      samples.push({ t: vt, watts: live.watts, hr: live.hr });
      const lost = lostNow(sec);
      const fallbackOf = (kind) => fallbackTarget({ mode, kind, step: stepNow(), ftp: p.ftp, powerOk: !lost.includes('power') && Number.isFinite(live.watts), recentW: lostW, anchors: coach.anchors, hrOk: !lost.includes('hr') && live.hr > 0, recentHr: lostHr });
      for (const kind of ['hr', 'power']) {
        if (sec !== lostAt(kind)) continue;
        if (kind === mode) [lostW, lostHr] = ['watts', 'hr'].map((f) => recentAvg(samples, START + (drop[kind] - 1) * 1000, 60000, f));
        const l = lossLine(kind, 'lost', { mode, planned: Boolean(stepNow()), fallback: fallbackOf(kind) });
        say(l.say, l.kind);
      }
      fallback = lost.includes(mode) ? fallbackOf(mode) : null;
      stats.add({ t: vt, ...live });
      // the drift the screen draws this second, as app.js hands the ride state's drift to the coach (F-38)
      coach.drift = stats.snapshot().driftPct ?? null;
      const u = coach.update(vt, live);
      phase = u.phase;
      workout.tick({ now: vt, live, phase });
      if (u.cue) say(u.cue, 'nudge');
      if ((!workout.plan || workout.plan.done) && sec % 60 === 0) { const line = minuteCue(live, coach, fallback); if (say(line, 'info')) coach.told(line); }
      // the spotlight speaks as the app's does (spotlight.js showSpotlight): a near-max line, drift, balance
      const vNow = mode === 'hr' ? live.hr : live.watts;
      const itemsNow = watchItems({ live, snap: stats.snapshot(), mode, zone: shownZone(phase, coach.settling, coach.zoneOf(vNow)), phase, lost, planned: Boolean(stepNow()), anchors: coach.anchors, step: stepNow(), fallback, held: coach.hot, effort: coach.effortNow, asked: coach.asked });
      spotlightSpeech(itemsNow, spot, vt, live, stats.snapshot(), say);
      if (board) renderClusters(shown());
      if (sec === at) trace.el = { innerHTML: '' };
      trace.update({ live, coach, plan: workout.plan, now: vt, drift: stats.snapshot().driftPct, bars: view !== 'workout', lost, fallback });
    }
    const el = (id) => globalThis.document.getElementById(id);
    el('plan').style = { setProperty() {} }; // the fake DOM's style is a plain object
    renderInstructions(coach, workout.plan, fallback);
    workout.render(workout.plan?.current(), live);
    const v = mode === 'hr' ? live.hr : live.watts;
    const zone = shownZone(phase, coach.settling, coach.zoneOf(v));
    const items = watchItems({ live, snap: stats.snapshot(), mode, zone, phase, lost: lostNow(at), planned: Boolean(stepNow()), anchors: coach.anchors, step: stepNow(), fallback, held: coach.hot, effort: coach.effortNow, asked: coach.asked });
    const txt = (id) => htmlToText(String(el(id).textContent || el(id).innerHTML || ''));
    const watch = watchText(items);
    const dots = Object.entries(SENSOR_DOTS).map(([k, d]) => (drop[k] && at >= drop[k] ? `${d} (blinking amber)` : d)).join(' ');
    if (board) {
      const rows = mate && duoRows(room, vt);
      const target = effortBandText(coach, lostNow(at).includes(mode), stepNow()?.kind);
      const tap = Math.max(1, Math.round((mode === 'hr' ? p.maxHr : p.ftp) / 100));
      return {
        screen: overviewScreen({
          svg: board.draw('overview', shown()), at, total: stepNow() ? workout.plan.total() : null, lost: lostNow(at),
          effort: `[button: \u2212${tap} ${mode === 'hr' ? 'bpm' : 'W'}]   ${coach.hot?.kind === 'ease' ? `heart rate near max: ${target}` : target}   [button: +${tap} ${mode === 'hr' ? 'bpm' : 'W'}]`,
          riders: rows && board.draw('riders', { ...shown(), riders: rows }),
        }),
        heard: recentLines(heard, vt),
      };
    }
    const out = [
      `[Ride bar] ${clock(at * 1000)}   Focus | Workout | Lab   (${view === 'workout' ? 'Workout' : 'Focus'} view showing)   sensors: ${dots}`,
      // the plan's own target, small under the do line while heart rate near max puts it on hold (F-46)
      `[Workout panel] ${txt('plan-step')}   ${txt('plan-do')}   ${txt('plan-left')}${txt('plan-was') ? `\n  (small, under it) ${txt('plan-was')}` : ''}`,
      // the status line under its label (ride.html .watch-k, H26: "Watch" read as a smartwatch)
      `Check: ${watch}`,
      txt('plan-next') && `Next: ${txt('plan-next')}`,
      txt('level-chip') && `Plan note: ${txt('level-chip')}`,
      '[Main panel]',
      htmlToText(trace.el.innerHTML),
      mate && duoText(room, vt),
      view === 'workout' && `[Interval by interval]\n${htmlToText(String(el('story').innerHTML || ''))}`,
      // the effort control's own words (coach-ui.js); "target" stands for its label, which near max
      // reads "heart rate near max" (views.css)
      `[Effort control] −1%   ${((g, t) => (coach.hot?.kind === 'ease' ? `heart rate near max: ${t}` : g ? t : `target ${t}`))(lostNow(at).includes(mode), effortBandText(coach, lostNow(at).includes(mode)))}   +1%`,
      `[Buttons] Pause (${PAUSE_HINT})`,
    ].filter(Boolean);
    return { screen: out.join('\n'), heard: recentLines(heard, vt) };
  } finally {
    Date.now = realNow;
    restore();
  }
}

/** The voice lines of the last 45 s, with how long ago. @param {{t: number, text: string}[]} heard @param {number} now */
const recentLines = (heard, now) => heard.filter((h) => now - h.t <= 45000).map((h) => `"${h.text}" (${Math.round((now - h.t) / 1000)} s ago)`);

/** The room a cluster view gets on the owner's phone with Chrome's address bar showing (412 x 813), measured on a picture of the page, Dec 22. */
const SLOT = { clientWidth: 412, clientHeight: 640 };

/**
 * The page's place for the one-screen views, just enough of it for cluster-views.js to draw into, so a prompt reads the
 * very drawing the page shows, picked and laid out by the page's own code. Needs the fake DOM.
 * @returns {{draw: (lens: string, shown: object) => string}} draw: one view's markup this second
 */
function clusterBoard() {
  const doc = globalThis.document;
  const slot = () => ({
    ...SLOT, html: '', children: [], firstElementChild: null, replaceChildren(html = '') { this.html = html; },
    ownerDocument: { createElement: () => ({ content: {}, set innerHTML(v) { this.content.firstElementChild = v; } }) },
  });
  const el = { ...SLOT, dataset: {}, children: [], get firstElementChild() { return this.children[0]; }, querySelector: () => null, replaceChildren() {} };
  const find = doc.getElementById;
  doc.getElementById = (id) => (id === 'cluster-view' ? el : find(id));
  return {
    draw(lens, shown) {
      el.children = [slot(), slot(), slot()];
      Object.assign(doc.body.dataset, { lens, riding: 'true' }); // until now it only kept the ride's record
      renderClusters(shown);
      return el.children.map((c) => c.html).join('');
    },
  };
}

/** A cluster drawing's words, with the units and small words that follow a number set apart from it, as the page's spacing does. */
const drawnText = (svg) => svgToText(svg.replace(/<tspan/g, ' <tspan')).replace(/ {2,}(?! )/g, (gap) => (gap.length === 3 ? gap : ' '));

/**
 * What only the picture says, a line for each zone strip and one for the step's bar and ticks, read off the drawing's own
 * marks: which zone is lit, where the rider's mark stands against the stretch asked for, how full the bar is.
 * @param {string} svg
 */
function marksText(svg) {
  const num = (tag, k) => Number(new RegExp(`\\b${k}="([-\\d.]+)"`).exec(tag)?.[1]);
  const lines = [];
  let from = 0;
  for (const m of svg.matchAll(/<rect class="ov-zm"[^>]*>/g)) {
    const strip = svg.slice(from, m.index);
    from = m.index;
    const zones = [...strip.matchAll(/<rect class="ov-zs" data-on="(true|false)"/g)];
    const name = zones.length === 7 ? 'power' : 'heart rate';
    const lit = zones.findIndex((z) => z[1] === 'true');
    const tab = /<line class="cl-tab[^>]*>/.exec(strip)?.[0];
    const at = num(m[0], 'x') + num(m[0], 'width') / 2;
    const side = !tab ? '' : at < num(tab, 'x1') ? ', short of the cyan stretch over the strip' : at > num(tab, 'x2') ? ', past the cyan stretch over the strip' : ', inside the cyan stretch over the strip';
    lines.push(`${name} strip, ${zones.length} zones: ${lit < 0 ? `none lit, no mark${tab ? '; a cyan stretch stands over it' : ''}` : `Z${lit + 1} is lit, with your mark in it${side}`}`);
  }
  const [bg, fill] = [/<rect class="st-bg"[^>]*>/, /<rect class="st-fill"[^>]*>/].map((re) => re.exec(svg)?.[0]);
  const ticks = (k) => (svg.match(new RegExp(`class="ss-tick" data-s="${k}"`, 'g')) ?? []).length;
  if (bg && fill) lines.push(`bar under the time left: ${Math.round((Number(/width:([\d.]+)px/.exec(fill)[1]) / num(bg, 'width')) * 100)}% full`);
  if (ticks('done') + ticks('now') + ticks('left')) lines.push(`ticks beside the step's name: ${ticks('done')} filled, ${ticks('now')} lit, ${ticks('left')} hollow`);
  return lines.map((l) => `(${l})`).join('\n');
}

/**
 * Overview as text (cluster-draw.js, overview-steps.js), under the page's own top bar and over its Pause bar. Closed or a
 * swipe away: the target's two buttons, behind the \u00b1, and Riders on a group ride.
 * @param {{svg: string, at: number, total: number|null, lost: string[], effort: string, riders: string|null}} o total: the workout's length, ms
 */
function overviewScreen({ svg, at, total, lost, effort, riders }) {
  const gone = SENSORS.filter((s) => lost.includes(s.kind)); // a lost sensor's sign stands where the view's name was (gear.js)
  return [
    `[Top bar] \u2039 ${gone.length ? `${gone.map((s) => `${s.name} icon`).join(', ')} ${gone.length === 1 ? 'lost' : '!'} (amber)` : 'Overview'} \u203A`,
    `[Overview, one full-screen picture]${svg.includes('data-effort') ? '' : '   [button: \u00b1]'}`, // a step draws its own \u00b1; else the page's stands top right
    drawnText(svg),
    marksText(svg),
    `[Pause bar] ${clock(at * 1000)} ${total ? `of ${clock(total)}` : 'ride time'}   [button: Pause (${PAUSE_HINT})]`,
  ].join('\n') + foldsText([{ label: '\u00b1', text: effort }, ...(riders ? [{ label: 'Riders, another view: swipe to it', text: drawnText(riders) }] : [])]);
}

/** A plain synthetic ride: [seconds, share of FTP] blocks, with a little wobble. */
function blocks(list, ftp, t0 = T0) {
  let s = 1;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 2 ** 32);
  const out = [];
  let hr = 95;
  for (const [len, k] of list) {
    for (let i = 0; i < len; i++) {
      const watts = Math.round(ftp * k + (r() - 0.5) * 14);
      hr += (100 + (watts / ftp) * 70 + (out.length / 60) * 0.08 - hr) / 25;
      out.push({ t: t0 + out.length * 1000, watts, hr: Math.round(hr), rpm: Math.round(88 + (r() - 0.5) * 6) });
    }
  }
  return out;
}

/**
 * The 5 × 3 min VO2 workout ridden another way: each interval's target share
 * falls by `fade` per rep, and the ride stops after `reps` intervals with a
 * short spin home.
 * @param {number} ftp
 * @param {{fade?: number, reps?: number}} o
 */
function variedVo2(ftp, { fade = 0, reps = 5 }) {
  const list = [[600, 0.62]];
  for (let k = 0; k < reps; k++) {
    list.push([180, (1.19 - k * 0.01) * (1 - fade * k)]);
    if (k < reps - 1) list.push([180, 0.5]);
  }
  list.push([reps < 5 ? 300 : 600, 0.5]);
  const samples = blocks(list, ftp);
  const intervals = [];
  let i = 0;
  for (const [len, k] of list) {
    if (len === 180 && k > 0.5) intervals.push(Math.round(samples.slice(i, i + len).reduce((a, s) => a + s.watts, 0) / len));
    i += len;
  }
  return { samples, intervals };
}

/** The made-up rides a summary task can name. */
const RIDES = {
  easy: (p) => ({ samples: blocks([[3600, 0.55]], p.ftp), free: true }),
  steady: (p) => ({ samples: blocks([[600, 0.6], [2400, 0.78], [600, 0.55]], p.ftp), free: true }),
  pushing: (p) => ({ samples: freeRide(T0, p.ftp), free: true }),
  strap: () => ({ samples: strapOnlyRide(T0), free: true, speedEst: false }),
  workout: (p, o = {}) => {
    const { samples, intervals } = o.fade || (o.reps ?? 5) < 5 ? variedVo2(p.ftp, o) : vo2Workout(T0, p.ftp);
    const plan = '5 × 3 min VO2';
    // last time was the plain ride, so a faded or cut-short one compares against a clean run
    const past = [{ at: T0 - 10 * 86400000, plan, intervals: vo2Workout(T0, p.ftp).intervals.map((w, i) => w - [6, 6, 6, 7, 9][i]) }];
    return { samples, free: false, planName: plan, intervals, lastRun: lastRunOf({ plan, intervals }, past), checks: intervals.map((watts) => ({ watts, band: TARGETS.work.power.map((k) => Math.round(k * p.ftp)) })) };
  },
};

/** Build a summary for one made-up ride. @param {object} [opts] the ride's own options (RIDES) */
function summaryFor(ride, profile, opts = {}) {
  const p = PROFILES[profile];
  applyHrThreshold(p.lthr, p.maxHr);
  const r = RIDES[ride](p, opts);
  const sim = new RideStats();
  for (const s of r.samples) sim.add(s);
  const snap = sim.snapshot();
  const { samples, ...rest } = r;
  // the miles the app adds up live (hero.js): its speed estimate from power, second by second, when no wheel sensor
  const miles = r.speedEst === false ? null : samples.reduce((m, s) => m + (s.held ? 0 : virtualMph(s.watts ?? null) ?? 0) / 3600, 0);
  return rideSummary({ samples, miles, np: snap.np, movingMs: snap.movingMs, ftp: p.ftp, maxHr: p.maxHr, lthr: p.lthr, elapsedMs: snap.elapsedMs, driftPct: snap.driftPct, speedEst: true, baselineRides: [], timeZone: TZ, now: T0 + samples.length * 1000, ...rest });
}

/**
 * The after-ride summary: what shows, then what is folded under its More.
 * @param {{ride: keyof RIDES, profile?: string, fade?: number, reps?: number}} o
 */
export function summaryScreen({ ride, profile = 'owner', ...opts }) {
  const sum = summaryFor(ride, profile, opts);
  const { bottom, top, more } = summaryParts(sum);
  const { shown, folds } = splitFolds(bottom + top);
  return { screen: `[After-ride summary]\n${htmlToText(shown)}\n▸ More (tap to open)${foldsText([...folds, { label: 'More', text: htmlToText(more) }])}`, heard: [`"${closingLine(sum.effort, closingTomorrow(sum))}" (5 s ago)`] }; // said as the summary opens (app.js stopRide)
}

const PAST = ['steady', 'workout', 'pushing', 'easy'];

/**
 * The past-rides list on the start screen, newest first, two days apart, under
 * its fitness line (trend.js, F-45) as the page draws it (app.js renderHistory).
 * @param {{profile?: string, rides?: number, gapDays?: number, spacing?: number}} [o] rides: how many (the four kinds repeat);
 *   gapDays: days since the newest ride; spacing: days between rides (2). With none, the list's empty hint (ride.html) shows.
 */
export function historyScreen({ profile = 'owner', rides: n = 4, gapDays = 0, spacing = 2 } = {}) {
  const rides = Array.from({ length: n }, (_, i) => ({ id: T0 - (gapDays + i * spacing) * 86400000, sum: summaryFor(PAST[i % PAST.length], profile) }));
  const html = page();
  const empty = htmlToText(/<p id="history-empty"[^>]*>([\s\S]*?)<\/p>/.exec(html)?.[1] ?? '');
  const trend = trendText(fitnessTrend(rides, T0), TZ);
  const list = rides.length ? rides.map((r) => `[button: ${listLine(r, TZ)}] [Discard]`).join('\n') : empty;
  return { screen: `[Start screen, below Start]\n▸ Past rides (opened)\n${[gapText(rides, T0, TZ), trend].filter(Boolean).map((l) => `${l}\n`).join('')}${list}` };
}

const page = () => readFileSync(new URL('../../ride.html', import.meta.url), 'utf8');

/** One element's markup from ride.html, by its opening tag's start, up to its matching close. */
const block = (html, open, tag) => {
  const i = html.indexOf(open);
  return i < 0 ? '' : html.slice(i, html.indexOf(`</${tag}>`, i) + tag.length + 3);
};
/**
 * The start screen before a ride (ADR 0055), as start.css and start-pages.css show it: a first visit sees one question
 * with two answers; after "Set up my bike", and for a returning rider alike, one path: preflight, workout, Start, with
 * the menu button in the head. A tap opens the menu, the workout list, or what a target rests on.
 * @param {{hr?: string, power?: string, speed?: string, profile?: string, plan?: string, entry?: string}} o
 *   sensor states (preflight.js checkState); plan: the picked workout (Steady by default);
 *   entry: force one, else owner rides, a new rider with a sensor on is setting up, else choosing
 */
export function startScreen({ hr = 'off', power = 'off', speed = 'off', profile = 'owner', plan = 'steady', entry = null } = {}) {
  const p = PROFILES[profile];
  const states = { hr, power, speed };
  const own = { power: profile === 'owner', hr: profile === 'owner' };
  const at = entry ?? (profile === 'owner' ? 'ride' : Object.values(states).some((x) => x !== 'off') ? 'setup' : 'choose');
  const html = page();
  const brand = block(html, '<header class="brandbar', 'header');
  const menu = { label: 'After tapping Menu', text: htmlToText(menuHtml().replace(/<a [^>]*><b>(.*?)<\/b><small>(.*?)<\/small><\/a>/g, '<p>[button: $1: $2]</p>')) };
  if (at === 'choose') {
    return { screen: ['[Start screen]', `${htmlToText(brand)}   [button: Menu]`, htmlToText(block(html, '<section id="fork"', 'section'))].join('\n') + foldsText([menu]) };
  }
  const known = profile === 'owner';
  const ready = preflight.readiness(states, { known });
  const enough = preflight.enoughToRide(states, 'hr');
  // a row's hint shows only on the next thing to fix or a sensor that's paired but silent (styles.css .pf-hint,
  // preflight.js paint: no next fix once what's in hand is enough)
  const rows = Object.entries(states).filter(([k, s]) => k !== 'speed' || s !== 'off').map(([k, s]) => {
    const v = preflight.rowView(k, s, { value: s === 'live' ? (k === 'hr' ? '72 bpm' : k === 'power' ? '0 W' : '0 mph') : null });
    const shown = (!enough && k === ready.missing[0]) || v.tone === 'bad';
    return `[button: ${{ hr: 'Heart rate strap', power: 'Power pedals', speed: 'Speed sensor' }[k]} — ${v.value}${shown ? ` — ${v.hint}` : ''}]`;
  });
  const numbers = { ftp: p.ftp, maxHr: p.maxHr, own };
  const guess = preflight.guessNote(numbers, { hrOnly: enough });
  const key = htmlToText(steps.wordsKey().replace('<p id="pf-base" class="wk-base"></p>', `<p>${preflight.numbersLine(numbers)}</p>`));
  const pl = PLANS[plan];
  const cards = Object.entries(PLANS).map(([k, x]) => `[card${k === plan ? ', picked ✓' : ''}: ${x.name} · ${steps.cardLen(x.steps)} · ${steps.cardMeasure(x)} · ${x.blurb}]`);
  const target = steps.targetLine({ plan: pl, mode: 'hr', ftp: p.ftp, maxHr: p.maxHr, own, band: { low: DEFAULT_BAND.hr[0], high: DEFAULT_BAND.hr[1] } });
  const parts = [
    `Preflight   ${ready.idle ? `[button: ${ready.summary}]` : ready.summary}`,
    preflight.coachNote(states, { mode: 'hr', low: DEFAULT_BAND.hr[0], high: DEFAULT_BAND.hr[1], planned: plan !== 'steady' }),
    '[button: Coach\u2019s voice — Optional, add a key]', ...rows, guess && `${guess} [button: ${/ are /.test(guess) ? 'Set them' : 'Set it'}]`,
    'Workout   [button: Change]', `${pl.name} · ${steps.cardLen(pl.steps)} · ${steps.cardMeasure(pl)}`,
    `[button: ${target.main} — ${target.from}]`, `[button: ${ready.start}]`,
  ].filter(Boolean);
  return { screen: ['[Start screen]', 'Domestique   [button: Menu]', ...parts].join('\n') + foldsText([{ label: 'After tapping Change', text: [...cards, key].join('\n') }, menu]) };
}

/** Settings, opened, with the profile's numbers filled in. */
export function settingsScreen({ profile = 'owner' } = {}) {
  const p = PROFILES[profile];
  const html = page();
  const i = html.indexOf('<summary>Settings</summary>');
  let part = html.slice(i, html.indexOf('\n    </details>', i)); // to its own close: its five groups are folds inside it
  const fill = { 'max-hr': p.maxHr, ftp: p.ftp, lthr: p.lthr, 'band-low': 140, 'band-high': 155 };
  for (const [id, val] of Object.entries(fill)) if (val != null) part = part.replace(new RegExp(`(<input id="${id}")`), `$1 value="${val}"`);
  return { screen: `[Settings, opened]\n${htmlToText(part)}` };
}

/** Every screen builder, by the name a task uses. */
export const SCREENS = { live: liveScreen, summary: summaryScreen, history: historyScreen, start: startScreen, settings: settingsScreen };
