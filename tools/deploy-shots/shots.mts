/**
 * Deploy shots, the camera: render the fixed screens (plan.mts SCREENS) of
 * one checkout of the app in headless Chrome as the owner's Pixel 6, from seeded
 * synthetic states, so a deploy's before and after can be compared pixel
 * for pixel.
 *
 * The app is served from the given checkout (an old commit's worktree, or
 * the new one), but `/tools/` is served from this checkout, so the pixel
 * riders' harness (tools/pixel-eval/harness.mts) and replay riders drive
 * old and new the same way. version.json is fixed, so the build stamp
 * doesn't differ; Math.random is seeded; time is virtual (Dec 18, 2026,
 * 5 PM Central), parked by __px.hold() once the page boots so no shot
 * depends on the runner's speed (P-225). No real account or ride: the owner profile is the text
 * screens' synthetic one and Settings reads the ?mock=icu fixtures.
 *
 * Screens: start (sensors linked, before a ride), start-strap (a new rider with
 * only a strap, the whole start screen), focus (the view a ride opens on,
 * Overview, in 5 × 3 VO2, 1:30 into rep 1), rest (1:30 into the first rest), stopped (right after Stop: the finish screen),
 * summary (the whole after-ride card), settings (Settings opened, intervals.icu
 * connected in mock mode), lab (Settings with Experiments open), strength (strength.html), and the "Show me a
 * ride" demo (show.ts) at 0:15 (warm-up), 0:54 (the end of interval 1) and
 * 1:58 (the end of interval 2, its hardest moment), on the owner's numbers;
 * Workout, Loop, Dial and the group ride (pretend partner) at the focus moment, with an experiment on the
 * beaker's list and a quick choice (lab-list, lab-choice), and focus coached by heart rate (P-318); a workout on the lifting page, state by state (lift.mts); the front door, and
 * the dinner game at four moments.
 */
import { spawn } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { existsSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { basename, dirname, extname, join, normalize, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { onDisk, served } from '../ts/js.mts';
import { harnessSource } from '../pixel-eval/harness.mts';
import { seedStorage, rideSpec, VIEWPORT, EPOCH, TZ } from '../pixel-eval/shoot.mts';
import { PIXEL_6 } from '../e2e/devices.mts';
import { liftJob, liftTapsJob, liftStorage, LIFT_SCREENS } from './lift.mts';

const TOOLS_ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };
const UA = PIXEL_6.userAgent;
/** The ride the live screens come from: the text screens' owner, 5 × 3 VO2, steady rider. */
export const RIDE = { plan: 'vo2', mode: 'power', persona: 'steady', profile: 'owner', view: 'overview', seed: 7 };
/** Seconds into that ride: 1:30 into rep 1 (it starts at 10:00) and 1:30 into the rest after it. */
export const AT = { focus: 690, rest: 870 };
/** Seconds into the Show me ride: warm-up, the last second of interval 1, the last seconds of interval 2. */
export const SHOW_AT = { warmup: 15, effort: 54, end: 118 };
/** Extra captures to wait for two identical frames in a row before taking the last one anyway. */
const STABLE_TRIES = 5;
/** The tallest clip, in CSS pixels, for screens shot whole (summary, settings). */
const MAX_CLIP = 3200;
/** Finish finite animations, park endless ones (spinners) at their first frame, hide the caret. */
const FREEZE = `(() => { for (const a of document.getAnimations()) { try { if (a.effect?.getComputedTiming?.().iterations === Infinity) { a.pause(); a.currentTime = 0; } else a.finish(); } catch {} }
  if (!document.getElementById('ds-freeze')) { const st = document.createElement('style'); st.id = 'ds-freeze'; st.textContent = '*{caret-color:transparent !important;scroll-behavior:auto !important}'; document.head.append(st); }
  return true; })()`;
const SEEDED_RANDOM = '(() => { let s = 20261218; Math.random = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296); })();';

/**
 * The app files (/src/...) that this checkout's tools served in the page
 * import, followed from the replay riders (the harness's one tools import):
 * e.g. /src/heart-model.js. An old checkout may lack one (6746b9f's before
 * had no heart-model.ts), so the server falls back to this checkout's copy
 * for these, and only these: the old app's own files never change.
 * @returns paths from the site root
 */
export function toolSrcDeps(toolsRoot: string = TOOLS_ROOT): Set<string> {
  const out = new Set<string>();
  const seen = new Set();
  const walk = (rel) => {
    if (seen.has(rel)) return;
    seen.add(rel);
    const file = join(toolsRoot, rel);
    if (!existsSync(file)) return;
    const src = readFileSync(file, 'utf8');
    for (const m of src.matchAll(/^\s*(?:import|export)\s[^'"]*?from\s*['"](\.{1,2}\/[^'"]+)['"]/gm)) {
      const dep = normalize(join(rel, '..', m[1])).split(sep).join('/');
      if (dep.startsWith('/src/')) out.add(dep);
      walk(dep);
    }
  };
  walk('/tools/replay/riders.mts');
  return out;
}

/**
 * Which file answers a request: /tools/ from this checkout, the rest from
 * `root`, except a tools dependency (toolSrcDeps) the checkout lacks, which
 * comes from this checkout. Null when outside both or missing.
 * @param root the app checkout @param rel request path
 * */
export function fileFor(root: string, rel: string, { toolsRoot = TOOLS_ROOT, deps = toolSrcDeps(toolsRoot) }: {toolsRoot?: string, deps?: Set<string>} = {}): string|null {
  const pick = (base) => {
    let file = normalize(join(base, rel));
    if (!file.startsWith(normalize(base + sep)) && file !== normalize(base)) return null;
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (basename(file) === 'ride.html' && !existsSync(file)) file = join(dirname(file), 'index.html'); // before ADR 0057 the ride page was the bare address
    return onDisk(file);
  };
  if (rel.startsWith('/tools/')) return pick(toolsRoot);
  return pick(root) ?? (deps.has(normalize(rel).split(sep).join('/').replace(/\.(m?)js$/, '.$1ts')) ? pick(toolsRoot) : null);
}

/**
 * Serve `root`, with /tools/ (and what it imports from /src/, if `root`
 * lacks it) from this checkout and a fixed version.json.
 * */
export function serveCheckout(root: string): Promise<{url: string, close: () => void}> {
  const deps = toolSrcDeps();
  const server = createServer((req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    if (rel === '/version.json') return res.writeHead(200, { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }).end('{"version":"deploy-shots"}');
    const file = fileFor(root, rel, { deps });
    if (!file) return res.writeHead(404).end();
    res.writeHead(200, { 'Content-Type': TYPES[extname(file).replace('ts', 'js')] ?? 'application/octet-stream', 'Cache-Control': 'no-store' });
    res.end(served(file));
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, close: () => server.close() })));
}

