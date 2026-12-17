/**
 * Spike page wiring: connect sensors, show live numbers, speak a status cue
 * on a timer, keep the screen awake and log everything for review.
 *
 * Its job is to answer the first unknowns in the design doc: do sensors and
 * speech keep working on the Pixel through a whole ride, including with the
 * screen off or another app in front.
 */

import { SensorLink } from './sensors.js';
import { RevRate, RollingAvg, wheelRpmToKph, virtualMph, calibrateSpeedFactor, DEFAULT_SPEED_FACTOR } from './rates.js';
import { statusCue, balanceText } from './cue.js';
import { speak } from './voice.js';
import { RideLog } from './ride-log.js';

const $ = (id) => document.getElementById(id);
const KPH_TO_MPH = 0.621371;

const live = { hr: null, watts: null, rpm: null, mph: null, speedSource: null, leftPct: null };
const power3s = new RollingAvg(3000);
const left10s = new RollingAvg(10000); // left pedal share, smoothed
let rrSinceSample = []; // RR intervals (ms) from the chest strap, for HRV
let powerFieldsSeen = null;
let balanceSideKnown = true;
const pedalCadence = new RevRate();
const wheel = new RevRate({ revBits: 32 });
const log = new RideLog();
let version = 'dev';
let wakeLock = null;
let cueTimer = null;
let sampleTimer = null;
let riding = false;
let wheelLinked = false;

/** Wheel circumference in mm from the settings box. */
const circumference = () => Number($('wheel-mm').value) || 2155;

/** Speed factor from the Peloton calibration boxes, or the default. */
const speedFactor = () =>
  calibrateSpeedFactor(Number($('cal-mph').value), Number($('cal-watts').value)) ?? DEFAULT_SPEED_FACTOR;

/** Add a line to the on-screen event list and the ride log. */
function note(type, detail = {}) {
  log.event(Date.now(), type, detail);
  const li = document.createElement('li');
  const time = new Date().toLocaleTimeString([], { hour: 'numeric', minute: '2-digit', second: '2-digit' });
  li.textContent = `${time} ${type}${detail.text ? `: ${detail.text}` : ''}${detail.name ? ` (${detail.name})` : ''}`;
  $('events').prepend(li);
  while ($('events').children.length > 12) $('events').lastChild.remove();
}

/** Wire one sensor's Connect button. */
function setupSensor(kind, onData) {
  const btn = $(`connect-${kind}`);
  const link = new SensorLink(kind, {
    onData,
    onStatus: (status, detail) => {
      if (kind === 'speed') wheelLinked = status === 'connected';
      btn.dataset.status = status;
      btn.querySelector('.state').textContent = status === 'connected' ? detail.name ?? 'on' : status;
      note(`${kind}-${status}`, detail);
    },
  });
  btn.addEventListener('click', async () => {
    if (link.wanted) return link.disconnect();
    try {
      await link.pick();
    } catch (err) {
      note(`${kind}-error`, { text: err.message });
    }
  });
}

/** Repaint the number tiles. */
function render() {
  const now = Date.now();
  live.watts = power3s.value(now);
  live.rpm = pedalCadence.current(now) || null;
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
  $('mph-unit').textContent = live.speedSource === 'power' ? 'mph est. from power' : 'mph';
  const show = (v, digits = 0) => (v === null || v === undefined ? '--' : v.toFixed(digits));
  $('hr').textContent = show(live.hr);
  $('watts').textContent = show(live.watts);
  live.leftPct = left10s.value(now);
  $('balance').textContent = balanceText(live.watts, live.leftPct, balanceSideKnown);
  $('rpm').textContent = show(live.rpm);
  $('mph').textContent = show(live.mph, 1);
  requestAnimationFrame(render);
}

/** Keep the screen on; Chrome drops the lock when the page is hidden. */
async function holdWakeLock() {
  if (!('wakeLock' in navigator) || !riding) return;
  try {
    wakeLock = await navigator.wakeLock.request('screen');
    note('wake-lock-on');
    wakeLock.addEventListener('release', () => note('wake-lock-released'));
  } catch (err) {
    note('wake-lock-error', { text: err.message });
  }
}

/** Start or stop the ride: cue timer, 1 Hz samples, wake lock. */
function toggleRide() {
  riding = !riding;
  $('start').textContent = riding ? 'Stop ride' : 'Start ride';
  $('start').dataset.riding = riding;
  if (riding) {
    log.start(Date.now(), version);
    speak('Coach is ready. ' + statusCue(live), note);
    const every = Number($('cue-sec').value) * 1000 || 60000;
    cueTimer = setInterval(() => speak(statusCue(live), note), every);
    sampleTimer = setInterval(() => {
      log.sample(Date.now(), { ...live, rr: rrSinceSample });
      rrSinceSample = [];
      if (log.data.samples.length % 15 === 0) log.save();
    }, 1000);
    holdWakeLock();
  } else {
    clearInterval(cueTimer);
    clearInterval(sampleTimer);
    note('ride-stop');
    log.save();
    wakeLock?.release();
    speak('Ride stopped.', note);
  }
}

/** Download the current (or last saved) ride as JSON. */
function downloadLog() {
  const data = log.data.startedAt ? log.data : RideLog.loadSaved();
  if (!data) return note('no-log-yet');
  const blob = new Blob([JSON.stringify(data, null, 1)], { type: 'application/json' });
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob);
  a.download = log.fileName();
  a.click();
}

/** Entry point. */
async function main() {
  if (!navigator.bluetooth) {
    $('warn').hidden = false;
    $('warn').textContent = 'This browser has no Web Bluetooth. Open this page in Chrome on Android.';
  }
  try {
    const res = await fetch('version.json', { cache: 'no-store' });
    if (res.ok) version = (await res.json()).version;
  } catch {
    /* local dev has no version file */
  }
  $('version').textContent = version;

  setupSensor('hr', ({ bpm, rrMs }) => {
    live.hr = bpm;
    rrSinceSample.push(...rrMs);
  });
  setupSensor('power', ({ watts, balance, leftPct, crank, fields }) => {
    const now = Date.now();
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
  setupSensor('speed', ({ wheel: w }) => {
    if (w) wheel.update(w.revs, w.time, Date.now());
  });

  $('start').addEventListener('click', toggleRide);
  $('test-cue').addEventListener('click', () => speak(statusCue(live), note));
  $('download').addEventListener('click', downloadLog);
  for (const id of ['cal-mph', 'cal-watts']) {
    $(id).value = localStorage.getItem(`ride-coach:${id}`) ?? '';
    $(id).addEventListener('change', () => localStorage.setItem(`ride-coach:${id}`, $(id).value));
  }
  document.addEventListener('visibilitychange', () => {
    note(document.hidden ? 'screen-hidden' : 'screen-visible');
    if (!document.hidden) holdWakeLock();
  });
  requestAnimationFrame(render);
}

main();
