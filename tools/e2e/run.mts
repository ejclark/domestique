#!/usr/bin/env node
/**
 * End-to-end check of Domestique's core paths in headless Chrome, with no
 * owner, phone, account or shared browser in the loop.
 *
 *   npm run e2e                                  # local static server + headless Chrome
 *   npm run e2e -- --url https://ejclark.github.io/domestique/   # the live site, less what only a stand-in answers (liveToo)
 *   npm run e2e -- --only icu                    # scenarios whose name contains "icu"
 *   npm run e2e -- --part 2/4                    # a quarter of them: the gate has a machine for each (ADR 0105)
 *   npm run e2e -- --device all                  # Pixel 6 (default) and the Mac laptop
 *   npm run e2e -- --letters-late 2500           # our lettering comes so many ms late: is a check red for the letters that stand in meanwhile? (issue 277)
 *   npm run e2e -- --only laptop --shots shots   # keeps the pictures a scenario takes (as SHOTS=shots)
 *
 * Every page renders as a device from devices.mts: the owner's Pixel 6 in
 * Chrome by default (412 × 915 CSS px, DPR 2.625, touch, Android UA), the
 * MacBook Pro browser with --device mac or all (by hand; docs/e2e.md).
 *
 * Scenarios (each in a fresh, empty browser profile, six at a time):
 *   first run      the start screen a new rider sees: the first question, then the setup
 *   demo ride      ?smoke=1 rides the demo to the summary (src/smoke.ts)
 *   icu connect    ?mock=icu: Settings → intervals.icu connect and read from
 *                  the fixtures, no request reaches intervals.icu, then Copy
 *                  diagnostics gives a clean blob
 *   icu refused    ?mock=icu-401: a turned-down key says so in words
 *   laps by voice  "lap every ten minutes" and "undo that" change the setting with no call; Mark lap in Adjust
 *   talk (mock)    a made-up Claude key and a stand-in for Claude and the microphone: no Talk without a key; then
 *                  save and test, ride the demo, tap Talk, and hear the reply; nothing reaches api.anthropic.com
 *   a whole lift, a whole ride   start to saved, by voice, the page closed midway (pilot.mts, "The pilot rehearsal" in docs/e2e.md)
 *   what the phone already holds   a ride and lifts from the version before, opened by this one, and on a full phone (saved.mts)
 *   dinner game     two people on one phone, start to match, recipe, list and the map; then alone (dinner.mts)
 *   a new version   two stamped builds, one after the other: picked up on coming back, never mid-ride or mid-lift
 *   paused, every view   the sign, the clock that waits, no orders, and everything a finger could reach still there (paused.mts)
 *   a new version mid-ride   taken over a pause, by voice and by tap, and failing in three ways (swap.mts)
 *   lifting from the laptop   served by tools/local/, a change taken at a rest, the lift on the disk (laptop.mts)
 *   lifts from the laptop, on the phone   signed in once through a small window of the public site, a try left out, then by itself (lifts-across.mts)
 *   the phone test, start to verdict   a trial page for one phone, its reader made up (tools/hear/walk.mts, ADR 0119)
 *   two microphones, start to result   a trial page for one laptop, both made up (tools/hear/two-mics.mts, ADR 0140)
 *   how you say it, from talk to marks   a trial page: a made-up talk, its words plain and marked (tools/hear/how-said.mts, ADR 0144)
 *   think out loud, to the one question   a trial page: he talks, a made-up Claude answers, he cuts in, and says whether it got him (tools/hear/talk.mts, ADR 0151)
 *   signed in, back where it began     from each page with a way to sign in: that page again, and its spot says so (return.mts)
 *   the big screen   the page left open on the TV: shown by hand, held still, his words kept, nothing from outside (big-screen.mts)
 *   every lifting screen   each kind of moment of a workout at seven window sizes: a dozen words, nothing cut (lift-screens.mts)
 *   the mic       turned on, off or taken away in every lifting screen, nothing moves (lift-mic.mts)
 *   the mic, behind   a slow connection: every lifting screen on a laptop and a TV says it is catching up, and nothing moves for it (lift-behind.mts)
 *   phone's rest  every lift and 240 messy rests on a phone held upright: one place each, nothing over anything (lift-phone-rest.mts)
 *   Back comes back to the spot   every lifting screen left by Back or its own button: what was tapped stands where it stood (lift-back.mts)
 *   changes their gear   a piece out for today and for good, a new pair in their own words, what it does to the lifts, and the way back (lift-gear.mts)
 *   by key        every button of seven screens, in two walks, pressed by key: the place stays on it; Tab goes round a stopped workout; a box over the page takes it, holds it and gives it back (by-keys.mts)
 *   no words over words   every lifting screen at five wide sizes, its longest lines and its open questions among them: nothing over anything else, no button cut off (lift-wide.mts)
 *   on one pile   a workout with the menu open in every phase, the phone's line and each question up, two at a time: nothing over anything, and the weight can be changed (lift-pileups.mts)
 *   a tired lifter   the screens between two sets no other walk stands on, by voice and tap: words whole and alone, and "back" keeps the set (lift-between.mts)
 *   every day of Lifting   the first screen in every state: a workout, rest, done, missed, half done, another day, one taken in, at nine sizes (lift-day.mts)
 *   lifts first   the first screen of Lifting on a phone held upright: every kind of day, four sizes, all lifts and one large (lift-front.mts)
 *   the report    a whole workout by voice, twice: Done puts its whole report in the account, also when the signal was cut and the tab closed (report-sent.mts)
 *   the finish    every word on it whole, on day one and nine weeks in, three digits too; "Don't count this workout" in view, over nothing (lift-end.mts)
 *   one frame     the number, the name and the lifter keep their places through a whole workout, to its end (lift-frame.mts)
 *   the 3D lifter on a phone   soon there on a slow one, and never swapped for the figure being read (lifter-phone.mts)
 *   any file of the lifting page lost once   it loads again by itself and Start starts; one that stays lost gets one line (lost-file.mts)
 *   from the live version, mid-ride   a ride begun on what is live now goes on in this one (from-live.mts, ADR 0066)
 *
 * Drives Chrome over the DevTools protocol with Node's own WebSocket: no
 * packages. Without Chrome it prints a "skipped" line and exits 0, or 1 with
 * --require, which the deploy gate passes (set CHROME=/path/to/chrome). Prints one line per scenario and a JSON summary;
 * exits 1 when any scenario fails.
 */
import { spawn, execFileSync } from 'node:child_process';
import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { extname, join, normalize, sep } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { findSecrets } from '../../src/shape.ts';
import { partOf, shares } from './parts.mts';
import { emulate, pickDevices, PRIMARY, PAGE_HEIGHT } from './devices.mts';
import { holdsScenario } from './holds.mts';
import { liftPressesScenario, pressesScenario } from './presses.mts';
import { setsScenario } from './sets.mts';
import { easierDayScenario } from './easier-day.mts';
import { opensScenario } from './opens.mts';
import { saysScenario } from './says.mts';
import { readingsScenario } from './readings.mts';
import { rideBarScenario } from './ride-bar.mts';
import { nightRideScenario } from './night-ride.mts';
import { homeScenario } from './home.mts';
import { homeCutScenario } from './home-cut.mts';
import { killedScenario } from './killed.mts';
import { reportSentScenario } from './report-sent.mts';
import { homeSetsScenario, sameWorkoutScenario } from './home-sets.mts';
import { secondScreenScenario } from './second-screen.mts';
import { savedScenario } from './saved.mts';
import { todayScenario } from './today.mts';
import { appsScenario } from './apps.mts';
import { laptopScenario, looksScenario } from './laptop.mts';
import { hearScenario } from '../hear/walk.mts';
import { twoMicsScenario } from '../hear/two-mics.mts';
import { howSaidScenario } from '../hear/how-said.mts';
import { talkScenario } from '../hear/talk.mts';
import { liftsAcrossScenario } from './lifts-across.mts';
import { returnScenario } from './return.mts';
import { bigScreenScenario } from './big-screen.mts';
import { liftFrameScenario } from './lift-frame.mts';
import { liftMicScenarios, liftNothingScenario, liftStopScenario } from './lift-mic.mts';
import { liftBehindScenario } from './lift-behind.mts';
import { liftEndScenario } from './lift-end.mts';
import { liftFixCountScenario } from './lift-fix-count.mts';
import { liftEndsScenario } from './lift-ends.mts';
import { liftMotionScenario } from './lift-motion.mts';
import { oneSkinScenarios } from './one-skin.mts';
import { liftPlacesScenario } from './lift-places.mts';
import { liftTipsScenario } from './lift-tips.mts';
import { liftPairScenario, liftPairRestScenario, liftPairWideScenario } from './lift-pair.mts';
import { liftTopScenario } from './lift-top.mts';
import { liftFrontScenario } from './lift-front.mts';
import { liftBackScenario } from './lift-back.mts';
import { liftGearScenario } from './lift-gear.mts';
import { byKeysLiftScenario, byKeysScenario } from './by-keys.mts';
import { liftWideScenario } from './lift-wide.mts';
import { liftDayScenario } from './lift-day.mts';
import { liftLargeScenario } from './lift-large.mts';
import { liftPileupsScenario } from './lift-pileups.mts';
import { liftTapsScenario } from './lift-taps.mts';
import { liftBetweenScenario } from './lift-between.mts';
import { liftPhoneRestScenario } from './lift-phone-rest.mts';
import { liftWeightsScenario } from './lift-weights.mts';
import { liftRestWordsScenario } from './lift-rest-words.mts';
import { liftVisitsScenario } from './lift-visits.mts';
import { lifterPhoneScenario, lifterSwapScenario } from './lifter-phone.mts';
import { liftScreensScenario, liftScreensKnownScenario, liftHandsScenario, liftReloadScenario } from './lift-screens.mts';
import { lostFileScenario } from './lost-file.mts';
import { leftEarlyScenario } from './left-early.mts';
import { dinnerScenario } from './dinner.mts';
import { liftScenario, rideScenario, hushScenario } from './pilot.mts';
import { updateScenario } from './update.mts';
import { fromLiveLiftScenario, fromLiveScenario } from './from-live.mts';
import { releaseShotsScenario } from './release-shots.mts';
import { labScenario } from './lab.mts';
import { notebook } from '../pieces/note.mts';
import { pausedScenario } from './paused.mts';
import { sensorViewsScenario } from './sensor-views.mts';
import { onDisk, served } from '../ts/js.mts';
import { swapScenario, swapFailsScenario, swapBareScenario, swapDemoScenario } from './swap.mts';

const ROOT = fileURLToPath(new URL('../..', import.meta.url));
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.svg': 'image/svg+xml', '.png': 'image/png', '.webp': 'image/webp', '.webmanifest': 'application/manifest+json', '.ico': 'image/x-icon' };

