#!/usr/bin/env node
/**
 * View shots: photograph any ride view at any ride moment, from any checkout, with the facts of that moment
 * beside each picture, so a picture round (riders see the phone, not a text render) can be keyed without anyone
 * looking at the screen.
 *
 *   node tools/ux-eval/view-shots.mjs --moments moments.json --out <dir> [--root <checkout>] [--ids a,b] [--view id] [--check]
 *   --view shoots every moment on that one view instead (a reference, such as focus for Bars)
 *
 * moments.json: {"moments": [{id, view, plan, mode, persona, at, theme?, heart?, quiet?, profile?, key?, then?, rpm?, mph?, best?, mic?}]}; mic: true has the
 * microphone on and working; key:
 * false shows the strip of a rider with no Claude key (the default is the owner's: a key, mic off; the key is fake); view is a
 * view id (views.js), then is what the rider does next (effort: taps the number; pause: stops and pauses; back: pauses,
 * then just rides off; hush: taps the megaphone; mute: taps the mic; drop: the strap goes silent; unplug: the pedals do; several with a + between; truth.json is the moment before it), at is seconds into the ride, quiet lists sensors that stay silent. Pictures are 412 x 813 CSS
 * px (what Chrome leaves on the owner's Pixel 6 with its address bar showing, ADR 0037) at DPR 2.
 *
 * Writes <out>/<id>.png and <out>/truth.json: what the sensors and the plan said at that second (watts as the 3 s
 * average the app shows, heart rate, cadence, the step, its target, time left, what is next). --root shoots an older
 * or newer checkout with the same rider, so before and after differ only by the app. --check adds the layout
 * probe's problems (tools/layout/check.mjs) per picture. Dependency-free; needs Chrome (CHROME=/path).
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Cdp, findChrome, launch } from '../e2e/run.mjs';
import { serveCheckout } from '../deploy-shots/shots.mjs';
import { AWAKE, harnessSource } from '../pixel-eval/harness.mjs';
import { EPOCH, TZ, rideSpec, seedStorage } from '../pixel-eval/shoot.mjs';
import { PROBE } from '../layout/check.mjs';
import { PROFILES } from './screens.mjs';
import { PLANS, Plan, bandOf, stepName } from '../../src/plan.js';
import { HR_ZONES, POWER_ZONES, applyHrThreshold, zoneIndex } from '../../src/zones.js';

/** The room Chrome leaves on the owner's phone with its address bar showing. */
export const SEEN = { width: 412, height: 813, deviceScaleFactor: 2, mobile: true };

/** Pages ridden at once. */
const PAGES = 6;

/** Legs still, or going again, whatever the rider in the harness does: the packets are replaced, and the heart settles as it would at a light. */
const LEGS = `(still) => { const c = window.__px.chars['px-power']; c.real ??= c.emit; const zero = window.__px.encode.powerPacket(0, 50, 9999, 0); c.emit = still ? () => c.real.call(c, zero) : c.real;
  const h = window.__px.chars['px-hr']; h.real ??= h.emit; h.bpm ??= 158; h.emit = () => h.real.call(h, window.__px.encode.hrPacket(h.bpm = still ? Math.max(118, h.bpm - 1) : h.bpm + 2)); }`;
/** A microphone that opens and hears a quiet room: this browser has none, and says so on the screen. */
const HEARS = `window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { this.onstart?.(); } stop() { this.onend?.(); } abort() { this.onend?.(); } }`;
/** What the rider does once the moment is reached (a moment's `then`). */
const THEN = {
  hush: `document.getElementById('gear-voice').click(); window.__px.advance(2500, 100)`,
  mute: `document.getElementById('gear-mic').click(); window.__px.advance(2500, 100)`,
  drop: `window.__px.chars['px-hr'].emit = () => {}; window.__px.advance(9000, 100)`,
  unplug: `window.__px.chars['px-power'].emit = () => {}; window.__px.advance(9000, 100)`,
  effort: `document.querySelector('#cluster-view [data-effort], #cluster-view, #glance').dispatchEvent(new MouseEvent('click', { bubbles: true })); window.__px.advance(1500, 100)`,
  pause: `(${LEGS})(true); document.getElementById('pause').click(); window.__px.advance(45000, 500)`,
  back: `(async () => { const legs = ${LEGS}; legs(true); document.getElementById('pause').click(); await window.__px.advance(45000, 500); legs(false); await window.__px.advance(14000, 100); })()`,
};

