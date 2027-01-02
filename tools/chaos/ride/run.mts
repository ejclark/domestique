#!/usr/bin/env node
/**
 * Chaos for the ride: thousands of made-up rides in the real page, each with trouble drawn from a seed, judged by plain rules
 * (rules.mts) and no AI (ADR 0098). Nothing leaves the machine: Claude, the sensors, the microphone and the voice are all made up.
 *
 *   CHROME=/path/to/chrome node tools/chaos/ride/run.mts --n 500 [--from 1] [--jobs 4] [--out rides.jsonl]
 *   ... --clean                 rides with no trouble: anything they raise is the harness's own fault
 *   ... --seed 123 [--log]      one ride again, with what was said
 *   ... --only drop,reload      only these kinds of trouble
 *   ... --min 10                stop after this many minutes, whatever --n says
 *   ... --causes [--most 24]    group what broke by cause: ride it again, take trouble away until it holds
 *   ... --night                 15 minutes of new rides, their causes, a report; red when a cause is new; by hand since Dec 29 (ADR 0117)
 *   ... --root /path            another checkout (to see whether an old build breaks)
 */
import { cpSync, mkdtempSync, readFileSync, writeFileSync, appendFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve, launch, findChrome, Cdp } from '../../e2e/run.mts';
import { worldSource } from '../../rehearse/world.ts';
import { rideOf, said } from './seed.mts';
import { trouble } from './trouble.ts';
import { drive } from './drive.ts';
import { finish } from './finish.ts';
import { PLANS } from '../../../src/plan.ts';
import { causes, report } from './shrink.mts';

const ROOT = fileURLToPath(new URL('../../..', import.meta.url));
/** Every ride starts at this made-up moment, so a seed plays the same on any day. */
const BASE = Date.UTC(2030, 5, 3, 15, 0, 0);

/** Trouble that leaves his legs, his pedals and the clock alone: what was ridden is then beyond doubt. */
const CALM = ['reload', 'endload', 'pause', 'offline', 'claude', 'mishear', 'music', 'nomic', 'voice'];

/** Lengths shortened, so a few minutes hold several step changes. Targets, rules and words stay the app's own. */
const SHORTER = [
  [/sec: 600/g, 'sec: 50'], ['intervals(2, 720, 300)', 'intervals(2, 110, 50)'], ['intervals(3, 480, 240)', 'intervals(3, 90, 45)'], ['intervals(5, 180, 180)', 'intervals(5, 60, 45)'],
] as const;

/** The site as it is, copied aside with short workouts. @returns a folder */
export function shortSite(root: string = ROOT): string {
  const out = mkdtempSync(join(tmpdir(), 'domestique-chaos-'));
  cpSync(root, out, { recursive: true, filter: (f) => !/[\\/](\.git|node_modules|test|docs|metrics|\.claude|tools)([\\/]|$)/.test(f.slice(root.length)) });
  const at = join(out, 'src/plan.ts');
  let text = readFileSync(at, 'utf8');
  for (const [a, b] of SHORTER) {
    const next = text.replace(a, b);
    if (next === text) throw new Error(`src/plan.ts no longer has ${a}: update SHORTER in tools/chaos/ride/run.mts`);
    text = next;
  }
  writeFileSync(at, text);
  return out;
}

const INIT = (now, ride) => `if (location.protocol.startsWith('http')) {
  const Real = Date.now.bind(Date), began = Real();
  Date.now = () => ${BASE} + Real() - began;
  if (${now ?? 0} && !sessionStorage.getItem('rehearsal:clock')) sessionStorage.setItem('rehearsal:clock', '${now ?? 0}');
  if (!localStorage.getItem('ride-coach:claude')) {
    localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real');
    localStorage.setItem('ride-coach:plan', '${ride.plan}');
    localStorage.setItem('ride-coach:coach', JSON.stringify({ mode: '${ride.mode}', anchors: { hr: 190, power: 200, lthr: 173 } }));
  }
  (() => { ${worldSource()} })();
  (${trouble.toString()})();
  window.addEventListener('domestique:booted', () => { window.started = true; });
}`;

