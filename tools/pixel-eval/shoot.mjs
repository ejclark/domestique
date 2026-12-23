#!/usr/bin/env node
/**
 * Pixel riders, step 1: phone screenshots of each task's screen state, taken
 * from the real app (ride.html served from this checkout) in headless
 * Chrome, so blind riders can answer the same tasks from images instead of
 * the text render (tools/ux-eval/render.mjs), which can't show hierarchy,
 * colour jobs, size, contrast or crowding.
 *
 *   node tools/pixel-eval/shoot.mjs [--ids live-01,live-03] [--out dir] [--themes day,night] [--bank tasks.json]
 *
 * Writes <out>/<task>-<theme>.png (412 × 915 CSS px at DPR 2.625, Pixel 6
 * Chrome) and <out>/manifest.json: per shot the state, the ride clock, the
 * voice lines heard in the last 45 s, whether the task's evidence shows on
 * the page (as text), and any page error. Default out: tools/pixel-eval/out/
 * (not committed). Without Chrome it prints a "skipped" line and exits 0,
 * like npm run e2e; exits 1 when a shot fails.
 *
 * How a state is reached, with no change to app code: harness.mjs seeds
 * localStorage (profile, mode, workout, theme, view, two known sensors),
 * fakes Web Bluetooth and speech, and runs the page on virtual time; the
 * ride is a replay rider (same persona and seed as the text screens) feeding
 * the real sensor path from Start to the task's second. Live-ride tasks, the
 * start screen (each sensor live or paired but quiet) and the strap-only
 * after-ride summary (P-338); other screens are listed in the manifest as
 * skipped. Reduced motion is on, so no shot lands mid-animation (lesson 87).
 */
import { spawn } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findChrome, serve } from '../e2e/run.mjs';
import { PIXEL_6 } from '../e2e/devices.mjs';
import { loadBank } from '../ux-eval/bank.mjs';
import { PROFILES } from '../ux-eval/screens.mjs';
import { DEFAULT_BAND } from '../../src/coach.js';
import { harnessSource } from './harness.mjs';

/** The first five, proven end to end before breadth. */
export const STARTER_IDS = ['live-01', 'live-03', 'live-08', 'live-10', 'live-11'];
export const THEMES = ['day', 'night'];
/** The owner's phone, the primary test device: Pixel 6 in Chrome (Web Bluetooth's home; tools/e2e/devices.mjs). */
export const VIEWPORT = PIXEL_6.metrics;
const UA = PIXEL_6.userAgent;
/** Virtual time at load: 5 PM Central on Dec 18, 2026, the text screens' day. */
export const EPOCH = Date.UTC(2026, 11, 18, 23, 0);
export const TZ = 'America/Chicago';
/** Live state options the harness can't reach yet (a sensor going silent, a linked partner). */
const UNSUPPORTED = ['drop', 'partner'];
/** Start-screen sensor states the harness reaches: reading, or paired but silent (P-338). */
export const START_STATES = ['live', 'quiet'];
/**
 * After-ride summaries the harness can ride (P-338): a strap-only hour, the pedals paired but silent, coached
 * by heart rate, stopped and the summary scrolled into view. A replay rider, so its numbers are close to the
 * text screens' made-up ride (sample-rides.js strapOnlyRide), not equal: grade by the key's meaning.
 */
export const SUMMARY_RIDES = { strap: { plan: 'steady', mode: 'hr', persona: 'steady', at: 3600, quiet: ['power'] } };

/**
 * Pick the tasks to shoot and say why any are left out.
 * @param {{tasks: object[]}} bank
 * @param {string[]} [ids] default STARTER_IDS
 * @returns {{tasks: object[], skipped: Array<{id: string, why: string}>}}
 */
