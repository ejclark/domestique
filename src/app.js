/**
 * Page wiring: connect sensors (or the demo ride), show live numbers,
 * run the rule-based coach once a second, keep the ride metrics, chart
 * and log, and speak cues. Pure logic lives in the other modules; this
 * file only connects them to the page.
 */

import { sensorUi } from './sensor-ui.js';
import { RevRate, RollingAvg, wheelRpmToKph, virtualMph, calibrateSpeedFactor, DEFAULT_SPEED_FACTOR } from './rates.js';
import { statusCue, minuteCue, balanceText } from './cue.js';
import { createSpeaker, chime, unlockAudio } from './voice.js';
import { platformHealth } from './platform-note.js';
import { Director } from './director.js';
import { buzz, nudgeBuzz, setupHaptics } from './haptics.js';
import { RideLog } from './ride-log.js';
import { loadCoach, saveCoach, showCoachSettings, wireCoachControls, renderEffort } from './coach-ui.js';
import { RideStats, clock } from './metrics.js';
import { freeStartLine, closingLine, TEST_CLOSING } from './bookends.js';
import { LiveChart } from './chart.js';
import { DemoRide, LogReplay } from './demo.js';
import { renderRide, renderFatigue, colorTiles, renderCoachBar, showBalance } from './panels.js';
import { startStopButton, stopLabel, stopNote } from './start-stop.js';
import { roll } from './fx.js';
import { StrapCheck } from './strap-check.js';
import { SILENT_MS } from './sensors.js';
import { watchItems, showSpotlight, lossLine, fallbackTarget, recentAvg } from './spotlight.js';
import { setupViews } from './views.js';
import { holdWakeLock, releaseWakeLock } from './wake.js';
import { BreathRate, demoRr } from './breath.js';
import { setupHero, renderHero, resetHero, heroOn, noteStroke, demoStroke, rideMiles } from './hero.js';
import { Workout } from './workout.js';
import { setupFitImport } from './fit-ui.js';
import { setupIcu } from './icu-ui.js';
import { setupPreflight } from './preflight.js';
import { renderInstructions } from './instructions.js';
import { renderDialTarget } from './dial-target.js';
import { TraceView } from './trace.js';
import { rideState, Surfaces, labFlags, shownZone } from './ride-state.js';
import { feedGroups, renderFeed } from './data-feed.js';
import { glanceModel, renderGlance, wordsOn, WORDS_KEY } from './glance.js';
import { zoneMs, reserveNow } from './zone-panel.js';
import { renderPower } from './power-view.js';
import { renderClusters, setupClusterTaps } from './cluster-views.js';
import { setupTalk } from './talk-ui.js';
import { keepVoiceError } from './voice-errors.js';
import { setupUpdateNote } from './update-note.js';
import { talkFacts } from './talk.js';
import { applyHrThreshold } from './zones.js';
import { zoneOf } from './zone-style.js';
import { bandOf, TARGETS } from './plan.js';
import { factFor } from './facts.js';
import { RecordWatch, recordLine, SIM_BESTS } from './records.js';
import { setupLaps } from './laps-ui.js';
import { setupFitExport, showExport } from './fit-export.js';
import { setupShare, showShare } from './share-ui.js';
import { dailyAverage } from './relative-load.js';
import { lastTime, lastRunOf } from './last-time.js';
import { steadyHr } from './hr-at-power.js';
import { setupWeight } from './weight-ui.js';
import { setupWhy } from './why-ui.js';
import { setupCurve, renderCurve } from './curve-ui.js';
import { tidySummaryTiles } from './summary-grid.js';
import { loadWeight } from './weight.js';
import { freeRide, strapOnlyRide, vo2Workout } from './sample-rides.js';
import { History, idbBackend, shouldKeep, listLine } from './history.js';
import { kindOf, guessKind, counted, countRide, uncountRide } from './ride-kind.js';
import { fileLeftovers } from './ride-keep.js';
import { setupFinish, kindHtml, KEEP_RIDING_MS } from './finish.js';
import { fitnessTrend, trendText, gapText } from './trend.js';
import { closingTomorrow, rideSummary, summaryParts, rideHeading, loadBests, loadSteady, gridSnap } from './summary.js';
import { dayLabel, clockLabel } from './format.js';

const $ = (id) => document.getElementById(id);
const KPH_TO_MPH = 0.621371;

/** Every spoken line and chime goes through the director (event-driven, never chatty). */
// a failed voice or screen-awake shows a note with what to do (platform-note.js); lines queue by priority (voice.js)
const health = platformHealth({ isRiding: () => riding, onTap: (a) => (a === 'voice' ? speaker.retry('Voice check.') : holdWakeLock(() => riding, note, wakeOpts)) });
const wakeOpts = { onHealth: (h) => health.set('wake', h) };
const speaker = createSpeaker({
  report: (type, detail) => {
    note(type, detail);
    talk?.voice?.(type, detail);
  },
  onHealth: (h) => health.set('voice', h),
  onError: (e) => {
    keepVoiceError(localStorage, e, { hidden: document.hidden, mic: Boolean(talk?.listening?.()), now: Date.now() });
    talk?.voice?.('error', e);
    if (e.last && riding) { chime('warn'); buzz('alert'); } // the words won't come: say so another way
  },
});
const voice = new Director({ speak: (text) => speaker.say(text, voice.playing), chime, hush: () => speaker.hush() });
const live = { hr: null, watts: null, rpm: null, mph: null, speedSource: null, leftPct: null };
const strap = new StrapCheck(); // a strap reading too low to believe counts as lost
let strapBpm = null; // what the strap last sent, believed or not
let lostW = null; // power of the minute before the coached sensor went quiet
let lostHr = null; // and heart rate, for a power ride's fallback
let lostFallback = null; // what to ride to while it's gone
const power3s = new RollingAvg(3000);
const left10s = new RollingAvg(10000); // left pedal share, smoothed
let rrSinceSample = []; // RR intervals (ms) from the chest strap, for HRV
let powerFieldsSeen = null;
let balanceSideKnown = true;
const pedalCadence = new RevRate();
const wheel = new RevRate({ revBits: 32 });
const log = new RideLog();
let version = 'dev';
let cueTimer = null;
let sampleTimer = null;
let riding = false;
let wheelLinked = false;
let coach = null;
let stats = new RideStats();
let chart = null;
let trace = null; // Focus view's trace-and-plan panel
let demoSource = null; // DemoRide or LogReplay while simulating
let demoTimer = null;
let demoRpm = null;
let gauge; // effort dial
let workout; // structured workout on top of the coach
const breath = new BreathRate(); // breathing estimate from RR intervals