const mean = (a) => (a.length ? a.reduce((x, y) => x + y, 0) / a.length : null);
const mmss = (ms) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

/**
 * What was true at the moment, from the readings and the plan, never from the screen.
 * @param {object} m the moment @param {Array<{hr: number, watts: number, rpm: number}>} readings one a second
 * @returns {object} plain facts for a key writer
 */
export function truthOf(m, readings) {
  const p = PROFILES[m.profile ?? 'owner'];
  const mode = m.mode ?? 'power';
  applyHrThreshold(p.lthr, p.maxHr);
  const steps = PLANS[m.plan]?.steps ?? [];
  const plan = steps.length ? new Plan(steps) : null;
  if (plan) for (const r of readings.slice(1)) plan.tick(1000, r.watts > 0);
  const quiet = m.quiet ?? [];
  const watts = quiet.includes('power') ? null : Math.round(mean(readings.slice(-3).map((r) => r.watts)));
  const hr = quiet.includes('hr') ? null : Math.round(readings.at(-1).hr);
  const step = plan && !plan.done ? plan.current() : null;
  const band = step ? bandOf(step, mode, mode === 'power' ? p.ftp : p.maxHr) : null;
  const now = mode === 'power' ? watts : hr;
  const next = plan?.next() ?? null;
  return {
    id: m.id,
    coachedBy: mode === 'power' ? 'power' : 'heart rate',
    watts,
    powerZone: watts ? `Z${zoneIndex(watts, p.ftp, POWER_ZONES) + 1} of 7` : null,
    percentOfFtp: watts ? Math.round((watts / p.ftp) * 100) : null,
    averageWatts: quiet.includes('power') ? null : Math.round(mean(readings.filter((r) => r.watts > 0).map((r) => r.watts))),
    heartRate: hr,
    heartZone: hr ? `Z${zoneIndex(hr, p.maxHr, HR_ZONES) + 1} of 5` : null,
    percentOfMaxHeart: hr ? Math.round((hr / p.maxHr) * 100) : null,
    cadence: Math.round(readings.at(-1).rpm),
    step: step ? stepName(step, plan.reps()) : 'free ride, no workout',
    target: band ? `${band[0]} to ${band[1]} ${mode === 'power' ? 'W' : 'bpm'}` : 'none',
    againstTarget: band && now ? (now < band[0] ? `${band[0] - now} under` : now > band[1] ? `${now - band[1]} over` : 'inside') : 'no target or no reading',
    timeLeftInStep: step ? mmss(plan.left()) : null,
    next: next ? `${stepName(next, plan.reps())}, ${mmss(next.sec * 1000)}` : null,
    elapsed: mmss((m.at ?? 0) * 1000),
    silentSensors: quiet,
  };
}