export function selectTasks(bank, ids = STARTER_IDS) {
  const tasks = [];
  const skipped = [];
  for (const id of ids) {
    const t = bank.tasks.find((x) => x.id === id);
    const extra = UNSUPPORTED.filter((k) => t?.state?.[k]);
    if (!t) skipped.push({ id, why: 'not in the bank' });
    else if (t.screen === 'start') {
      const off = ['hr', 'power'].filter((k) => !START_STATES.includes(t.state?.[k]));
      if (off.length) skipped.push({ id, why: `start state ${off.map((k) => `${k} "${t.state?.[k]}"`).join(', ')} not built yet (live or quiet only)` });
      else tasks.push(t);
    } else if (t.screen === 'summary') {
      if (SUMMARY_RIDES[t.state?.ride]) tasks.push(t);
      else skipped.push({ id, why: `summary ride "${t.state?.ride}" not built yet (strap only)` });
    } else if (t.screen !== 'live') skipped.push({ id, why: `screen "${t.screen}" not built yet (live, start, summary)` });
    else if (!Number.isFinite(t.state?.at)) skipped.push({ id, why: 'no ride second (state.at)' });
    else if (extra.length) skipped.push({ id, why: `state option ${extra.join(', ')} not built yet` });
    else tasks.push(t);
  }
  return { tasks, skipped };
}

/**
 * The live state with the text screens' defaults filled in (screens.mjs liveScreen), on the view a ride opens on.
 * view: a view id (views.js), or 'workout' as the bank names that one.
 * @param {object} state a task's state
 */
export function liveState(state) {
  const { plan = 'vo2', mode = 'power', persona = 'steady', at, profile = 'owner', view = 'overview', seed = 7, heart } = state;
  return { plan, mode, persona, at, profile, view, seed, ...(heart ? { heart } : {}) }; // heart: a hot heart the task asks for (screens.mjs)
}

/** One key per distinct state, so two tasks on the same screen share one ride. @param {object} state */
export const stateKey = (state) => JSON.stringify(liveState(state));

/**
 * A task's state as the harness drives it: the live state with its defaults; on the start screen the
 * two sensors' states over the new rider's numbers; after a ride, the ride its summary comes from.
 * @param {{screen: string, state: object}} task
 */
export function screenState(task) {
  const st = task.state ?? {};
  if (task.screen === 'start') return { plan: 'vo2', mode: 'power', profile: st.profile ?? 'new', hr: st.hr, power: st.power };
  if (task.screen === 'summary') return { ...SUMMARY_RIDES[st.ride], profile: st.profile ?? 'owner', ride: st.ride };
  return liveState(st);
}

/**
 * localStorage seeds that put the app in this state before it boots.
 * @param {object} state a task's state
 * @param {'day'|'night'} theme
 * @returns {Record<string, string>}
 */
export function seedStorage(state, theme) {
  const s = liveState(state);
  const p = PROFILES[s.profile];
  const anchors = { hr: p.maxHr, power: p.ftp, ...(p.lthr ? { lthr: p.lthr } : {}) };
  // the owner's numbers are his own (dated); the new rider's are the app's starting guesses (no date)
  const anchorsAt = s.profile === 'owner' ? { power: '2026-12-01', lthr: '2026-12-01' } : {};
  return {
    'ride-coach:coach': JSON.stringify({ mode: s.mode, bands: { ...DEFAULT_BAND }, anchors, anchorsAt }),
    'ride-coach:plan': s.plan,
    'ride-coach:theme': theme,
    'ride-coach:view': s.view === 'workout' ? 'all' : s.view,
    'ride-coach:view-first': 'overview', // a version from before Dec 23 moved a phone to its new first view once; this one has moved
    'ride-coach:device:hr': 'px-hr',
    'ride-coach:device:power': 'px-power',
  };
}

/** What the harness rides: persona, plan, second, profile numbers and the coached band. @param {object} state */
export function rideSpec(state) {
  const s = liveState(state);
  const p = PROFILES[s.profile];
  return { at: s.at, persona: s.persona, seed: s.seed, plan: s.plan, mode: s.mode, ftp: p.ftp, maxHr: p.maxHr, lthr: p.heartLthr, heart: s.heart ?? {}, band: DEFAULT_BAND[s.mode] };
}

/**
 * The shots to take: one ride per distinct state and theme, each written
 * under every task that uses it.
 * @param {object[]} tasks @param {string[]} themes
 * @returns {Array<{key: string, theme: string, state: object, files: string[], tasks: string[]}>}
 */
