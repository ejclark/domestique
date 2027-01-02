/**
 * The release check (ADR 0066): a ride begun on the version that is live now takes this one mid-ride and goes on: the same
 * second, step, lap, notes, report and settings, and a ride saved whole. The other swap scenarios put this checkout in twice, so
 * they can't see a change in how something is saved. A version that says it can't carry the ride (CARRIES_FROM in src/form.ts)
 * must not be offered until the ride has ended.
 */
import { execFile } from 'node:child_process';
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { promisify } from 'node:util';
import { lifter } from '../rehearse/lifter.ts';
import { onDisk } from '../ts/js.mts';
import { worldSource } from '../rehearse/world.ts';
import { ANSWERS, check, clean, connect, note, realRide, ride, same, stage } from './swap.mts';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const SITE = 'https://ejclark.github.io/domestique/';
// never execFileSync: six scenarios share this process, and a fetch that stops it holds a finger down in someone else's (lesson 158)
const run = promisify(execFile);
const git = (...a) => run('git', ['-C', repo, ...a], { encoding: 'utf8', maxBuffer: 1 << 28 });

/** The commit that is live: $LIVE_SHA, or what the site says. A signal can fail once; not knowing is a failure, never a pass. */
async function liveSha() {
  if (process.env.LIVE_SHA) return process.env.LIVE_SHA;
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(`${SITE}version.json?t=${Date.now()}`, { signal: AbortSignal.timeout(8000), cache: 'no-store' });
      const sha = /^[0-9a-f]{7,40}/.exec((await res.json()).version)?.[0];
      if (sha) return sha;
      throw new Error('it names no commit');
    } catch (err) {
      if (i === 2) throw new Error(`can't tell which version is live (${err.message}); set LIVE_SHA to check against another`);
      await new Promise((r) => setTimeout(r, 1500));
    }
  }
}

let fetching; // one fetch for all who ask: two at once trip over git's own lock

/** That version's files, in a folder of their own. CI has one commit, so older ones are fetched. */
export async function liveCheckout(): Promise<{sha: string, dir: string}> {
  const sha = await liveSha();
  const has = () => git('cat-file', '-e', `${sha}^{commit}`).then(() => true, () => false);
  if (!(await has())) await (fetching ??= git('fetch', '--quiet', '--depth=60', 'origin', 'main'));
  check(await has(), `the live version ${sha} is not among the last 60 commits of main`);
  const dir = mkdtempSync(join(tmpdir(), 'domestique-live-'));
  const tar = join(dir, 'live.tar');
  await git('archive', '--format=tar', '-o', tar, sha);
  await run('tar', ['-xf', tar, '-C', dir]);
  rmSync(tar);
  return { sha: sha.slice(0, 7), dir };
}

const carries = (dir) => {
  try {
    const src = readFileSync(onDisk(join(dir, 'src/form.ts')), 'utf8');
    return Number(/CARRIES_FROM = (\d+)/.exec(src)[1]);
  } catch {
    return 1; // from before src/form.ts
  }
};

/** What was saved and has to be there on the other side. The ride's own place is in swap.mts's RIDE. */
const KEPT = `(() => {
  const all = Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)]));
  const log = JSON.parse(all['ride-coach:current-log'] ?? 'null');
  const lines = JSON.parse(all['ride-coach:talk-log'] ?? '[]').flatMap((s) => s.lines).map(([, type, { sent, ...x }]) => type + JSON.stringify(x)); // sent: whether it has gone to the account, which changes
  return { form: log?.form ?? 1, startedAt: log?.startedAt, samples: log?.samples ?? [], lines, reports: JSON.parse(all['ride-coach:talk-log'] ?? '[]').filter((s) => s.kind === 'ride').length,
    settings: ['ride-coach:coach', 'ride-coach:plan', 'ride-coach:claude', 'ride-coach:auto-lap', 'ride-coach:level:threshold', 'ride-coach:device:hr', 'ride-coach:device:power', 'domestique:weight', 'domestique:bests'].map((k) => k + ' ' + all[k]) };
})()`;