/**
 * The Chrome to drive: $CHROME if set (even when missing, so a test can force
 * a skip), else the first of the usual names on PATH. Null when none.
 * */
export function findChrome(env: NodeJS.ProcessEnv = process.env): string|null {
  if (env.CHROME !== undefined) return env.CHROME && existsSync(env.CHROME) ? env.CHROME : null;
  for (const name of ['google-chrome', 'google-chrome-stable', 'chromium', 'chromium-browser', 'chrome']) {
    try {
      const path = execFileSync('which', [name], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
      if (path) return path;
    } catch {
      /* not on PATH */
    }
  }
  return null;
}

/**
 * A static file server for the repo root on a free port (no build step: the
 * page runs from source; version.json, which the build writes, is made up
 * from the checkout's commit). Refuses paths outside the root.
 * */
export function serve(root: string = ROOT, headers = {}, port = 0): Promise<{url: string, close: () => void, down: (on: boolean) => void, slow: (ms: number) => void}> {
  let down = false; // no signal, for a test that wants none
  let slow = 0; // ms before each answer
  const server = createServer((req, res) => (down ? req.socket.destroy() : slow ? setTimeout(answer, slow, req, res) : answer(req, res)));
  const answer = (req, res) => {
    const rel = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    let file = normalize(join(root, rel));
    if (!file.startsWith(normalize(root + sep)) && file !== normalize(root)) return res.writeHead(403).end();
    if (existsSync(file) && statSync(file).isDirectory()) file = join(file, 'index.html');
    if (rel === '/ride.html' && !existsSync(file)) file = join(root, 'index.html'); // a checkout from before ADR 0057
    if (rel === '/version.json' && !existsSync(file)) return res.writeHead(200, { 'Content-Type': 'application/json' }).end(JSON.stringify({ version: `local ${localSha(root)}` })); // the build makes it on Pages
    const disk = onDisk(file); if (!disk) return res.writeHead(404).end();
    res.writeHead(200, { ...headers, 'Content-Type': TYPES[extname(file)] ?? 'application/octet-stream', 'Cache-Control': process.env.AS_RELEASED ? 'max-age=600' : 'no-store' }); // as GitHub Pages says it: after a no-store Chrome won't always keep a page for the way back
    res.end(served(disk));
  };
  return new Promise((resolve, reject) => server.once('error', reject).listen(port, '127.0.0.1', () => resolve({ url: `http://127.0.0.1:${(server.address() as AddressInfo).port}/`, close: () => server.close(), down: (on) => { down = on; }, slow: (ms) => { slow = ms; } })));
}

/** The checkout's short commit, for the local build stamp. */
function localSha(root) {
  try {
    return execFileSync('git', ['-C', root, 'rev-parse', '--short', 'HEAD'], { encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] }).trim();
  } catch {
    return 'unknown';
  }
}

/**
 * Start headless Chrome with a throwaway profile; resolves its DevTools socket URL. A machine just handed to us can take longer
 * than that to load Chrome the first time, and then nothing was checked at all (night of Dec 26): it is started once more, by now read from disk.
 */
/** solid: with 3D, drawn by the processor. */
/** A browser that runs: where it listens, and two ways to end it. */
export type Browser = { ws: string, stop: () => Promise<void>, kill: () => Promise<unknown> };
export const launch = (chrome: string, o?: Parameters<typeof start>[1]): Promise<Browser> => start(chrome, o).catch(() => start(chrome, o));

/** profile: a folder of the caller's own, used again after the browser was killed and theirs to delete. */
function start(chrome: string, { profile: own, solid = false }: { profile?: any; solid?: boolean } = {}) {
  const profile = own ?? mkdtempSync(join(tmpdir(), 'domestique-e2e-'));
  const proc = spawn(chrome, ['--headless=new', '--no-sandbox', ...(solid ? ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] : ['--disable-gpu']), '--no-first-run', '--no-default-browser-check', '--mute-audio', '--remote-debugging-port=0', `--user-data-dir=${profile}`, 'about:blank'], { stdio: ['ignore', 'ignore', 'pipe'], detached: Boolean(own) });
  const exited = new Promise((r) => proc.once('exit', r));
  /** Kill Chrome, wait for it to let go of the profile, then delete the profile. */
  const stop = async () => {
    proc.kill('SIGKILL');
    await Promise.race([exited, new Promise((r) => setTimeout(r, 3000))]);
    if (!own) try {
      rmSync(profile, { recursive: true, force: true, maxRetries: 5, retryDelay: 200 });
    } catch {
      /* a temp folder left behind is harmless */
    }
  };
  return new Promise<Browser>((resolve, reject) => {
    let err = '';
    const t = setTimeout(() => stop().then(() => reject(new Error(`Chrome gave no DevTools address: ${err.slice(-300)}`))), 20000);
    proc.stderr.on('data', (d) => {
      err += d;
      const m = /DevTools listening on (ws:\/\/\S+)/.exec(err);
      if (m) {
        clearTimeout(t);
        resolve({ ws: m[1], stop, kill: () => { try { process.kill(-proc.pid, 'SIGKILL'); } catch { /* already gone */ } return exited; } });
      }
    });
    proc.on('exit', (code) => reject(new Error(`Chrome exited (${code}): ${err.slice(-300)}`)));
  });
}

/** Where the pages' lettering comes from. Until it is there the machine's own stands in, and on GitHub's that is far wider than a phone's or a Mac's. */
const LETTERS = 'https://fonts.gstatic.com/';
const LETTERS_LATE_MS = process.argv.includes('--letters-late') ? Number(process.argv[process.argv.indexOf('--letters-late') + 1]) || 0 : 0;

/** In-page: every weight of our lettering fetched, also those no word in sight asks for yet, since a check may draw the next words itself. What comes back is what never came. `fonts.ready` alone won't do: before the first word is laid out it is ready, with nothing fetched. */
const ALL_LETTERS = `(async () => {
  const ours = [...new Set([...document.fonts].map((f) => f.weight + ' 16px ' + f.family))];
  const came = await Promise.all(ours.map((f) => document.fonts.load(f).then((got) => (got.length ? '' : f), () => f)));
  return ours.length ? came.filter(Boolean) : ['not even its names'];
})()`;

/** A minimal DevTools protocol client over one browser socket (flat sessions). */
/** The lifting page as a check opens it begins a workout without the two minutes before it, as somebody who switched them off has it: what it checks comes after them. `page(device, { warmUp: true })` has them. After any seed that clears the storage, before the page's own scripts. */
export const NO_WARM_UP = `document.addEventListener('readystatechange', () => { try { if (document.readyState === 'interactive' && /\\/strength/.test(location.pathname) && !localStorage.getItem('domestique:strength:warm-up')) localStorage.setItem('domestique:strength:warm-up', 'off'); } catch { /* a page with no storage */ } });`;
/** What the browser says on the line, answers and events alike. */
type Said = { id?: number, method?: string, params?: Loose, result?: Loose, error?: { message: string }, sessionId?: string };
export class Cdp {
  declare ws: WebSocket; declare next: number; declare longest: Map<string, { ms: number, asked: string }>; declare pending: Map<number, { resolve: (r: Loose) => void, reject: (e: Error) => void, sessionId?: string, asked: string }>; declare listeners: ((m: Said) => void)[];
  static open(url: string): Promise<Cdp> {
    const c = new Cdp();
    c.ws = new WebSocket(url);
    c.next = 1;
    c.pending = new Map();
    c.longest = new Map(); // by page, the one answer it waited longest for
    c.listeners = [];
    c.ws.onmessage = (e) => {
      const msg = JSON.parse(e.data);
      if (msg.id && c.pending.has(msg.id)) {
        const { resolve, reject } = c.pending.get(msg.id);
        c.pending.delete(msg.id);
        msg.error ? reject(new Error(`${msg.error.message}`)) : resolve(msg.result);
      } else if (msg.method) c.listeners.forEach((fn) => fn(msg));
    };
    return new Promise((resolve, reject) => {
      c.ws.onopen = () => resolve(c);
      c.ws.onerror = () => reject(new Error('DevTools socket failed'));
    });
  }

  send(method: string, params: Loose = {}, sessionId?: string): Promise<Loose> {
    const id = this.next++;
    this.ws.send(JSON.stringify({ id, method, params, ...(sessionId ? { sessionId } : {}) }));
    const asked = `${method} ${String(params?.expression ?? params?.url ?? '').slice(0, 90)}`, at = Date.now();
    return new Promise<Loose>((resolve, reject) => this.pending.set(id, { resolve, reject, sessionId, asked })).finally(() => {
      const ms = Date.now() - at;
      if (ms > (this.longest.get(sessionId)?.ms ?? 0)) this.longest.set(sessionId, { ms, asked });
    });
  }

