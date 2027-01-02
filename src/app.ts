/**
 * Page wiring: connect sensors (or the demo ride), show live numbers,
 * run the rule-based coach once a second, keep the ride metrics, chart
 * and log, and speak cues. Pure logic lives in the other modules; this
 * file only connects them to the page.
 */

import { sensorUi } from './sensor-ui.ts';
import { RevRate, RollingAvg, wheelRpmToKph, virtualMph, calibrateSpeedFactor, DEFAULT_SPEED_FACTOR } from './rates.ts';
import { statusCue, minuteCue } from './cue.ts';
import { createSpeaker, chime, unlockAudio } from './voice.ts';
import { platformHealth } from './platform-note.ts';
import { notes } from './kit/say/notes.ts';
import { Director, type Kind } from './director.ts';
import { buzz, nudgeBuzz, setupHaptics } from './haptics.ts';
import { RideLog } from './ride-log.ts';
import { mayForget } from './home/sync.ts';
import { enterPicks } from './kit/pick/pick.ts';
import { keepNumbers } from './kit/number/number.ts';
import { loadCoach, readNumbers, saveCoach, showCoachSettings, wireCoachControls, renderEffort } from './coach-ui.ts';
import { RideStats } from './metrics.ts';
import { gone } from './kit/time/clock.ts';
import { beats } from './kit/read/reading.ts';
import { freeStartLine, closingLine } from './bookends.ts';
import { LiveChart } from './chart.ts';
import { DemoRide, LogReplay } from './demo.ts';
import { renderRide, renderFatigue, colorTiles, renderCoachBar } from './panels.ts';
import { barClock, pausedFor, pausedSince, resumeHint } from './paused.ts';
import { startStopButton, pauseButton, stopNote, STOP_AGAIN, PAUSE_HINT, READY_HINT } from './ride-bar.ts';
import { setupEffortPop } from './effort-pop.ts';
import { setupGear } from './gear.ts';
import { SpeedMoment } from './speed-moment.ts';
import { AutoResume, giveBack } from './auto-resume.ts';
import { roll } from './fx.ts';
import { StrapCheck } from './strap-check.ts';
import { SILENT_MS } from './sensors.ts';
import { watchItems, showSpotlight, lossLine, fallbackTarget, recentAvg } from './spotlight.ts';
import { setupViews } from './views.ts';
import { holdWakeLock, releaseWakeLock } from './wake.ts';
import { BreathRate, demoRr } from './breath.ts';
import { setupHero, renderHero, giveBackMiles, resetHero, heroOn, rideMiles } from './hero.ts';
import { noteStroke, demoStroke } from './stroke.ts';
import { Workout } from './workout.ts';
import { setupFitImport } from './fit-ui.ts';
import { setupIcu, loadLast } from './icu-ui.ts';
import { setupPreflight } from './preflight.ts';
import { renderInstructions } from './instructions.ts';
import { renderDialTarget } from './dial-target.ts';
import { TraceView } from './trace.ts';
import { rideState, Surfaces, labFlags, shownZone } from './ride-state.ts';
import { feedGroups, renderFeed } from './data-feed.ts';
import { glanceModel, renderGlance, wordsOn, WORDS_KEY } from './glance.ts';
import { zoneMs, reserveNow, giveBackZone, catchUpZones } from './zone-panel.ts';
import { renderPower } from './power-view.ts';
import { stepFacts, renderClusters, stripsNow, setupClusterTaps, catchUpClusters, giveBackClusters } from './cluster-views.ts';
import { groupRows } from './lab.ts';
import { says } from './says.ts';
import { setupTalk } from './talk-ui.ts';
import { keepVoiceError } from './voice-errors.ts';
import { setupUpdateNote, pageBuild } from './update-note.ts';
import { BACK_SHOWN, CHANGED_SAID, CHANGED_SHOWN, FAILED_SHOWN, NO_ROOM, READY_SAID, arrive, backSaid, leave, onPhone, readyShown, stayHere, wholeVersion } from './swap.ts';
import { ShowRide } from './show.ts';
import { talkFacts } from './talk.ts';
import { applyHrThreshold } from './zones.ts';
import { zoneOf } from './zone-style.ts';
import { bandOf, TARGETS } from './plan.ts';
import { factFor } from './facts.ts';
import { RecordWatch, recordLine, SIM_BESTS } from './records.ts';
import { setupLaps } from './laps-ui.ts';
import { setupFitExport, showExport } from './fit-export.ts';
import { setupShare, showShare } from './share-ui.ts';
import { dailyAverage } from './relative-load.ts';
import { lastTime, lastRunOf } from './last-time.ts';
import { steadyHr } from './hr-at-power.ts';
import { setupWeight } from './weight-ui.ts';
import { setupWhy } from './why-ui.ts';
import { goPage } from './start-pages.ts';
import { homeLine, loadHome, whereIs } from './ride-home.ts';
import { setupCurve, renderCurve } from './curve-ui.ts';
import { tidySummaryTiles } from './summary-grid.ts';
import { loadWeight } from './weight.ts';
import { freeRide, strapOnlyRide, vo2Workout } from './sample-rides.ts';
import { goesOn } from './form.ts';
import { History, shouldKeep, unreadLine } from './history.ts';
import { setupPast } from './past-ui.ts';
import { ahead, discardPast, fileLeftovers, keepRide as fileRide, putBack, rideFromLog, spanOf, takeBack, throwAway } from './ride-keep.ts';
import { setupFinish } from './finish.ts';
import { Sensed } from './sensed.ts';
import { missingSensors, placeOf, placeSaid, sensorsSaid } from './ride-place.ts';
import { fitnessTrend, trendText, gapText } from './trend.ts';
import { closingTomorrow, rideSummary, summaryParts, rideHeading, loadBests, loadSteady, gridSnap } from './summary.ts';
import { dayLabel, clockLabel } from './format.ts';
import { phone, records as rowsOf, tab } from './saved.ts';
import { K } from './saved-keys.ts';
import { workerHere } from './worker-here.ts';

const $ = (id) => document.getElementById(id);
const KPH_TO_MPH = 0.621371;
/** How long the Pause button says that a pause ended by itself. */
const NEWS_MS = 8000;