/** Wheel circumference in mm from the settings box. */
const circumference = () => Number($('wheel-mm').value) || 2155;

/** Speed factor from the Peloton calibration boxes, or the default. */
const speedFactor = () =>
  calibrateSpeedFactor(Number($('cal-mph').value), Number($('cal-watts').value)) ?? DEFAULT_SPEED_FACTOR;

/** Add a line to the on-screen event list and the ride log. */
function note(type, detail = {}) {
  log.event(Date.now(), type, detail);
  const li = document.createElement('li');
  const time = clockLabel(Date.now(), undefined, { seconds: true });
  li.textContent = `${time} ${type}${detail.text ? `: ${detail.text}` : ''}${detail.name ? ` (${detail.name})` : ''}`;
  $('events').prepend(li);
  while ($('events').children.length > 40) $('events').lastChild.remove();
}

let preflight = null; // the start screen's sensor checklist
const sensors = sensorUi({
  note: (...a) => note(...a),
  onWheel: (on) => (wheelLinked = on),
  onStatus: (kind, status, detail) => preflight?.status(kind, status, detail),
  isLive: (kind) => preflight?.live(kind) ?? false,
});

/** Repaint the number tiles. */
function render() {
  const now = Date.now();
  live.watts = power3s.value(now);
  live.rpm = demoSource ? demoRpm || null : pedalCadence.current(now) || null;
  const wheelRpm = wheel.current(now);
  if (wheelRpm) {
    live.mph = wheelRpmToKph(wheelRpm, circumference()) * KPH_TO_MPH;
    live.speedSource = 'wheel';
  } else if (wheelLinked) {
    live.mph = 0; // wheel sensor connected but not turning: stopped
    live.speedSource = 'wheel';
  } else {
    live.mph = virtualMph(live.watts, speedFactor());
    live.speedSource = live.mph === null ? null : 'power';
  }
  $('mph-unit').textContent = live.speedSource === 'power' ? 'mph est.' : 'mph';
  // the live numbers themselves are drawn by the trace (trace.js); the retired dial's copies are gone
  live.leftPct = left10s.value(now);
  roll($('mph'), live.mph, 1);
  requestAnimationFrame(render);
}

/** Share of active time in the band, or null before any. */
const inBandPct = () =>
  coach.totals.activeMs ? (coach.totals.inBandMs / coach.totals.activeMs) * 100 : null;

/** Lab experiments the ride state reads each second. */
const LAB_IDS = ['drift', 'ghost', 'lanes', 'facts', 'records'];

/**
 * Surfaces drawn from the one ride state (ride-state.js), in order. A new
 * feature that shows something adds itself here and reads only the state.
 */
const surfaces = new Surfaces()
  .add('step card', (s) => renderInstructions(coach, s.plan, lostFallback))
  // the glance views (Bars, Dial, Loop) draw one model: the number against its band, time left, what's next
  .add('glance views', (s) => renderGlance(glanceModel({ plan: s.plan, live: s.live, mode: s.mode, anchors: coach.anchors, lost: s.lost })))
  .add('lab target', (s) => renderDialTarget(coach, s.plan, s.live))
  // Focus is the compact view (zone bars); Workout leads with the 90-second lanes (Eric, Dec 19)
  .add('trace', (s) => trace.update({ live: s.live, coach, plan: s.plan, now: s.now, drift: s.drift, ghost: s.ghost, bars: document.body.dataset.view !== 'all' && !s.lab.lanes, lost: s.lost, fallback: lostFallback }))
  .add('ride panel', (s) => renderRide(s.snap, s.inBand, 'ride', coach.totals))
  .add('fatigue panel', (s) => renderFatigue(s.snap))
  .add('tile colours', (s) => colorTiles(s.mode, s.zone, s.phase))
  .add('coach bar', (s) => renderCoachBar(coach, s.zone, s.phase, true))
  .add('effort', (s) => showEffort(s.zone, s.lost.includes(coach.mode)))
  .add('zones and totals', (s) => renderHero({ live: s.live, snap: s.snap, coach, breaths: s.breaths, now: s.now }))
  .add('spotlight', (s) => showSpotlight(watchItems({ live: s.live, snap: s.cueSnap, mode: s.mode, zone: s.zone, phase: s.phase, lost: s.lost, planned: Boolean(s.plan && !s.plan.done), anchors: coach.anchors, step: s.plan && !s.plan.done ? s.plan.current() : null, fallback: lostFallback, held: coach.hot, effort: coach.effortNow, hrReads: strap.reads }), Boolean(s.cue), $('coach-state').textContent, voice, { live: s.live, snap: s.cueSnap }))
  .add('power view', (s) => renderPower({ live: s.live, coach, reserve: reserveNow(), zonesMs: zoneMs().power, now: s.now }))
  .add('cluster views', (s) => renderClusters({ live: s.live, snap: s.snap, plan: s.plan, mode: s.mode, anchors: coach.anchors, band: coach.hot?.kind === 'ease' ? null : [coach.low, coach.high], ease: coach.hot?.kind === 'ease' ? coach.hot.to?.effort : null }))
  .add('clock', (s) => { $('clock').textContent = clock(s.snap.elapsedMs); })
  .add('10-minute chart', () => chart.draw())
  .add('data feed', (s) => renderFeed(feedGroups({ live: s.live, snap: s.snap, ftp: coach.anchors.power, maxHr: coach.anchors.hr, mode: s.mode, totals: coach.totals, zones: zoneMs(), lost: s.lost })));

/**
 * One second of the ride: sources are logged, the engines (coach, workout)
 * step, then one ride state is built and every surface draws from it.
 */