/** One tab. @param ctx browser context */
async function tab(cdp: Cdp, ctx: string, ride, now?) {
  const { targetId } = await cdp.send('Target.createTarget', { url: 'about:blank', browserContextId: ctx });
  const { sessionId } = await cdp.send('Target.attachToTarget', { targetId, flatten: true });
  const send = (m, p = {}) => cdp.send(m, p, sessionId);
  await Promise.all([send('Page.enable'), send('Runtime.enable')]);
  await send('Emulation.setDeviceMetricsOverride', { width: 412, height: 813, deviceScaleFactor: 1, mobile: true });
  await send('Page.addScriptToEvaluateOnNewDocument', { source: INIT(now, ride) });
  const evaluate = async (expression) => {
    const r = await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true, userGesture: true });
    if (r.exceptionDetails) throw new Error(`page: ${r.exceptionDetails.exception?.description?.split('\n').slice(0, 3).join(' ') ?? r.exceptionDetails.text}`);
    return r.result.value;
  };
  let n = 0;
  return {
    evaluate,
    shot: async () => Buffer.from((await send('Page.captureScreenshot', { format: 'png' })).data, 'base64'),
    async open(base) {
      const url = `${base}ride.html?n=${++n}`;
      await send('Page.navigate', { url });
      for (let i = 0; i < 300; i++) {
        if (await evaluate(`location.href === ${JSON.stringify(url)} && window.started === true`).catch(() => false)) return;
        await new Promise((r) => setTimeout(r, 50));
      }
      throw new Error('the page never started');
    },
    close: () => cdp.send('Target.closeTarget', { targetId }).catch(() => {}),
  };
}

type Tally = Record<string, number>;
/** What is really so in the ride, whatever the page shows, carried over a closed page (drive.ts). The last two rows are there once it happened. */
type Truth = {
  sec: number, away: number, held: number, plan: string, idx: number, into: number, done: boolean, stepAt: number, slack: number, stepSlack: number, paused: boolean, legs: boolean, still: number, watts: number, hr: number,
  had: { hr: boolean, power: boolean }, near: Tally, started: number[], on: (ReturnType<typeof rideOf>['trouble'][number] & { until: number, ended: boolean })[], failed: Tally, gap: number,
  loads?: number, lost?: number, aimAt?: number, unsaved?: number, wrong?: Tally, wasFull?: boolean, follow?: boolean,
  reps?: Record<string, { w: number, n: number }>,
};
const call = (fn, o) => `(${fn.toString()})(${JSON.stringify(o)})`;
const ROWS = `new Promise((ok) => { const q = indexedDB.open('domestique-history', 1); q.onupgradeneeded = () => q.result.createObjectStore('rides', { keyPath: 'id' }); q.onerror = () => ok([]); q.onsuccess = () => { const db = q.result; const all = db.transaction('rides').objectStore('rides').getAll(); all.onsuccess = () => { db.close(); ok(all.result.map((r) => ({ id: r.id, n: r.samples.length, gone: Boolean(r.discarded), plan: r.sum?.plan ?? null, intervals: r.sum?.intervals ?? [], movingMs: r.snap?.movingMs ?? null, laps: r.sum?.laps?.length ?? 0, onTarget: r.inBand ?? null }))); }; }; })`;
const LOG = `(() => { try { const d = JSON.parse(localStorage.getItem('ride-coach:current-log')); return d && { n: d.samples.length, open: d.open, dropped: d.dropped, filed: d.filed }; } catch (e) { return { broken: String(e) }; } })()`;

/**
 * Ride one made-up ride, start to saved.
 * @param ride seed.mts rideOf @param o keep: with the log
 * */