  /** A fresh, empty browser context with one page rendered as `device`, its errors, requests and what never loaded collected. beside: another page, to be a second tab of the same browser; kept: in the browser's own profile, which outlives it. */
  async page(device?, { beside, kept, warmUp = false }: { beside?: any; kept?: any; warmUp?: boolean } = {}) {
    const browserContextId = kept ? undefined : beside?.context ?? (await this.send('Target.createBrowserContext', { disposeOnDetach: true })).browserContextId;
    const { targetId } = await this.send('Target.createTarget', { url: 'about:blank', browserContextId });
    const { sessionId } = await this.send('Target.attachToTarget', { targetId, flatten: true });
    const errors = [];
    const requests = [];
    const unkept = []; // why this Chrome loaded a page again on the way back, where it could have kept it as it was
    const lost = []; // "429 https://…": what a server turned away, or the network dropped
    const asked = new Map();
    this.listeners.push((m) => {
      if (m.sessionId !== sessionId) return;
      // a page that crashed answers nothing more: what waits for it is told so, or the whole run waits in silence
      if (m.method === 'Inspector.targetCrashed') { errors.push('the page crashed'); for (const [id, w] of this.pending) if (w.sessionId === sessionId) { this.pending.delete(id); w.reject(new Error('the page crashed')); } }
      if (m.method === 'Runtime.exceptionThrown') errors.push(m.params.exceptionDetails?.exception?.description?.split('\n')[0] ?? m.params.exceptionDetails?.text ?? 'error');
      if (m.method === 'Network.requestWillBeSent') { requests.push(m.params.request.url); asked.set(m.params.requestId, m.params.request.url); }
      if (m.method === 'Page.backForwardCacheNotUsed') unkept.push(...m.params.notRestoredExplanations.map((x) => x.reason));
      if (m.method === 'Network.responseReceived' && m.params.response.status >= 400) lost.push(`${m.params.response.status} ${m.params.response.url}`);
      if (m.method === 'Network.loadingFailed' && !m.params.canceled) lost.push(`${m.params.errorText} ${asked.get(m.params.requestId) ?? ''}`);
    });
    await Promise.all(['Runtime.enable', 'Network.enable', 'Page.enable'].map((m) => this.send(m, {}, sessionId)));
    if (!warmUp) await this.send('Page.addScriptToEvaluateOnNewDocument', { source: NO_WARM_UP }, sessionId);
    if (device) await emulate((m, p) => this.send(m, p, sessionId), device);
    if (LETTERS_LATE_MS) {
      this.listeners.push((m) => { if (m.sessionId === sessionId && m.method === 'Fetch.requestPaused' && m.params.request.url.startsWith(LETTERS)) setTimeout(() => this.send('Fetch.continueRequest', { requestId: m.params.requestId }, sessionId).catch(() => {}), LETTERS_LATE_MS); });
      await this.send('Fetch.enable', { patterns: [{ urlPattern: `${LETTERS}*` }] }, sessionId);
    }
    const evaluate = async (expression, { userGesture = false }: { userGesture?: boolean } = {}) => {
      const r = await this.send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture }, sessionId);
      if (r.exceptionDetails) throw new Error(`page: ${r.exceptionDetails.exception?.description?.split('\n')[0] ?? r.exceptionDetails.text}`);
      return r.result.value;
    };
    const waitFor = async (expression, what, ms = 15000) => {
      const t0 = Date.now();
      for (;;) {
        try {
          const v = await evaluate(expression);
          if (v) return v;
        } catch {
          /* page still loading */
        }
        if (Date.now() - t0 > ms) throw new Error(`timed out waiting for ${what}`);
        await new Promise((r) => setTimeout(r, 200));
      }
    };
    const made = {
      context: browserContextId,
      errors,
      requests,
      lost,
      unkept,
      evaluate,
      waitFor,
      // A tap that counts as the rider's own. A bare click() doesn't, and while a page is still loading Chrome then drops the
      // step back that a finger's tap would leave: saving the usual week left the Today page, about once in 100 runs
      tap: (sel) => evaluate(`document.querySelector(${JSON.stringify(sel)}).click()`, { userGesture: true }),
      /** Our lettering is on every word: only then is anything measured that a word's width moves. Lettering that never came is said by name, not called a fault of the page. */
      letters: async () => {
        let late; // kept here: a rehearsal turns the page's own clock by hand
        const without = await Promise.race([evaluate(ALL_LETTERS), new Promise((ok) => { late = setTimeout(() => ok(['nothing in 12 s']), 12000); })]).finally(() => clearTimeout(late));
        if (without.length) throw new Error(`the lettering never came, so nothing was measured: ${without.join(', ')}`);
        await new Promise((ok) => setTimeout(ok, 60)); // and the page has put its words where they go with it
      },
      /** Where a page that never answers stands: the last thing asked of it, and its script stopped as it is, or 'idle' when none runs. */
      where: async () => {
        const last = [...this.pending.values()].filter((w) => w.sessionId === sessionId).map((w) => w.asked).at(-1) ?? 'nothing';
        const stopped = new Promise((ok) => { this.listeners.push((m) => m.sessionId === sessionId && m.method === 'Debugger.paused' && ok(m.params.callFrames.slice(0, 6).map((f) => `${f.functionName || '?'} ${f.url.split('/').pop()}:${f.location.lineNumber + 1}`).join(' < '))); });
        this.send('Debugger.enable', {}, sessionId).catch(() => {}); this.send('Debugger.pause', {}, sessionId).catch(() => {});
        return `waiting for ${last}; ${await Promise.race([stopped, new Promise((ok) => setTimeout(() => ok('idle'), 3000))])}`;
      },
      /** The one answer this page took longest over: a walk four times as long as usual that passes says where the time went (Dec 30: 230 s in place of 60, one run in seven). */
      longest: () => this.longest.get(sessionId),
      /** Which page it is and the first of what it says, or that it doesn't answer. */
      shows: () => Promise.race([evaluate("location.pathname + location.search + ' ' + document.readyState + ': ' + (document.body?.innerText ?? '').replace(/\\s+/g, ' ').slice(0, 120)"), new Promise((ok) => setTimeout(() => ok('no answer from the page'), 3000))]).catch((e) => `no answer: ${e.message}`),
      /** By way of about:blank or the front door this Chrome, on GitHub's machines, may never answer for a page of ours: told to leave in the instant the front door came, it hung the second time, the live version's files too; two seconds later, or once that page had loaded, never (Dec 31). A reload, a link and Back always do, and so did the live site by its address in another Chrome (Dec 30) */
      go: async (url) => {
        if (!process.env.AS_RELEASED || (await evaluate('location.origin')) !== new URL(url).origin) return this.send('Page.navigate', { url }, sessionId);
        let seen; const there = new Promise((ok) => { this.listeners.push(seen = (m) => {
          if (m.sessionId !== sessionId) return;
          if (m.method === 'Page.navigatedWithinDocument' || (m.method === 'Page.frameNavigated' && !m.params.frame.parentId)) ok(true);
          if (m.method === 'Page.javascriptDialogOpening' && m.params.type === 'beforeunload') this.send('Page.handleJavaScriptDialog', { accept: true }, sessionId).catch(() => {}); // "Leave site?" Yes
        }); });
        await evaluate(`void setTimeout(() => location.assign(${JSON.stringify(url)}))`); // as-released.mts: from page to page as a person goes, by a link
        const went = await Promise.race([there, new Promise((ok) => setTimeout(ok, 5000))]); this.listeners.splice(this.listeners.indexOf(seen), 1);
        return went ? undefined : this.send('Page.navigate', { url }, sessionId); // the very address it is on is no way anywhere by a link
      },
      shot: (params) => this.send('Page.captureScreenshot', params, sessionId),
      send: (method: string, params: Loose = {}) => this.send(method, params, sessionId),
      close: () => this.send('Target.disposeBrowserContext', { browserContextId }).catch(() => {}),
    };
    return made as typeof made & { doing?: string, meet?: Loose }; // what a walk is at, and whom it meets: the walk says it on the page itself
  }
}

/** The ride page by name: the bare address is the list of apps (ADR 0057). */
export const ridePage = (base) => `${base}ride.html`;
const check = (ok, why) => {
  if (!ok) throw new Error(why);
};
const visible = (id) => `(() => { const e = document.getElementById('${id}'); return !!e && e.getClientRects().length > 0; })()`;
const text = (id) => `(document.getElementById('${id}')?.textContent ?? '').trim()`;
/** Rendered box of an element in CSS px, or null. h is its laid-out height: a card that is still sliding in is drawn 1.5% smaller, and a 56 px row read 55 (Dec 22). */
const box = (id) => `(() => { const e = document.getElementById('${id}'); if (!e || !e.getClientRects().length) return null; const r = e.getBoundingClientRect(); return { top: Math.round(r.top), bottom: Math.round(r.bottom), h: e.offsetHeight ?? Math.round(r.height) }; })()`;

/**
 * Fit checks for the device the page renders as: no sideways scroll, and on
 * a phone the first-visit choices sit on the first screen and are at least
 * 48 CSS px tall (sweaty-hand S1, tools/ux-eval/sweaty.mts).
 * @param p page @param ids controls to check */
async function fits(p: Loose, ids: string[], mobile: boolean) {
  const view = await p.evaluate(`({ w: innerWidth, h: innerHeight, sw: document.documentElement.scrollWidth })`);
  check(view.sw <= view.w + 1, `page scrolls sideways at ${view.w} px wide (content ${view.sw} px)`);
  if (!mobile) return view;
  for (const id of ids) {
    const b = await p.evaluate(box(id));
    check(b && b.bottom <= view.h, `#${id} is below the first screen (${b?.bottom} of ${view.h} px)`);
    check(b.h >= 48, `#${id} is ${b.h} px tall, under the 48 px tap target`);
  }
  return view;
}

/** Open Settings' intervals.icu block, type a fake key and read. */
const connect = `(() => {
  location.hash = 'prefs'; for (let d = document.getElementById('icu').closest('details'); d; d = d.parentElement.closest('details')) d.open = true;
  document.getElementById('icu-athlete').value = 'mock';
  document.getElementById('icu-key').value = 'mock-key-not-real';
  document.getElementById('icu-connect').click();
  return true; })()`;

/** Before the page loads: Claude answers from here, and the microphone always hears one question. */
const TALK_MOCK = `(() => {
  const real = window.fetch;
  window.claudeCalls = [];
  window.fetch = (url, init) => {
    if (!String(url).startsWith('https://api.anthropic.com/')) return real(url, init);
    const body = JSON.parse(init.body);
    window.claudeCalls.push({ body, headers: Object.keys(init.headers) });
    if (init.headers['x-api-key'] === 'sk-ant-refused') return Promise.resolve(new Response('{}', { status: 401 }));
    return Promise.resolve(new Response(JSON.stringify({ stop_reason: 'end_turn', content: [{ type: 'text', text: 'Nice and steady. Hold it there.' }], usage: { input_tokens: 400, output_tokens: 30 } }), { status: 200 }));
  };
  window.SpeechRecognition = window.webkitSpeechRecognition = class {
    // a rider who says one thing and is then quiet; window.hear says more into the same microphone, even one the page has closed
    start() {
      window.hear = (t) => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: t, confidence: 0.9 }], { isFinal: true })] });
      setTimeout(() => this.onstart?.(), 0);
      const line = () => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: 'did I go out too hard' }], { isFinal: true })] });
      setTimeout(line, 2000);
      if (window.saysItAgain) this.again = setInterval(line, 3000);
    }
    stop() { clearInterval(this.again); this.onend?.(); }
    abort() { this.stop(); }
  };
})()`;

/** A quiet rider: the microphone hears only what the test says through window.hear. */
const HEAR_ONLY = `window.SpeechRecognition = window.webkitSpeechRecognition = class {
    start() { window.hear = (t) => this.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: t, confidence: 0.9 }], { isFinal: true })] }); this.onstart?.(); }
    stop() { this.onend?.(); }
    abort() { this.onend?.(); }
  }`;

