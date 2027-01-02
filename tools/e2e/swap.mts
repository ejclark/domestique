/**
 * A newer version picked up in the middle of a ride (ADR 0061), with the deploy's own build script and the made-up world of
 * the pilot rehearsal (tools/rehearse/world.ts). A whole ride, start to saved, with the update taken by voice in interval 2; the
 * same with the signal gone at the tap, a version that is not all there, and one that doesn't start; and a practice ride, by tap.
 */
import { execFile } from 'node:child_process';
import { cpSync, existsSync, mkdtempSync, readFileSync, readdirSync, renameSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';
import { promisify } from 'node:util';
import { worldSource } from '../rehearse/world.ts';
import { rider } from '../rehearse/rider.ts';
import { keep } from '../weight/keep.mts';
import { filesIn } from '../weight/slim.mts';

const repo = fileURLToPath(new URL('../..', import.meta.url)), sources = filesIn(join(repo, 'src')).filter((f) => f.endsWith('.ts')).map((f) => relative(repo, f).replace(/ts$/, 'js'));
export const check = (ok, why) => {
  if (!ok) throw new Error(why);
};
export const note = `document.getElementById('update-note')`;
/** Does this version's clock wait, and how long does its sign say the pause has been? */
const PAUSE = `waits: Boolean(document.getElementById('paused-sign')), pausedFor: t('paused-for').split(':').reduce((a, n) => a * 60 + Number(n), 0)`;
/** The ride as the rider sees it: what has to be the same on both sides. */
const RIDE = `(() => {
  const t = (id) => document.getElementById(id)?.textContent.trim() ?? '';
  const log = JSON.parse(localStorage.getItem('ride-coach:current-log') ?? 'null');
  return {
    now: rehearsal.now() / 1000, sec: t('clock').split(':').reduce((a, n) => a * 60 + Number(n), 0), ${PAUSE}, paused: document.body.dataset.paused, plan: document.body.dataset.wtype ?? null,
    band: t('effort-band'), pct: t('effort-pct'), lap: t('lap'), vo2: t('m-vo2'), miles: t('m-dist'), hushed: document.getElementById('gear-voice') ? document.getElementById('gear-voice').dataset.state === 'off' : document.getElementById('talk-bar').dataset.strip === 'hushed',
    mic: document.getElementById('gear-mic')?.dataset.state ?? document.getElementById('talk-go').dataset.mic, // the switches at the top (ADR 0060), or the coach's row before them
    step: log?.place && [log.place.idx, log.place.level, log.place.lift.join()].join(' / '), into: Math.round((log?.place?.inStep ?? 0) / 1000), samples: log?.samples.length ?? 0, box: document.body.dataset.effort === 'open',
  };
})()`;
/** Every word on the ride screen in every view, and the report so far: whatever he could notice missing. The clock, how long the pause has been, the offer and what waits for a sensor are left out. */
const ALL = `(async () => {
  const out = {};
  const words = () => {
    const skip = '#clock, .ride-clock, #paused-for, #update-note, #platform-note, #talk-said, .gear-lost, [data-hear], .notes-more, script, style';
    const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, (n) => (n.parentElement.closest(skip) || !n.parentElement.checkVisibility({ visibilityProperty: true }) ? NodeFilter.FILTER_REJECT : NodeFilter.FILTER_ACCEPT));
    const got = [];
    while (walk.nextNode()) if (walk.currentNode.data.trim()) got.push(walk.currentNode.data.trim());
    return got.join(' | ');
  };
  const next = () => [...document.querySelectorAll('[data-view-step="1"]')].at(-1);
  const prev = () => document.querySelector('[data-view-step="-1"]');
  const tab = () => document.querySelector('[data-view-pill]:is([aria-current="true"], [aria-selected="true"])')?.textContent;
  const first = tab();
  out.opens = first;
  for (let i = 0; i < 12; i++) { out['view ' + tab()] = words(); if (next().disabled) break; next().click(); await rehearsal.run(1200); }
  for (let i = 0; i < 12 && tab() !== first; i++) { prev().click(); await rehearsal.run(300); }
  await rehearsal.run(1200);
  out.reports = JSON.parse(localStorage.getItem('ride-coach:talk-log') ?? '[]').filter((s) => s.kind === 'ride').length;
  return out;
})()`;
/** As though nothing happened: the same words in every view, and each number where it was, give or take the seconds that went by. */
const nothingHappened = (a, b, what) => {
  check(Object.keys(a).join() === Object.keys(b).join(), `${what}: it showed ${Object.keys(a)}, and shows ${Object.keys(b)}`);
  for (const k of Object.keys(a)) {
    const [x, y] = [a[k], b[k]].map((t) => String(t).split(' | '));
    const at = x.findIndex((t, i) => {
      if (/^(Elapsed|Stopped)$/.test(x[i - 1]) || / ago/.test(t)) return false; // the pause itself, still running
      const [n, m] = [t, y[i] ?? ''].map((v) => (v.match(/\d+/g) ?? []).map(Number));
      return t.replace(/\d+/g, '#') !== (y[i] ?? '').replace(/\d+/g, '#') || n.some((v, j) => Math.abs(v - m[j]) > (k === 'reports' ? 0 : 2));
    });
    check(at < 0 && x.length === y.length, `${what}: in ${k}, "${x.slice(Math.max(0, at - 1), at + 2).join(' | ')}" became "${y.slice(Math.max(0, at - 1), at + 2).join(' | ')}"`);
  }
};
/**
 * The ride's clock waits while paused (paused.ts), however long the page takes to load. Left on a version from before it did, it had
 * counted the pause: there it may only have gone back, never on.
 */
const clockWaited = (a, b, what) => {
  const gone = b.sec - a.sec;
  check(a.waits ? gone === 0 : gone <= 1, `${what}: paused, the ride's clock moved ${gone} s`);
};
/** The sign goes on counting from the tap on Pause, not from the page's load. */
const pauseCounted = (a, b, what) => {
  const [gone, passed] = [b.pausedFor - a.pausedFor, b.now - a.now];
  check(!a.waits || Math.abs(gone - passed) <= 2, `${what}: the pause grew by ${gone} s in ${passed.toFixed(1)} s`);
};
export const same = (a, b, what, keys = ['paused', 'plan', 'band', 'pct', 'lap', 'vo2', 'miles', 'hushed', 'mic', 'step', 'box']) => {
  for (const k of keys) check(a[k] === b[k], `${what}: ${k} was "${a[k]}" and is "${b[k]}"`);
  check(b.into >= a.into && b.into - a.into <= 6, `${what}: ${a.into} s into the interval became ${b.into}`); // the log is written every few seconds
  clockWaited(a, b, what);
  pauseCounted(a, b, what);
};

const run = promisify(execFile);
/** A site as the release script makes it, in a folder of its own. Never a build that this process stands still for: it serves the pages of the walks beside this one, and
 * a bundle takes five seconds. Three of them, which go by the clock, failed now and then for it (Dec 31, as in lesson 158). */
export async function build(from, sha) {
  const made = mkdtempSync(join(tmpdir(), 'domestique-built-')), { stderr } = await run('bash', [join(repo, '.github/workflows/build-site.sh'), from, made, sha], { encoding: 'utf8', maxBuffer: 1 << 26 });
  check(!/NOT bundled/.test(stderr), stderr); return made; // a version from before the bundler comes out as it is on his phone
}
/** It goes live, in one go: a page left there from the last release names pieces that are gone. */
export function live(made, out) {
  for (const f of readdirSync(out)) if (f !== 'raw') rmSync(join(out, f), { recursive: true, force: true });
  for (const f of readdirSync(made)) renameSync(join(made, f), join(out, f));
  rmSync(made, { recursive: true, force: true });
}
/** A site that can be released again in place, and the page driven on it. @param first the checkout it starts on @param world for the made-up one */
export async function stage(p, serve: Function, first: string = repo, world: Loose = {}) {
  const out = mkdtempSync(join(tmpdir(), 'domestique-swap-'));
  /** broken: { file: contents }. A file of our own (src/) is changed before the site is built, any other afterwards; null: a script that this page can't start without, and that the phone doesn't have from the release before, isn't there. */
  const release = async (sha, broken = {}, from = repo) => {
    const ours = Object.entries<string>(broken).filter(([f, t]) => f.startsWith('src/') && t !== null), other = ours.length ? mkdtempSync(join(tmpdir(), 'domestique-other-')) : null;
    if (other) { cpSync(from, other, { recursive: true, filter: (f) => !/\/(\.git|\.github|node_modules|docs|tools|metrics)$|\.(mp4|webp)$/.test(f) }); for (const [f, t] of ours) writeFileSync(join(other, f), t); }
    const made = await build(other ?? from, sha), had = new Set(filesIn(out).map((f) => relative(out, f)));
    await keep(made, async (f) => (existsSync(join(out, f)) ? readFileSync(join(out, f)) : null), sources); // as deploy.yml does it
    if (other) rmSync(other, { recursive: true, force: true });
    for (const [file, text] of Object.entries<string>(broken)) if (text === null) rmSync(join(made, [...readFileSync(join(made, file), 'utf8').matchAll(/modulepreload" href="([^"]+)/g)].map((m) => m[1]).find((f) => !had.has(f)))); else if (!file.startsWith('src/')) writeFileSync(join(made, file), text);
    live(made, out);
  };
  await release('aaaaaaa', {}, first);
  // our own scripts beside the bundled site, for the made-up rider's heart and for a test that reads what was saved with the app's own reader
  cpSync(join(repo, 'src'), join(out, 'raw'), { recursive: true, filter: (f) => !/\.(mp4|webp|jpg|bin)$/.test(f) });
  const site = await serve(out);
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${worldSource(world)}\nwindow.ownScripts = 'raw';` });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `window.addEventListener('domestique:booted', () => { window.started = true; })` });
  const s = {
    release,
    url: site.url,
    down: site.down,
    slow: site.slow,
    close: () => { site.close(); rmSync(out, { recursive: true, force: true }); },
    run: (ms) => p.evaluate(`rehearsal.run(${ms})`),
    /** The legs stop, then the tap: what they still did would count. */
    async pause() {
      await p.evaluate('Object.assign(rehearsal.ble, { watts: 0, rpm: 0 })');
      await s.run(4000);
      await p.tap('#pause');
    },
    see: () => p.evaluate(RIDE),
    /**
     * Say it while the microphone is open, in one go with looking: it closes after 8 quiet seconds and opens again half a second later,
     * and a word in between is lost. Looking first and saying it in a second call lost it on a slow machine: the page then never left.
     * And only once the coach has been quiet for a while: over its own "say update", and for 0.9 s after (talk-ui.ts TAIL_MS), the
     * word counts as its echo. A fixed wait from the button ended just as that line did, so a slow machine spoke over it.
     */
    say: (word) => p.evaluate(`(async () => {
      for (let i = 0; i < 200 && rehearsal.ear.open; i++) await rehearsal.run(50);
      let quiet = 0;
      for (let i = 0; i < 600 && (!rehearsal.ear.open || quiet < 1500); i++) {
        await rehearsal.run(50);
        quiet = speechSynthesis.speaking ? 0 : quiet + 50;
      }
      if (!rehearsal.ear.open || quiet < 1500) return false;
      window.old = true;
      rehearsal.ear.say('${word}');
      rehearsal.run(3000); // not waited for: the page goes while it runs
      return true;
    })()`).then((on) => check(on, 'the microphone did not open again')),
    offered: () => p.evaluate(`${note}.checkVisibility() && ${note}.textContent`),
    says: () => p.evaluate(`rehearsal.says.map((x) => x.text)`),
    /** Riding on: Pause says that a newer version waits, and nothing else changes. The files are fetched in real time. */
    async marked(what) {
      const says = () => p.evaluate(`document.getElementById('pause').innerText`);
      for (const from = Date.now(); Date.now() - from < 25000 && !/New version: pause/.test(await says());) {
        await s.run(5000);
        await new Promise((r) => setTimeout(r, 150));
      }
      check(/New version: pause/.test(await says()), `${what}: Pause says ${await says()}`);
      await s.run(65000);
      check((await s.see()).paused === 'false' && !(await s.offered()), `${what}: the ride was stopped, or the offer itself was up while riding`);
    },
    /** Turned by hand, a few seconds at a time, because the files are fetched in real time. */
    async offer(what) {
      for (const from = Date.now(); Date.now() - from < 25000;) {
        await s.run(1500);
        const words = await s.offered();
        if (/^New version ready/.test(words)) { await new Promise((r) => setTimeout(r, 50)); await s.run(500); return words; } // nobody presses sooner: in its first 0.4 s a press was meant for the note before it (src/kit/say/notes.ts)
        await new Promise((r) => setTimeout(r, 150));
      }
      throw new Error(`${what}: the newer version was never offered`);
    },
    /** The page has loaded again, on this build, with a ride on. */
    back: (sha) => p.waitFor(`window.started && !window.old && document.querySelector('[data-build]').textContent.startsWith('Build ${sha}') && document.body.dataset.riding === 'true'`, `the ride on ${sha}`).catch(async (e) => {
      const left = await p.evaluate(`window.old !== true`).catch(() => true);
      throw new Error(`${e.message}: ${left ? 'the page left, and the ride did not come back' : 'the page never left, so the tap or the word was not taken'}`);
    }),
    stop: () => p.evaluate(`(async () => { const b = document.getElementById('start'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 })); await rehearsal.run(1500); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 })); await rehearsal.run(2000); })()`),
  };
  return s;
}
export const clean = async (p) => {
  const errors = await p.evaluate('rehearsal.errors');
  check(!errors.length, `page error: ${errors[0]}`);
};

/** A real ride under way: sensors on, a key, the microphone open, three intervals planned. */
export async function realRide(p, s) {
  await p.go(`${s.url}ride.html`);
  await p.waitFor('window.started', 'the page');
  await p.evaluate(`localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real'); localStorage.setItem('ride-coach:plan', 'threshold'); localStorage.setItem('ride-coach:coach', JSON.stringify({ mode: 'power', anchors: { hr: 190, power: 200, lthr: 173 } })); window.started = false`);
  await p.waitFor('navigator.serviceWorker.controller', 'the service worker'); // loaded again while it starts, a page can be left without one (6 of 29 tries)
  await p.go(`${s.url}ride.html`);
  await p.waitFor('window.started', 'the ride page');
  await s.run(1500);
  await p.evaluate(`document.getElementById('setup-bike')?.click(); rehearsal.ble.hr = 88; rehearsal.ble.watts = 0`);
  for (const kind of ['hr', 'power']) {
    await p.tap(`#connect-${kind}`);
    await s.run(2500);
  }
  await p.tap('#start');
}
export const ride = (p, o) => p.evaluate(`(${rider})(${JSON.stringify(o)})`);
export const connect = async (p, s) => {
  for (const kind of ['power', 'hr']) {
    await p.tap(`#platform-note [data-note="${kind}"]`);
    await s.run(2500);
  }
};
export const ANSWERS = [['on the trainer, or', 'on the trainer'], ['How long is left', 'about eight minutes'], ['How hard is this', { tap: -1 }], ['feel most', 'my legs'], ['How did the update', { tap: 0 }], ['How did', 'that worked fine'], ['How are my push', { tap: 0 }]];

export const swapScenario = (serve) => ({
  name: 'a new version mid-ride, by voice',
  long: true,
  async run(p) {
    const s = await stage(p, serve);
    try {
      await realRide(p, s);
      await ride(p, { min: 23, script: [{ at: 690, open: true, say: 'lap' }, { at: 1300, tap: '#effort-up' }], answers: ANSWERS });
      await s.release('bbbbbbb');
      await s.marked('the first new version');
      await s.pause();
      const words = await s.offer('a pause');
      check(/say “update”/.test(words), `the button does not tell how to say it: ${words}`);
      await s.run(8000); // while the coach still says "say update", the word is its own coming back
      check((await s.says()).some((x) => /^A newer version is ready/.test(x)), 'the coach did not say so');
      const was = await s.see();
      check(was.lap === 'Mark lap 2' && was.mic === 'on', `before: ${JSON.stringify(was)}`);
      await s.say('update');
      await s.back('bbbbbbb');
      check((await p.evaluate('location.pathname')) === '/ride.html', 'the ride did not come back on its own page');
      await s.run(2500);
      same(was, await s.see(), 'after the update');
      check(/^Updated/.test(await s.offered()), 'nothing on the screen says it is updated');
      await s.run(16000);
      const said = (await s.says()).join(' ');
      check(/Updated, and still paused\. Interval 2 of 3, .*Tap power pedals and heart rate strap at the top of the screen to connect\. Then tap Resume\./.test(said), `back, it said: ${said}`);
      await connect(p, s);
      check((await s.see()).paused === 'true', 'connecting a sensor ended the pause');
      await p.tap('#pause');
      await s.run(1000);
      check(!(await s.offered()), 'the news stayed up on Resume');
      await p.evaluate('Object.assign(rehearsal.ble, { watts: 180, rpm: 85 })'); // the pause stopped the legs
      await s.release('ccccccc');
      await s.marked('one more, after the page was loaded again');
      await s.release('bbbbbbb');
      await s.run(65000);
      check(/Pause to finish/.test(await p.evaluate(`document.getElementById('pause').innerText`)), 'a version taken back is still said to be ready');
      const two = await ride(p, { min: 26, answers: ANSWERS });
      check(two.log.some(([, , x]) => /averaged \d+ watts/.test(x)), 'interval 2 ended with no word on it');
      check(two.log.some(([, , x]) => /^How did the update/.test(x)), 'the ride never asked how the update went');
      check(!two.log.some(([, , x]) => /trainer, or out on the road/.test(x)), 'it asked again what he had answered');
      await s.stop();
      const fin = await p.evaluate(`document.getElementById('finish').innerText`);
      const minutes = Number(/(\d+):\d\d/.exec(fin)?.[1]);
      check(minutes >= 51, `the ride kept ${minutes} of its 52 minutes`);
      const holds = await p.evaluate(`JSON.parse(localStorage.getItem('ride-coach:current-log')).events.filter((e) => /^(pause|resume)$/.test(e.type)).map((e) => e.type).join(' ')`);
      check(/^(pause resume ?)+$/.test(holds), `the file for Garmin would hold: ${holds}`);
      check(/Lap/.test(await p.evaluate(`document.querySelector('.sm-laps')?.textContent ?? ''`)), 'the lap before the update is not in the summary');
      await p.go(`${s.url}ride.html?again`); // loaded again before Save: the report is still there, as one ride
      await p.waitFor(`window.started && document.querySelector('[data-finish-act="copy"]')?.getClientRects().length`, 'Copy report after the page was loaded again');
      await s.run(1500); // past the moment it ignores a lifting finger
      await p.tap('[data-finish-act="copy"]');
      await s.run(500);
      const parts = await p.evaluate(`rehearsal.copied?.match(/^## \\d+ ride |^\\S+ (update|resumed) /gm)?.map((x) => x.trim().split(' ').at(-1)).join(' ')`);
      check(parts === 'ride update', `the report of a ride with one update holds: ${parts}`);
      await p.tap('[data-finish-act="done"]');
      await s.run(3000);
      await p.waitFor(`document.querySelectorAll('#history li').length === 1`, 'the ride in Past rides');
      await clean(p);
      return { minutes, before: was.step };
    } finally {
      s.close();
    }
  },
});

export const swapFailsScenario = (serve) => ({
  name: 'a new version mid-ride that fails',
  long: true,
  async run(p) {
    const s = await stage(p, serve);
    try {
      await realRide(p, s);
      await ride(p, { min: 12, script: [{ at: 300, open: true, say: 'lap' }], answers: ANSWERS });
      await p.tap(':is(#talk-hush, #gear-voice)');
      await s.run(500);
      // not all there: a file is missing, so it is never offered
      await s.release('bbbbbbb', { 'src/plan.ts': `${readFileSync(join(repo, 'src/plan.ts'), 'utf8')}\nglobalThis.newer = 1;\n`, 'ride.html': null });
      await s.pause();
      for (let i = 0; i < 8; i++) { await s.run(5000); await new Promise((r) => setTimeout(r, 60)); }
      check(!(await s.offered()), 'a version with a file missing was offered');
      // whole, but the signal goes at the tap: every file is on the phone by then, so it opens all the same
      await s.release('ccccccc');
      await s.offer('a pause');
      check(!(await s.says()).some((x) => /^A newer version/.test(x)), 'hushed, it still said a version is ready');
      const was = await s.see();
      check(was.hushed, 'not hushed before the update');
      await p.evaluate(`navigator.serviceWorker.ready.then(() => navigator.serviceWorker.controller !== null)`).then((on) => check(on, 'the page has no service worker to open it with no signal'));
      await p.waitFor(`caches.open('domestique-lists').then(async (c) => (await (await c.match(new URL('last/ride.html', document.baseURI).href))?.json())?.sha === 'ccccccc')`, 'the phone to have every file of the version offered', 15000);
      s.down(true);
      await p.evaluate(`window.old = true; ${note}.click()`);
      await s.back('ccccccc');
      await s.run(4000);
      same(was, await s.see(), 'after the signal went');
      s.down(false);
      // the site hands out the old page after all: the same ride, on the version he had, and a word that nothing was lost
      await s.release('ddddddd');
      await s.offer('a second update');
      const before = await s.see();
      await connect(p, s); // the last page load let go of them
      const all = await p.evaluate(ALL);
      await s.release('ccccccc', { 'version.json': '{"version":"ddddddd 2026-12-22T20:00Z"}' }); // version.json is ahead of the pages
      await p.evaluate(`window.old = true; ${note}.click()`);
      await s.back('ccccccc');
      await s.run(3000);
      same(before, await s.see(), 'after the old page came back');
      const again = await s.offered();
      check(/didn’t load.*Nothing was lost/.test(again), `after a failed update it shows: ${again}`);
      await connect(p, s);
      nothingHappened(all, await p.evaluate(ALL), 'after the page loaded again');
      // one that doesn't start: the page says the ride is kept, and once a working one is live, it is
      await s.release('eeeeeee', { 'src/swap.ts': `${readFileSync(join(repo, 'src/swap.ts'), 'utf8')}\nthrow new Error('a broken build');\n` });
      await s.offer('the broken version');
      const last = await s.see();
      await new Promise((r) => setTimeout(r, 1500));
      await p.evaluate(`window.old = true; ${note}.click()`);
      const failed = `document.documentElement.dataset.bootFailed === 'true' && document.getElementById('boot-failed').checkVisibility() && document.getElementById('boot-failed').textContent`;
      const told = await p.waitFor(failed, 'the page to say it did not load', 30000);
      check(/ride you were on is kept/.test(told), `a broken version says: ${told}`);
      p.errors.length = 0; // the broken build's own
      await s.release('fffffff');
      await p.go(`${s.url}ride.html`);
      await s.back('fffffff');
      await s.run(4000);
      same(last, await s.see(), 'after a version that did not start');
      await connect(p, s);
      await p.tap('#pause');
      await ride(p, { min: 3 });
      await s.stop();
      const minutes = await p.evaluate(`Number(/(\\d+):\\d\\d/.exec(document.getElementById('finish').innerText)?.[1])`);
      check(minutes >= 14, `the ride kept ${minutes} of its 15 minutes`);
      await clean(p);
      return { minutes, told };
    } finally {
      s.close();
    }
  },
});

export const swapBareScenario = (serve) => ({
  name: 'a new version mid-ride, no sensors',
  long: true,
  async run(p) {
    const s = await stage(p, serve);
    try {
      await p.go(`${s.url}ride.html`);
      await p.waitFor('window.started', 'the page');
      await p.evaluate(`localStorage.setItem('ride-coach:plan', 'threshold'); localStorage.setItem('ride-coach:cue-sec', '0'); localStorage.setItem('ride-coach:coach', JSON.stringify({ mode: 'power', low: 150, high: 170, anchors: { hr: 190, power: 200, lthr: 173 } })); window.started = false`);
      await p.go(`${s.url}ride.html?go`);
      await p.waitFor('window.started', 'the ride page');
      await s.run(1500);
      await p.evaluate(`document.getElementById('setup-bike')?.click(); document.getElementById('start').click()`);
      await s.run(40000);
      // Resume while the new page is still on its way: the ride goes on here, and no page comes later
      await s.release('bbbbbbb');
      await p.tap('#pause');
      await s.offer('a ride with no sensors');
      s.slow(2500);
      await p.evaluate(`{ window.old = true; ${note}.click(); const c = new MessageChannel(); c.port1.onmessage = () => document.getElementById('pause').click(); c.port2.postMessage(0); }`); // from the page itself: DevTools waits for the new one
      await new Promise((r) => setTimeout(r, 5000));
      s.slow(0);
      check(await p.evaluate(`window.old === true && document.body.dataset.paused === 'false' && sessionStorage.getItem('domestique:swap') === null`), 'the page went although he rode on');
      // with no reading from any sensor there is still a ride to come back to
      await p.tap('#pause');
      await s.offer('the same version again');
      const was = await s.see();
      const own = await p.evaluate(`JSON.parse(localStorage.getItem('ride-coach:current-log')).place.own`);
      await p.evaluate(`window.old = true; ${note}.click()`);
      await s.back('bbbbbbb');
      await s.run(2000);
      same(was, await s.see(), 'a ride with no sensors');
      check(!(await p.evaluate(`[...document.querySelectorAll('#platform-note [data-note="power"], #platform-note [data-note="hr"]')].some((b) => b.getClientRects().length)`)), 'it asks for sensors this ride never had');
      // a version whose workout has other steps: it goes on as a free ride at his own band, and says so
      const plan = readFileSync(join(repo, 'src/plan.ts'), 'utf8').replace('aim(intervals(3, 480, 240)', 'aim(intervals(4, 480, 240)');
      await s.release('ccccccc', { 'src/plan.ts': plan });
      await s.offer('a version with another workout');
      await p.evaluate(`window.old = true; ${note}.click()`);
      await s.back('ccccccc');
      await s.run(2000);
      check(/free ride now/.test(await s.offered()), `a changed workout says: ${await s.offered()}`);
      check((await s.see()).band === `${own.join('\u2013')} W`, `his own band, ${own}, came back as ${(await s.see()).band}`);
      const heard = (await s.says()).length;
      await p.tap('#pause');
      await s.run(130000);
      const more = (await s.says()).slice(heard);
      check(!more.some((x) => /No sensor data/.test(x)), `the minute cue is off, and it said: ${more.join(' / ')}`);
      await clean(p);
      return { step: was.step };
    } finally {
      s.close();
    }
  },
});

export const swapDemoScenario = (serve) => ({
  name: 'a new version in a practice ride, by tap',
  long: true,
  async run(p) {
    const s = await stage(p, serve);
    const demo = `(() => { const t = (id) => document.getElementById(id)?.textContent.trim() ?? ''; return { now: rehearsal.now() / 1000, sec: t('clock').split(':').reduce((a, n) => a * 60 + Number(n), 0), ${PAUSE}, step: t('glance').match(/Interval \\d of \\d|Rest|Warm-up/)?.[0], band: t('effort-band'), paused: document.body.dataset.paused, show: document.body.dataset.show ?? '', hushed: document.getElementById('gear-voice')?.dataset.state ?? document.getElementById('talk-bar').dataset.strip }; })()`;
    try {
      let sha = 'aaaaaaa';
      const done = [];
      for (const [id, next, secs] of [['demo-workout', 'bbbbbbb', 70000], ['demo', 'ccccccc', 40000], ['show-ride', 'ddddddd', 70000]] as const) {
        await p.evaluate('window.started = false').catch(() => {});
        await p.go(`${s.url}ride.html?${id}`);
        await p.waitFor(`window.started`, 'the page');
        await s.run(1500);
        await p.evaluate(`document.getElementById('${id}').click()`);
        await s.run(secs);
        await s.release(next);
        await p.tap('#pause');
        await s.offer(id);
        const box = await p.evaluate(`(() => { const r = ${note}.getBoundingClientRect(), c = document.getElementById('paused-sign').getBoundingClientRect(); return { h: r.height, top: r.top, gap: c.top - r.bottom, hit: document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2)?.closest('button')?.id }; })()`);
        check(box.h >= 56 && box.top >= 0 && box.gap >= 0 && box.gap < 24 && box.hit === 'update-note', `the offer stands badly: ${JSON.stringify(box)}`);
        const was = await p.evaluate(demo);
        await p.evaluate(`window.old = true; ${note}.click()`);
        await s.back(next);
        await s.run(2000);
        const now = await p.evaluate(demo);
        for (const k of ['step', 'band', 'paused', 'show', 'hushed']) check(was[k] === now[k], `${id}: ${k} was "${was[k]}" and is "${now[k]}"`);
        clockWaited(was, now, id);
        pauseCounted(was, now, id);
        await p.tap('#pause');
        await s.run(5000);
        check((await p.evaluate(demo)).sec > now.sec, `${id}: the ride did not go on`);
        await s.stop();
        check(await p.evaluate(`document.body.dataset.riding === 'false' && localStorage.getItem('ride-coach:current-log') === null`), `${id}: a practice ride was stored`);
        await clean(p);
        done.push(`${id} ${was.step ?? 'free'} at ${was.sec} s`);
        sha = next;
      }
      return { done, sha };
    } finally {
      s.close();
    }
  },
});