/** Every spoken line and chime goes through the director (event-driven, never chatty). */
// a failed voice or screen-awake shows a note with what to do (platform-note.ts); lines queue by priority (voice.ts)
const onTop = notes($('notes'));
const health = platformHealth({ notes: onTop, box: $('platform-note'), isRiding: () => riding, onTap: (a) => (a === 'voice' ? speaker.retry('Voice check.') : a === 'wake' ? holdWakeLock(() => riding, note, wakeOpts) : $(`connect-${a}`).click()) });
const wakeOpts = { onHealth: (h) => health.set('wake', h) };
const speaker = createSpeaker({
  report: (type, detail) => {
    note(type, detail);
    talk?.voice?.(type, detail);
  },
  onHealth: (h) => health.set('voice', h),
  onError: (e) => {
    keepVoiceError(phone, e, { hidden: document.hidden, mic: Boolean(talk?.listening?.()), now: Date.now() });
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
let demoLast = null; // its last reading
let gauge; // effort dial
let workout; // structured workout on top of the coach
const breath = new BreathRate(); // breathing estimate from RR intervals

/** Wheel circumference in mm from the settings box. */
const circumference = () => Number($('wheel-mm').value) || 2155;

/** Speed factor from the Peloton calibration boxes, or the default. */
const speedFactor = () =>
  calibrateSpeedFactor(Number($('cal-mph').value), Number($('cal-watts').value)) ?? DEFAULT_SPEED_FACTOR;

/** Add a line to the on-screen event list and the ride log. */
function note(type: string, detail: {text?: string, name?: string, [more: string]: unknown} = {}) {
  log.event(Date.now(), type, detail);
  talk?.seen?.(type, detail);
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
  const unit = live.speedSource === 'power' ? 'mph est.' : 'mph';
  if ($('mph-unit').textContent !== unit) $('mph-unit').textContent = unit; // only when it changes: written again with every picture, the same word made the phone work out the page's looks 60 times a second
  // the live numbers themselves are drawn by the trace (trace.ts); the retired dial's copies are gone
  live.leftPct = left10s.value(now);
  roll($('mph'), live.mph, 1);
  requestAnimationFrame(render);
}

/** Share of active time in the band, or null before any. */
const inBandPct = () =>
  coach.totals.activeMs ? (coach.totals.inBandMs / coach.totals.activeMs) * 100 : null;

/** Lab experiments the ride state reads each second. */
const LAB_IDS = ['drift', 'ghost', 'lanes'];

/** What every one-screen ride view draws from: the readings, the step, and what the coach asks for this second. @param s the ride state */
const shown = (s: Loose): Loose => {
  const easing = coach.hot?.kind === 'ease';
  return { live: s.live, snap: s.snap, plan: s.plan, mode: s.mode, anchors: coach.anchors, band: easing ? null : [coach.low, coach.high], ease: easing ? coach.hot.to?.effort : null, held: coach.paused, lost: s.lost, fallback: lostFallback };
};

/**
 * Surfaces drawn from the one ride state (ride-state.ts), in order. A new
 * feature that shows something adds itself here and reads only the state.
 */
const surfaces = new Surfaces()
  .add('step card', (s) => renderInstructions(coach, s.plan, lostFallback))
  // the glance view (Loop): the number against its band, time left, what's next
  .add('glance views', (s) => renderGlance(glanceModel({ ...shown(s) as Parameters<typeof glanceModel>[0], asked: shown(s).band, strips: stripsNow(shown(s)) })))
  .add('lab target', (s) => renderDialTarget(coach, s.plan, s.live))
  // Focus is the compact view (zone bars); Workout leads with the 90-second lanes (Eric, Dec 19)
  .add('trace', (s) => trace.update({ live: s.live, coach, plan: s.plan, now: s.now, drift: s.drift, ghost: s.ghost, bars: document.body.dataset.view !== 'all' && !s.lab.lanes, lost: s.lost, fallback: lostFallback }))
  .add('ride panel', (s) => renderRide(s.snap, s.inBand, 'ride', coach.totals))
  .add('fatigue panel', (s) => renderFatigue(s.snap))
  .add('tile colours', (s) => colorTiles(s.mode, s.zone, s.phase))
  .add('coach bar', (s) => renderCoachBar(coach, s.zone, s.phase, true))
  .add('effort', (s) => showEffort(s.zone, s.lost.includes(coach.mode)))
  .add('zones and totals', (s) => renderHero({ live: s.live, snap: s.snap, coach, breaths: s.breaths, now: s.now, held: coach.paused }))
  .add('spotlight', (s) => showSpotlight(watchItems({ live: s.live, snap: s.cueSnap, mode: s.mode, zone: s.zone, phase: s.phase, lost: s.lost, planned: Boolean(s.plan && !s.plan.done), anchors: coach.anchors, step: s.plan && !s.plan.done ? s.plan.current() : null, fallback: lostFallback, held: coach.hot, effort: coach.effortNow, asked: coach.asked, hrReads: strap.reads }), Boolean(s.cue), $('coach-state').textContent, voice, { live: s.live, snap: s.cueSnap }))
  .add('power view', (s) => renderPower({ live: s.live, coach, reserve: reserveNow(), zonesMs: zoneMs().power, now: s.now }))
  .add('cluster views', (s) => renderClusters({ ...shown(s), riders: groupRows(), fast: speedMoment.add({ mph: s.live.mph, wheel: s.live.speedSource === 'wheel' && !coach.paused, at: s.now }) }))
  .add('hardware', () => showGear())
  .add('clock', (s) => {
    $('clock').textContent = barClock(s.snap);
    $('clock').dataset.long = String($('clock').textContent.length > 5); // an hour in: gear.css
    $('clock-of').textContent = s.plan && !s.plan.done ? `of ${gone(s.plan.total())}` : 'ride time';
  })
  .add('paused sign', () => showSign())
  .add('10-minute chart', () => chart.draw())
  .add('data feed', (s) => renderFeed(feedGroups({ live: s.live, snap: s.snap, ftp: coach.anchors.power, maxHr: coach.anchors.hr, mode: s.mode, totals: coach.totals, zones: zoneMs(), lost: s.lost, step: stepFacts(s.plan, s.mode, coach.anchors[s.mode], shown(s)) })));

/** What to ride a step by while the sensor `kind` is gone (spotlight.ts). */
const rideBy = (kind: string, step: Loose|null, now = Date.now()) => fallbackTarget({ mode: coach.mode, kind, step, ftp: coach.anchors.power, powerOk: !sensors.watch.lost('power', now) && Number.isFinite(live.watts), recentW: lostW, anchors: coach.anchors, hrOk: !sensors.watch.lost('hr', now) && live.hr > 0, recentHr: lostHr });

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
  if (coach.paused && !demoSource) watchPause(now); // the made-up rider never stops pedaling, so a practice ride waits for the tap
  const planned = Boolean(workout.plan && !workout.plan.done);
  // what to ride to while the coached sensor is gone: power if it reads, else feel (spotlight.ts fallbackTarget)
  const fallbackOf = (kind) => rideBy(kind, planned ? workout.plan.current() : null, now);
  for (const { kind, change } of sensors.watch.check(now)) {
    if (kind === coach.mode && change === 'lost') [lostW, lostHr] = (['watts', 'hr'] as const).map((f) => recentAvg(log.data.samples, sensors.watch.lastAt[kind], 60000, f));
    const l = lossLine(kind, change, { mode: coach.mode, planned, fallback: fallbackOf(kind), reads: kind === 'hr' ? strap.reads : null, target: coach.hot ? '' : workout.target() }); // near max, no word of building
    note(`${kind}-signal-${change}`, kind === 'hr' && strap.doubted ? { reads: strap.reads } : {});
    if (l.say && !coach.paused) voice.say(l.say, l.kind);
  }
  lostFallback = sensors.watch.lostKinds().includes(coach.mode) ? fallbackOf(coach.mode) : null;
  log.sample(now, { ...live, ...(strap.doubted ? { hrDoubted: strap.reads } : {}), rr: strap.doubted ? [] : rrSinceSample, ...(coach.paused ? { held: true } : planned && lastState?.phase !== 'stopped' ? { step: workout.plan.idx } : {}) });
  rrSinceSample = [];
  if (awaited.length) awaitSensors(awaited);
  if (sensed.add(connected())) {
    showSensed();
    window.dispatchEvent(new Event('ride-sensed'));
  }
  if (log.data.samples.length % 5 === 0) saveLog();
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

/** One sourced zone fact on an easy stretch (facts.ts). It reads only the ride state. */
const facts = { said: new Set<number>(), zone: null, since: 0 };
function factsEngine(s) {
  if (!says('facts')) return;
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
    on: true, kind: plan ? step?.kind ?? null : null, inStepMs: step ? step.ms - plan.left() : 0, leftMs: step ? plan.left() : undefined,
    nextWorkZone: nb ? zoneOf('power', (nb[0] + nb[1]) / 2, ftp)?.i ?? null : null,
    freeZone: z, freeZoneMs: s.now - facts.since, said: facts.said,
  });
  if (f && voice.say(f.text, 'info')) {
    facts.said.add(f.zone);
    note('zone-fact', { zone: f.zone + 1 });
  }
}

/** The summary: the short top in view, the rest (and the tiles) in the collapsed "More about this ride". */
function showStory(sum) {
  const { bottom, top, more } = summaryParts(sum);
  $('sum-story').innerHTML = bottom + top; // the bottom line first (F-62)
  $('sum-more-body').innerHTML = more;
  $('sum-more').open = false;
}

/** Past rides on this phone (history.ts); null where the browser has no IndexedDB. */
const rideRows = rowsOf('ride');
const pastRides = rideRows && new History(rideRows);

/** List the past rides, newest first, each a button that reopens its summary. */
/** Past rides' dates and loads, for today's load against the rider's own average (relative-load.ts). */
let recentRides = [];
globalThis.addEventListener?.('domestique:came', () => { if (riding) return; renderHistory(); coachCame?.(); }); // a ride, or the numbers, from another device (home/follow.ts)
/** What the phone knows of where rides went (ride-home.ts). */
const homeKnown = () => ({ home: loadHome(phone), read: loadLast(phone).good });
async function renderHistory() {
  if (!pastRides) return renderCurve([], loadBests(phone));
  try {
    const { kept: rows, gone, unread } = await pastRides.both();
    recentRides = rows.map((r) => ({ at: r.id, load: r.sum?.tss ?? r.sum?.hrLoad?.value ?? null, plan: r.sum?.plan ?? null, intervals: r.sum?.intervals ?? [], hrAt: r.sum?.hrAt ?? {}, purpose: r.sum?.purpose ?? null, bests: r.sum?.bests ?? [] }));
    renderCurve(rows.map((r) => ({ at: r.id, bests: r.sum?.bests ?? [] })), loadBests(phone));
    pastList.draw({ kept: rows, gone, missing: (id) => whereIs(id, homeKnown()) === 'missing' });
    const line = homeLine(rows, { ...homeKnown(), now: Date.now() });
    $('home-note').hidden = !line;
    $('home-note').textContent = line?.text ?? '';
    $('home-note').onclick = () => (line.ids.length > 1 ? goPage('past') : openPast(line.ids[0]));
    $('history-empty').hidden = rows.length + unread > 0;
    $('history-unread').textContent = unreadLine(unread);
    $('history-unread').hidden = !unread;
    // F-45: am I getting fitter, in one plain line above the list (trend.ts)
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

/** Take a kept ride out, or put it back, then draw again what counts: the list, the curve, the averages (past-ui.ts). */
const moveRide = (does) => async (id) => {
  try {
    await does({ history: pastRides, storage: phone, id, now: Date.now(), report: talk?.report });
    if (does === putBack && thrown?.ride.startedAt === id) { // discarded as it finished, put back from the list: the start screen's Undo is spent
      thrown = null;
      finish.close();
    }
  } catch (err) {
    note('history-error', { error: String(err) });
  }
  await renderHistory();
};
let pastList;

/** The ride the summary shows, when it is one of the rider's own: the file to export, a past one's part of the coach's report, and Discard at the foot of it. */
let summaryOf = null;
function exportOf(ride) {
  showExport(ride);
  summaryOf = ride?.id ?? null;
  talk?.report.show(ride?.talk ?? null);
  $('sum-discard').hidden = !summaryOf;
}
function discardShown() {
  if (open?.ride.startedAt === summaryOf) return finish.discard();
  $('summary').hidden = true;
  goPage('past');
  return pastList.discard(summaryOf);
}

/** Reopen a past ride's summary where the last ride's shows. */
async function openPast(id: number) {
  const r = await pastRides.get(id);
  if (!r) return;
  $('sum-title').textContent = `${rideHeading(r.sum, 'Ride')} · ${dayLabel(id, undefined, { weekday: true })}`;
  showStory(r.sum);
  if (r.snap) {
    renderRide(gridSnap(r.snap, r.sum), r.inBand ?? null, 'sum', r.totals ?? null);
    renderFatigue(gridSnap(r.snap, r.sum), 'sum');
    tidySummaryTiles();
  }
  $('sum-note').textContent = '';
  const its = r.talk?.length ? r.talk : talk?.report.of(...spanOf(r, id)) ?? []; // a ride kept before rides had their own: it may still be in the last few
  exportOf({ id, samples: r.samples ?? [], events: r.events ?? [], movingMs: r.snap?.movingMs ?? null, talk: its });
  showShare({ sum: r.sum, samples: r.samples ?? [], ftp: coach.anchors.power, maxHr: coach.anchors.hr, date: new Date(id) });
  $('summary').hidden = false;
  goPage('ride');
}

/** This ride's laps (laps-ui.ts): they close by themselves, by voice, or from the Adjust sheet. */
let laps;

/**
 * A made-up whole ride's summary (sample-rides.ts), so the long-ride lines can be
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
  const sum = rideSummary({ samples, np: snap.np, movingMs: snap.movingMs, ftp: coach.anchors.power, maxHr: coach.anchors.hr, practice: true, elapsedMs: snap.elapsedMs, speedEst: kind !== 'strap', driftPct: snap.driftPct, lthr: coach.anchors.lthr ?? null, kg: loadWeight(phone)?.kg ?? null, free: true, recent: kind === 'strap' ? null : SAMPLE_RECENT, pastHrAt: kind === 'strap' ? [] : samplePastHrAt(samples, coach.anchors.power), aim: kind === 'strap' ? sampleAim(samples) : null, baselineRides: [], ftpAt: coach.anchorsAt?.power ?? null, lthrAt: coach.anchorsAt?.lthr ?? null, maxHrAt: coach.anchorsAt?.hr ?? null });
  $('sum-title').textContent = kind === 'strap' ? 'Sample: an hour, heart rate strap only' : 'Sample: 90-minute free ride';
  showStory(sum);
  renderRide(gridSnap(snap, sum), null, 'sum', null);
  renderFatigue(gridSnap(snap, sum), 'sum');
  tidySummaryTiles();
  $('sum-note').textContent = 'A made-up ride, to show what the summary can say. Nothing is saved.';
  exportOf(null);
  showShare({ sum, samples, ftp: coach.anchors.power, maxHr: coach.anchors.hr, date: new Date(), sample: true });
  $('summary').hidden = false;
  goPage('ride');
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
  const sum = rideSummary({ samples, np: snap.np, movingMs: snap.movingMs, ftp: coach.anchors.power, maxHr: coach.anchors.hr, practice: true, elapsedMs: snap.elapsedMs, driftPct: snap.driftPct, lthr: coach.anchors.lthr ?? null, kg: loadWeight(phone)?.kg ?? null, free: false, planName: plan, intervals, lastRun: lastTime({ plan, intervals }, past), checks: intervals.map((watts) => ({ watts, band: TARGETS.work.power.map((k) => Math.round(k * coach.anchors.power)) })) });
  $('sum-title').textContent = 'Sample: a workout, second time';
  showStory(sum);
  renderRide(gridSnap(snap, sum), inTargetPct, 'sum', null);
  renderFatigue(gridSnap(snap, sum), 'sum');
  tidySummaryTiles();
  $('sum-note').textContent = 'A made-up ride, to show what the summary can say. Nothing is saved.';
  exportOf(null);
  showShare({ sum, samples, ftp: coach.anchors.power, maxHr: coach.anchors.hr, date: new Date(), sample: true });
  $('summary').hidden = false;
  goPage('ride');
  note('sample-summary', { kind: 'workout' });
}

/** Pause and Resume: the rider's own hold (coach.ts); the workout, moving time and averages wait. */
function togglePause() {
  if (!riding) return;
  const now = Date.now();
  const line = coach.paused ? coach.resume(now) : coach.pause(now);
  if (!line) return;
  note(coach.paused ? 'pause' : 'resume', { text: line });
  voice.say(line, 'step');
  buzz('tick');
  autoResume.begin();
  showPause();
}

/** One paused second: clear pedaling ends the pause by itself, and what was ridden since it began counts (auto-resume.ts). */
const autoResume = new AutoResume();
function watchPause(now) {
  const fresh = !sensors.watch.lost('power', now); // pedals gone quiet leave their last number behind
  const since = autoResume.read({ t: now, watts: fresh ? live.watts : null, rpm: fresh ? live.rpm : null });
  if (since === null) return;
  const line = coach.resume(now, since);
  log.event(since, 'resume', { by: 'pedals', text: line });
  const back = giveBack(since, { samples: log.data.samples, stats, coach, laps, workout, ridden: (s, ms) => giveBackZone(s, ms, coach.anchors) });
  giveBackClusters(back);
  giveBackMiles(back);
  voice.say(line, 'step');
  buzz('tick');
  showPause(`Back on, ${Math.round((now - since) / 1000)} s kept`);
}
/** One half of the ride bar: what it does, and under it a small line of help. */
function barWords(btn, does, help) {
  const small = document.createElement('small');
  small.textContent = help;
  btn.replaceChildren(does, ' ', small); // the space keeps a screen reader from running them together
}
/** The sign over the bar while paused (paused.css): for how long; and under Resume, what ends the pause. */
function showSign() {
  if (!coach.paused) return;
  $('paused-for').textContent = pausedFor(log.data.events, Date.now());
  $('paused-sign').dataset.long = String($('paused-for').textContent.length > 5);
  const hint = resumeHint({ practice: Boolean(demoSource), pedals: sensors.watch.lastAt.power !== undefined });
  if ($('pause').querySelector('small')?.textContent !== hint) barWords($('pause'), 'Resume', hint);
}
let newsTimer = null;
let newer = false; // a newer version waits for a pause (update-note.ts)
function showPause(news = null) {
  const btn = $('pause');
  if (!coach.paused) barWords(btn, 'Pause', news ?? (newer ? READY_HINT : PAUSE_HINT));
  btn.dataset.ready = String(newer);
  clearTimeout(newsTimer); // news of a pause that ended by itself stands in the hint's place for a moment
  if (news) newsTimer = setTimeout(showPause, NEWS_MS);
  btn.setAttribute('aria-pressed', String(coach.paused));
  document.body.dataset.paused = String(coach.paused); // the sign comes up and the ride goes grey (paused.css)
  showSign();
  effortPop?.settle();
  if (!coach.paused) stay();
  updates?.look(); // over a pause a newer version is offered, and gone again on Resume
}

/** A new best said as it happens (records.ts; a switch in Settings, says.ts), against saved bests (Simulate: pretend ones). */
let records = new RecordWatch();
function recordsEngine(s) {
  records.push(s.live.watts);
  if (!says('records')) return;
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

/** Talk (talk-ui.ts): the ride's numbers for an answer, power over the last 5 s so one pedal stroke doesn't lead. */
let talk = null;
const rideFacts = () => (riding && lastState ? talkFacts({ live, watts5: live.watts > 0 ? recentAvg(log.data.samples, Date.now(), 5000, 'watts') : null, ftp: coach.anchors.power, maxHr: coach.anchors.hr, reserve: reserveNow(), snap: lastState.snap, coach, plan: workout.plan, lost: lastState.lost, paused: coach.paused, choice: Boolean(workout.offer) }) : null);

/** Periodic status cue on a steady ride, only into a quiet spell. A workout's own step lines carry it. */
function statusTick() {
  if (workout.plan && !workout.plan.done) return;
  if (talk?.listening?.() && live.hr === null && live.watts === null) return; // riding by talk alone: no "No sensor data yet" every minute
  const line = minuteCue(live, coach, lostFallback);
  if (voice.say(line, 'info')) coach.told(line);
}

/** Finish, once it is wired: what it says is Hold's (ride-bar.ts). */
let ending = null;
/** Stop's words: how long to hold, then what stopping keeps (F-6, ho-13). Asking: said again to a rider who can't hold it. */
function showStop(demo, asking = false) {
  ending.say(stopNote(demo), asking);
  if (asking) voice.say(STOP_AGAIN, 'step');
}
/** The mic, the coach's voice and any lost sensor, top right (gear.ts): repainted once a second, and as soon as one changes. */
let gear = setupGear(null);
let speedMoment = new SpeedMoment(null); // a speed near this rider's best (speed-moment.ts)
function showGear() {
  gear.paint({ mic: talk?.gear?.() ?? 'off', voice: talk?.speaks?.() ?? 'on', lost: sensors.watch.lostKinds() });
}
/** The step's target and its two buttons, a tap on the number away (effort-pop.ts). */
let effortPop = null;
/** The ride so far, written to the phone with its place in the workout, its laps and its totals, so Resume can go back to it (ride-place.ts). @returns written */
function saveLog(): boolean {
  // once it is stopped (workout.stop) the place it stood in stays: a page closed as he saves files the ride from here
  Object.assign(log.data, { place: workout.coach ? placeOf(workout) : log.data.place ?? null, laps: laps.keep(), totals: { ...coach.totals }, speedEst: live.speedSource === 'power', aim: { mode: coach.mode, low: coach.low, high: coach.high } });
  const written = log.save();
  if (riding && log.storage) roomFor(written);
  return written;
}
let missed = 0; // saves in a row the phone had no room for
let warned = false; // he has been told so aloud
/** Told on the screen for as long as it lasts, and aloud once: a ride that isn't written down is gone if the page closes. */
function roomFor(written: boolean) {
  const was = missed;
  missed = written ? 0 : missed + 1;
  if (missed >= 2 && !warned) warned = voice.say("Your phone is out of room, so I can't write this ride down. Keep the page open, and save it at the end.", 'warn');
  if (Math.min(was, 2) !== Math.min(missed, 2)) health.set('room', missed >= 2 ? 'full' : null);
}
/** Sensors a resumed ride had and this page has not heard from: a button each on the ride screen, until they connect. */
let awaited = [];
function awaitSensors(kinds) {
  const still = kinds.filter((k) => !sensors.watch.lastAt[k] && $(`connect-${k}`).dataset.status !== 'connected');
  if (still.join() !== awaited.join()) health.set('sensors', still);
  awaited = still;
}

/** The sensors this ride has had: a view none of them can fill stays out of the swipe line (views.ts). */
const sensed = new Sensed();
const connected = (): ('hr'|'power')[] => Sensed.kindsOf({ linked: (k) => $(`connect-${k}`).dataset.status === 'connected', lastAt: sensors.watch.lastAt, lost: (k) => sensors.watch.lost(k, Date.now()) });
function showSensed() {
  if (sensed.kinds) document.body.dataset.sensed = sensed.kinds.join(' ');
  else delete document.body.dataset.sensed;
}

/** The page while a ride runs: the Stop button and its words. */
function rideOn(demo) {
  riding = true;
  document.body.dataset.riding = 'true';
  showStop(demo);
  $('start').dataset.riding = 'true';
  $('summary').hidden = true;
  finish.close();
  $('demo').disabled = true;
  $('replay').disabled = true;
}
/** When the ride under way began, for its part of the coach's report. */
const rideSince = () => Date.parse(log.data.startedAt ?? '') || 0;
/** The once-a-second tick, the cues, the coach's ear and the screen kept on. */
function ticking(demo, was = null) {
  restartCues();
  sampleTimer = setInterval(tick, 1000);
  talk?.start({ demo, was, since: rideSince() });
  speedMoment = new SpeedMoment(demo ? null : phone);
  showGear();
  if (!was) effortPop.open(); // seen once as the ride starts, then a tap on the number away
  renderInstructions(coach, workout.plan); // the panel is filled before the first tick
  renderDialTarget(coach, workout.plan, live);
  saveLog();
  holdWakeLock(() => riding, note, wakeOpts);
  if (!was) tick(); // the first numbers with the press, not a second after it
}

/** The finish screen (finish.ts), and the ride it shows: stopped or left open, and not yet kept or thrown away (ride-keep.ts). */
let finish;
let updates = null; // looks for a newer version (update-note.ts)
let leaving = null; // the page is being loaded again on purpose, with the ride put away: how the coach was (talk-ui.ts leave)
let returned = null; // this page came back to a ride it left (swap.ts): { changed, free }, free: its workout is not in this version
let open = null;

/** Resume: the same ride goes on. One stopped in this page keeps its workout, laps and totals; one the page closed on is rebuilt from its log. */
async function resumeRide() {
  if (!open || riding) return;
  if (!open.here) {
    const { data } = open;
    await sensors.reconnectKnown();
    startRide(data);
    return;
  }
  const now = Date.now();
  rideOn(false);
  log.resume(log.data, now);
  workout.carryOn(now);
  coach.pause(now); // ease back in, as after a pause; finished from one, Resume means ride
  voice.say(coach.resume(now), 'step');
  showPause();
  awaitSensors(missingSensors(log.data.samples, sensors.watch.lastAt)); // still not connected since the page closed
  ticking(false);
}

/** The offer over a pause, taken: the ride is written down whole, then the page loads again and comes back to it (swap.ts). @returns false: it couldn't be, so nothing changes */
function takeUpdate(by: 'tap'|'voice'): boolean {
  note('update-taken', { by }); // first, so what the phone remembers of this ride's features has it (checks.ts)
  const as = talk?.leave?.() ?? { hushed: false, mic: false };
  const kept = saveLog() || Boolean(demoSource);
  const practice = demoSource && { data: log.data, source: demoSource.place(), show: document.body.dataset.show === 'true' };
  if (!kept || !leave(tab, { from: pageBuild(document), now: Date.now(), ...as, practice })) {
    note('update-no-room');
    updates.tell(NO_ROOM);
    return false;
  }
  talk?.stop();
  leaving = as;
  location.reload(); // the ride's own page, ride.html
  return true;
}

/** Resume, or Stop, before the new page came: the ride is on this one after all. */
function stay() {
  if (!leaving) return;
  const was = leaving;
  leaving = null;
  stayHere(tab, window);
  updates.stay();
  if (riding) talk?.start({ demo: Boolean(demoSource), was, since: rideSince() });
}

/** This page was loaded for a newer version in the middle of a ride: the same ride, in the same second, still paused. @returns false: nothing to come back to */
function comeBack(): boolean {
  const was = arrive(tab, Date.now());
  const data = was && (was.practice?.data ?? RideLog.underWay(phone));
  if (!data) return false;
  const planned = Boolean(data.place); // read now: the ride writes its own place from here on
  try {
    returned = { changed: was.from !== pageBuild(document) };
    if (was.practice) {
      if (was.practice.show) document.body.dataset.show = 'true';
      runDemo((was.practice.source.kind === 'show' ? new ShowRide() : new DemoRide()).goOn(was.practice.source));
    }
    startRide(data, { demo: Boolean(was.practice), was });
    returned.free = planned && !workout.plan;
    note('update-back', { from: was.from, changed: returned.changed });
    return true;
  } catch (err) { // the ride is in the store as it was left: back to it by hand
    console.error('coming back to the ride', err);
    returned = null;
    riding = false;
    document.body.dataset.riding = document.body.dataset.paused = 'false';
    clearInterval(cueTimer);
    clearInterval(sampleTimer);
    stopDemo();
    log.storage = phone;
    return false;
  }
}

/** Save: the ride is kept, whatever its length, and counts from now on. If saving fails its log stays for the next time the app opens. */
async function keepRide() {
  const { ride } = open;
  open = null;
  if (!shouldKeep({ demo: false, movingMs: ride.extra.snap.movingMs })) return void RideLog.mark(phone, { open: false }, ride.startedAt);
  if (Date.parse(log.data.startedAt) === ride.startedAt && ahead(phone, log.data)) saveLog(); // the last seconds, if there is room again
  const how = await fileRide({ storage: phone, history: pastRides, ride, note, report: talk?.report });
  unkept = how === 'unkept' ? ride : null;
  if (!riding) finish.say(how, ride.sum.moving);
  kept = ride.startedAt;
  await renderHistory();
  updates?.look();
}
let unkept = null; // the last ride, when it is only in this page: no room for it on the phone
/** Hand over the file of the ride only this page has, whatever ride is on the screen. */
function handOver() {
  if (!unkept) return $('sum-fit').click();
  showExport({ id: unkept.startedAt, samples: unkept.samples, events: unkept.extra.events, movingMs: unkept.extra.snap.movingMs });
  $('sum-fit').click();
  unkept = null; // he has it now
  updates?.look();
}
let kept = null; // the last ride kept, for See it
let thrown = null; // the last ride discarded, for Undo
let filing = null; // it being filed as discarded: Undo waits for it

/**
 * Discard: this ride goes, with its part of the coach's report. Undo opens it again until the next one starts, since its
 * log is only written over then. It is also filed as discarded, so a stray tap on a long ride survives a closed page:
 * Past rides can put it back for a week.
 */
async function dropRide() {
  const { ride } = open;
  thrown = { ...open, talk: talk?.report?.take(...spanOf(ride, ride.startedAt)) ?? [] };
  open = null;
  talk?.report?.show(null); // gone from the summary too
  finish.say('discarded', ride.sum.moving);
  updates?.look();
  filing = throwAway({ storage: phone, history: pastRides, ride, talk: thrown.talk, note });
  await filing;
  await renderHistory();
}
async function undoDrop() {
  const back = thrown;
  thrown = null;
  talk?.report?.give(back.talk);
  showOpen(back);
  await filing;
  await takeBack({ storage: phone, history: pastRides, ride: back.ride, note });
  await renderHistory();
}

/** Put an open ride on the finish screen. */
function showOpen(o) {
  open = o;
  const its = o.here ? null : talk?.report.of(...spanOf(o.ride, o.ride.startedAt)) ?? []; // the page was loaded again since: its report is on the phone
  if (its) talk?.report.show(its);
  finish.open({ sum: o.ride.sum, samples: o.ride.samples, ftp: coach.anchors.power, maxHr: coach.anchors.hr, lead: coach.mode, waited: !o.here, talked: its ? its.length > 0 : Boolean(talk?.talked?.()), asked: o.here ? talk?.asked?.() : [] });
}

/** What a ride is measured against: the rider's settings, and the rides kept so far. */
const riderNow = () => ({ ftp: coach.anchors.power, maxHr: coach.anchors.hr, lthr: coach.anchors.lthr ?? null, kg: loadWeight(phone)?.kg ?? null });

/** As the app opens: a ride still open is the first thing on the screen, however long it waited; kept rides whose save failed are filed. */
async function pickUp() {
  const data = RideLog.waiting(phone);
  if (data) {
    const ride = rideFromLog(data, riderNow(), { saved: loadBests(phone) });
    showStory(ride.sum);
    $('sum-title').textContent = rideHeading(ride.sum, 'Your ride');
    exportOf({ id: ride.startedAt, samples: data.samples, events: data.events, movingMs: ride.extra.snap.movingMs });
    showShare({ sum: ride.sum, samples: data.samples, ftp: coach.anchors.power, maxHr: coach.anchors.hr, date: new Date(ride.startedAt) });
    renderRide(gridSnap(ride.extra.snap, ride.sum), null, 'sum', null);
    renderFatigue(gridSnap(ride.extra.snap, ride.sum), 'sum');
    tidySummaryTiles();
    showOpen({ ride, data, here: false });
  }
  if (!pastRides) return;
  if (mayForget(phone)) pastRides.purge(Date.now()).catch((err) => note('history-error', { error: String(err) }));
  const filed = await fileLeftovers({ storage: phone, history: pastRides, rider: riderNow(), note, report: talk?.report });
  if (filed.length) await renderHistory();
}

/**
 * Start the ride (or carry on one a reload cut off): coach, metrics,
 * cue timer, 1 Hz samples saved every 5 s, wake lock.
 * @param resumeData saved log to continue
 * @param opts demo rides aren't saved over the real log; plan picks the workout to demo; played: intervals a demo plays before it stops;
 *   was: the ride of a moment ago, paused, left for a newer version (swap.ts)
 */
function startRide(resumeData: Loose|null = null, { demo = false, plan, played, was = null }: {demo?: boolean, plan?: string, played?: number, was?: ReturnType<typeof arrive>} = {}) {
  unlockAudio();
  facts.said.clear(); // each zone's fact once a ride
  records = new RecordWatch(demo ? SIM_BESTS : loadBests(phone));
  laps.start(resumeData?.laps);
  open = null;
  if (unkept) handOver(); // the next ride takes its place in the page
  missed = 0;
  warned = false;
  health.set('room', null);
  rideOn(demo);
  // a practice ride is for looking, so it starts hushed; Show me promises the voice, and says how many intervals it plays
  talk?.ready({ quiet: was ? was.hushed : demo && !played, practice: demo });
  log.storage = demo ? null : phone;
  coach.reset();
  strap.start();
  sensors.watch.doubt('hr', false);
  showPause();
  stats = new RideStats();
  resetHero();
  heroOn(coach.mode === 'hr' ? 'hr' : 'power'); // the coached metric's dial carries the workout
  document.body.dataset.lead = coach.mode; // and its view comes first, for the whole ride (views.ts)
  sensed.start({ practice: demo, now: connected(), samples: resumeData?.samples });
  showSensed();
  window.dispatchEvent(new Event('ride-lead'));
  chart.clear();
  trace.clear();
  if (resumeData) {
    const since = was && pausedSince(resumeData.events); // before the log ends that pause
    log.resume(resumeData, Date.now());
    for (const s of resumeData.samples) {
      stats.add(s);
      chart.push(s);
    }
    const { anchors } = coach;
    catchUpZones(resumeData.samples, anchors, stats.snapshot().movingMs);
    catchUpClusters(resumeData.samples, anchors);
    trace.catchUp(resumeData.samples, anchors);
    giveBackMiles(resumeData.samples.filter((s) => !s.held));
    const place = resumeData.place ?? null;
    workout.pickUp(coach, Date.now(), place, resumeData.samples);
    Object.assign(coach.totals, resumeData.totals);
    const missing = demo ? [] : missingSensors(resumeData.samples, sensors.watch.lastAt);
    awaitSensors(missing);
    if (was) {
      coach.pause(Date.now());
      if (log.data.events.findLast((e) => e.type === 'pause' || e.type === 'resume')?.type !== 'pause') note('pause', since ? { since } : {}); // the file for Garmin stays stopped (fit-write.ts)
      showPause();
      // once Chrome has had its chance to give the sensors back by itself, so only the ones that need a tap are named
      sensors.reconnectKnown().then(() => coach.paused && voice.say(backSaid({ changed: returned.changed, place: returned.free ? CHANGED_SAID : placeSaid(workout), sensors: sensorsSaid(demo ? [] : missingSensors(resumeData.samples, sensors.watch.lastAt)) }), 'step'));
    } else voice.say(['Ride resumed.', placeSaid(workout) || (missing.length ? '' : statusCue(live)), sensorsSaid(missing)].filter(Boolean).join(' '), 'step');
  } else {
    log.start(Date.now(), version);
    if (demo) note('demo-start');
    else if (preflight.missing().length) note('start-without', { text: preflight.missing().join(', ') });
    if (!workout.start(coach, Date.now(), demo, plan, played)) voice.say(freeStartLine(coach.mode, coach.bandText()), 'step');
  }
  ticking(demo, was);
}

/** (Re)start the periodic status cue at the chosen interval; 0 turns it off. */
function restartCues() {
  clearInterval(cueTimer);
  const sec = Number($('cue-sec').value);
  if (riding && sec > 0) cueTimer = setInterval(statusTick, sec * 1000);
}

/** Stop the ride and open the finish screen (finish.ts), where the rider says what becomes of it; a demo keeps nothing and shows its summary. */
function stopRide() {
  riding = false;
  stay();
  document.body.dataset.riding = 'false';
  ending.hush();
  $('start').textContent = 'Start ride'; // the preflight repaints it within half a second
  $('start').dataset.riding = 'false';
  clearInterval(cueTimer);
  clearInterval(sampleTimer);
  talk?.stop();
  speedMoment.keep();
  stopDemo();
  $('demo').disabled = false;
  $('replay').disabled = false;
  note('ride-stop');
  awaitSensors([]);
  saveLog();
  const demoRide = !log.storage; // a demo ride sets no records
  log.storage = phone; // a demo ride ran without saving
  releaseWakeLock();
  health.set('wake', null); // the screen may sleep now
  const snap = stats.snapshot();
  // the story of the ride first: how hard, what it costs in recovery, zones, best efforts
  const done = { plan: workout.planName(), intervals: workout.intervalAverages() }; // this ride's intervals, to race next time
  const sum = rideSummary({ samples: log.data.samples, np: snap.np, movingMs: snap.movingMs, ftp: coach.anchors.power, maxHr: coach.anchors.hr, saved: loadBests(phone), practice: demoRide, elapsedMs: snap.elapsedMs, miles: rideMiles(), speedEst: live.speedSource === 'power', driftPct: snap.driftPct, steadyBefore: loadSteady(phone), laps: laps.all(), lthr: coach.anchors.lthr ?? null, kg: loadWeight(phone)?.kg ?? null, free: !workout.plan, pacedBy: coach.mode, planName: workout.planName(), recent: demoRide ? null : dailyAverage(recentRides, Date.now()), intervals: done.intervals, lastRun: demoRide ? null : lastRunOf(done, recentRides), pastHrAt: demoRide ? [] : recentRides, aim: workout.plan ? null : { mode: coach.mode, low: coach.low, high: coach.high, ...coach.totals }, checks: workout.intervalChecks(coach.anchors.power), pastPurpose: demoRide ? [] : recentRides, baselineRides: demoRide ? null : recentRides, ftpAt: coach.anchorsAt?.power ?? null, lthrAt: coach.anchorsAt?.lthr ?? null, maxHrAt: coach.anchorsAt?.hr ?? null });
  $('sum-title').textContent = rideHeading(sum, 'Last ride');
  showStory(sum);
  exportOf({ id: demoRide ? null : Date.parse(log.data.startedAt ?? '') || null, samples: log.data.samples, events: log.data.events, movingMs: snap.movingMs });
  showShare({ sum, samples: log.data.samples, ftp: coach.anchors.power, maxHr: coach.anchors.hr, date: new Date(Date.parse(log.data.startedAt ?? '') || Date.now()) });
  const ride = { startedAt: Date.parse(log.data.startedAt ?? '') || Date.now(), sum, samples: log.data.samples, extra: { snap, inBand: inBandPct(), totals: { ...coach.totals }, events: log.data.events } };
  renderRide(gridSnap(snap, sum), inBandPct(), 'sum', coach.totals);
  renderFatigue(gridSnap(snap, sum), 'sum');
  tidySummaryTiles();
  const stops = coach.totals.stops;
  $('sum-note').textContent = stops ? `${stops} stop${stops === 1 ? '' : 's'} held, ${gone(coach.totals.stoppedMs)} stopped.` : '';
  $('summary').hidden = false;
  if (!demoRide) showOpen({ ride, data: log.data, here: true });
  else if (document.body.dataset.show !== 'true') goPage('ride'); // show.ts brings its own up
  workout.stop();
  saveCoach(phone, coach); // the rider's own band, back from the workout
  colorTiles(coach.mode, null, 'rolling');
  renderCoachBar(coach, null, 'rolling', false);
  showEffort();
  showSpotlight([]);
  voice.say(closingLine(sum.effort, closingTomorrow(sum)), 'step'); // the numbers are on screen; the voice says the headline and tomorrow
  updates?.look(); // nothing looked during the ride
}

/** Feed one simulated reading into the same paths real sensors use. */
function feedDemo() {
  demoSource.follow?.(workout.targetWatts());
  // paused, the made-up legs are still and the script waits, so a short show isn't over by the time you ride on
  const p = coach.paused && demoLast ? { ...demoLast, watts: demoLast.watts === null ? null : 0, rpm: 0 } : demoSource.next();
  if (!p) return stopRide();
  demoLast = p;
  const now = Date.now();
  live.hr = p.hr;
  if (p.watts !== null) power3s.push(p.watts, now);
  balanceSideKnown = true;
  if (p.leftPct !== null && p.watts > 0) left10s.push(p.leftPct, now);
  demoRpm = p.rpm;
  noteStroke(p.watts ? demoStroke(Math.floor(now / 1000), p.rpm) : null, ['pedal-balance', 'crank-revs'], now);
  if (p.hr) breath.push(demoRr(p.hr, 16 + (p.watts ?? 0) * 0.09, Math.floor(now / 1000)), now);
}

/** Where made-up readings come from. played: a show that stops early says how many steps it plays; anchor: one that rides on this rider's own numbers. */
type Demo = (DemoRide|LogReplay) & {played?: number, anchor?: (anchors: typeof coach.anchors) => void};
/**
 * Start simulated sensors and a demo ride.
 * @param plan workout to demo (the quick demo button runs VO2)
 */
function startDemo(source: Demo, plan?: string) {
  runDemo(source);
  startRide(null, { demo: true, plan, played: source.played }); // the show stops early: its opening line says how many it plays (P-236)
}
/** The simulated readings, once a second. */
function runDemo(source: Demo) {
  demoLast = null;
  demoSource = source;
  source.anchor?.(coach.anchors); // the simulated heart rides on this rider's FTP, threshold and max (P-193)
  $('demo-badge').hidden = false;
  feedDemo();
  demoTimer = setInterval(feedDemo, 1000);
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

/** Numbers set on another device are in the phone: this page takes them on. */
let coachCame = null;
/** Coach controls: the effort dial speaks the new target once it rests; every change is saved. */
function setupCoach() {
  coach = loadCoach(phone);
  const changed = () => {
    applyHrThreshold(coach.anchors.lthr, coach.anchors.hr); // heart-rate zones follow threshold heart rate when set
    saveCoach(phone, coach);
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
  setupIcu({ coach, storage: phone, onChange: changed });
  changed();
  coachCame = () => {
    const [box, typed] = [document.activeElement, document.activeElement?.value];
    readNumbers(phone, coach);
    changed();
    if (typed !== undefined && box.closest('.settings')) box.value = typed; // a number being typed stays under his fingers
  };
}

/** Which build this is, for the foot of the page, the ride's log and the reports. */
async function readVersion() {
  const built = pageBuild(document); // the page's own stamp: version.json names what is live, which may be newer than this page
  if (built !== 'dev') version = built;
  try {
    const res = await fetch('version.json', { cache: 'no-store' });
    const live = res.ok ? (await res.json()).version : null;
    if (live && (built === 'dev' || live.startsWith(built))) version = live;
  } catch {
    /* local dev has no version file */
  }
  $('version').textContent = version;
}

/** Entry point. */
async function main() {
  if (!navigator.bluetooth) {
    $('warn').textContent = 'No Web Bluetooth here, so sensors connect only in Chrome on Android. Show me a ride works on any phone.';
    onTop.set('bluetooth', $('warn'));
  }
  // Not waited for: on a slow signal nothing on the page would answer a tap until it came
  readVersion();

  sensors.setup('hr', ({ bpm, rrMs }) => {
    preflight?.seen('hr', bpm > 0 ? `${bpm} bpm` : null); // 0 = strap not on skin
    strapBpm = bpm;
    live.hr = strap.doubted ? null : beats(bpm); // too low to believe: no surface or cue reads it (strap-check.ts)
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
  finish = setupFinish({ notes: onTop, onDone: keepRide, onResume: resumeRide, onDiscard: dropRide, onUndo: undoDrop, onSee: () => openPast(kept), onFile: handOver, onCopy: () => talk.copyReport() });
  pastList = setupPast({ onOpen: openPast, onDiscard: moveRide(discardPast), onBack: moveRide(putBack) });
  $('sum-discard').addEventListener('click', discardShown);
  renderHistory();
  workout = new Workout({
    say: (text, kind: Kind = 'step') => voice.say(text, kind),
    tone: (kind) => voice.tone(kind),
    lost: (step) => (sensors.watch.lostKinds().includes(coach.mode) ? rideBy(coach.mode, step) : null), // the line for a step asks for what the screen asks for
    onBand: () => chart.setBand(coach.mode, coach.low, coach.high, coach.anchors.hr),
    storage: phone,
  });
  setupClusterTaps(setupViews(phone));
  gear = setupGear($('gears'), { mic: () => talk?.flipMic(), voice: () => talk?.flipVoice() });
  effortPop = setupEffortPop({ ride: document.querySelector('.ride'), bar: $('effort-bar'), btn: $('effort-tap'), foot: () => (coach.paused ? $('paused-sign') : document.querySelector('.controls')), isRiding: () => riding });
  setupHaptics(phone);
  setupHero(coach.mode === 'power' ? 'power' : 'hr');
  setupFitImport();
  setupFitExport(note, renderHistory);
  window.addEventListener('domestique:read', renderHistory); // intervals.icu may list a ride that was only here
  setupShare(note);
  enterPicks(document);
  keepNumbers(); // before anything below listens: what hears a change only ever reads a number that can be
  setupWeight(phone);
  setupWhy();
  laps = setupLaps({ storage: phone, note, say: (line) => voice.say(line, 'step'), buzz: () => buzz('tick'), riding: () => riding });
  talk = setupTalk({ storage: phone, director: voice, facts: rideFacts, note, laps, version: () => version, onUpdate: () => Boolean(updates?.take('voice')), onTap: unlockAudio, warn: () => { chime('warn'); buzz('alert'); }, onGear: showGear, sign: (s) => gear.sign(s), hold: (s) => gear.hold(s) });
  setupCurve();
  preflight = setupPreflight({ isRiding: () => riding, onReady: () => chime('good') }); // after the coach, so FTP shows at once
  $('preflight').addEventListener('click', unlockAudio, { capture: true }); // a tap lets the ready chime play
  chart.draw();
  const wordsBox = $('glance-words');
  if (wordsBox) {
    wordsBox.checked = wordsOn();
    wordsBox.addEventListener('change', () => phone.setItem(WORDS_KEY, wordsBox.checked ? 'on' : 'off'));
  }
  pauseButton($('pause'), { isRiding: () => riding, onToggle: togglePause });
  ending = startStopButton($('start'), { isRiding: () => riding, onStart: () => startRide(), onStop: stopRide, onAsk: (asking) => showStop(Boolean(demoSource), asking) });
  $('demo').addEventListener('click', () => startDemo(new DemoRide()));
  $('sample-free').addEventListener('click', () => showSample('free'));
  $('sample-strap').addEventListener('click', () => showSample('strap'));
  $('sample-workout').addEventListener('click', () => showSample('workout'));
  $('demo-workout').addEventListener('click', () => startDemo(new DemoRide(), 'vo2'));
  window.addEventListener('domestique:show', (e) => !riding && startDemo(e.detail.source, e.detail.plan)); // Show me (show.ts)
  $('replay').addEventListener('click', () => {
    const saved = RideLog.loadSaved();
    if (!saved?.samples?.length) return note('no-log-yet');
    startDemo(new LogReplay(saved.samples));
  });
  window.addEventListener('beforeunload', (e) => {
    if ((!riding && !unkept) || leaving) return;
    if (riding) saveLog();
    e.preventDefault(); // Chrome asks before leaving mid-ride
  });
  void workerHere();
  $('test-cue').addEventListener('click', () => speaker.retry(minuteCue(live, coach)));
  $('cue-sec').addEventListener('change', restartCues);
  $('download').addEventListener('click', () => log.download() || note('no-log-yet'));
  for (const [id, name] of [['cal-mph', K.calMph], ['cal-watts', K.calWatts], ['cue-sec', K.cueSec], ['wheel-mm', K.wheelMm]]) {
    $(id).value = phone.getItem(name) ?? $(id).value;
    $(id).addEventListener('change', () => phone.setItem(name, $(id).value));
  }
  if (!comeBack()) { // after the settings above are in their boxes, which a ride that goes on reads
    pickUp();
    sensors.reconnectKnown();
  }
  document.addEventListener('visibilitychange', () => {
    note(document.hidden ? 'screen-hidden' : 'screen-visible');
    if (document.hidden && riding && !demoSource) saveLog(); // the phone may never come back to this page
    if (!document.hidden) holdWakeLock(() => riding, note, wakeOpts);
  });
  // a reload would drop the workout a stopped ride can still resume, a deleted ride's Undo, paired sensors, and an open mic
  // a paused ride is written down and come back to, so there a newer version is on offer; a replay of a saved ride can't be, and is left alone
  const pause = {
    isPaused: () => coach.paused && (!demoSource || Boolean(demoSource.place)),
    canLeave: () => !demoSource || Boolean(demoSource.place),
    onReady: (on) => {
      newer = on;
      if (on) note('update-spotted');
      if (riding && !coach.paused) showPause();
    },
    goesOn,
    whole: (sha) => wholeVersion(sha, { fetchImpl: (...a) => fetch(...a), base: document.baseURI, settled: onPhone }),
    words: () => readyShown(Boolean(talk?.listening?.())),
    onOffer: () => {
      note('update-offered');
      voice.say(READY_SAID, 'step');
      buzz('tick');
    },
    onTake: takeUpdate,
  };
  updates = setupUpdateNote({ place: (btn, o) => onTop.set('update', btn, o), isActive: () => riding, pause, isHeld: () => Boolean(open?.here || thrown || unkept || $('key-paste')?.value || document.querySelector('[id^="connect-"]:is([data-status="connected"], [data-status="connecting"]), [data-mic="on"]')) });
  if (returned) updates.tell(!returned.changed ? FAILED_SHOWN : returned.free ? CHANGED_SHOWN : BACK_SHOWN);
  requestAnimationFrame(render);
  window.dispatchEvent(new Event('domestique:booted')); // the boot guard in ride.html stands down
}

// After every script on the page has run (show.ts, smoke.ts and others listen for "booted"), and before the page counts as loaded
if (document.readyState === 'complete') main();
else document.addEventListener('DOMContentLoaded', main, { once: true });