function launch(chrome): Promise<{ws: string, stop: () => Promise<void>}> {
  const profile = mkdtempSync(join(tmpdir(), 'domestique-ds-'));
  const proc = spawn(chrome, ['--headless=new', '--no-sandbox', '--disable-gpu', '--no-first-run', '--no-default-browser-check', '--mute-audio', '--hide-scrollbars', '--font-render-hinting=none', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'] });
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

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

/** Open a fresh phone tab with the harness in place; returns helpers. */
async function tab(cdp, theme, storage) {
  const { browserContextId } = await cdp.send('Target.createBrowserContext', { disposeOnDetach: true });
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', browserContextId });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const s = (m, p?) => cdp.send(m, p, sessionId);
  await Promise.all(['Runtime.enable', 'Page.enable'].map((m) => s(m)));
  await s('Emulation.setDeviceMetricsOverride', VIEWPORT);
  await s('Emulation.setTouchEmulationEnabled', { enabled: true, maxTouchPoints: 5 });
  await s('Emulation.setUserAgentOverride', { userAgent: UA, platform: 'Linux armv8l' });
  await s('Emulation.setTimezoneOverride', { timezoneId: TZ });
  await s('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }, { name: 'prefers-color-scheme', value: theme === 'night' ? 'dark' : 'light' }] });
  await s('Page.addScriptToEvaluateOnNewDocument', { source: SEEDED_RANDOM });
  await s('Page.addScriptToEvaluateOnNewDocument', { source: harnessSource({ epoch: EPOCH, storage }) });
  const evaluate = async (expression) => {
    const r = await s('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true });
    if (r.exceptionDetails) throw new Error(`page: ${r.exceptionDetails.exception?.description?.split('\n')[0] ?? r.exceptionDetails.text}`);
    return r.result.value;
  };
  /** Navigate; resolves 'ok', or 'missing' when the page is a 404. */
  const go = async (url) => {
    let status = 0;
    cdp.listeners.push((m) => {
      if (m.sessionId === sessionId && m.method === 'Network.responseReceived' && m.params.type === 'Document') status = m.params.response.status;
    });
    await s('Network.enable');
    await s('Page.navigate', { url });
    for (let i = 0; i < 100; i++) {
      await sleep(100);
      if (status && (await evaluate('document.readyState').catch(() => '')) !== 'loading') break;
    }
    return status === 404 ? 'missing' : 'ok';
  };
  /** Wait for the app's boot signal (older commits without one: its Start button after 10 s). */
  const booted = async () => {
    for (let i = 0; i < 75; i++) {
      if (await evaluate('Boolean(window.__px?.booted)').catch(() => false)) return;
      if (i >= 50 && (await evaluate('Boolean(document.getElementById("start"))').catch(() => false))) return;
      await sleep(200);
    }
    throw new Error('the app did not boot in 15 s');
  };
  /** Fonts in, and every CSS animation or transition at a fixed point (they run on real time, not the harness clock). */
  const settle = async () => {
    await evaluate('document.fonts ? document.fonts.ready.then(() => true) : true').catch(() => {});
    await evaluate(FREEZE).catch(() => {});
    await sleep(250);
    await evaluate(FREEZE).catch(() => {});
  };
  /** A viewport capture, repeated until two in a row match (a late paint, an async read landing): the stable frame. */
  const capture = async (params) => {
    const grab = async () => Buffer.from((await s('Page.captureScreenshot', params)).data, 'base64');
    let last = await grab();
    for (let i = 0; i < STABLE_TRIES; i++) {
      await sleep(150);
      const next = await grab();
      if (next.equals(last)) return next;
      last = next;
    }
    return last;
  };
  /** Screenshot the viewport, or the element matched by `sel` whole (from the top of the page). */
  const shot = async (sel) => {
    await settle();
    if (!sel) return capture({ format: 'png' });
    // measure until the box holds still: late layout above it (an async read, a font) would shift the crop
    const measure = () => evaluate(`(() => { const e = document.querySelector(${JSON.stringify(sel)}); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { x: 0, y: Math.max(0, Math.round(r.top + scrollY)), width: innerWidth, height: Math.min(${MAX_CLIP}, Math.ceil(r.height)) }; })()`);
    let box = await measure();
    for (let i = 0; i < 12 && box; i++) {
      await sleep(250);
      const again = await measure();
      if (JSON.stringify(again) === JSON.stringify(box)) break;
      box = again;
    }
    if (!box) return null;
    // one capture: a beyond-viewport capture resizes the page for a moment, so a second one can land on a
    // reflowed page (control run of 4702191: settings shifted 13 px); the box above is already held still
    const { data } = await s('Page.captureScreenshot', { format: 'png', captureBeyondViewport: true, clip: { ...box, scale: 1 } });
    return Buffer.from(data, 'base64');
  };
  const close = () => cdp.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {});
  const size = (metrics) => s('Emulation.setDeviceMetricsOverride', metrics);
  /** Run a script in the page before its own code. */
  const inject = (source) => s('Page.addScriptToEvaluateOnNewDocument', { source });
  return { evaluate, go, booted, shot, close, size, inject };
}

/** The summary's numbers as label -> value, read from the page. */
const NUMBERS = `(() => { const o = {}; const t = document.getElementById('sum-title'); if (t) o.title = t.textContent.trim();
  for (const st of document.querySelectorAll('#summary .stat')) { const k = st.querySelector('.k')?.textContent.trim(); const v = st.querySelector('.v')?.textContent.trim(); if (k) o[k] = v ?? ''; }
  return o; })()`;

/** Wait up to 5 s for something on a page that has no boot signal of its own. */
async function waitIn(t, expression): Promise<boolean> {
  for (let i = 0; i < 25; i++) {
    if (await t.evaluate(`Boolean(${expression})`).catch(() => false)) return true;
    await sleep(200);
  }
  return false;
}

/** Two made-up players who both want fajitas most (src/dinner/main.ts fills in the rest). */
const vote = (yum) => Object.fromEntries(['santafe', 'honeychicken', 'pizza', 'fajitas', 'wraps', 'meatballs', 'salmon', 'mac', 'minestrone', 'potatoes'].map((id) => [id, yum.includes(id) ? 2 : id === 'potatoes' ? 0 : 1]));
export const DINNER_PLAYED = { v: 1, step: 'result', players: [{ name: '', votes: vote(['fajitas', 'pizza']), never: ['olives'], meat: 'any', sec: 48 }, { name: '', votes: vote(['fajitas', 'salmon']), never: [], meat: 'any', sec: 52 }] };

type Shots = Record<string, Buffer|null>;
/** The jobs for one checkout and theme; each returns {screen: png|null} (+ numbers). */
const JOBS = {
  async ride(t, base) {
    await t.go(`${base}ride.html`);
    await t.booted();
    await t.evaluate(`window.__px.ride(${JSON.stringify(rideSpec({ ...RIDE, at: AT.focus }))})`);
    const out: Shots & { numbers?: Record<string, string> } = { focus: await t.shot() };
    await t.evaluate(`window.__px.advance(${(AT.rest - AT.focus) * 1000}).then(() => window.__px.advance(400, 16))`);
    out.rest = await t.shot();
    await t.evaluate(`(async () => { const b = document.getElementById('start');
      b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
      await window.__px.advance(1300, 50);
      b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true }));
      await window.__px.advance(1500, 50); scrollTo({ top: 0, behavior: 'instant' }); await window.__px.advance(200, 16); return true; })()`);
    out.stopped = await t.shot();
    await t.evaluate(`(async () => { document.querySelector('[data-finish-act="story"]')?.click(); await window.__px.advance(300, 16); return true; })()`); // a tap below the finish screen (src/finish.ts)
    out.summary = await t.shot('#summary');
    out.numbers = await t.evaluate(NUMBERS);
    return out;
  },
  async show(t, base) {
    await t.go(`${base}ride.html`);
    await t.booted();
    const at = async (sec, from) => t.evaluate(`window.__px.advance(${(sec - from) * 1000}, 100).then(() => { scrollTo({ top: 0, behavior: 'instant' }); return true; })`);
    // park the clock first (P-225): before this the page followed real time, so the show would start, and each
    // shot would land, a machine-speed-dependent moment later than SHOW_AT says
    await t.evaluate(`(() => { window.__px.hold(); document.getElementById('show-ride').click(); return true; })()`);
    await at(SHOW_AT.warmup, 0);
    const out = { 'demo-warmup': await t.shot() };
    await at(SHOW_AT.effort, SHOW_AT.warmup);
    out['demo-effort'] = await t.shot();
    await at(SHOW_AT.end, SHOW_AT.effort);
    out['demo-end'] = await t.shot();
    return out;
  },
  // The views the ride job doesn't cover (P-318: struck-through trace labels and a zone frame on a digit shipped
  // unseen): Workout, Loop and Dial at the focus moment, the group ride with the pretend partner, and heart-rate coaching.
  async views(t, base) {
    await t.go(`${base}ride.html`);
    await t.booted();
    await t.evaluate(`window.__px.ride(${JSON.stringify(rideSpec({ ...RIDE, at: AT.focus }))})`);
    const pill = (v) => t.evaluate(`(() => { document.querySelector('[data-view-pill="${v}"]')?.click(); scrollTo({ top: 0, behavior: 'instant' }); return window.__px.advance(2500, 100); })()`);
    await pill('lap');
    const track = await t.shot();
    await pill('dial');
    const dial = await t.shot();
    await pill('all');
    const out: Shots = { workout: await t.shot(), track, dial };
    await pill('overview');
    // with Quick choices on (its switch is in Settings since ADR 0068, on the Lab stop before that): the list the beaker
    // opens, then a quick choice in its spot; a commit from before the beaker (ADR 0064) has neither
    if (await t.evaluate(`Boolean(document.getElementById('lab-open') && document.querySelector('input[data-lab="pivots"]'))`)) {
      await t.evaluate(`document.querySelector('input[data-lab="pivots"]').click()`);
      await t.evaluate(`document.getElementById('lab-open').click()`);
      await t.evaluate('window.__px.advance(1500, 100)');
      out['lab-list'] = await t.shot();
      await t.evaluate(`(() => { (document.getElementById('lab-back') ?? document.getElementById('lab-done')).click(); document.getElementById('pivot').hidden = false; document.body.dataset.pivot = 'on';
        [['pivot-title', 'Reserve almost empty'], ['pivot-a', 'Rest now'], ['pivot-b', 'Push on']].forEach(([id, text]) => { document.getElementById(id).textContent = text; }); return window.__px.advance(1500, 100); })()`);
      out['lab-choice'] = await t.shot();
      await t.evaluate(`document.getElementById('pivot').hidden = true; document.body.dataset.pivot = 'off'`);
    }
    await t.evaluate(`(() => { document.querySelector('input[data-lab="partner"]')?.click(); return window.__px.advance(3000, 100); })()`);
    await pill('riders'); // the riders' own view since Dec 22
    out.group = await t.shot();
    return out;
  },
  async hr(t, base) {
    await t.go(`${base}ride.html`);
    await t.booted();
    await t.evaluate(`window.__px.ride(${JSON.stringify(rideSpec({ ...RIDE, mode: 'hr', at: AT.focus }))})`);
    return { 'focus-hr': await t.shot() };
  },
  // A ride with no workout, coached by heart rate, on Overview; then stopped, and the page loaded again before Save, with
  // something in the coach's report (a made-up line, since nobody talks here).
  async free(t, base) {
    await t.go(`${base}ride.html`);
    await t.booted();
    await t.evaluate(`window.__px.ride(${JSON.stringify(rideSpec({ ...RIDE, plan: 'steady', mode: 'hr', at: AT.focus }))})`);
    await t.evaluate(`(() => { document.querySelector('[data-view-pill="overview"]')?.click(); return window.__px.advance(2500, 100); })()`);
    const out: Shots = { free: await t.shot() };
    await t.evaluate(`(() => { const log = JSON.parse(localStorage.getItem('ride-coach:current-log'));
      localStorage.setItem('ride-coach:talk-log', JSON.stringify([{ kind: 'ride', at: Date.parse(log.startedAt), build: 'x', openMic: true, dropped: 0, lines: [[1000, 'heard', { text: 'lap' }]] }])); })()`);
    await t.go(`${base}ride.html?again`);
    await t.booted();
    await t.evaluate('window.__px.advance(1500, 50)');
    out.reopened = await t.shot();
    return out;
  },
  // A rider with only a strap (F-61): the strap reads, the pedals were never paired; the whole start screen,
  // so the shot shows where Start sits against the sensors and the workout list.
  async strap(t, base) {
    await t.go(`${base}ride.html`);
    await t.booted();
    await t.evaluate('window.__px.sensors({ live: ["hr"], secs: 9 }).then(() => true)');
    return { 'start-strap': await t.shot('body') };
  },
  async start(t, base) {
    await t.go(`${base}ride.html`);
    await t.booted();
    await sleep(1500);
    return { start: await t.shot() };
  },
  async settings(t, base) {
    await t.go(`${base}ride.html?mock=icu`);
    await t.booted();
    const sel = await t.evaluate(`(() => {
      if (document.querySelector('[data-in="prefs"]')) location.hash = 'prefs'; // its own page since ADR 0055; older builds have a fold
      let d = document.getElementById('icu')?.closest('details');
      if (!d) d = [...document.querySelectorAll('details.settings')].find((x) => /^\\s*Settings\\s*$/.test(x.querySelector('summary')?.textContent ?? ''));
      let top = null;
      while (d) { d.open = true; top = d; d = d.parentElement?.closest('details'); }
      if (!top) return null;
      top.id ||= 'ds-settings';
      top.scrollIntoView({ behavior: 'instant' });
      return '#' + top.id; })()`);
    await sleep(2500); // the mock intervals.icu read
    const settings = sel ? await t.shot(sel) : null;
    // Experiments open and every other group shut, as a rider finds it (ADR 0068); an older commit has no such group
    const lab = await t.evaluate(`(() => { const xp = document.getElementById('set-lab'); if (!xp) return false;
      document.querySelectorAll('details.set-group').forEach((d) => { d.open = d === xp; });
      xp.scrollIntoView({ behavior: 'instant', block: 'center' }); return true; })()`);
    return { settings, lab: lab ? await t.shot() : null };
  },
  /** The front door, whole. */
  async apps(t, base) {
    if ((await t.go(`${base}index.html`)) === 'missing' || !(await waitIn(t, `document.querySelector('#apps a')`))) return { apps: null };
    return { apps: await t.shot() };
  },
  /** The dinner game: its first screen, a picture to vote on, the match for two made-up players, and ordering it instead. */
  async dinner(t, base) {
    const none = { 'dinner-start': null, 'dinner-play': null, 'dinner-match': null, 'dinner-out': null };
    if ((await t.go(`${base}dinner.html`)) === 'missing' || !(await waitIn(t, `document.querySelector('[data-act="begin"]')`))) return none;
    await sleep(1500); // the photos
    const out = { ...none, 'dinner-start': await t.shot() };
    await t.evaluate(`document.querySelector('[data-act="begin"]').click()`);
    out['dinner-play'] = await t.shot();
    await t.evaluate(`localStorage.setItem('domestique:dinner', ${JSON.stringify(JSON.stringify(DINNER_PLAYED))})`);
    await t.go(`${base}dinner.html`);
    if (!(await waitIn(t, `document.getElementById('w-delivery')`))) return out;
    await sleep(1500);
    out['dinner-match'] = await t.shot();
    await t.evaluate(`document.getElementById('w-delivery').click()`);
    out['dinner-out'] = await t.shot();
    return out;
  },
  lift: liftJob,
  liftTaps: liftTapsJob,
  async strength(t, base) {
    if ((await t.go(`${base}strength.html`)) === 'missing') return { strength: null };
    await sleep(1500);
    return { strength: await t.shot() };
  },
};

/** Which job makes each screen. */
export const JOB_OF = { ...Object.fromEntries(LIFT_SCREENS.map((k) => [k, k.startsWith('lift-taps') ? 'liftTaps' : 'lift'])), start: 'start', 'start-strap': 'strap', focus: 'ride', rest: 'ride', stopped: 'ride', summary: 'ride', settings: 'settings', strength: 'strength', apps: 'apps', 'dinner-start': 'dinner', 'dinner-play': 'dinner', 'dinner-match': 'dinner', 'dinner-out': 'dinner', 'demo-warmup': 'show', 'demo-effort': 'show', 'demo-end': 'show', workout: 'views', lab: 'settings', 'lab-list': 'views', 'lab-choice': 'views', group: 'views', 'focus-hr': 'hr', free: 'free', reopened: 'free', track: 'views', dial: 'views' };

/**
 * localStorage for the strap-only start (F-61): a new rider on a steady ride
 * coached by heart rate, who has paired only a strap, so the pedals stay
 * "Not connected" rather than paired and asleep.
 * */
export function strapStorage(theme: 'day'|'night') {
  const seed = seedStorage({ ...RIDE, plan: 'steady', mode: 'hr', profile: 'new' }, theme);
  delete seed['ride-coach:device:power'];
  return seed;
}

/** localStorage for a job: the owner on 5 × 3 VO2 with two known sensors; Settings also has a mock intervals.icu key. */
export function storageFor(job, theme) {
  if (job === 'strap') return strapStorage(theme);
  if (job === 'lift' || job === 'liftTaps') return liftStorage(job === 'lift');
  const seed = seedStorage(job === 'hr' ? { ...RIDE, mode: 'hr' } : RIDE, theme);
  if (job === 'free') return seedStorage({ ...RIDE, plan: 'steady', mode: 'hr' }, theme);
  if (job === 'settings') seed['ride-coach:icu'] = JSON.stringify({ athlete: 'mock', key: 'mock-key-not-real' });
  return seed;
}

/**
 * Shoot the screens of several checkouts.
 * @param o
 *   roots: label (before/after) -> checkout folder
 * @returns label -> "screen|theme" -> shot
 */
export async function shootCheckouts({ roots, screens, themes, chrome, concurrency = 4 }: {roots: Record<string, string>, screens: string[], themes: string[], chrome: string, concurrency?: number}): Promise<Record<string, Record<string, {png: Buffer|null, error?: string}> & {numbers?: Loose}>> {
  const servers = Object.fromEntries(await Promise.all(Object.entries(roots).map(async ([k, root]) => [k, await serveCheckout(root)] as const)));
  const browser = await launch(chrome);
  const cdp = await connect(browser.ws);
  const jobs = [...new Set(screens.map((s) => JOB_OF[s]))];
  const work = [];
  for (const label of Object.keys(roots)) for (const theme of themes) for (const job of jobs) work.push({ label, theme, job });
  const out: Awaited<ReturnType<typeof shootCheckouts>> = Object.fromEntries(Object.keys(roots).map((k) => [k, {}]));
  let i = 0;
  try {
    await Promise.all(Array.from({ length: Math.min(concurrency, work.length) }, async () => {
      while (i < work.length) {
        const { label, theme, job } = work[i++];
        const t = await tab(cdp, theme, storageFor(job, theme));
        try {
          const r = await JOBS[job](t, servers[label].url);
          for (const [screen, png] of Object.entries<Buffer|null>(r)) {
            if (screen === 'numbers') out[label].numbers = png;
            else if (screens.includes(screen)) out[label][`${screen}|${theme}`] = { png };
          }
        } catch (err) {
          for (const screen of screens.filter((s) => JOB_OF[s] === job)) out[label][`${screen}|${theme}`] = { png: null, error: err.message };
        } finally {
          await t.close();
        }
      }
    }));
  } finally {
    cdp.ws.close();
    await browser.stop();
    for (const s of Object.values(servers)) s.close();
  }
  return out;
}