export function shotPlan(tasks, themes = THEMES) {
  const out = new Map();
  for (const t of tasks) {
    for (const theme of themes) {
      const screen = t.screen ?? 'live';
      const key = `${screen}|${JSON.stringify(screenState({ ...t, screen }))}|${theme}`;
      if (!out.has(key)) out.set(key, { key, screen, theme, state: screenState({ ...t, screen }), files: [], tasks: [] });
      const shot = out.get(key);
      shot.tasks.push(t.id);
      shot.files.push(`${t.id}-${theme}.png`);
    }
  }
  return [...out.values()];
}

/**
 * Which of a task's evidence groups show in the page's text (one alternative
 * per group, case-insensitive), as tools/ux-eval/evidence.mjs checks the text render.
 * @param {object} task @param {string} text the page's visible text
 * @returns {{ok: boolean, missing: string[][]}}
 */
export function evidenceOn(task, text) {
  const missing = (task.evidence ?? []).filter((group) => !group.some((re) => new RegExp(re, 'i').test(text)));
  return { ok: missing.length === 0, missing };
}

/**
 * The manifest: what was shot, from which commit, and how each shot checked.
 * @param {{commit: string, tasks: object[], skipped: object[], shots: object[]}} o
 */
export function manifest({ commit, tasks, skipped, shots }) {
  return {
    version: 1,
    commit,
    viewport: VIEWPORT,
    timeZone: TZ,
    about: 'Phone screenshots of each task\'s screen state from the real app (tools/pixel-eval). One PNG per task and theme. `checks` is the task\'s evidence against the whole page\'s text, `inView` against the text on the first screen (no scrolling); both for the builder only, never shown to riders.',
    skipped,
    tasks: tasks.flatMap((t) => shots.filter((s) => s.tasks.includes(t.id)).map((s) => ({
      id: t.id,
      theme: s.theme,
      file: s.files[s.tasks.indexOf(t.id)],
      state: s.state,
      ok: Boolean(s.ok),
      clock: s.clock ?? null,
      heard: s.heard ?? [],
      checks: s.text == null ? null : evidenceOn(t, s.text),
      inView: s.inView == null ? null : { ...evidenceOn(t, s.inView), text: s.inView },
      error: s.error ?? null,
      ms: s.ms ?? null,
    }))),
  };
}

// --- driving Chrome (minimal copy of tools/e2e/run.mjs's launch and DevTools client) ---

function launch(chrome) {
  const profile = mkdtempSync(join(tmpdir(), 'domestique-px-'));
  const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--mute-audio', '--hide-scrollbars', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
  const exited = new Promise((r) => proc.once('exit', r));
  const stop = async () => {
    proc.kill('SIGKILL');
    await Promise.race([exited, new Promise((r) => setTimeout(r, 3000))]);
    try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      /* a temp folder left behind is harmless */
    }
  };
  return new Promise((resolve, reject) => {
    let err = '';
    const t = setTimeout(() => reject(new Error(`Chrome gave no DevTools address: ${err.slice(-300)}`)), 20000);
    proc.stderr.on('data', (d) => {
      err += d;
      const m = /DevTools listening on (ws:\/\/\S+)/.exec(err);
      if (m) {
        clearTimeout(t);
        resolve({ ws: m[1], stop });
      }
    });
    proc.on('exit', (code) => reject(new Error(`Chrome exited (${code}): ${err.slice(-300)}`)));
  });
}

async function connect(url) {
  const ws = new WebSocket(url);
  let next = 1;
  const pending = new Map();
  const listeners = [];
  ws.onmessage = (e) => {
    const msg = JSON.parse(e.data);
    if (msg.id && pending.has(msg.id)) {
      const { resolve, reject } = pending.get(msg.id);
      pending.delete(msg.id);
      msg.error ? reject(new Error(msg.error.message)) : resolve(msg.result);
    } else if (msg.method) listeners.forEach((fn) => fn(msg));
  };
  await new Promise((resolve, reject) => {
    ws.onopen = resolve;
    ws.onerror = () => reject(new Error('DevTools socket failed'));
  });
  const send = (method, params = {}, sessionId) => {
    const id = next++;
    ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    return new Promise((resolve, reject) => pending.set(id, { resolve, reject }));
  };
  return { ws, send, listeners };
}