function tick() {
  const now = Date.now();
  if (!coach.paused && !demoSource && sensors.watch.lastAt.hr) {
    const hr = now - sensors.watch.lastAt.hr < SILENT_MS ? strapBpm : null;
    sensors.watch.doubt('hr', strap.push({ now, watts: live.watts, hr, ftp: coach.anchors.power, maxHr: coach.anchors.hr }));
  }
  if (sensors.watch.lost('hr', now)) live.hr = null; // a quiet strap reads as missing, not its last number
  const planned = Boolean(workout.plan && !workout.plan.done);
  // what to ride to while the coached sensor is gone: power if it reads, else feel (spotlight.js fallbackTarget)
  const fallbackOf = (kind) => fallbackTarget({ mode: coach.mode, kind, step: planned ? workout.plan.current() : null, ftp: coach.anchors.power, powerOk: !sensors.watch.lost('power', now) && Number.isFinite(live.watts), recentW: lostW, anchors: coach.anchors, hrOk: !sensors.watch.lost('hr', now) && live.hr > 0, recentHr: lostHr });
  for (const { kind, change } of sensors.watch.check(now)) {
    if (kind === coach.mode && change === 'lost') [lostW, lostHr] = ['watts', 'hr'].map((f) => recentAvg(log.data.samples, sensors.watch.lastAt[kind], 60000, f));
    const l = lossLine(kind, change, { mode: coach.mode, planned, fallback: fallbackOf(kind), reads: kind === 'hr' ? strap.reads : null });
    note(`${kind}-signal-${change}`, kind === 'hr' && strap.doubted ? { reads: strap.reads } : {});
    if (l.say && !coach.paused) voice.say(l.say, l.kind);
  }
  lostFallback = sensors.watch.lostKinds().includes(coach.mode) ? fallbackOf(coach.mode) : null;
  log.sample(now, { ...live, ...(strap.doubted ? { hrDoubted: strap.reads } : {}), rr: strap.doubted ? [] : rrSinceSample, ...(coach.paused ? { held: true } : {}) });
  rrSinceSample = [];
  if (log.data.samples.length % 5 === 0) log.save();
  stats.add({ t: now, ...live, held: coach.paused });
  chart.push(live);
  coach.drift = lastState?.drift ?? null; // the drift the screen shows, so a nudge names the same cause (F-38)
  const { phase, cue, dir } = coach.update(now, live);
  if (phase !== 'stopped') laps.add(live); // moving seconds only; a lap may close by itself
  workout.tick({ now, live, phase });
  const v = coach.mode === 'hr' ? live.hr : live.watts;
  coach.settling = coach.isSettling(now, phase === 'stopped' ? null : coach.zoneOf(v), v); // against a step change's new band
  const lab = labFlags(document.body.dataset, LAB_IDS);
  const state = rideState({
    now, live, phase, cue, mode: coach.mode, plan: workout.plan,
    zone: shownZone(phase, coach.settling, coach.zoneOf(v)),
    snap: stats.snapshot(), lab, ghost: lab.ghost ? workout.ghost() : null,
    breaths: breath.rate(now), inBand: inBandPct(), lost: sensors.watch.lostKinds(),
  });
  if (cue) {
    note('coach-cue', { text: cue });
    if (voice.say(cue, 'nudge')) buzz(nudgeBuzz(dir));
  }
  factsEngine(state);
  recordsEngine(state);
  lastState = state;
  drawSurfaces(state);
}

/** Lab engine: one sourced zone fact on an easy stretch (facts.js). It reads only the ride state. */
const facts = { said: new Set(), zone: null, since: 0 };
function factsEngine(s) {
  if (!s.lab.facts) return;
  const ftp = coach.anchors.power;
  const plan = s.plan && !s.plan.done ? s.plan : null;
  const step = plan?.current() ?? null;
  const z = zoneOf('power', s.live.watts, ftp)?.i ?? null;
  if (z !== facts.zone) {
    facts.zone = z;
    facts.since = s.now;
  }
  const next = plan ? plan.steps.slice(plan.idx + 1).find((st) => st.kind === 'work') : null;
  const nb = next ? bandOf(next, 'power', ftp) : null;
  const f = factFor({
    on: true, kind: plan ? step?.kind ?? null : null, inStepMs: step ? step.ms - plan.left() : 0,
    nextWorkZone: nb ? zoneOf('power', (nb[0] + nb[1]) / 2, ftp)?.i ?? null : null,
    freeZone: z, freeZoneMs: s.now - facts.since, said: facts.said,
  });
  if (f && voice.say(f.text, 'info')) {
    facts.said.add(f.zone);
    note('zone-fact', { zone: f.zone + 1 });
  }
}

/** The summary: the short top in view, the rest (and the tiles) in the collapsed "More about this ride". */
function showStory(ride, kind = 'ride') {
  // a test beat nothing (ride-kind.js), so it is told without records, as a practice ride is
  const { bottom, top, more } = summaryParts(kind === 'test' ? { ...ride, bests: (ride.bests ?? []).map((b) => ({ ...b, best: false })) } : ride);
  $('summary').dataset.kind = kind;
  $('sum-kind').innerHTML = ''; // a reopened ride puts its switch here
  $('sum-story').innerHTML = bottom + top; // the bottom line first (F-62)
  $('sum-more-body').innerHTML = more;
  $('sum-more').open = false;
}

/** Past rides on this phone (history.js); null where the browser has no IndexedDB. */
const pastRides = globalThis.indexedDB ? new History(idbBackend()) : null;

/** Past rides' dates and loads, for today's load against the rider's own average (relative-load.js). Tests are left out. */
let recentRides = [];
/** The rides that count, as listed: what a record falls back to when a ride turns out to be a test. */
let countedRides = [];
const todayIso = () => new Date().toISOString().slice(0, 10);

/** One list row: a button that reopens the ride's summary. */
function historyRow(r) {
  const li = document.createElement('li');
  const b = document.createElement('button');
  b.className = 'history-ride';
  b.textContent = listLine(r);
  b.addEventListener('click', () => openPast(r.id));
  li.append(b);
  return li;
}