/** Shoot every moment; returns the truth rows (with layout problems under `layout` when check is set). */
export async function viewShots({ moments, out, root, check = false, chrome = findChrome() }) {
  if (!chrome) throw new Error('no Chrome found (set CHROME=/path/to/chrome)');
  mkdirSync(out, { recursive: true });
  const site = await serveCheckout(root);
  const browser = await launch(chrome);
  const cdp = await Cdp.open(browser.ws);
  const rows = [];
  try {
    // a few pages at once: each has its own virtual clock, so pictures don't depend on how busy the machine is
    const queue = moments.map((m, i) => [m, i]);
    const worker = async () => { for (let job = queue.shift(); job; job = queue.shift()) rows[job[1]] = await one(job[0]); };
    const one = async (m) => {
      const state = { ...m, view: 'focus' };
      const p = await cdp.page({ metrics: SEEN, touch: true, userAgent: 'view-shots', platform: 'Linux' });
      await p.send('Emulation.setTimezoneOverride', { timezoneId: TZ });
      await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: harnessSource({ epoch: EPOCH, storage: { ...seedStorage(state, m.theme ?? 'night'), ...(m.mph ? { 'ride-coach:device:speed': 'px-wheel', 'ride-coach:best-mph': String(m.best ?? 30) } : {}), ...(m.key === false ? {} : { 'ride-coach:claude': 'sk-ant-fake-not-real' }) } }) });
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: AWAKE });
      if (m.mic) await p.send('Page.addScriptToEvaluateOnNewDocument', { source: HEARS });
      await p.go(`${site.url}ride.html`);
      await p.waitFor('Boolean(window.__px?.booted)', 'app boot');
      // pick the view a few seconds before the moment, so the picture is the settled screen, not the switch
      const spec = { ...rideSpec({ mode: 'power', ...state }), at: m.at - 5, quiet: m.quiet ?? [], rpm: m.rpm ?? null, mph: m.mph ?? null };
      await p.evaluate(`window.__px.ride(${JSON.stringify(spec)})`);
      await p.evaluate(`document.querySelector('[data-view-pill="${m.view}"]').click(); (() => { const s = document.createElement('style'); s.textContent = '*{transition:none!important;animation:none!important}'; document.head.append(s); })()`);
      await p.evaluate(`Promise.all(['400','600','700','800'].map((w) => document.fonts.load(w + ' 20px Inter'))).then(() => document.fonts.ready).then(() => true)`);
      await p.evaluate('window.__px.advance(5000, 100)');
      for (const then of m.then?.split('+') ?? []) await p.evaluate(THEN[then]);
      await new Promise((r) => setTimeout(r, 250));
      const readings = await p.evaluate('window.__px.readings.map((r) => ({ hr: r.hr, watts: r.watts, rpm: r.rpm }))');
      const now = await p.evaluate('window.__px.now');
      const heard = await p.evaluate(`window.__px.heard.filter((h) => ${now} - h.t <= 20000).map((h) => ({ ago: Math.round((${now} - h.t) / 1000), text: h.text }))`);
      const errors = await p.evaluate('window.__px.errors');
      const { data } = await p.send('Page.captureScreenshot', { format: 'png' });
      writeFileSync(join(out, `${m.id}.png`), Buffer.from(data, 'base64'));
      const row = { view: m.view, theme: m.theme ?? 'night', ...truthOf(m, readings), heard, ...(errors.length ? { errors } : {}), ...(check ? { layout: await p.evaluate(PROBE) } : {}) };
      await p.close();
      return row;
    };
    await Promise.all(Array.from({ length: PAGES }, worker));
  } finally {
    cdp.ws.close();
    await browser.stop();
    site.close();
  }
  writeFileSync(join(out, 'truth.json'), `${JSON.stringify(rows, null, 1)}\n`);
  return rows;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const arg = (k) => { const i = process.argv.indexOf(`--${k}`); return i > 0 ? process.argv[i + 1] : undefined; };
  const ids = arg('ids')?.split(',');
  const { moments } = JSON.parse(readFileSync(arg('moments'), 'utf8'));
  const rows = await viewShots({
    moments: moments.filter((m) => !ids || ids.includes(m.id)).map((m) => (arg('view') ? { ...m, view: arg('view') } : m)),
    out: resolve(arg('out')),
    root: resolve(arg('root') ?? fileURLToPath(new URL('../../', import.meta.url))),
    check: process.argv.includes('--check'),
  });
  for (const r of rows) console.log(`${r.id} ${r.view}: ${r.watts ?? '--'} W ${r.powerZone ?? ''}, ${r.heartRate ?? '--'} bpm ${r.heartZone ?? ''}, ${r.step}, target ${r.target} (${r.againstTarget}), left ${r.timeLeftInStep ?? '--'}${r.errors ? ` ERRORS ${r.errors}` : ''}${r.layout?.length ? ` LAYOUT ${JSON.stringify(r.layout.map((q) => [q.kind, q.text]))}` : ''}`);
}