/** Before the page loads, once: a made-up 20-minute ride whose page closed `min` minutes ago, never stopped. */
const seedCutOff = (p, min) => p.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => {
  if (!location.protocol.startsWith('http') || localStorage.getItem('ride-coach:current-log')) return;
  const end = Date.now() - ${min} * 60000, at = end - 1200000;
  const samples = Array.from({ length: 1200 }, (_, i) => ({ t: at + i * 1000, watts: 150 + (i % 7), hr: 140, rpm: 85, mph: 18 }));
  localStorage.setItem('ride-coach:current-log', JSON.stringify({ startedAt: new Date(at).toISOString(), version: 'e2e', samples, events: [{ t: at, type: 'ride-start' }], savedAt: end }));
  localStorage.setItem('ride-coach:device:hr', 'none');
})()` });

/**
 * In-page: what is wrong with the ride screen at `height`, or '' when the ride bar, the view and the coach's strip all have
 * their place. The strip is looked at both ways, away and up with three answers: it may take room from the drawing, and
 * never move Pause (Eric, Dec 22: with the coach on "it shifts the pause section up").
 */
const stripProblem = (height) => `(async () => {
  const frames = () => new Promise((ok) => requestAnimationFrame(() => requestAnimationFrame(ok)));
  const still = async () => { // what is still rising into place is drawn a little small
    await frames();
    for (const a of document.getAnimations()) if (Number.isFinite(a.effect.getComputedTiming().endTime)) a.finish();
    await frames();
  };
  const box = (e) => e.getBoundingClientRect();
  const bar = document.getElementById('talk-bar'), pause = document.getElementById('pause'), main = document.querySelector('main.ride');
  const stands = (e) => e.checkVisibility() && box(e).height && !['absolute', 'fixed', 'sticky'].includes(getComputedStyle(e).position); // the effort's pop lies over the view on purpose
  const look = (up) => {
    if (innerHeight !== ${height}) return 'the page is ' + innerHeight + ' px high';
    const strip = box(bar);
    if (up ? strip.height !== 64 : strip.height) return 'the strip is ' + strip.height + ' px';
    if (up && (strip.bottom > box(pause).top - 6 || strip.top < 0)) return 'the strip is on the Pause button, or off the screen';
    if (box(pause).bottom > innerHeight) return 'Pause is not all on the screen';
    if (document.body.dataset.view !== 'focus' && getComputedStyle(main).overflowY !== 'auto') return 'the view does not scroll';
    const parts = [...main.children].filter(stands).map((e) => ({ n: e.id || e.className, top: box(e).top, end: Math.max(box(e).bottom, ...[...e.children].filter((c) => stands(c) && c.tagName !== 'svg').map((c) => box(c).bottom)) })).sort((a, b) => a.top - b.top);
    return parts.slice(1).filter((b, k) => parts[k].end > b.top + 1).map((b, k) => 'something runs into ' + b.n).join();
  };
  const canned = document.getElementById('talk-canned');
  let away, up;
  for (let go = 0; go < 5; go++) { // the ride goes on meanwhile: when the coach changes the strip itself in the middle of a look, that look says nothing, so look again
    const was = [bar.dataset.strip, canned.innerHTML];
    bar.dataset.strip = 'quiet';
    await still();
    const at = box(pause).top;
    away = look(false);
    let ours = bar.dataset.strip === 'quiet';
    canned.innerHTML = '<button>Trainer</button><button>Road</button><button>Not now</button>';
    bar.dataset.strip = 'answers';
    await still();
    up = look(true) || (Math.abs(box(pause).top - at) > 0.5 ? 'the coach moved Pause by ' + (box(pause).top - at) + ' px' : '');
    ours = ours && bar.dataset.strip === 'answers';
    if (ours) { [bar.dataset.strip, canned.innerHTML] = was; await still(); break; } // else the coach's own is on it now, and stays
    if (go === 4) return 'the coach changed the strip during five looks in a row';
  }
  return away || (up && 'with answers up: ' + up);
})()`;

/**
 * ADR 0037: every view, alone and on a group ride (the fullest screen there is), at the whole screen and at the height
 * Chrome's address bar leaves: Stop was cut off at that one while the 915 px check passed (Eric's screenshots, Dec 21).
 * Each view is drawn at the whole screen first, then looked at the moment the bar appears and again once it has been
 * redrawn: a view sized once a second was wrong only in between, so a look at any time passed or failed by luck (F-87).
 */
const stripScenario = (plan, group) => ({
  name: `coach strip keeps every view clear (${plan}${group ? ', group' : ''})`,
  long: true,
  async run(p, base, device) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: TALK_MOCK });
    const { metrics } = device ?? PRIMARY;
    await p.go(ridePage(base));
    await p.evaluate(`localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real'); localStorage.setItem('ride-coach:plan', '${plan}'); localStorage.setItem('ride-coach:lab', '{"partner":${group},"trial":true}'); localStorage.setItem('domestique:views-added', '["dial","lap","all"]'); localStorage.removeItem('ride-coach:view')`);
    await p.go(ridePage(base));
    await p.waitFor(`document.readyState === 'complete' && Boolean(document.getElementById('demo'))`, 'the page');
    await p.evaluate(`document.getElementById('demo').click()`);
    await p.waitFor(`document.body.dataset.riding === 'true' && (document.body.dataset.group === 'on') === ${group}`, 'the practice ride');
    const redrawn = async () => {
      const was = await p.evaluate(text('clock'));
      await p.waitFor(`${text('clock')} !== '${was}'`, 'the ride clock to move on');
    };
    await redrawn(); // the first live numbers
    let checked = 0;
    const look = async (height, when) => {
      const bad = await p.evaluate(stripProblem(height));
      const view = await p.evaluate(`document.body.dataset.view + ' ' + (document.body.dataset.lens ?? '')`);
      check(!bad, `${view.trim()} (${height} px high, ${when}): ${bad}`);
      checked += 1;
    };
    // on a group ride every view there is; alone, the first six: the others draw the same with or without friends
    const showing = () => p.evaluate(`document.body.dataset.view + document.body.dataset.lens`);
    for (let i = 0; group || i < 6; i++) {
      if (i) {
        const was = await showing();
        await p.evaluate(`document.querySelector('[data-view-step="1"]').click()`);
        if ((await showing()) === was) break; // the end of the line
        await redrawn(); // this turn can come at once, while the new view is still rising into place
      }
      await redrawn();
      await look(metrics.height, 'drawn at this height');
      if (!metrics.mobile) continue;
      await p.send('Emulation.setDeviceMetricsOverride', { ...metrics, height: PAGE_HEIGHT });
      await look(PAGE_HEIGHT, 'the moment the address bar shows');
      await redrawn();
      await look(PAGE_HEIGHT, 'once redrawn');
      await p.send('Emulation.setDeviceMetricsOverride', metrics);
    }
    return { checked };
  },
});