/**
 * The text a rider can see without scrolling: each visible text node whose box
 * sits at least half inside the phone's first screen, in page order.
 */
const IN_VIEW = `(() => {
  const out = [];
  const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
  const r = document.createRange();
  for (let n = w.nextNode(); n; n = w.nextNode()) {
    const t = n.textContent.trim();
    if (!t) continue;
    const el = n.parentElement;
    const cs = el && getComputedStyle(el);
    if (!cs || cs.visibility === 'hidden' || Number(cs.opacity) === 0) continue;
    r.selectNodeContents(n);
    const b = r.getBoundingClientRect();
    if (!b.width || !b.height) continue;
    const mid = b.top + b.height / 2;
    if (mid < 0 || mid > innerHeight || b.right < 0 || b.left > innerWidth) continue;
    out.push(t);
  }
  return out.join(' ');
})()`;

/** Ride one state in a fresh profile and photograph it. */
async function shoot(cdp, base, shot, out) {
  const t0 = Date.now();
  const { browserContextId } = await cdp.send('Target.createBrowserContext', { disposeOnDetach: true });
  try {
    const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
    const s = (m, p) => cdp.send(m, p, sessionId);
    const errors = [];
    cdp.listeners.push((m) => {
      if (m.sessionId === sessionId && m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description?.split('\n')[0] ?? m.params.exceptionDetails?.text ?? 'error');
    });
    await Promise.all(['Runtime.enable', 'Page.enable'].map((m) => s(m)));
    await s('Emulation.setDeviceMetricsOverride', VIEWPORT);
    await s('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
    await s('Emulation.setUserAgentOverride', { userAgent: UA, platform: 'Linux armv8l' });
    await s('Emulation.setTimezoneOverride', { timezoneId: TZ });
    await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] });
    await s('Page.addScriptToEvaluateOnNewDocument', { source: harnessSource({ epoch: EPOCH, storage: seedStorage(shot.state, shot.theme) }) });
    const evaluate = async (expression) => {
      const r = await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
      if (r.exceptionDetails) throw new Error(`page: ${r.exceptionDetails.exception?.description?.split('\n')[0] ?? r.exceptionDetails.text}`);
      return r.result.value;
    };
    await s('Page.navigate', { url: `${base}ride.html` });
    for (let i = 0; !(await evaluate('Boolean(window.__px?.booted)').catch(() => false)); i++) {
      if (i > 100) throw new Error('the app did not boot in 20 s');
      await new Promise((r) => setTimeout(r, 200));
    }
    const rode = await drive(evaluate, shot);
    await new Promise((r) => setTimeout(r, 300)); // paint
    const text = await evaluate('document.body.innerText');
    const inView = await evaluate(IN_VIEW);
    const { data } = await s('Page.captureScreenshot', { format: 'png' });
    const png = Buffer.from(data, 'base64');
    for (const f of shot.files) writeFileSync(join(out, f), png);
    const pageErrors = [...errors, ...(await evaluate('window.__px.errors'))];
    return { ...shot, ok: pageErrors.length === 0, clock: rode.clock, heard: rode.heard, text, inView, error: pageErrors[0] ?? null, ms: Date.now() - t0 };
  } catch (err) {
    return { ...shot, ok: false, error: err.message, ms: Date.now() - t0 };
  } finally {
    await cdp.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
  }
}

/** Hold Stop for 1.3 s on the virtual clock, as a rider would, then bring the summary into view. */
const STOP_AND_SHOW = `(async () => { const b = document.getElementById('start');
  b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })); await window.__px.advance(1300, 50);
  b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true })); await window.__px.advance(1500, 50);
  document.querySelector('[data-finish-act="story"]')?.click(); // the finish screen comes first (src/finish.js)
  document.getElementById('summary')?.scrollIntoView({ behavior: 'instant', block: 'start' }); await window.__px.advance(300, 16);
  return { clock: document.getElementById('clock')?.textContent ?? null, heard: [] }; })()`;