/** List the past rides, newest first; the tests in a fold of their own under them. */
async function renderHistory() {
  if (!pastRides) return renderCurve([], loadBests(localStorage));
  try {
    const all = await pastRides.list();
    const rows = counted(all);
    const tests = all.filter((r) => !rows.includes(r));
    countedRides = rows;
    recentRides = rows.map((r) => ({ at: r.id, load: r.sum?.tss ?? r.sum?.hrLoad?.value ?? null, plan: r.sum?.plan ?? null, intervals: r.sum?.intervals ?? [], hrAt: r.sum?.hrAt ?? {}, purpose: r.sum?.purpose ?? null, bests: r.sum?.bests ?? [] }));
    renderCurve(rows.map((r) => ({ at: r.id, bests: r.sum?.bests ?? [] })), loadBests(localStorage));
    $('history').replaceChildren(...rows.map(historyRow));
    $('history-tests-list').replaceChildren(...tests.map(historyRow));
    $('history-tests').hidden = tests.length === 0;
    $('history-tests-n').textContent = `Tests (${tests.length})`;
    $('history-empty').hidden = rows.length > 0;
    // F-45: am I getting fitter, in one plain line above the list (trend.js)
    const trend = trendText(fitnessTrend(rows, Date.now()));
    const gap = gapText(rows, Date.now());
    $('history-gap').textContent = gap;
    $('history-gap').hidden = !gap;
    $('history-trend').textContent = trend;
    $('history-trend').hidden = !trend;
  } catch (err) {
    note('history-error', { error: String(err) });
  }
}

/**
 * The rider says what a ride was: its records come or go with it (ride-kind.js), and the lists follow.
 * @param {number} id @param {object} sum @param {'test'|'ride'} kind
 */
async function setKind(id, sum, kind) {
  if (kind === 'ride') countRide(localStorage, sum, todayIso());
  else uncountRide(localStorage, sum, countedRides.filter((r) => r.id !== id));
  try {
    await pastRides?.setKind(id, kind);
  } catch (err) {
    note('history-error', { error: String(err) });
  }
  await renderHistory();
}

/** Reopen a past ride's summary where the last ride's shows. @param {number} id */
async function openPast(id) {
  const r = await pastRides.get(id);
  if (!r) return;
  $('sum-title').textContent = `${rideHeading(r.sum, 'Ride')} · ${dayLabel(id, undefined, { weekday: true })}`;
  const kind = kindOf(r);
  showStory(r.sum, kind);
  $('sum-kind').innerHTML = kindHtml(kind);
  $('sum-kind').onclick = async (e) => {
    const to = e.target.closest('[data-finish-kind]')?.dataset.finishKind;
    if (!to || to === kind) return;
    await setKind(id, r.sum, to);
    openPast(id);
  };
  if (r.snap) {
    renderRide(gridSnap(r.snap, r.sum), r.inBand ?? null, 'sum', r.totals ?? null);
    renderFatigue(gridSnap(r.snap, r.sum), 'sum');
    tidySummaryTiles();
  }
  $('sum-note').textContent = '';
  showExport({ samples: r.samples ?? [], events: r.events ?? [], movingMs: r.snap?.movingMs ?? null });
  showShare({ sum: r.sum, samples: r.samples ?? [], ftp: coach.anchors.power, maxHr: coach.anchors.hr, date: new Date(id) });
  $('summary').hidden = false;
  $('summary').scrollIntoView({ behavior: 'smooth', block: 'start' });
}

/** This ride's laps (laps-ui.js): they close by themselves, by voice, or from the Adjust sheet. */
let laps;

/**
 * A made-up whole ride's summary (sample-rides.js), so the long-ride lines can be
 * checked without riding. Nothing is saved: no history, no records.
 * @param {'free'|'strap'} kind
 */
/** A made-up rider's recent average for the free-ride sample, so it shows the comparison line too. */
const SAMPLE_RECENT = { perDay: 55, days: 42 };
/** A made-up rider's last three rides at the sample's steady power, 5 beats higher: shows the heart-rate-at-power line. */
function samplePastHrAt(samples, ftp) {
  const today = steadyHr(samples, ftp);
  return [1, 2, 3].map((d) => ({ at: Date.now() - d * 4 * 86400000, hrAt: Object.fromEntries(Object.entries(today).map(([k, v]) => [k, v + 5])) }));
}
/** The strap sample's band, a made-up rider's steady 160 to 172 bpm, with the seconds counted in, under and over it as the coach counts them. */
function sampleAim(samples) {
  const [low, high] = [160, 172];
  const t = { inBandMs: 0, belowMs: 0, aboveMs: 0, activeMs: 0 };
  for (const s of samples) {
    if (!Number.isFinite(s.hr)) continue;
    t.activeMs += 1000;
    t[s.hr < low ? 'belowMs' : s.hr > high ? 'aboveMs' : 'inBandMs'] += 1000;
  }
  return { mode: 'hr', low, high, ...t };
}
/** The last time a made-up rider did the workout sample: a few watts under today, so the comparison line shows. */
const SAMPLE_LAST_DIFFS = [6, 6, 6, 7, 9];
function showSample(kind) {
  if (kind === 'workout') return showWorkoutSample();
  const samples = kind === 'strap' ? strapOnlyRide(Date.now() - 3600000) : freeRide(Date.now() - 5400000, coach.anchors.power);
  const sim = new RideStats();
  for (const s of samples) sim.add(s);
  const snap = sim.snapshot();
  const sum = rideSummary({ samples, np: snap.np, movingMs: snap.movingMs, ftp: coach.anchors.power, maxHr: coach.anchors.hr, practice: true, elapsedMs: snap.elapsedMs, speedEst: kind !== 'strap', driftPct: snap.driftPct, lthr: coach.anchors.lthr ?? null, kg: loadWeight(localStorage)?.kg ?? null, free: true, recent: kind === 'strap' ? null : SAMPLE_RECENT, pastHrAt: kind === 'strap' ? [] : samplePastHrAt(samples, coach.anchors.power), aim: kind === 'strap' ? sampleAim(samples) : null, baselineRides: [], ftpAt: coach.anchorsAt?.power ?? null, lthrAt: coach.anchorsAt?.lthr ?? null, maxHrAt: coach.anchorsAt?.hr ?? null });
  $('sum-title').textContent = kind === 'strap' ? 'Sample: an hour, heart rate strap only' : 'Sample: 90-minute free ride';
  showStory(sum);
  renderRide(gridSnap(snap, sum), null, 'sum', null);
  renderFatigue(gridSnap(snap, sum), 'sum');
  tidySummaryTiles();
  $('sum-note').textContent = 'A made-up ride, to show what the summary can say. Nothing is saved.';
  showExport(null);
  showShare({ sum, samples, ftp: coach.anchors.power, maxHr: coach.anchors.hr, date: new Date(), sample: true });
  $('summary').hidden = false;
  $('summary').scrollIntoView({ behavior: 'smooth', block: 'start' });
  note('sample-summary', { kind });
}