/** One walk. long: its seconds stand in times.json; alone: nothing beside it; apart: never on one machine with another that says the same (parts.mts). */
type Scenario = { name: string, run(p: Awaited<ReturnType<Cdp['page']>>, base: string, device?: (typeof import('./devices.mts').DEVICES)[number], o?: object): Promise<unknown>, long?: boolean, alone?: boolean, apart?: string };
/** The scenarios: name and steps, given a page and the site's base URL. */
export const SCENARIOS: Scenario[] = [
  {
    name: 'first run',
    async run(p, base, device) {
      await p.go(ridePage(base));
      await p.waitFor(`${text('pf-summary')}.length > 0`, 'the preflight line');
      // a first visit asks one question (ADR 0012): Show me a ride or Set up my bike; the menu holds the rest
      for (const id of ['show-ride', 'setup-bike']) check(await p.evaluate(visible(id)), `#${id} is not on the first-visit screen`);
      const view = await fits(p, ['show-ride', 'setup-bike'], device?.metrics.mobile);
      check(!(await p.evaluate(visible('preflight'))), 'the sensor rows show before the rider chose Set up my bike');
      await p.evaluate(`document.getElementById('setup-bike').click()`);
      for (const id of ['preflight', 'wk-cards', 'start']) check(await p.evaluate(visible(id)), `#${id} is not on screen after Set up my bike`);
      return { view: `${view.w}x${view.h}`, preflight: await p.evaluate(text('pf-summary')), start: await p.evaluate(text('start')) };
    },
  },
  {
    name: 'demo ride',
    async run(p, base) {
      await p.go(`${base}ride.html?smoke=1`);
      const verdict = await p.waitFor(`document.documentElement.dataset.smoke`, 'the smoke verdict', 50000);
      check(verdict === 'pass', `smoke said ${verdict}`);
      return { smoke: verdict };
    },
  },
  {
    name: 'group ride sheet opens where it can be tapped',
    async run(p, base) {
      for (const page of ['demo', 'build']) { // with a pretend friend, and for two phones: a sheet hidden by its page would freeze the screen
        await p.go(`${base}ride.html?${page}#${page}`);
        await p.waitFor(`document.body.dataset.page === '${page}' && document.readyState === 'complete'`, `the ${page} page`);
        await p.evaluate(`{ const on = document.querySelector('input[data-lab="link"]'); if (!on.checked) on.click(); document.getElementById('link-host').closest('details').open = true; }`); // Friend’s phone is an experiment
        check(await p.evaluate(visible('link-host')), `nothing to host with on the ${page} page`);
        await p.tap('#link-host');
        await p.waitFor(visible('ls-close'), `the sheet on the ${page} page`);
        await p.tap('#ls-close');
      }
      return { note: 'demo, build' };
    },
  },
  {
    name: 'icu connect (mock)',
    async run(p, base) {
      await p.go(`${base}ride.html?mock=icu`);
      await p.waitFor(`document.documentElement.dataset.mock === 'icu' && ${text('icu-head')}.length > 0`, 'Settings to render');
      await p.evaluate(connect);
      const state = await p.waitFor(`(s => s !== 'busy' && s !== 'none' && s)(document.getElementById('icu-head').dataset.state)`, 'the read to finish');
      const shown = await p.evaluate(`({ head: ${text('icu-head')}, rows: (document.getElementById('icu-rows')?.innerText ?? ''), table: ${visible('icu-table')}, curve: ${text('icu-curve')} })`);
      check(state === 'ok', `state ${state}: ${shown.head}`);
      check(shown.table && /230/.test(shown.rows) && /165/.test(shown.rows), `fixture FTP 230 W and threshold 165 bpm not in the table: ${shown.rows}`);
      check(!p.requests.some((u) => u.startsWith('https://intervals.icu')), 'a request reached intervals.icu in mock mode');
      await p.evaluate(`document.getElementById('diag-copy').click()`);
      const blobText = await p.waitFor(`document.getElementById('diag-text').value`, 'the diagnostics blob');
      const blob = JSON.parse(blobText);
      check(blob.settings.mock === 'icu' && blob.icu.keySaved && blob.icu.lastRead?.ok, 'diagnostics miss the mock read');
      check(blob.icu.calls.filter((c) => c.status === 200).length >= 3, `diagnostics saw ${blob.icu.calls.length} intervals.icu calls`);
      check(!findSecrets(blobText).length && !blobText.includes('mock-key'), 'diagnostics hold something secret-looking');
      return { head: shown.head, calls: blob.icu.calls.length, blobBytes: blobText.length };
    },
  },
  {
    name: 'icu refused (mock)',
    async run(p, base) {
      await p.go(`${base}ride.html?mock=icu-401`);
      await p.waitFor(`${text('icu-head')}.length > 0`, 'Settings to render');
      await p.evaluate(connect);
      await p.waitFor(`document.getElementById('icu-head').dataset.state === 'error'`, 'the refusal');
      const head = await p.evaluate(text('icu-head'));
      check(/turned the key down/.test(head), `refusal said: ${head}`);
      return { head };
    },
  },
  {
    name: 'wrong key box (mock)',
    async run(p, base) {
      const made = 'sk-ant-fake-not-real';
      const kept = `Object.values(localStorage).join().includes('sk-ant')`;
      await p.go(`${base}ride.html?mock=icu`);
      await p.waitFor(`document.documentElement.dataset.mock === 'icu' && ${text('icu-head')}.length > 0 && ${text('talk-state')}.length > 0`, 'Settings to render');
      await p.evaluate(`(() => { document.getElementById('icu-key').value = '${made}'; document.getElementById('icu-connect').click(); })()`);
      check(/That's a Claude key/.test(await p.evaluate(text('icu-head'))) && !(await p.evaluate(kept)), 'the intervals.icu box took a Claude key');
      await p.evaluate(`(() => { document.getElementById('talk-key').value = 'madeup0notarealkey'; document.getElementById('talk-save').click(); })()`);
      check(/doesn't look like a Claude key/.test(await p.evaluate(text('talk-state'))) && (await p.evaluate(`localStorage.getItem('ride-coach:claude')`)) === null, 'the Claude box took another key');
      // one already kept from before is dropped on the next open, and never sent
      await p.evaluate(`localStorage.setItem('ride-coach:icu', JSON.stringify({ athlete: '0', key: '${made}' }))`);
      await p.go(`${base}ride.html?mock=icu`);
      await p.waitFor(`/saved here by mistake/.test(${text('icu-head')})`, 'the misplaced key to be dropped');
      check(!(await p.evaluate(kept)), 'the misplaced key is still on the phone');
      // any read, answered or not, leaves a record here, so none means nothing went out
      check((await p.evaluate(`localStorage.getItem('ride-coach:icu-last')`)) === null, 'a turned-down key went out to intervals.icu');
      return { refused: await p.evaluate(text('icu-head')) };
    },
  },
  {
    name: 'talk (mock)',
    long: true,
    async run(p, base, device) {
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: TALK_MOCK });
      await p.go(ridePage(base));
      await p.waitFor(`${text('talk-state')}.length > 0 && document.readyState === 'complete'`, 'the Talk settings');
      const ride = `document.getElementById('demo').click()`;
      await p.evaluate(ride);
      await p.waitFor(`document.body.dataset.riding === 'true'`, 'the demo ride');
      const [mic, voice] = ["document.getElementById('gear-mic')", "document.getElementById('gear-voice')"];
      check((await p.evaluate(`${voice}.dataset.state`)) === 'off' && /megaphone/.test(await p.evaluate(text('talk-said'))) && (await p.evaluate(visible('talk-said'))), 'a practice ride did not start hushed, or does not say how to hear the coach');
      for (const [b, name] of [[mic, 'mic'], [voice, 'megaphone']]) check(await p.evaluate(`(() => { const r = ${b}.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2; return [[0, 0], [27, 0], [-27, 0], [0, -29], [0, 29]].every(([a, b]) => document.elementFromPoint(x + a, y + b) === ${b}); })()`), `the ${name} is not a full thumb wide`);
      await new Promise((r) => setTimeout(r, 400)); // past the moment a bouncy tap is ignored
      await p.evaluate(`${voice}.click()`);
      check((await p.evaluate(`${voice}.dataset.state`)) === 'on', 'a tap on the megaphone does not bring the voice back, or its icon waits to say so');
      await p.waitFor(`document.getElementById('talk-bar').dataset.strip === 'quiet'`, 'the strip to go once the coach can talk', 30000);
      check(!(await p.evaluate(visible('talk-bar'))) && !(await p.evaluate(visible('coach-me'))) && (await p.evaluate(`${mic}.dataset.state`)) === 'off', 'with no key the coach takes room, or the mic icon does not say off');
      await new Promise((r) => setTimeout(r, 400));
      await p.evaluate(`${voice}.click()`);
      check((await p.evaluate(`${voice}.dataset.state`)) === 'off', 'a second tap does not hush the coach');
      await p.evaluate(`${mic}.click()`);
      check(/add your Claude key/.test(await p.evaluate(text('talk-said'))) && (await p.evaluate(visible('talk-said'))), 'with no key, a tap on the mic does not say what it needs');
      await new Promise((r) => setTimeout(r, 400));
      await p.evaluate(`${voice}.click()`);
      await p.waitFor(`!speechSynthesis.speaking && document.getElementById('talk-bar').dataset.strip === 'quiet'`, 'his line about being back to end', 30000);
      await p.evaluate(`(() => { document.getElementById('talk').closest('details').open = true; document.getElementById('talk-key').value = 'sk-ant-fake-not-real'; document.getElementById('talk-save').click(); })()`);
      await p.waitFor(`/^Connected/.test(${text('talk-state')})`, 'the test to say connected');
      check(await p.evaluate(`document.getElementById('talk-key').value === ''`), 'the key box still holds the key');
      check(await p.evaluate(visible('coach-me')), 'no Coach me on the ride after a key is saved');
      check((await p.evaluate(`${mic}.dataset.state`)) === 'off', 'the mic came on by itself on a practice ride');
      await fits(p, [], device?.metrics.mobile);
      await new Promise((r) => setTimeout(r, 400)); // again: on a fast machine the key is tested before the hush tap has settled
      await p.evaluate(`${mic}.click()`);
      await p.waitFor(`/Nice and steady/.test(${text('talk-said')})`, 'the spoken question to be answered');
      await p.waitFor(`/"spoke",\\{"text":"Nice and steady/.test(localStorage.getItem('ride-coach:talk-log'))`, 'the answer to be said', 12000);
      // headless Chrome refuses the voice (not-allowed): an answer nobody hears has to be there to read, and one that is said must not be
      const unsaid = await p.evaluate(`/"unspoken",\\{"text":"Nice and steady/.test(localStorage.getItem('ride-coach:talk-log'))`);
      check((await p.evaluate(visible('talk-bar'))) === unsaid, unsaid ? 'the voice failed and the answer is not written' : 'an answer that is said is written too');
      const call = await p.evaluate('claudeCalls.at(-1)');
      check(/did I go out too hard/.test(call.body.messages.at(-1).content) && /power \d+ W/.test(call.body.messages.at(-1).content), 'the question went without the ride numbers');
      check(!p.requests.some((u) => u.includes('anthropic.com')), 'a request reached Anthropic in mock mode');
      // the mic it opened stays open through a pause, for what the rider says next (F-92)
      check((await p.evaluate(`${mic}.dataset.state`)) === 'on', 'the microphone closed after one line, so the rest of what the rider says is lost');
      await p.evaluate(`window.hear('and should I drop it a little for the next one')`);
      await p.waitFor(`/drop it a little for the next one/.test(claudeCalls.at(-1).body.messages.at(-1).content)`, 'the rest of it to be heard with no second tap');
      const logged = await p.evaluate(`document.getElementById('events').textContent`);
      check(!/sk-ant|too hard/.test(logged), 'the event log holds the key or what the rider said');
      // the listening check: hears, judges, never calls
      const before = await p.evaluate('claudeCalls.length');
      await p.evaluate(`document.getElementById('talk-check').click()`);
      const judged = await p.waitFor(`/would go to Claude/.test(${text('talk-check-list')}) && ${text('talk-check-list')}`, 'the listening check to judge a line');
      check((await p.evaluate('claudeCalls.length')) === before, 'the listening check called Claude');
      await p.evaluate(`document.getElementById('talk-check').click()`);
      check(/^Done\. Heard/.test(await p.evaluate(text('talk-check-state'))), 'the check did not end with a count');
      // the report: what was heard, on this phone, out by tap only and never with the key
      await p.evaluate(`(() => { navigator.clipboard.writeText = async (t) => { window.copied = t; }; document.querySelector('#talk-report .talk-copy').click(); })()`);
      const report = await p.waitFor('window.copied', 'the report to be copied');
      check(/^domestique-talk-report v1/.test(report) && /## 1 demo /.test(report) && /## 2 check /.test(report), `the report lacks the ride or the check: ${report.slice(0, 300)}`);
      check(/did I go out too hard/.test(report) && /spoke \{"text":"Nice and steady/.test(report), 'the report lacks the question or the answer');
      check(!/sk-ant|not-real/.test(report), 'the report holds the key');
      check(/holds your words/.test(await p.evaluate(text('talk-report'))), 'the page does not say the report holds words');
      await p.evaluate(`document.querySelector('#talk-report .icu-row').lastChild.click()`);
      check(!(await p.evaluate(`document.getElementById('talk-report').hidden`)), 'one stray tap deleted the report');
      await p.evaluate(`document.querySelector('#talk-report .icu-row').lastChild.click()`);
      check((await p.evaluate(`document.getElementById('talk-report').hidden`)) && !(await p.evaluate(`localStorage.getItem('ride-coach:talk-log')`)), 'the report is still there after Delete it');
      await p.evaluate(`document.getElementById('talk-forget').click()`);
      check((await p.evaluate(`${mic}.dataset.state`)) === 'off' && !(await p.evaluate(visible('coach-me'))), 'Talk still works after the key is removed');
      check(!(await p.evaluate(`Object.values(localStorage).join().includes('sk-ant')`)), 'the key is still on the phone after Remove key');
      return { model: call.body.model, judged };
    },
  },
  {
    name: 'voice check (mock)',
    async run(p, base, device) {
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${TALK_MOCK}; window.saysItAgain = true; (() => {
        window.saidAloud = []; let cur = null; const synth = { speaking: false, pending: false, getVoices: () => [], resume() {}, cancel() {},
          speak(u) { cur = u; synth.speaking = true; saidAloud.push(u.text); setTimeout(() => u.onstart?.(), 50); setTimeout(() => { if (cur === u) synth.speaking = false; u.onend?.(); }, 1200); } };
        Object.defineProperty(window, 'speechSynthesis', { value: synth }); window.SpeechSynthesisUtterance = class { constructor(t) { this.text = t; } };
      })()` });
      await p.go(ridePage(base));
      await p.waitFor(`${text('talk-state')}.length > 0 && document.readyState === 'complete'`, 'the Talk settings');
      await p.evaluate(`document.getElementById('setup-bike').click()`);
      await p.waitFor(`${text('voice-check-word')} === 'Optional, add a key'`, 'Preflight to say the voice needs a key, with none saved');
      await p.evaluate(`document.getElementById('voice-check').click()`);
      check((await p.evaluate('document.activeElement.id')) === 'key-paste' && await p.evaluate(visible('key-paste')), 'the voice line does not open the key box');
      // a refused key is not kept, a good one is, tested by the paste alone; both said on the line
      const paste = (key) => p.evaluate(`(() => { const box = document.getElementById('key-paste'); box.value = '${key}'; box.dispatchEvent(new ClipboardEvent('paste', { bubbles: true })); })()`);
      await paste('sk-ant-refused');
      await p.waitFor(`${text('voice-check-word')} === 'Key not kept'`, 'a refused key to be named');
      check(/turned this key down/.test(await p.evaluate(text('voice-check-state'))) && (await p.evaluate(`localStorage.getItem('ride-coach:claude')`)) === null, 'a refused key was kept, or not explained');
      await paste('sk-ant-fake-not-real');
      await p.waitFor(`${text('voice-check-word')} === 'Connected'`, 'the pasted key to connect');
      check((await p.evaluate(`localStorage.getItem('ride-coach:claude')`)) === 'sk-ant-fake-not-real' && (await p.evaluate(`document.getElementById('key-paste').value`)) === '', 'the key is not kept, or still stands in the box');
      check(!(await p.evaluate(`document.body.innerText`)).includes('fake-not'), 'the key shows on the page');
      await fits(p, ['key-swap', 'key-drop'], device?.metrics.mobile);
      await p.tap('#key-drop');
      check((await p.evaluate(`localStorage.getItem('ride-coach:claude')`)) === null && (await p.evaluate(text('voice-check-word'))) === 'Optional, add a key', 'Remove key left the key, or the line did not say so');
      await p.evaluate(`localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real')`);
      await p.go(ridePage(base));
      await p.waitFor(`${text('talk-state')}.length > 0 && document.readyState === 'complete'`, 'the Talk settings');
      await p.evaluate(`document.getElementById('setup-bike')?.click()`);
      check(await p.evaluate(visible('voice-check')), 'no voice check on the start screen with a key saved');
      await p.waitFor(`document.getAnimations().every((a) => a.playState !== 'running' || a.effect.getComputedTiming().iterations === Infinity)`, 'the start screen to stand still'); // measured as it grew in, the row was 1 px short
      const h = await p.evaluate(box('voice-check'));
      check(h.h >= 56, `Voice check is ${h.h} px tall, too small`);
      await p.evaluate(`document.getElementById('voice-check').click()`);
      await p.waitFor(`document.getElementById('voice-check').dataset.tone === 'ok'`, 'the check to pass', 20000);
      const said = await p.evaluate('saidAloud');
      check(/legs/.test(said[0]) && /^I heard: did I go out too hard\. Nice and steady\. Hold it there\. We're good/.test(said[1]), `it said ${JSON.stringify(said)}`);
      check((await p.evaluate('claudeCalls.length')) === 1, 'the check made more than one call');
      check((await p.evaluate(text('voice-check-word'))) === 'Ready', 'the voice line does not read Ready');
      await fits(p, ['voice-check'], device?.metrics.mobile);
      return { said };
    },
  },
  {
    name: 'open mic (mock)',
    async run(p, base, device) {
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: TALK_MOCK });
      await p.go(ridePage(base));
      await p.waitFor(`${text('talk-state')}.length > 0 && document.readyState === 'complete'`, 'the Talk settings');
      await p.evaluate(`localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real')`);
      await p.go(ridePage(base));
      await p.waitFor(`document.getElementById('talk-open')?.checked && document.readyState === 'complete'`, 'open mic to be on by itself');
      await p.evaluate(`document.getElementById('start').click()`); // no sensors at all
      await p.waitFor(`document.body.dataset.riding === 'true' && document.getElementById('gear-mic').dataset.state === 'on'`, 'the mic to come on by itself on a ride with no sensors');
      await fits(p, ['gear-mic', 'gear-voice', 'coach-me'], device?.metrics.mobile);
      await p.waitFor(`/Nice and steady/.test(${text('talk-said')})`, 'an answer with no tap');
      const said = await p.evaluate('claudeCalls.at(-1).body.messages.at(-1).content');
      check(/power: no reading/.test(said) && /heart rate: no reading/.test(said), `a reading was made up: ${said}`);
      // one tap off, and the next ride remembers
      await p.evaluate(`document.getElementById('gear-mic').click()`);
      check((await p.evaluate(`document.getElementById('gear-mic').dataset.state`)) === 'off', 'one tap did not turn the mic off');
      check((await p.evaluate(`localStorage.getItem('ride-coach:open-mic')`)) === null, 'one tap off mid-ride would silence every later ride');
      const calls = await p.evaluate('claudeCalls.length');
      await p.evaluate(`window.hear('coach should I ease off a little here')`);
      await new Promise((r) => setTimeout(r, 1500));
      check((await p.evaluate('claudeCalls.length')) === calls, 'the mic still hears after it was turned off');
      await p.evaluate(`document.getElementById('gear-mic').click()`);
      await p.waitFor(`document.getElementById('gear-mic').dataset.state === 'on' && localStorage.getItem('ride-coach:open-mic') === null`, 'one tap to turn the mic back on');
      // the ride over: with no reading there is nothing to save, so the finish screen leads with the report, with no reading made up in it either
      await p.evaluate(`document.getElementById('start').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1, button: 0, isPrimary: true }))`);
      await p.waitFor(`document.body.dataset.riding === 'false'`, 'the hold to stop the ride');
      const main = `document.querySelector('#finish .fin-main')`;
      await p.waitFor(`${main}?.textContent === 'Copy report'`, 'Copy report first on the finish screen');
      await new Promise((r) => setTimeout(r, 900)); // past the moment it ignores the lifting finger
      await p.evaluate(`(() => { navigator.clipboard.writeText = async (t) => { window.copied = t; }; ${main}.click(); })()`);
      const report = await p.waitFor('window.copied', 'the report to be copied');
      check(/## 1 ride .*open-mic on/.test(report) && /power: no reading/.test(report) && /"micStarts":\d/.test(report), `the report lacks the ride: ${report.slice(0, 400)}`);
      await p.waitFor(`${main}.textContent === 'Done' && /Copied/.test(${text('finish')})`, 'Done, once the report is copied');
      return { heard: said.split('Heard: ')[1], report: report.split('\n').length };
    },
  },
  {
    name: 'coach asks first (mock)',
    long: true,
    async run(p, base) {
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: TALK_MOCK });
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: HEAR_ONLY });
      await p.go(ridePage(base));
      await p.evaluate(`localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real')`);
      await p.go(ridePage(base));
      await p.waitFor(`document.getElementById('talk-open')?.checked && document.readyState === 'complete'`, 'the mic to be on by itself');
      await p.evaluate(`document.getElementById('start').click()`);
      const asked = await p.waitFor(`(t => /trainer, or out on the road/.test(t) && t)(${text('talk-said')})`, 'the first question', 40000);
      check((await p.evaluate('claudeCalls.length')) === 0, 'the first question cost a call');
      // no breath to talk: once it has been said its answers take its place in the strip, big enough to hit, and a tap is an answer (ADR 0054)
      await p.waitFor(`document.getElementById('talk-bar').dataset.strip === 'answers'`, 'the answers to come up by themselves', 15000);
      check((await p.evaluate(text('talk-canned'))) === 'Where are you riding?TrainerRoadNot now', 'the first question has no answers to tap, or they stand without it');
      await new Promise((r) => setTimeout(r, 450)); // a second tap sooner is the same bouncy one
      const low = await p.evaluate(`Math.min(...[...document.querySelectorAll('#talk-canned button')].map((b) => b.getBoundingClientRect().height))`);
      check(low >= 64 && (await p.evaluate(`(b => b.height === 64 && b.bottom <= innerHeight)(document.getElementById('talk-bar').getBoundingClientRect())`)), `an answer is ${low}px high, or the strip grew or left the screen`);
      await p.evaluate(`document.querySelectorAll('#talk-canned button')[1].click()`);
      await p.waitFor(`/^Eyes on the road/.test(${text('talk-said')})`, 'the road to end the questions');
      check((await p.evaluate('claudeCalls.length')) === 0, 'the answer cost a call');
      // a remark needs no word first: it is in the record that goes to his account (ADR 0120). Signed out, as here, it goes nowhere
      await p.evaluate(`window.hear('the map is hard to read at night')`);
      await p.waitFor(`/"heard",\\{[^}]*"text":"the map is hard to read at night"/.test(localStorage.getItem('ride-coach:talk-log'))`, 'the remark to be in the record');
      check(!p.requests.some((u) => /script\.google|github\.com|\/note/.test(u)), 'a remark left the phone of someone not signed in');
      return { asked };
    },
  },
  {
    name: 'a newcomer finds the way to the coach (mock)',
    async run(p, base, device) {
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${TALK_MOCK}; (() => {
        const claude = window.fetch;
        window.fetch = (url, init) => {
          if (String(url).startsWith('version.json')) return new Promise((done) => setTimeout(() => done(claude(url, init)), 4000)); // a slow signal: below, taps must work before it answers
          return claude(url, init);
        };
      })()` });
      // the first tap answers as soon as the page has loaded, however late the build's name comes
      await p.go(ridePage(base));
      await p.waitFor(`document.readyState === 'complete' && Boolean(document.getElementById('talk-first'))`, 'the page');
      await p.tap('#talk-first');
      await p.waitFor(`document.activeElement.id === 'key-paste'`, 'the first tap on Talk with the coach to be answered', 3000);
      // it leads to the key box, with the steps to get one
      await p.waitFor(`document.activeElement.id === 'key-paste'`, 'Talk with the coach to lead to the key box');
      await p.tap('#key-how');
      check(/Were you given a key/.test(await p.evaluate(text('talk'))) && (await p.evaluate(visible('key-steps'))), 'no way to get a key beside the box');
      check(!p.requests.some((u) => /script\.google|github\.com|anthropic/.test(u)), 'a real request went out');
      return { found: true };
    },
  },
  {
    name: 'laps by voice (mock)',
    async run(p, base, device) {
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: TALK_MOCK });
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: HEAR_ONLY });
      await p.go(ridePage(base));
      await p.evaluate(`localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real')`);
      await p.go(ridePage(base));
      await p.waitFor(`document.getElementById('talk-open')?.checked && document.readyState === 'complete'`, 'the mic to be on by itself');
      await p.evaluate(`document.getElementById('start').click()`);
      await p.waitFor(`document.body.dataset.riding === 'true' && document.getElementById('gear-mic').dataset.state === 'on'`, 'the mic to come on');
      check(!(await p.evaluate(visible('lap'))), 'a lap button is on the ride screen');
      const kept = `localStorage.getItem('ride-coach:auto-lap')`;
      await new Promise((r) => setTimeout(r, 2500)); // the first second has no ride to talk about yet
      await p.evaluate(`window.hear('lap every ten minutes')`);
      const said = await p.waitFor(`(t => /every 10 minutes/.test(t) && t)(${text('talk-said')})`, 'the change to be said back');
      check((await p.evaluate(kept)) === '10min' && (await p.evaluate(`document.getElementById('auto-lap').value + document.getElementById('auto-lap-unit').value`)) === '10min', 'the setting did not change, or Settings still shows the old one');
      // its line has "undo that" in it, so while it talks those words are taken for its own. Here the voice is refused, so a moment after the line had
      // its turn nobody is talking, and the rider is heard (they weren't for as long as the line would have lasted, Dec 22)
      await p.waitFor(`JSON.parse(localStorage.getItem('ride-coach:talk-log') ?? '[]').at(-1)?.lines.some(([, type, d]) => type === 'spoke' && /every 10 minutes/.test(d.text))`, 'the line to have its turn');
      await new Promise((r) => setTimeout(r, 1200));
      await p.evaluate(`window.hear('undo that')`);
      await p.waitFor(`/^Back to a lap every 5 miles/.test(${text('talk-said')}) && ${kept} === '5'`, 'the change to be undone');
      // no mic: Mark lap is in Adjust, with its undo beside it
      await p.evaluate(`document.getElementById('effort-open').click()`);
      await p.waitFor(visible('lap'), 'Mark lap in the Adjust sheet');
      await new Promise((r) => setTimeout(r, 1500)); // something ridden, and the sheet in place
      await p.evaluate(`document.getElementById('lap').scrollIntoView({ block: 'end' })`);
      await fits(p, ['lap'], device?.metrics.mobile);
      await p.evaluate(`document.getElementById('lap').click()`);
      check((await p.evaluate(text('lap'))) === 'Mark lap 2' && await p.evaluate(visible('lap-undo')), 'Mark lap did not mark one, or gave no undo');
      await p.evaluate(`document.getElementById('lap-undo').click()`);
      check((await p.evaluate(text('lap'))) === 'Mark lap 1' && !(await p.evaluate(visible('lap-undo'))), 'the undo did not take the lap back');
      check((await p.evaluate('claudeCalls.length')) === 0, 'a lap cost a call to Claude');
      return { said };
    },
  },
  ...[['vo2', true], ['steady', true], ['vo2', false]].map(([plan, group]) => stripScenario(plan, group)),
  {
    name: 'an open ride waits',
    async run(p, base) {
      await seedCutOff(p, 45); // closed mid-ride, opened again long after, from the list of apps
      await p.go(base);
      await p.waitFor(`/Back to your ride/.test(document.querySelector('.ap-back')?.textContent ?? '')`, 'the way back to the ride, on the list');
      await p.tap('.ap-back');
      const act = (a) => `document.querySelector('[data-finish-act="${a}"]')`;
      const opened = () => p.waitFor(`${visible('finish')} && document.querySelector('.fin-main')?.textContent === 'Resume'`, 'the open ride, with Resume first');
      const past = () => p.evaluate(`document.querySelectorAll('#history li').length`);
      await opened();
      check(!(await p.evaluate(visible('start'))), 'Start can be tapped over an open ride');
      await new Promise((r) => setTimeout(r, 900)); // past the moment it ignores a lifting finger
      // the second half of a double tap: Start ride comes up under Discard, and it started a ride (Dec 22). Both in one go, because two calls from here
      // can land further apart than a double tap; and on a phone that takes most of a second to put the ride away, which hears the second tap late
      await p.evaluate(`{
        const real = Storage.prototype.setItem;
        Storage.prototype.setItem = function (...a) { Storage.prototype.setItem = real; for (const from = performance.now(); performance.now() - from < 900;); return real.apply(this, a); };
        ${act('discard')}.click();
        const slow = Storage.prototype.setItem === real;
        Storage.prototype.setItem = real;
        document.getElementById('start').click();
        window.wasSlow = slow;
      }`);
      check(await p.evaluate('window.wasSlow'), 'putting the ride away no longer writes at once, so this check needs another way to be slow');
      check(/20:00 ride discarded/.test(await p.evaluate(text('ride-note'))) && (await p.evaluate(visible('start'))), 'Discard does not lead to the start screen, or a double tap started a ride');
      await new Promise((r) => setTimeout(r, 800));
      await p.evaluate(`document.querySelector('[data-note-act="undo"]').click()`);
      await opened();
      await new Promise((r) => setTimeout(r, 900));
      check((await past()) === 0, 'a ride is in Past rides before Done');
      await p.evaluate(`${act('done')}.click()`);
      await p.waitFor(`/20:00 ride saved/.test(${text('ride-note')}) && document.querySelectorAll('#history li').length === 1`, 'Save ride to keep it');
      await p.go(`${base}ride.html?again`);
      await p.waitFor(`document.querySelectorAll('#history li').length === 1 && ${visible('start')}`, 'the kept ride after a reload, with nothing open');
      check(!(await p.evaluate(visible('finish'))), 'a kept ride is still open after a reload');
      return { note: 'resume, discard, undo, save' };
    },
  },
  {
    name: 'stop, resume, done',
    async run(p, base) {
      await seedCutOff(p, 1);
      await p.go(ridePage(base));
      const act = (a) => `document.querySelector('[data-finish-act="${a}"]')`;
      const riding = (on) => p.waitFor(`document.body.dataset.riding === '${on}'`, on ? 'the ride to go on' : 'the ride to stop');
      const tap = async (a) => {
        await p.waitFor(act(a), a);
        await new Promise((r) => setTimeout(r, 900));
        await p.evaluate(`${act(a)}.click()`);
      };
      const stop = async () => {
        await riding(true);
        await p.evaluate(`document.getElementById('start').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }))`);
        await riding(false);
        await p.evaluate(`document.getElementById('start').dispatchEvent(new PointerEvent('pointerup', { bubbles: true }))`);
      };
      await tap('resume');
      await stop();
      const view = await p.evaluate(`({ h: innerHeight, page: document.documentElement.scrollHeight, last: Math.max(...[...document.querySelectorAll('#finish button')].map((b) => b.getBoundingClientRect().bottom)) })`);
      check(view.last <= view.h && view.page <= view.h, `the finish screen runs past the phone (${JSON.stringify(view)})`);
      await tap('resume');
      await stop();
      await tap('done');
      await p.waitFor(`${visible('start')} && /ride saved/.test(${text('ride-note')})`, 'the start screen, saying it is saved');
      const n = await p.waitFor(`document.querySelectorAll('#history li').length`, 'Past rides');
      check(n === 1, `one ride, stopped twice, is ${n} in Past rides`);
      return view;
    },
  },
  rideBarScenario,
  holdsScenario,
  pressesScenario,
  setsScenario,
  liftPressesScenario,
  easierDayScenario,
  opensScenario,
  saysScenario,
  readingsScenario,
  nightRideScenario,
  pausedScenario,
  labScenario,
  {
    name: 'discard a saved ride',
    async run(p, base, device) {
      // three made-up rides already kept, the middle one a test that set the best minute
      await p.go(ridePage(base));
      await p.waitFor(`window.indexedDB && ${text('history-empty')}`, 'the page');
      await p.evaluate(`(async () => {
        const [{ rideFromLog }, { History }, { records }] = [await import('./src/ride-keep.js'), await import('./src/history.js'), await import('./src/saved.js')];
        const ride = (days, sec, watts) => { const at = Date.now() - days * 86400000; return rideFromLog({ startedAt: new Date(at).toISOString(), events: [], samples: Array.from({ length: sec }, (_, i) => ({ t: at + i * 1000, watts, hr: 140, rpm: 85, mph: 18 })) }, { ftp: 200, maxHr: 190 }); };
        const said = (r, text) => ({ ...r, extra: { ...r.extra, talk: [{ kind: 'ride', at: r.startedAt, build: 'x', openMic: true, dropped: 0, lines: [[1000, 'heard', { text }]] }] } });
        for (const o of [[1, 900, 210], [2, 62, 320], [3, 1200, 200]]) { const r = ride(...o); await new History(records('ride')).save(o[0] === 3 ? said(r, 'lap please') : r); }
        return true; })()`);
      await p.evaluate(`localStorage.setItem('domestique:bests', '{"60":320}'); localStorage.setItem('ride-coach:device:hr', 'none')`);
      await p.go(`${base}ride.html?again#past`);
      const row = (n) => `document.querySelectorAll('#history li')[${n}]`;
      const does = (n) => p.evaluate(`${row(n)}.querySelector('.history-do').textContent`);
      const best = () => p.evaluate(`JSON.parse(localStorage.getItem('domestique:bests'))['60']`);
      const tap = (n) => p.evaluate(`${row(n)}.querySelector('.history-do').click()`);
      await p.waitFor(`${row(2)} && ${visible('history')}`, 'the three rides');
      await fits(p, [], device?.metrics.mobile);
      check((await p.evaluate(`Math.min(...[...document.querySelectorAll('.history-do')].map((b) => b.getBoundingClientRect().height))`)) >= 56, 'Discard is too small for a sweaty tap');
      await p.evaluate(`for (let n = 0; n < 2; n++) ${row(1)}.querySelector('.history-do').click()`); // a double tap: Undo is under the finger now. In one go: two trips to a busy browser can outlast the app's grace (past-ui.ts GRACE_MS)
      check((await does(1)) === 'Undo' && /1:0\d discarded/.test(await p.evaluate(`${row(1)}.textContent`)), 'the row does not say it is discarded, or a double tap took it back');
      await p.waitFor(`JSON.parse(localStorage.getItem('domestique:bests'))['60'] === 210`, 'its best to go with it');
      await new Promise((r) => setTimeout(r, 800));
      await tap(1);
      await p.waitFor(`JSON.parse(localStorage.getItem('domestique:bests'))['60'] === 320`, 'Undo to bring the best back');
      // a past ride's own report is at the foot of it; a ride with none offers none
      await p.evaluate(`navigator.clipboard.writeText = async (t) => { window.copied = t; }; ${row(2)}.querySelector('.history-ride').click()`);
      await p.waitFor(`${visible('sum-talk')} && /1 line heard on this ride/.test(${text('sum-talk')})`, "the past ride's own report");
      await p.evaluate(`document.querySelector('#sum-talk .talk-copy').click()`);
      check(/## 1 ride .*\n.*lap please/.test(await p.waitFor('window.copied', 'the report to be copied')), 'the past ride copies another report');
      await p.go(`${base}ride.html?ride#past`);
      await p.waitFor(`${row(2)} && ${visible('history')}`, 'the list again');
      // from the ride's own summary, where he looked for it (Dec 22)
      await p.evaluate(`${row(1)}.querySelector('.history-ride').click()`);
      await p.waitFor(visible('sum-discard'), 'Discard at the foot of the ride');
      check(!(await p.evaluate(visible('sum-talk'))), 'a ride with no report offers one');
      await new Promise((r) => setTimeout(r, 800));
      await p.tap('#sum-discard');
      await p.waitFor(`${visible('history')} && ${row(1)}.dataset.gone === 'true' && JSON.parse(localStorage.getItem('domestique:bests'))['60'] === 210`, 'the list, with Undo');
      await p.go(`${base}ride.html?later#past`);
      await p.waitFor(`document.querySelectorAll('#history li').length === 2 && ${visible('history-gone')}`, 'two rides, and one under Discarded, on the next visit');
      await p.evaluate(`document.getElementById('history-gone').open = true; document.querySelector('#history-gone .history-do').click()`);
      await p.waitFor(`document.querySelectorAll('#history li').length === 3 && !${visible('history-gone')}`, 'Put back to bring it back');
      return { best: await best() };
    },
  },
  savedScenario,
  homeScenario,
  homeCutScenario(serve),
  killedScenario(),
  reportSentScenario(),
  homeSetsScenario,
  sameWorkoutScenario,
  secondScreenScenario,
  todayScenario,
  appsScenario,
  laptopScenario,
  looksScenario,
  liftsAcrossScenario,
  hearScenario,
  twoMicsScenario,
  howSaidScenario,
  talkScenario,
  returnScenario,
  bigScreenScenario,
  liftFrameScenario,
  ...liftMicScenarios,
  liftBehindScenario,
  liftStopScenario,
  liftNothingScenario,
  liftEndScenario,
  liftFixCountScenario,
  liftEndsScenario,
  liftMotionScenario,
  ...oneSkinScenarios,
  lifterPhoneScenario,
  lifterSwapScenario,
  liftHandsScenario,
  liftReloadScenario,
  liftPlacesScenario,
  liftTipsScenario,
  liftPairScenario,
  liftPairRestScenario, liftPairWideScenario,
  liftTopScenario,
  liftPhoneRestScenario,
  liftFrontScenario,
  liftBackScenario,
  liftGearScenario,
  byKeysLiftScenario,
  byKeysScenario,
  liftWideScenario,
  liftDayScenario,
  liftLargeScenario,
  liftPileupsScenario,
  liftTapsScenario,
  liftBetweenScenario,
  liftWeightsScenario,
  liftRestWordsScenario,
  liftVisitsScenario,
  lostFileScenario,
  leftEarlyScenario,
  liftScreensScenario,
  liftScreensKnownScenario,
  dinnerScenario,
  liftScenario,
  rideScenario,
  hushScenario,
  updateScenario(serve, (p) => seedCutOff(p, 45)),
  swapScenario(serve),
  swapFailsScenario(serve),
  swapBareScenario(serve),
  swapDemoScenario(serve),
  sensorViewsScenario(serve),
  releaseShotsScenario, fromLiveScenario(serve), fromLiveLiftScenario(serve),
];