export const fromLiveScenario = (serve) => ({
  name: 'from the live version, mid-ride',
  long: true,
  async run(p) {
    const live = await liveCheckout();
    const s = await stage(p, serve, live.dir);
    try {
      await realRide(p, s);
      await p.evaluate(`localStorage.setItem('domestique:weight', '{"value":170,"unit":"lb"}'); localStorage.setItem('domestique:bests', '{"60":999}')`);
      await ride(p, { min: 14, script: [{ at: 300, open: true, say: 'lap' }], answers: ANSWERS });
      await s.pause();
      await s.release('bbbbbbb');
      const waits = (await p.evaluate(KEPT)).form < carries(repo);
      if (waits) {
        for (let i = 0; i < 8; i++) { await s.run(5000); await new Promise((r) => setTimeout(r, 60)); }
        check(!(await s.offered()), 'a version that can’t carry this ride was offered in the middle of it');
        await p.tap('#pause');
        await s.stop();
        await p.tap('[data-finish-act="done"]');
        await s.run(3000);
        await p.waitFor(`${note}.checkVisibility()`, 'the offer once the ride has ended');
        await clean(p);
        return { live: live.sha, waited: true };
      }
      await s.offer(`the live version, ${live.sha}`);
      await s.run(4000);
      const [was, had] = [await s.see(), await p.evaluate(KEPT)];
      check(had.samples.length > 700 && had.lines.length > 3, `too little before the update: ${had.samples.length} readings, ${had.lines.length} lines in the report`);
      await p.evaluate(`window.old = true; ${note}.click()`);
      await s.back('bbbbbbb');
      await s.run(2500);
      same(was, await s.see(), `from ${live.sha}`, ['paused', 'plan', 'lap', 'hushed', 'mic', 'step', 'box']); // not how the screen words things: that may change
      const has = await p.evaluate(KEPT);
      check(has.startedAt === had.startedAt && JSON.stringify(has.samples.slice(0, had.samples.length)) === JSON.stringify(had.samples), 'readings from before the update changed or went');
      for (const [i, x] of had.settings.entries()) check(has.settings[i] === x, `a setting changed: ${x.split(' ')[0]}`);
      const lost = had.lines.filter((x) => !has.lines.includes(x));
      check(!lost.length, `the report lost ${lost.length} lines: ${lost[0]}`);
      check(has.reports === had.reports, `the ride's report is in ${has.reports} parts, and was in ${had.reports}`);
      await connect(p, s);
      await p.tap('#pause');
      await ride(p, { min: 3, answers: ANSWERS });
      await s.stop();
      await p.go(`${s.url}ride.html?again`); // closed before Save: the ride and its report wait, whole
      await p.waitFor(`window.started && document.querySelector('[data-finish-act="copy"]')?.getClientRects().length`, 'the open ride after the page was loaded again');
      await s.run(1500); // past the moment it ignores a lifting finger
      const again = await p.evaluate(KEPT);
      check(again.reports === had.reports && had.lines.every((x) => again.lines.includes(x)), `loaded again before Save, the report is in ${again.reports} parts, or lost a line`);
      await p.tap('[data-finish-act="done"]');
      await s.run(3000);
      await p.waitFor(`document.querySelectorAll('#history li').length === 1`, 'the ride in Past rides');
      const kept = await p.evaluate(`import('./raw/saved.js').then(({ records }) => records('ride').all()).then(([r]) => ({ first: r.samples[0], n: r.samples.length }))`);
      check(JSON.stringify(kept.first) === JSON.stringify(had.samples[0]) && kept.n >= had.samples.length + 150, `the ride was saved with ${kept.n} readings, after ${had.samples.length} before the update`);
      await clean(p);
      return { live: live.sha, readings: kept.n, step: was.step };
    } finally {
      s.close();
      rmSync(live.dir, { recursive: true, force: true });
    }
  },
});