export async function rideOne(cdp: Cdp, base: string, ride: Loose, { keep = false, shot = null }: {keep?: boolean, shot?: Function} = {}): Promise<{seed: number, found: Loose[], sec: number, log?: any[]}> {
  const { browserContextId: ctx } = await cdp.send('Target.createBrowserContext', { disposeOnDetach: true });
  const p = await tab(cdp, ctx, ride);
  const found = [];
  const log = [];
  const run = (ms) => p.evaluate(`rehearsal.run(${ms})`);
  const T: Truth = { sec: 0, away: 0, held: 0, plan: ride.plan, idx: 0, into: 0, done: ride.plan === 'steady', stepAt: 0, slack: 4, stepSlack: 6, paused: false, legs: true, still: 0, watts: 60, hr: 92, had: { hr: false, power: false }, near: {}, started: [], on: [], failed: {}, gap: 0 };
  let truth = T;
  const fail = (rule, why) => { if (!truth.failed[rule]) { truth.failed[rule] = truth.sec; found.push({ rule, sec: truth.sec, why, amid: truth.on.filter((t) => truth.sec < t.until + 20).map((t) => t.kind) }); } };
  try {
    await p.open(base);
    await run(1000);
    await p.evaluate(`document.getElementById('setup-bike')?.click(); chaos.sensors.hr.want = 92; chaos.sensors.power.want = 60;`);
    for (const k of ['hr', 'power']) { await p.evaluate(`document.getElementById('connect-${k}').click()`); await run(1500); }
    await p.evaluate(`document.getElementById('start').click()`);
    for (let guard = 0; guard < 12; guard++) {
      const r = await p.evaluate(call(drive, { ride, truth: { ...truth, slack: Math.min(truth.slack, 1e9), stepSlack: Math.min(truth.stepSlack, 1e9) } }));
      truth = r.truth;
      found.push(...r.found);
      log.push(...r.log);
      if (r.end === 'done') break;
      if (r.end === 'tab') await other(r.t);
      if (r.end === 'reload' && !(await again(r.t))) return { seed: ride.seed, found, sec: truth.sec, ...(keep && { log }) };
    }
    if (shot) await shot(p);
    const load = ride.trouble.find((t) => t.kind === 'endload');
    let r = await p.evaluate(call(finish, { truth, until: load?.of ?? null }));
    found.push(...r.found);
    if (load && !truth.failed['stop-fails']) {
      truth.on.push({ ...load, until: Infinity, ended: true });
      log.push([truth.sec, 'trouble', `endload:${load.of}`]);
      if (load.of === 'saving') { // he tapped it and the page was gone: it has to be filed all the same
        await reopen(load);
        await run(2000);
        if (truth.wasFull) return { seed: ride.seed, found, sec: truth.sec, ...(keep && { log }) }; // no room, and nobody left to tell him
      } else if (await waits(load)) {
        r = await p.evaluate(call(finish, { truth, back: true }));
        found.push(...r.found);
      } else return { seed: ride.seed, found, sec: truth.sec, ...(keep && { log }) };
    }
    log.push([truth.sec, 'at the end', r.said]);
    if (!truth.failed['stop-fails']) await kept(r.said);
  } finally {
    await p.close();
    await cdp.send('Target.disposeBrowserContext', { browserContextId: ctx }).catch(() => {});
  }
  return { seed: ride.seed, found, sec: truth.sec, ...(keep && { log }) };

  /** The seconds the phone has to hold: it is written down every five, so each time the page went without a word up to five are gone. */
  function least() { return truth.sec - 8 - 5 * Math.max(0, (truth.loads ?? 0) - 1) - (truth.lost ?? 0); }

  /** The page is gone, and `t.sec` later it is loaded again. */
  async function reopen(t) {
    truth.loads = (truth.loads ?? 0) + 1;
    if (t.of === 'closed') await p.evaluate('chaos.hide(true)');
    await p.evaluate(`chaos.sleep(${Math.max(1, t.sec)}); sessionStorage.setItem('rehearsal:clock', String(rehearsal.now()))`);
    await p.open(base);
    await run(1200);
  }

  /** The page is loaded again: the ride has to wait there, whole. */
  async function waits(t): Promise<boolean> {
    const blind = truth.wasFull;
    await reopen(t);
    const saved = await p.evaluate(LOG);
    const there = await p.evaluate(`Boolean(document.querySelector('[data-finish-act="resume"]')?.getClientRects().length)`);
    if (!there && truth.on.some((o) => o.kind === 'tab' && o.of === 'save') && (await p.evaluate(ROWS)).some((x) => !x.gone && x.n >= truth.sec - 30)) return false; // he saved it in the other tab: over, and kept
    if (!there || !saved || saved.n < least()) {
      if (!blind) fail('lost-ride', `after the page closed at ${truth.sec} s the phone holds ${saved?.n ?? 'no'} seconds${there ? '' : ', and no way back to the ride'}`); // no room: he was told to keep the page open (the rule unsaved)
      truth.lost = truth.sec - (saved?.n ?? 0);
      truth.slack = truth.stepSlack = Infinity; // what comes after is that same loss, not another
    }
    return there;
  }

  /** It is there: Resume, and it has to go on. */
  async function again(t) {
    if (!await waits(t)) return false;
    const from = await p.evaluate('rehearsal.now()');
    await p.evaluate(`document.querySelector('[data-finish-act="resume"]').click()`);
    await run(1500);
    for (const k of ['power', 'hr']) { await p.evaluate(`document.querySelector('#platform-note [data-note="${k}"]')?.click()`); await run(1200); }
    const went = Math.round(((await p.evaluate('rehearsal.now()')) - from) / 1000);
    truth.sec += went;
    if (!truth.done) truth.into += went;
    truth.slack += 9;
    truth.stepSlack += 9;
    truth.follow = true;
    truth.paused = false;
    truth.legs = true;
    truth.had = { hr: false, power: false };
    truth.near = {};
    truth.aimAt = from + 9000; // Resume says the step it came back to, which may be over a second later
    truth.unsaved = 0;
    truth.wrong = {};
    for (const o of truth.on) if (['lock', 'call', 'pause', 'legs'].includes(o.kind)) o.ended = true;
    return true;
  }

  /** The app in a second tab, over the ride in the first. */
  async function other(t) {
    const q = await tab(cdp, ctx, ride, await p.evaluate('rehearsal.now()'));
    try {
      await q.open(base);
      await q.evaluate('rehearsal.run(2000)');
      if (t.of !== 'look') await q.evaluate(`document.querySelector('[data-finish-act="${t.of === 'save' ? 'done' : 'discard'}"]')?.click()`);
      await q.evaluate('rehearsal.run(2500)');
    } finally {
      await q.close();
    }
  }

  /** What is saved is what he rode, as far as no other trouble makes that a matter of opinion. */
  function right(row: Loose) {
    const kinds = ride.trouble.map((t) => t.kind);
    if (truth.wasFull || kinds.some((k) => ['clock', 'tab', 'lock'].includes(k))) return;
    const name = PLANS[truth.plan].steps.length ? PLANS[truth.plan].name : null;
    if (row.plan !== name) return fail('wrong-record', `he rode ${name ?? 'a free ride'}, and it is saved as ${row.plan ?? 'a free ride'}`);
    if (kinds.some((k) => !CALM.includes(k))) return; // the pedals or his legs had a say in it
    const rode = truth.sec + truth.away - truth.held;
    if (Math.abs(row.movingMs / 1000 - rode) > Math.min(truth.slack, 40) + 6) return fail('wrong-record', `${rode} s were ridden and ${Math.round(row.movingMs / 1000)} s are saved`);
    if (!name) return;
    const near = (i) => truth.into < 12 && i === truth.idx - 1; // ended as he did: either count is right
    const reps = Object.entries<Truth['reps'][string]>(truth.reps ?? {}).filter(([i]) => truth.done || Number(i) < truth.idx).map(([i, s]) => ({ i: Number(i), watts: Math.round(s.w / s.n), give: 10 + (3 * s.w) / s.n / s.n })); // the app's power is a 3 s average: on 30 s from a standstill that is a tenth
    const least = reps.filter((r) => !near(r.i)).length;
    if (row.intervals.length < least || row.intervals.length > reps.length + 1) return fail('wrong-record', `${reps.length} intervals were finished and ${row.intervals.length} are saved`);
    const off = reps.find((r, n) => n < row.intervals.length && Math.abs(row.intervals[n] - r.watts) > r.give);
    if (off) return fail('wrong-record', `an interval ridden at ${off.watts} W is saved as ${row.intervals[reps.indexOf(off)]} W`);
    if (least && row.onTarget === null) fail('wrong-record', 'its time on target is not saved');
  }

  /** Saved: in Past rides, whole; or still on the phone, and the screen says it isn't saved yet. */
  async function kept(words) {
    let rows = [];
    for (let i = 0; i < 20; i++) { rows = (await p.evaluate(ROWS)).filter((r) => !r.gone); if (rows.some((x) => x.n >= least())) break; await run(100); words = await p.evaluate(`document.getElementById('ride-note')?.textContent ?? null`) || words; }
    const most = Math.max(0, ...rows.map((r) => r.n));
    const want = least();
    if (most >= want) return right(rows.find((x) => x.n === most));
    const left = await p.evaluate(LOG);
    if (/not saved/.test(words ?? '') && (left?.n ?? 0) >= want) { // it says so, and it is still there: once there is room it has to be filed
      await p.open(base);
      await run(2500);
      const now = (await p.evaluate(ROWS)).filter((r) => !r.gone);
      if (!now.some((r) => r.n >= want)) fail('lost-ride', `"${words}", and it was not filed when the app opened again: ${JSON.stringify(now)}`);
      return;
    }
    if (/is not saved.*Save the file/s.test(words ?? '')) { // no room anywhere, and it says so: the file it offers has to hold the ride
      const bytes = await p.evaluate(`(async () => { document.querySelector('#ride-note button')?.click(); await rehearsal.run(1500); return chaos.files.at(-1) ?? 0; })()`);
      if (bytes < want * 8) fail('lost-ride', `the phone had no room, and the file it offered for ${truth.sec} s has ${bytes} bytes`);
      return;
    }
    fail('lost-ride', `Save was tapped after ${truth.sec} s; Past rides holds ${rows.length ? `${most} s` : 'no ride'}, the phone ${left?.n ?? 'nothing'}, and the screen says "${words}"`);
  }
}