/** The workout sample: 5 × 3 min VO2, raced against a made-up last time ten days ago. */
function showWorkoutSample() {
  const { samples, intervals, inTargetPct } = vo2Workout(Date.now() - 3600000, coach.anchors.power);
  const sim = new RideStats();
  for (const s of samples) sim.add(s);
  const snap = sim.snapshot();
  const plan = '5 × 3 min VO2';
  const past = [{ at: Date.now() - 10 * 86400000, plan, intervals: intervals.map((w, i) => w - SAMPLE_LAST_DIFFS[i]) }];
  const sum = rideSummary({ samples, np: snap.np, movingMs: snap.movingMs, ftp: coach.anchors.power, maxHr: coach.anchors.hr, practice: true, elapsedMs: snap.elapsedMs, driftPct: snap.driftPct, lthr: coach.anchors.lthr ?? null, kg: loadWeight(localStorage)?.kg ?? null, free: false, planName: plan, intervals, lastRun: lastTime({ plan, intervals }, past), checks: intervals.map((watts) => ({ watts, band: TARGETS.work.power.map((k) => Math.round(k * coach.anchors.power)) })) });
  $('sum-title').textContent = 'Sample: a workout, second time';
  showStory(sum);
  renderRide(gridSnap(snap, sum), inTargetPct, 'sum', null);
  renderFatigue(gridSnap(snap, sum), 'sum');
  tidySummaryTiles();
  $('sum-note').textContent = 'A made-up ride, to show what the summary can say. Nothing is saved.';
  showExport(null);
  showShare({ sum, samples, ftp: coach.anchors.power, maxHr: coach.anchors.hr, date: new Date(), sample: true });
  $('summary').hidden = false;
  $('summary').scrollIntoView({ behavior: 'smooth', block: 'start' });
  note('sample-summary', { kind: 'workout' });
}

/** Pause and Resume: the rider's own hold (coach.js); the workout, moving time and averages wait. */
function togglePause() {
  if (!riding) return;
  const now = Date.now();
  const line = coach.paused ? coach.resume(now) : coach.pause(now);
  if (!line) return;
  note(coach.paused ? 'pause' : 'resume', { text: line });
  voice.say(line, 'step');
  buzz('tick');
  showPause();
}
function showPause() {
  const btn = $('pause');
  btn.textContent = coach.paused ? 'Resume' : 'Pause';
  btn.setAttribute('aria-pressed', String(coach.paused));
  document.body.dataset.paused = String(coach.paused); // the step card says so and the live numbers dim
}

/** Lab engine: a new best said as it happens (records.js), against saved bests (Simulate: pretend ones). */
let records = new RecordWatch();
function recordsEngine(s) {
  records.push(s.live.watts);
  if (!s.lab.records) return;
  const r = records.check(s.now);
  if (r && voice.say(recordLine(r), 'nudge')) {
    records.commit(r, s.now);
    note('record', { text: recordLine(r) });
  }
}

/** The state last drawn, so a view switch redraws at once instead of a second later. */
let lastState = null;
const drawSurfaces = (state) => surfaces.draw(state, (name, err) => {
  note('surface-error', { surface: name, error: String(err) });
  console.error(name, err);
});
globalThis.addEventListener?.('ride-view', () => riding && lastState && drawSurfaces(lastState));

/** Talk (talk-ui.js): the ride's numbers for an answer, power over the last 5 s so one pedal stroke doesn't lead. */
let talk = null;
const rideFacts = () => (riding && lastState ? talkFacts({ live, watts5: live.watts > 0 ? recentAvg(log.data.samples, Date.now(), 5000, 'watts') : null, ftp: coach.anchors.power, maxHr: coach.anchors.hr, reserve: reserveNow(), snap: lastState.snap, coach, plan: workout.plan, lost: lastState.lost, paused: coach.paused }) : null);

/** Periodic status cue on a steady ride, only into a quiet spell. A workout's own step lines carry it. */
function statusTick() {
  if (workout.plan && !workout.plan.done) return;
  if (talk?.listening?.() && live.hr === null && live.watts === null) return; // riding by talk alone: no "No sensor data yet" every minute
  const line = minuteCue(live, coach, lostFallback);
  if (voice.say(line, 'info')) coach.told(line);
}

/** The page while a ride runs: the Stop button and its words, the once-a-second tick, the cues, the screen kept on. */
function rideOn(demo) {
  riding = true;
  document.body.dataset.riding = 'true';
  $('start').textContent = stopLabel(demo); // how long to hold, then what stopping keeps (F-6, ho-13)
  const keep = document.createElement('small');
  keep.textContent = stopNote(demo);
  $('start').append(keep);
  $('start').dataset.riding = true;
  $('resume').hidden = true;
  $('summary').hidden = true;
  finish.close();
  $('demo').disabled = true;
  $('replay').disabled = true;
}
function ticking(demo) {
  restartCues();
  sampleTimer = setInterval(tick, 1000);
  talk?.start({ demo });
  renderInstructions(coach, workout.plan); // the panel is filled before the first tick
  renderDialTarget(coach, workout.plan, live);
  log.save();
  holdWakeLock(() => riding, note, wakeOpts);
}

/** The ride Stop just ended: what the finish screen acts on, and what Keep riding carries on. Null before one, and once a new ride starts. */
let ended = null;
/** The finish screen (finish.js). */
let finish;

/** Stop was an accident, or the rider isn't done: the same ride goes on, workout and laps included. */
function keepRiding() {
  if (!ended || riding || Date.now() - ended.at > KEEP_RIDING_MS) return;
  const { id, sum, kind } = ended;
  if (kind === 'ride') uncountRide(localStorage, sum, countedRides.filter((r) => r.id !== id)); // counted again, whole, at the next Stop
  const now = Date.now();
  rideOn(false);
  log.resume(log.data, now);
  workout.carryOn(now);
  if (!coach.paused) {
    coach.pause(now); // ease back in, as after a pause
    voice.say(coach.resume(now), 'step');
  }
  showPause();
  ticking(false);
}