/** The workout under way, as it is kept: every set so far, and where he stands. */
const OPEN = `(() => { const o = JSON.parse(localStorage.getItem('domestique:strength:open') ?? 'null'); return o && { day: o.dayId, at: o.session.i, log: o.session.log.map((x) => [x.ex, x.kind, x.set, x.reps, x.weight].join(' ')) }; })()`;
/** It stands because he said so, as it is kept and not only on the screen. */
async function stands(p, when) {
  const is = await p.evaluate(`(() => { const { asked, phase, stillFrom } = JSON.parse(localStorage.getItem('domestique:strength:open')).session; return { asked, phase, stillFrom, sign: !document.getElementById('still').hidden, at: location.hash }; })()`);
  check(is.asked === true, `${when}: he paused the workout, and it goes on without him: ${JSON.stringify(is)}`);
}
/** As he leaves it for the night, five sets in. Said again while it doesn't stand, as anyone would: the microphone can be between two of its sessions. */
async function pause(p) {
  await p.evaluate(`(async () => { for (let i = 0; i < 4 && document.getElementById('still').hidden; i += 1) { rehearsal.ear.say('pause'); await rehearsal.run(4000); } })()`);
  await stands(p, 'on the live version');
}
/**
 * The same in the middle of a workout. The page he has open goes on after the release, and still gets what it asks for by its own names; loaded again it is the new version, with every
 * set where it was; and it opens like that with no signal too.
 */
export const fromLiveLiftScenario = (serve, { goBack = false, onSite = null }: { goBack?: boolean; onSite?: any } = {}) => ({
  name: onSite ? 'a whole workout on the live site' : goBack ? 'back to the live version, mid-workout' : 'from the live version, mid-workout',
  long: true,
  async run(p) {
    const live = onSite ? { sha: await liveSha() } : await liveCheckout(), s = onSite ? await theSite(p, live, onSite) : await stage(p, serve, goBack ? repo : live.dir, { killed: true }), ready = `document.documentElement?.dataset.ready === 'strength' && window.rehearsal`;
    const worked = async () => (await p.evaluate(OPEN))?.log.filter((x) => / work /.test(x)).length;
    const lift = async (sets, what) => { p.doing = what; const { sets: did, timedOut, over, log } = await p.evaluate(`(${lifter})({ stopAt: ${sets}, maxMin: 12 })`); check(did === sets && !timedOut && !over, `${what}: ${did} sets done, of ${sets}: ${log.slice(-8).map((l) => l.join(' ')).join(' / ')}`);
      for (let i = 0; i < 40 && !((await worked()) >= sets); i++) await p.evaluate('rehearsal.run(250)'); // he counts the set as he says "done"; the page has it a moment later
      check((await worked()) === sets, `${what}: ${sets} sets done, ${await worked()} written down`); };
    /** Loaded again: on with the lift by itself, or by Carry on. */
    const back = async (what) => { // killed: a real phone asks before it leaves a workout, and nobody is here to say yes
      p.doing = what; await p.evaluate('window.old = true'); await p.send('Page.reload'); await p.waitFor(`!window.old && ${ready}`, what);
      for (let i = 0; i < 10 && (await p.evaluate(`document.getElementById('live').hidden`)); i++) { await p.evaluate('rehearsal.run(500)'); if (i === 5) for (const b of ['#open-go', '#left-go']) if (await p.evaluate(`Boolean(document.querySelector('${b}')?.getClientRects().length)`)) { await p.tap(b); break; } }
      check(!(await p.evaluate(`document.getElementById('live').hidden`)), `${what}: the workout is not on the screen, but ${await p.evaluate(`document.body.innerText.replace(/\\s+/g, ' ').slice(0, 200)`)}`);
      return p.evaluate(OPEN);
    };
    const same = (a, b, what) => check(b && a.day === b.day && a.at === b.at && JSON.stringify(a.log) === JSON.stringify(b.log), `${what}: it was ${JSON.stringify(a)} and is ${JSON.stringify(b)}`);
    const bundled = `Boolean(document.querySelector('script[src^="b/"]'))`;
    try {
      await p.go(`${s.url}strength.html`); await p.waitFor(ready, 'the live lifting page');
      await p.evaluate(`localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real'); localStorage.setItem('domestique:strength:v2', JSON.stringify({ usual: { at: Date.now(), weights: {} } }))`);
      await p.waitFor('navigator.serviceWorker.controller', 'the service worker'); await p.go(`${s.url}strength.html?go`); await p.waitFor(`location.search === '?go' && ${ready}`, 'the live lifting page again');
      await p.tap('#start'); await lift(2, 'on the live version');
      await s.release('bbbbbbb', {}, goBack ? live.dir : repo);
      await lift(5, 'on the live version, after the release'); // the page is the old one, the site is not await pause(p);
      const late = await p.evaluate(`Promise.all([...new Set(performance.getEntriesByType('resource').map((r) => r.name).filter((n) => /\\/(src|b)\\/.*\\.js/.test(n)))].slice(-40).map((n) => fetch(n, { cache: 'reload' }).then((r) => r.ok || n))).then((all) => all.filter((x) => x !== true))`);
      check(!late.length, `the open page can't get ${late.length} of its own scripts any more, first ${late[0]}`);
      const was = await p.evaluate(OPEN); check(was?.log.length >= 5, `too little done before the update: ${JSON.stringify(was)}`);
      same(was, await back('the new version'), 'taken in the middle of a workout'); await stands(p, 'on the new version'); check((await p.evaluate(bundled)) === (onSite ? true : existsSync(join(goBack ? live.dir : repo, 'tools/bundle'))), 'the page that loaded is not the new one');
      await p.evaluate('window.lifterSets = 5'); await lift(6, 'on the new version');
      const then = await p.evaluate(OPEN); same(then, await back('the new version, loaded again'), 'loaded again'); await new Promise((r) => setTimeout(r, 12000)); // it fetches what it may ask for later once it is quiet
      if (onSite) { // to its end, by voice, and saved
        p.doing = 'to the end'; const end = await p.evaluate(`(${lifter})({ maxMin: 100, again: true })`); check(end.over && !end.timedOut, `the workout didn't end: ${end.log.slice(-8).map((l) => l.join(' ')).join(' / ')}`); await p.evaluate('rehearsal.run(20000)'); await clean(p);
        const saved = await p.evaluate(`({ open: Boolean(localStorage.getItem('domestique:strength:open')), title: document.getElementById('sum-title')?.innerText, workouts: JSON.parse(localStorage.getItem('domestique:strength:v2')).sessions.length, build: document.querySelector('[data-build]')?.textContent })`);
        check(!saved.open && saved.workouts === 1, `not saved as one workout: ${JSON.stringify(saved)}`); return { from: live.sha, ...saved, sets: end.sets };
      }
      s.down(true); same(await p.evaluate(OPEN), await back('the new version with no signal'), 'with no signal');
      await p.evaluate('window.lifterSets = 6'); await lift(7, 'with no signal'); s.down(false);
      await clean(p);
      return { live: live.sha, sets: await worked() };
    } finally { s.close(); if (live.dir) rmSync(live.dir, { recursive: true, force: true }); }
  },
});