/**
 * Put the booted page into the shot's state: ride to the second (live), feed the preflight (start), or
 * ride the summary's ride and stop (summary). Resolves {clock, heard}.
 */
async function drive(evaluate, shot) {
  if (shot.screen === 'start') {
    const live = ['hr', 'power'].filter((k) => shot.state[k] === 'live');
    await evaluate(`window.__px.sensors(${JSON.stringify({ live, secs: 9 })})`);
    return { clock: null, heard: [] };
  }
  if (shot.screen === 'summary') {
    await evaluate(`window.__px.ride(${JSON.stringify({ ...rideSpec(shot.state), quiet: shot.state.quiet })})`);
    return evaluate(STOP_AND_SHOW);
  }
  return evaluate(`window.__px.ride(${JSON.stringify(rideSpec(shot.state))})`);
}

/** Run `fn` over `items`, `n` at a time. */
async function pool(items, n, fn) {
  const out = [];
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, items.length) }, async () => {
    while (i < items.length) {
      const k = i++;
      out[k] = await fn(items[k]);
    }
  }));
  return out;
}

/**
 * Shoot the selected tasks.
 * @param {{ids?: string[], out?: string, themes?: string[], bank?: string, chrome?: string|null, concurrency?: number}} o
 */
export async function shootAll({ ids, out = fileURLToPath(new URL('./out/', import.meta.url)), themes = THEMES, bank: bankFile, chrome = findChrome(), concurrency = 4 } = {}) {
  if (!chrome) return { skipped: 'no Chrome found (install Chrome or set CHROME=/path/to/chrome); nothing was shot' };
  const bank = loadBank(bankFile ? resolve(bankFile) : undefined);
  const { tasks, skipped } = selectTasks(bank, ids);
  mkdirSync(out, { recursive: true });
  const t0 = Date.now();
  const local = await serve();
  const browser = await launch(chrome);
  const cdp = await connect(browser.ws);
  try {
    const shots = await pool(shotPlan(tasks, themes), concurrency, (shot) => shoot(cdp, local.url, shot, out));
    const m = manifest({ commit: await commitOf(), tasks, skipped, shots });
    writeFileSync(join(out, 'manifest.json'), `${JSON.stringify(m, null, 2)}\n`);
    return { ok: shots.every((x) => x.ok), out, ms: Date.now() - t0, manifest: m };
  } finally {
    cdp.ws.close();
    await browser.stop();
    local.close();
  }
}

async function commitOf() {
  const { execFileSync } = await import('node:child_process');
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'unknown';
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  const r = await shootAll({ ids: opt('--ids')?.split(','), out: opt('--out'), themes: opt('--themes')?.split(','), bank: opt('--bank') });
  if (r.skipped) {
    console.log(`pixel-eval skipped: ${r.skipped}.`);
    process.exit(0);
  }
  for (const t of r.manifest.tasks) {
    const where = (c, label) => (c.ok ? `evidence ${label}` : `evidence not ${label}: ${c.missing.map((g) => g[0]).join('; ')}`);
    const ev = t.checks ? `${where(t.checks, 'on page')}, ${where(t.inView, 'on first screen')}` : '';
    console.log(`${t.ok ? 'shot' : 'FAIL'}  ${t.file}  clock ${t.clock ?? '-'}  ${ev}${t.error ? `  ${t.error}` : ''}`);
  }
  for (const s of r.manifest.skipped) console.log(`skip  ${s.id}  ${s.why}`);
  // one JSON line per shot, so a run's log alone says what each screen showed and said
  for (const t of r.manifest.tasks) console.log(JSON.stringify({ file: t.file, clock: t.clock, heard: t.heard, firstScreen: t.inView?.text ?? null }));
  console.log(`${r.manifest.tasks.length} shots in ${r.ms} ms -> ${r.out}`);
  process.exit(r.ok ? 0 : 1);
}