/**
 * Start the ride (or carry on one a reload cut off): coach, metrics,
 * cue timer, 1 Hz samples saved every 5 s, wake lock.
 * @param {object|null} [resumeData] saved log to continue
 * @param {{demo?: boolean, plan?: string, played?: number}} [opts] demo rides aren't saved over the real log; plan picks the workout to demo; played: intervals a demo plays before it stops
 */
function startRide(resumeData = null, { demo = false, plan, played } = {}) {
  unlockAudio();
  facts.said.clear(); // each zone's fact once a ride
  records = new RecordWatch(demo ? SIM_BESTS : loadBests(localStorage));
  laps.start();
  ended = null;
  rideOn(demo);
  log.storage = demo ? null : localStorage;
  coach.reset();
  strap.start();
  sensors.watch.doubt('hr', false);
  showPause();
  stats = new RideStats();
  resetHero();
  heroOn(coach.mode === 'hr' ? 'hr' : 'power'); // the coached metric's dial carries the workout
  chart.clear();
  trace.clear();
  if (resumeData) {
    // it was filed when the app opened (ride-keep.js); its records are counted again, whole, at Stop
    const id = Date.parse(resumeData.startedAt);
    const was = countedRides.find((r) => r.id === id);
    if (was) uncountRide(localStorage, was.sum, countedRides.filter((r) => r !== was));
    log.resume(resumeData, Date.now());
    for (const s of resumeData.samples) {
      stats.add(s);
      chart.push(s);
    }
    voice.say('Ride resumed. ' + statusCue(live), 'step');
  } else {
    log.start(Date.now(), version);
    if (demo) note('demo-start');
    else if (preflight.missing().length) note('start-without', { text: preflight.missing().join(', ') });
    if (!workout.start(coach, Date.now(), demo, plan, played)) voice.say(freeStartLine(coach.mode, coach.bandText()), 'step');
  }
  ticking(demo);
}

/** (Re)start the periodic status cue at the chosen interval; 0 turns it off. */
function restartCues() {
  clearInterval(cueTimer);
  const sec = Number($('cue-sec').value);
  if (riding && sec > 0) cueTimer = setInterval(statusTick, sec * 1000);
}

/** Stop the ride, keep it, and open the finish screen (finish.js); a demo keeps nothing and shows its summary. */
function stopRide() {
  riding = false;
  document.body.dataset.riding = 'false';
  $('start').textContent = 'Start ride'; // the preflight repaints it within half a second
  $('start').dataset.riding = false;
  clearInterval(cueTimer);
  clearInterval(sampleTimer);
  talk?.stop();
  stopDemo();
  $('demo').disabled = false;
  $('replay').disabled = false;
  note('ride-stop');
  log.save();
  const demoRide = !log.storage; // a demo ride sets no records
  log.storage = localStorage; // a demo ride ran without saving
  releaseWakeLock();
  health.set('wake', null); // the screen may sleep now
  const snap = stats.snapshot();
  // the story of the ride first: how hard, what it costs in recovery, zones, best efforts
  const id = Date.parse(log.data.startedAt ?? '') || Date.now();
  const past = recentRides.filter((r) => r.at !== id); // a ride carried on is not its own last time
  const chosen = ended?.id === id ? ended.chosen : null; // the rider's own Ride or Test, said before carrying on
  const done = { plan: workout.planName(), intervals: workout.intervalAverages() }; // this ride's intervals, to race next time
  const sum = rideSummary({ samples: log.data.samples, np: snap.np, movingMs: snap.movingMs, ftp: coach.anchors.power, maxHr: coach.anchors.hr, saved: loadBests(localStorage), practice: demoRide, elapsedMs: snap.elapsedMs, miles: rideMiles(), speedEst: live.speedSource === 'power', driftPct: snap.driftPct, steadyBefore: loadSteady(localStorage), laps: laps.all(), lthr: coach.anchors.lthr ?? null, kg: loadWeight(localStorage)?.kg ?? null, free: !workout.plan, pacedBy: coach.mode, planName: workout.planName(), recent: demoRide ? null : dailyAverage(past, Date.now()), intervals: done.intervals, lastRun: demoRide ? null : lastRunOf(done, past), pastHrAt: demoRide ? [] : past, aim: workout.plan ? null : { mode: coach.mode, low: coach.low, high: coach.high, ...coach.totals }, checks: workout.intervalChecks(coach.anchors.power), pastPurpose: demoRide ? [] : past, baselineRides: demoRide ? null : past, ftpAt: coach.anchorsAt?.power ?? null, lthrAt: coach.anchorsAt?.lthr ?? null, maxHrAt: coach.anchorsAt?.hr ?? null });
  const kind = chosen ?? guessKind(snap.movingMs);
  $('sum-title').textContent = rideHeading(sum, 'Last ride');
  showStory(sum, demoRide ? 'ride' : kind);
  showExport({ samples: log.data.samples, events: log.data.events, movingMs: snap.movingMs });
  showShare({ sum, samples: log.data.samples, ftp: coach.anchors.power, maxHr: coach.anchors.hr, date: new Date(Date.parse(log.data.startedAt ?? '') || Date.now()) });
  const keep = shouldKeep({ demo: demoRide, movingMs: snap.movingMs });
  if (keep) {
    if (kind === 'ride') countRide(localStorage, sum, todayIso());
    keepRide({ startedAt: id, sum, samples: log.data.samples, extra: { snap, inBand: inBandPct(), totals: { ...coach.totals }, events: log.data.events, ...(chosen ? { kind: chosen } : {}) } });
  }
  renderRide(gridSnap(snap, sum), inBandPct(), 'sum', coach.totals);
  renderFatigue(gridSnap(snap, sum), 'sum');
  tidySummaryTiles();
  const stops = coach.totals.stops;
  $('sum-note').textContent = stops ? `${stops} stop${stops === 1 ? '' : 's'} held, ${clock(coach.totals.stoppedMs)} stopped.` : '';
  $('summary').hidden = false;
  ended = demoRide ? null : { id, sum, kind, chosen, at: Date.now() };
  if (ended) finish.open({ sum, samples: log.data.samples, ftp: coach.anchors.power, maxHr: coach.anchors.hr, kind, state: keep ? 'saving' : 'none', canResume: true, talked: Boolean(talk?.talked?.()) });
  else if (document.body.dataset.show !== 'true') $('summary').scrollIntoView({ behavior: 'smooth', block: 'start' }); // show.js brings its own up
  workout.stop();
  saveCoach(localStorage, coach); // the rider's own band, back from the workout
  colorTiles(coach.mode, null, 'rolling');
  renderCoachBar(coach, null, 'rolling', false);
  showEffort();
  showSpotlight([]);
  // the numbers are on screen; the voice says the headline and tomorrow, and of a test only that it's over
  voice.say(kind === 'test' && !demoRide ? TEST_CLOSING : closingLine(sum.effort, closingTomorrow(sum)), 'step');
}