/** The live site itself, with the made-up lifter's phone and signed in to nothing. A release there is a real one: 'over' waits for it, twenty minutes at most. */
async function theSite(p, live, how) {
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({ killed: true }) });
  const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));
  const release = async () => { if (how !== 'over') return; for (const from = Date.now(); (await liveSha()) === live.sha; await wait(5000)) check(Date.now() - from < 20 * 60000, 'no release came'); await wait(60000); }; // Pages' edges catch up
  return { url: SITE, release, close() {}, down() {} };
}

/** By hand, before a release that changes how releases are made: node tools/look/ask.mts run tools/e2e/from-live.mts --back. Not in the gate: a later version may save what an older one can't read.
 * --site: a whole workout on the live site. --over --longest 1400: the same, begun before a release and still under way when it comes. */
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href && /^--(back|site|over)$/.test(process.argv[2])) {
  import('./run.mts').then(async ({ e2e, serve }) => { // not awaited: run.mts brings in this file, and would wait for it
    const { results, ok } = await e2e({ scenarios: [fromLiveLiftScenario(serve, process.argv[2] === '--back' ? { goBack: true } : { onSite: process.argv[2].slice(2) })] });
    for (const r of results ?? []) console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}  ${r.ms} ms  ${r.ok ? JSON.stringify(r.detail) : r.why}`); process.exit(ok && results?.length ? 0 : 1);
  });
}