/**
 * Pages open at once. All sixteen together, beside the tests on the gate's four cores, took over 15 s to open, and two
 * timed out (Dec 22): a check in the gate can't depend on how busy the machine is.
 */
const AT_ONCE = Number(process.env.E2E_AT_ONCE) || 6;

const LONG_WAIT_MS = 100000; // a whole workout inside one page takes up to 81 s on a slow machine
/** The one answer a walk's pages took longest over, when it was long: said also of a walk that passes. */
export function waited(p: {longest?: Function, beside?: Loose}) {
  const w = [p, p.beside].map((x) => x?.longest?.()).filter(Boolean).sort((a, b) => b.ms - a.ms)[0];
  return w?.ms > LONG_WAIT_MS ? `one answer took ${Math.round(w.ms / 1000)} s: ${w.asked}` : undefined;
}

/**
 * The longest, a ride updated by voice, takes 118 to 193 s on GitHub, by which machine it gets (Dec 24: three runs on the slowest
 * ones, where every neighbor was slow too, were cut off at 200 s). It runs beside the others, so the whole run is no longer; the
 * gate itself gives them all 330 s.
 */
const LONGEST_MS = 1000 * (Number(process.argv[process.argv.indexOf('--longest') + 1]) || 280); // --longest 60: a quicker answer while looking for what hangs