/** Put a stopped ride in Past rides, and say on the finish screen how that went. A failed one stays in the log for the next open (ride-keep.js). */
async function keepRide(ride) {
  const about = (state) => ended?.id === ride.startedAt && !riding && finish.set({ state });
  try {
    if (!pastRides) throw new Error('this browser keeps no rides');
    await pastRides.save(ride);
    const carriedOn = riding && ended?.id === ride.startedAt; // then the log is longer than what was just kept
    if (!carriedOn) RideLog.filed(localStorage, RideLog.KEY, new Date(ride.startedAt).toISOString());
    if (ended?.id === ride.startedAt && ended.chosen) await pastRides.setKind(ride.startedAt, ended.chosen); // tapped while it saved
    about('saved');
    navigator.storage?.persist?.().catch(() => {}); // ask the browser not to clear rides to make room; it decides by itself
  } catch (err) {
    note('history-error', { error: String(err) });
    about('failed');
  }
  await renderHistory();
}

/** Feed one simulated reading into the same paths real sensors use. */
function feedDemo() {
  demoSource.follow?.(workout.targetWatts());
  const p = demoSource.next();
  if (!p) return stopRide();
  const now = Date.now();
  live.hr = p.hr;
  if (p.watts !== null) power3s.push(p.watts, now);
  balanceSideKnown = true;
  if (p.leftPct !== null && p.watts > 0) left10s.push(p.leftPct, now);
  demoRpm = p.rpm;
  noteStroke(p.watts ? demoStroke(Math.floor(now / 1000), p.rpm) : null, ['pedal-balance', 'crank-revs'], now);
  if (p.hr) breath.push(demoRr(p.hr, 16 + (p.watts ?? 0) * 0.09, Math.floor(now / 1000)), now);
}

/**
 * Start simulated sensors and a demo ride.
 * @param {DemoRide|LogReplay} source
 * @param {string} [plan] workout to demo (the quick demo button runs VO2)
 */
function startDemo(source, plan) {
  demoSource = source;
  source.anchor?.(coach.anchors); // the simulated heart rides on this rider's FTP, threshold and max (P-193)
  $('demo-badge').hidden = false;
  feedDemo();
  demoTimer = setInterval(feedDemo, 1000);
  startRide(null, { demo: true, plan, played: source.played }); // the show stops early: its opening line says how many it plays (P-236)
}

function stopDemo() {
  if (!demoSource) return;
  clearInterval(demoTimer);
  demoSource = null;
  demoRpm = null;
  live.hr = null;
  $('demo-badge').hidden = true;
}

/** Point the effort dial at the band, with a needle for the live reading while riding. */
function showEffort(zone = null, gone = false) {
  renderEffort(gauge, coach, riding ? (coach.mode === 'hr' ? live.hr : live.watts) : null, zone, gone);
}

/** Coach controls: the effort dial speaks the new target once it rests; every change is saved. */
function setupCoach() {
  coach = loadCoach(localStorage);
  const changed = () => {
    applyHrThreshold(coach.anchors.lthr, coach.anchors.hr); // heart-rate zones follow threshold heart rate when set
    saveCoach(localStorage, coach);
    showCoachSettings(coach);
    chart.setBand(coach.mode, coach.low, coach.high, coach.anchors.hr);
    renderCoachBar(coach, coach.zone, coach.phase, riding);
    showEffort();
  };
  gauge = wireCoachControls(coach, {
    onChange: changed,
    onSettle: (said) => {
      note('coach-band', { text: said });
      voice.say(said, 'step');
    },
  });
  setupIcu({ coach, storage: localStorage, onChange: changed });
  changed();
}

/**
 * A ride a closed page cut off is filed as the app opens (ride-keep.js). Within half an hour the rider may carry it
 * on; later it only says where the ride went.
 */
async function pickUp() {
  const saved = RideLog.unfinished(localStorage, Date.now());
  const rider = { ftp: coach.anchors.power, maxHr: coach.anchors.hr, lthr: coach.anchors.lthr ?? null, kg: loadWeight(localStorage)?.kg ?? null };
  const filed = pastRides ? await fileLeftovers({ storage: localStorage, history: pastRides, rider, riding, note }) : [];
  for (const f of filed) {
    const others = countedRides.filter((r) => r.id !== f.id);
    if (f.had && kindOf({ kind: f.kind, sum: f.had }) === 'ride') uncountRide(localStorage, f.had, others);
    if (kindOf(f) === 'ride') countRide(localStorage, f.sum, todayIso());
  }
  if (filed.length) await renderHistory();
  const cut = saved ?? filed.findLast((f) => f.cutOff)?.data;
  if (!cut || riding) return;
  const id = Date.parse(cut.startedAt);
  const inPast = filed.some((f) => f.id === id) || Boolean(await pastRides?.get(id).catch(() => null));
  const when = saved ? clockLabel(cut.startedAt, undefined) : `${dayLabel(id, undefined, { weekday: true })}, ${clockLabel(cut.startedAt, undefined)},`;
  $('resume-text').textContent = `Your ride from ${when} was cut off.${inPast ? " It's saved." : ''}`;
  $('resume-go').textContent = saved ? 'Keep riding' : 'See it';
  $('resume').hidden = !saved && !inPast;
  $('resume-go').onclick = async () => {
    if (!saved) {
      $('resume').hidden = true;
      return openPast(id);
    }
    await sensors.reconnectKnown();
    return startRide(saved);
  };
  $('resume-done').onclick = () => {
    $('resume').hidden = true;
    if (!saved || riding) return;
    saved.events.push({ t: Date.now(), type: 'ride-stop', text: 'done after the page closed' });
    localStorage.setItem(RideLog.KEY, JSON.stringify({ ...saved, filed: inPast })); // over, so it isn't offered again
  };
}