/**
 * A few browsers that ride what they are handed.
 * */
export async function stable({ root = ROOT, jobs = 4 }: {root?: string, jobs?: number} = {}): Promise<{play: (ride: Loose, o?: {keep?: boolean}) => Promise<Loose>, stop: () => Promise<void>}> {
  const chrome = findChrome();
  if (!chrome) throw new Error('no Chrome: set CHROME=/path/to/chrome');
  const site = shortSite(root);
  const server = await serve(site);
  const idle = [];
  const waiting = [];
  const fresh = async (b) => { await b.c?.stop(); b.c = await launch(chrome); b.cdp = await Cdp.open(b.c.ws); b.used = 0; return b; };
  const all = await Promise.all(Array.from({ length: jobs }, () => fresh({})));
  idle.push(...all);
  const take = () => (idle.length ? idle.pop() : new Promise((ok) => waiting.push(ok)));
  const back = (b) => { const next = waiting.shift(); if (next) next(b); else idle.push(b); };
  return {
    async play(ride, { keep = false }: { keep?: boolean } = {}) {
      const b = await take();
      const t0 = Date.now();
      let r;
      for (let i = 0; i < 2; i++) { // a browser that dies is the machine's trouble, not the ride's
        let late;
        try {
          r = await Promise.race([rideOne(b.cdp, server.url, ride, { keep }), new Promise((_, no) => { late = setTimeout(() => no(new Error('stuck for 90 s')), 90000); })]);
          break;
        } catch (err) {
          r = { seed: ride.seed, found: [], broke: String(err.message ?? err), sec: 0 };
          await fresh(b);
        } finally {
          clearTimeout(late);
        }
      }
      if (++b.used >= 60) await fresh(b);
      back(b);
      return { ...r, ms: Date.now() - t0 };
    },
    async stop() {
      await Promise.all(all.map((b) => b.c.stop()));
      server.close();
      rmSync(site, { recursive: true, force: true });
    },
  };
}