/**
 * What the live site is asked too: a check that opens the address it is given, and that no stand-in answers. The updates
 * bring two builds and a server of their own (their `run` takes no address), a made-up Claude, intervals.icu or microphone
 * says nothing about the live site that the local run hasn't, and a public page can't reach a home on this machine.
 * */
export const liveToo = (s: {name: string, here?: boolean, run: Function}) => !s.here && s.run.length > 1 && !/\(mock\)/.test(s.name);
/**
 * The live site is asked one page at a time, and once more after a minute where it said 429, too many requests. Each page
 * is some 150 files: six at a time ran into that every night from Dec 23, eleven paths in a row with nothing wrong, and
 * two at a time on one machine in three. A 429 is GitHub's word about us, not about the app, so it is the only second try.
 */
const AT_ONCE_LIVE = 1;
const LIVE_REST_MS = 60000;

/**
 * Who goes when, as places in the list: the long ones first, so the run ends when the last short one does; and one that watches time
 * (`alone`) by itself once the others are through. Beside four of the heaviest, the moving figures were held up for a quarter of a
 * second at a time and a right step was called a jump (Dec 27).
 * */
export function turns(list: {long?: boolean, alone?: boolean}[]) {
  const all = [...list.keys()];
  return { queue: all.filter((i) => !list[i].alone).sort((a, b) => (list[b].long ? 1 : 0) - (list[a].long ? 1 : 0)), alone: all.filter((i) => list[i].alone) };
}