/** Entry point. */
async function main() {
  if (!navigator.bluetooth) {
    $('warn').hidden = false;
    $('warn').textContent = 'No Web Bluetooth here, so sensors connect only in Chrome on Android. Show me a ride works on any phone.';
  }
  try {
    const res = await fetch('version.json', { cache: 'no-store' });
    if (res.ok) version = (await res.json()).version;
  } catch {
    /* local dev has no version file */
  }
  $('version').textContent = version;

  sensors.setup('hr', ({ bpm, rrMs }) => {
    preflight?.seen('hr', bpm > 0 ? `${bpm} bpm` : null); // 0 = strap not on skin
    strapBpm = bpm;
    live.hr = strap.doubted ? null : bpm; // too low to believe: no surface or cue reads it (strap-check.js)
    rrSinceSample.push(...rrMs);
    breath.push(rrMs, Date.now());
  });
  sensors.setup('power', ({ watts, balance, leftPct, crank, fields, stroke }) => {
    const now = Date.now();
    preflight?.seen('power', `${watts} W`);
    noteStroke(stroke, fields, now);
    power3s.push(watts, now);
    balanceSideKnown = leftPct !== null;
    if (balance !== null && watts > 0) left10s.push(leftPct ?? balance, now);
    if (crank) pedalCadence.update(crank.revs, crank.time, now);
    const key = fields.join(',');
    if (key !== powerFieldsSeen) {
      powerFieldsSeen = key;
      note('power-fields', { text: fields.join(', ') || 'power only' });
    }
  });
  sensors.setup('speed', ({ wheel: w }) => {
    if (w) wheel.update(w.revs, w.time, Date.now());
    preflight?.seen('speed', 'Turning');
  });

  chart = new LiveChart($('chart'));
  trace = new TraceView($('trace'));
  setupCoach();
  finish = setupFinish({
    onKind: (kind) => {
      const { id, sum } = ended;
      ended.kind = ended.chosen = kind;
      showStory(sum, kind);
      setKind(id, sum, kind);
    },
    onResume: keepRiding,
    onFile: () => $('sum-fit').click(),
    onCopy: () => talk.copyReport(),
  });
  renderHistory();
  workout = new Workout({
    say: (text, kind = 'step') => voice.say(text, kind),
    tone: (kind) => voice.tone(kind),
    onBand: () => chart.setBand(coach.mode, coach.low, coach.high, coach.anchors.hr),
    storage: localStorage,
  });
  setupClusterTaps(setupViews(localStorage));
  setupHaptics(localStorage);
  setupHero(coach.mode === 'power' ? 'power' : 'hr');
  setupFitImport();
  setupFitExport(note);
  setupShare(note);
  setupWeight(localStorage);
  setupWhy();
  laps = setupLaps({ storage: localStorage, note, say: (line) => voice.say(line, 'step'), buzz: () => buzz('tick'), riding: () => riding });
  talk = setupTalk({ storage: localStorage, director: voice, facts: rideFacts, note, laps, version: () => version, onTap: unlockAudio, warn: () => { chime('warn'); buzz('alert'); } });
  setupCurve();
  preflight = setupPreflight({ isRiding: () => riding, onReady: () => chime('good') }); // after the coach, so FTP shows at once
  $('preflight').addEventListener('click', unlockAudio, { capture: true }); // a tap lets the ready chime play
  chart.draw();
  const wordsBox = $('glance-words');
  if (wordsBox) {
    wordsBox.checked = wordsOn();
    wordsBox.addEventListener('change', () => localStorage.setItem(WORDS_KEY, wordsBox.checked ? 'on' : 'off'));
  }
  $('pause').addEventListener('click', togglePause);
  startStopButton($('start'), { isRiding: () => riding, onStart: () => startRide(), onStop: stopRide });
  $('demo').addEventListener('click', () => startDemo(new DemoRide()));
  $('sample-free').addEventListener('click', () => showSample('free'));
  $('sample-strap').addEventListener('click', () => showSample('strap'));
  $('sample-workout').addEventListener('click', () => showSample('workout'));
  $('demo-workout').addEventListener('click', () => startDemo(new DemoRide(), 'vo2'));
  window.addEventListener('domestique:show', (e) => !riding && startDemo(e.detail.source, e.detail.plan)); // Show me (show.js)
  $('replay').addEventListener('click', () => {
    const saved = RideLog.loadSaved();
    if (!saved?.samples?.length) return note('no-log-yet');
    startDemo(new LogReplay(saved.samples));
  });
  window.addEventListener('beforeunload', (e) => {
    if (!riding) return;
    log.save();
    e.preventDefault(); // Chrome asks before leaving mid-ride
  });
  pickUp();
  sensors.reconnectKnown();
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
  $('test-cue').addEventListener('click', () => speaker.retry(minuteCue(live, coach)));
  $('cue-sec').addEventListener('change', restartCues);
  $('download').addEventListener('click', () => log.download() || note('no-log-yet'));
  for (const id of ['cal-mph', 'cal-watts', 'cue-sec']) {
    $(id).value = localStorage.getItem(`ride-coach:${id}`) ?? $(id).value;
    $(id).addEventListener('change', () => localStorage.setItem(`ride-coach:${id}`, $(id).value));
  }
  document.addEventListener('visibilitychange', () => {
    note(document.hidden ? 'screen-hidden' : 'screen-visible');
    if (document.hidden && riding) log.save(); // the phone may never come back to this page
    if (!document.hidden) holdWakeLock(() => riding, note, wakeOpts);
  });
  setupUpdateNote({ running: () => version, isRiding: () => riding })();
  requestAnimationFrame(render);
  window.dispatchEvent(new Event('domestique:booted')); // the boot guard in index.html stands down
}

main();