/** Many rides. */
export async function rideAll(rides: Loose[], { pool, until = Infinity, keep = false, onRide = () => {} }: {pool: Loose, until?: number, keep?: boolean, onRide?: (r: Loose, ride: Loose) => void}): Promise<Loose[]> {
  const out = [];
  await Promise.all(rides.map(async (ride) => {
    if (Date.now() > until) return;
    const r = await pool.play(ride, { keep });
    out.push(r);
    onRide(r, ride);
  }));
  return out;
}

const run = async () => {
  const arg = (k, d = null) => { const i = process.argv.indexOf(`--${k}`); return i < 0 ? d : process.argv[i + 1]; };
  const has = (k) => process.argv.includes(`--${k}`);
  const o = { clean: has('clean'), only: arg('only')?.split(',') ?? null };
  const one = arg('seed');
  const night = has('night');
  const from = Number(one ?? arg('from', night ? Math.floor(Date.now() / 864e5) * 10000 : 1)); // every night its own rides, and the date gives them back
  const n = one ? 1 : Number(arg('n', night ? 5000 : 100));
  const file = arg('out');
  const t0 = Date.now();
  const until = t0 + Number(arg('min', night ? 15 : Infinity)) * 60000;
  const broken = [];
  const pool = await stable({ root: arg('root') ?? ROOT, jobs: Number(arg('jobs', 4)) });
  const all = [];
  const lanes = Number(arg('jobs', 4));
  let next = from;
  await Promise.all(Array.from({ length: lanes }, async () => {
    while (next < from + n && Date.now() < until) {
      const ride = rideOf(next++, o);
      const r = await pool.play(ride, { keep: has('log') });
      all.push(r);
      if (r.found.length || r.broke) broken.push({ ride, found: r.found });
      if (file) appendFileSync(file, `${JSON.stringify({ ...r, ride: said(ride), mode: ride.mode, plan: ride.plan })}\n`);
      if (has('log')) for (const l of r.log ?? []) console.log(l.join(' | '));
      if (!has('quiet') && !night && (r.found.length || r.broke)) console.log(`seed ${r.seed} (${ride.mode} ${ride.plan} ${ride.sec}s; ${said(ride)})${r.broke ? ` BROKE ${r.broke}` : ''}${r.found.map((f) => `\n   ${f.rule} at ${f.sec}s: ${f.why}`).join('')}`);
    }
  }));
  const count: Loose = {};
  for (const r of all) for (const f of r.found) count[f.rule] = (count[f.rule] ?? 0) + 1;
  const sum = { rides: all.length, withTrouble: broken.length, broke: all.filter((r) => r.broke).length, hours: +(all.reduce((a, r) => a + r.sec, 0) / 3600).toFixed(1), seconds: Math.round((Date.now() - t0) / 1000), rules: count };
  if (night || has('causes')) {
    const list = await causes(broken, async (ride) => (await pool.play(ride)).found, { most: Number(arg('most', 24)), until: Date.now() + Number(arg('dig', 10)) * 60000 });
    console.log(report(list, sum));
    if (night && list.some((c) => c.repeats && !c.known)) process.exitCode = 1;
    if (sum.broke > sum.rides / 20 || sum.rides < 20) { console.log(`\nThe harness itself is unwell: ${sum.rides} rides, ${sum.broke} never finished.`); process.exitCode = 1; }
  }
  console.log(JSON.stringify(sum));
  await pool.stop();
};
if (process.argv[1] === fileURLToPath(import.meta.url)) await run();