/** The one answer that belongs to no walk: all of them met it. */
const ACCOUNTED = 'every piece on every screen is accounted for';
/**
 * Run every scenario (or those matching `only`) on each device against
 * `url`, or a local server. scenarios: others than the gate's (tools/rehearse/ninety.mts). Devices: devices.mts ids, "all", or the Pixel 6.
 * accounted: ask about the pieces too (--pieces), as the gate does.
 */
export async function e2e({ url, only, device, part, chrome = findChrome(), scenarios = SCENARIOS, accounted = Boolean(part) }: { url?: any; only?: any; device?: any; part?: any; chrome?: any; scenarios?: any; accounted?: any } = {}) {
  const devices = pickDevices(device);
  if (!chrome) return { skipped: 'no Chrome found (install Chrome or set CHROME=/path/to/chrome); nothing was run' };
  const t0 = Date.now();
  const other = process.argv.indexOf('--root'); // another checkout's page, walked by this one's scenarios: does a new one fail on the version that had the fault? (ask.mts --camera)
  const local = url ? null : await serve(other > 0 ? process.argv[other + 1] : ROOT);
  const base = url ? (url.endsWith('/') ? url : `${url}/`) : local.url;
  const browser = await launch(chrome);
  const cdp = await Cdp.open(browser.ws);
  try {
    const asked = scenarios.filter((s) => !only || s.name.includes(only));
    const all = url ? asked.filter(liveToo) : asked;
    const picked = part ? shares(all, part.of)[part.n - 1] : all;
    const runs = devices.flatMap((d) => picked.map((s) => ({ s, d, name: devices.length > 1 ? `${s.name} [${d.id}]` : s.name })));
    const { queue, alone } = turns(runs.map((r) => r.s));
    const results = [], pieces = notebook();
    // said as each ends: a run that is cut off at the gate's limit had nothing to show for it (Dec 28)
    const ended = (r) => { if (part) console.error(`ended after ${Math.round((Date.now() - t0) / 1000)} s  ${r.name}  ${r.ms} ms${r.waited ? `  ${r.waited}` : ''}${r.ok ? '' : `  FAIL ${String(r.why).slice(0, 300)}`}`); return r; };
    const runOne = async ({ s, d, name }, again = false) => {
      const p = await cdp.page(d);
      if (accounted) p.meet = (where) => pieces.look(p, where); // every piece on it is written down (tools/pieces, ADR 0135)
      const ts = Date.now();
      try {
        // one that waits for ever says so, and where, instead of using up the gate's time in silence (lesson 134)
        let late;
        const limit = new Promise((_, no) => { late = setTimeout(async () => no(new Error(`no end after ${LONGEST_MS / 1000} s${p.doing ? `, at ${p.doing}` : ''}, ${await p.where().catch(() => '')}`)), LONGEST_MS); });
        const detail = await Promise.race([s.run(p, base, d), limit]).finally(() => clearTimeout(late));
        if (p.errors.length) throw new Error(`page error: ${p.errors[0]}`);
        if (accounted) await pieces.last(p, `the end of "${s.name}"`);
        return { name, device: d.id, ok: true, ms: Date.now() - ts, detail, waited: waited(p) };
      } catch (err) {
        const turnedAway = url && !again && p.lost.some((l) => l.startsWith('429 '));
        // a page that waited for a file the server never gave says so, or it reads as a fault of the app's
        const lost = p.lost.length ? `; ${p.lost.length} did not load, first ${p.lost[0]}` : '';
        if (!turnedAway) return { name, device: d.id, ok: false, ms: Date.now() - ts, why: `${err.message}${p.doing && !err.message.includes(p.doing) ? `, at ${p.doing}` : ''}${/^timed out/.test(err.message) ? `, ${await p.shows()}; ${await p.where().catch(() => '')}` : ''}${lost}`, errors: p.errors.slice(0, 3), waited: waited(p) };
        console.log(`turned away, asked again in a minute: ${name}${lost}`);
      } finally {
        await Promise.race([p.close(), new Promise((r) => setTimeout(r, 3000))]);
      }
      await new Promise((r) => setTimeout(r, LIVE_REST_MS));
      return runOne({ s, d, name }, true);
    };
    await Promise.all(Array.from({ length: url ? AT_ONCE_LIVE : AT_ONCE }, async () => {
      for (let i = queue.shift(); i !== undefined; i = queue.shift()) results[i] = ended(await runOne(runs[i]));
    }));
    for (const i of alone) results[i] = ended(await runOne(runs[i]));
    if (accounted) { let r; try { r = pieces.judge(); } catch (e) { r = { stops: [e.message], ms: 0 }; } results.push(ended({ name: ACCOUNTED, device: devices[0].id, ok: !r.stops.length, ms: r.ms, why: r.stops.join('\n') })); }
    return { ok: results.length > 0 && results.every((r) => r.ok), base: url ? base : 'local', localOnly: asked.filter((s) => !all.includes(s)).map((s) => s.name), devices: devices.map((d) => d.id), ms: Date.now() - t0, results };
  } finally {
    cdp.ws.close();
    await browser.stop();
    local?.close();
  }
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const args = process.argv.slice(2);
  const opt = (k) => (args.includes(k) ? args[args.indexOf(k) + 1] : undefined);
  if (opt('--shots')) {
    process.env.SHOTS = opt('--shots');
    mkdirSync(process.env.SHOTS, { recursive: true });
  }
  const report = await e2e({ url: opt('--url'), only: opt('--only'), device: opt('--device'), part: args.includes('--part') ? partOf(opt('--part')) : undefined, ...(args.includes('--pieces') && { accounted: true }) });
  if (report.skipped) {
    console.log(`e2e skipped: ${report.skipped}.`);
    process.exit(args.includes('--require') ? 1 : 0);
  }
  for (const r of report.results) console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}  ${r.ms} ms${r.ok ? '' : `  ${r.why}`}`);
  if (report.localOnly.length) console.log(`left to the local run, a stand-in answers them: ${report.localOnly.join('; ')}`);
  console.log(JSON.stringify(report));
  process.exit(report.ok ? 0 : 1);
}
