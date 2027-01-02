#!/usr/bin/env node
/**
 * Lifts saved by the versions that really saved them, opened by this one. Each past release is served from git, a made-up
 * lifter does a whole workout in it by its own buttons and leaves a second one half done, and then the same browser, at the
 * same address, gets this version. Every saved lift must read word for word as it did, and the half-done one must go on to
 * its end. The hand-written shapes in tools/e2e/saved.mts stay in the gate; this one is for a release that joins much work.
 *
 *   CHROME=/path/to/chrome node tools/rehearse/old-saves.mts [--past <sha>] [--only <words>] [--plant]     # --past: also from this one, such as the version live now (not --from: tools/look/ask.mts has its own); --plant drops a saved lift: must come out red
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, symlinkSync, unlinkSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { e2e, serve } from '../e2e/run.mts';
import { VIEWPORT } from '../pixel-eval/shoot.mts';
import { PAGE_HEIGHT } from '../e2e/devices.mts';
import { worldSource } from './world.ts';
import { K } from '../../src/saved-keys.ts';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : undefined);
const check = (ok, why) => { if (!ok) throw new Error(why); };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const temp = [];

/** Releases that each saved something new. */
const PAST: [sha: string, name: string][] = [
  ['a712eaae2b88c1794b8c7e7143175c8e9ca185dc', 'the first program (Dec 19)'],
  ['8556ccff31d03c28e2a37abc7f93e627390a6572', 'the first gym buddy (Dec 22)'],
  ['2da4b93eed94a6b060b6f6393a23b0736cbb9165', 'the first to keep an open lift (Dec 22)'],
  ['c3ff577b52586a0115d9f51b2a8c1cd067c33e07', 'the first with a row for each lift (Dec 22)'],
  ['f372be646305964534c5c58fffd0210bc9f43f11', 'the clock coach (Dec 24)'],
  ['b193f09e2852c808be9dfffd67ac02db4a49876c', 'the corrected lifts (Dec 24)'],
  ['34d8caab74b8533b9761d1986622cb784b7955f3', 'the laptop version (Dec 24)'],
  ['fced9b48387196380d5fbbd533005d28c147cbb2', 'the laptop version that hears no name (Dec 26)'],
  ['31bdc9ca185b5a1aad34be48e5d49f286512aeb4', 'the laptop version with the four days (Dec 26)'],
  ['d8185f1a7855e28684da69abf1f3b1e93efeeb3b', 'the laptop version he first lifted on (Dec 26)'],
  ['1c5d355c9f26c7b79defa2e631d51975d52faa18', 'the laptop version with the fixed frame (Dec 27)'],
  ['a8bd928e1e07c1b0bff4bc9ac1e92ff9cd837bb2', 'the public version (Dec 27)'],
];
if (opt('--past')) PAST.push([opt('--past'), `the one asked for (${opt('--past')})`]);
const folder = () => { const d = mkdtempSync(join(tmpdir(), 'domestique-past-')); temp.push(d); return d; };
function versionOf(sha) {
  const dir = folder();
  try {
    execFileSync('git', ['-C', repo, 'cat-file', '-e', `${sha}^{commit}`], { stdio: 'ignore' });
  } catch { // GitHub's own machines hold only the newest version: fetch this one
    execFileSync('git', ['-C', repo, 'fetch', '-q', '--depth', '1', 'origin', sha], { stdio: 'ignore' });
  }
  execFileSync('tar', ['-x', '-C', dir], { input: execFileSync('git', ['-C', repo, 'archive', '--format=tar', sha], { maxBuffer: 1 << 28 }) });
  return dir;
}

/** In the page: does sets by the buttons until the workout or the count ends. Only ids that every version has. */
async function byButtons(stopAt) {
  const r = window.rehearsal;
  const $ = (id) => document.getElementById(id);
  const seen = (id) => Boolean($(id)?.checkVisibility());
  let sets = 0;
  for (const began = r.now(); r.now() - began < 120 * 60000;) {
    if (seen('summary')) return { sets, over: true };
    window.dispatchEvent(new PointerEvent('pointerdown')); // a hand on the screen: with a microphone on, the buttons of a rest come back to it
    await r.run(100);
    if (sets >= stopAt) return { sets, over: false };
    if (seen('done')) {
      await r.run(35000);
      if (!seen('done')) continue;
      $('done').click();
      sets += 1;
      await r.run(900);
      if (seen('set-was')) $('set-was').click();
      if (seen('ask')) ($('rir-row').children[2] as HTMLElement)?.click();
      await r.run(900);
      if (seen('skip')) $('skip').click(); // the rests hold nothing that is saved
    } else if (seen('skip') && $('live')?.dataset.screen === 'rest') $('skip').click(); // a press right after the buttons came back is let go by
    await r.run(1000);
  }
  return { sets, over: false, stuck: document.body.innerText.slice(0, 200) };
}

const V2 = 'domestique:strength:v2';
/** Everything of the lifting page's in this browser: its own store, the open lift and the rows. */
const HELD = `(async () => {
  const names = (await indexedDB.databases()).map((d) => d.name);
  const rows = !names.includes('domestique-lifts') ? [] : await new Promise((ok, no) => { const q = indexedDB.open('domestique-lifts'); q.onerror = () => no(q.error); q.onsuccess = () => { const a = q.result.transaction('lifts').objectStore('lifts').getAll(); a.onsuccess = () => { q.result.close(); ok(a.result); }; }; });
  const keys = Object.keys(localStorage).filter((k) => /strength|lift/.test(k));
  return { store: JSON.parse(localStorage.getItem('${V2}')), rows, open: keys.filter((k) => /open/.test(k)).length > 0, keys };
})()`;

/** The workouts whose words are kept: name, when, and how many lines. */
const REPORTS = `(() => { const d = JSON.parse(localStorage.getItem('${K.buddyLog}') ?? '[]'); return (Array.isArray(d) ? d : d.workouts ?? []).map((w) => [w.name, w.at, w.lines.length]); })()`;

async function picture(p, name) {
  const { data } = await p.send('Page.captureScreenshot', { format: 'png' });
  mkdirSync(opt('--out'), { recursive: true });
  writeFileSync(join(opt('--out'), `${name.replace(/\W+/g, '-')}.png`), Buffer.from(data, 'base64'));
}

/**
 * "I finished, the update came in. Can I still see what I did?" His tab still shows the old version's last screen: he gives it the address #done and
 * loads it once more, and this version shows that workout, a tile for every lift, and saves nothing for it. Versions that kept no such thing: null.
 */
async function doneAgain(p, update, page, name) {
  if (!await p.evaluate(`Boolean(sessionStorage.getItem('${K.liftDone}'))`)) return null;
  await p.evaluate('rehearsal.run(3000)');
  const was = await p.evaluate(HELD);
  update();
  await p.evaluate(`location.hash = '#done'`);
  await p.evaluate(`sessionStorage.setItem('rehearsal:clock', String(rehearsal.now() + 60000)); location.reload()`).catch(() => {}); // the page goes away under the call
  await p.waitFor(`document.documentElement.dataset.ready === 'strength' && document.getElementById('sum-menu') && window.rehearsal`, 'this version at #done');
  await p.evaluate('rehearsal.run(1500)');
  const got = await p.evaluate(`(() => { const see = (id) => Boolean(document.getElementById(id)?.checkVisibility()); return { at: location.pathname.split('/').pop() + location.hash, summary: see('summary'), title: document.getElementById('sum-title').textContent, line: document.getElementById('sum-line').textContent, tiles: [...document.getElementById('sum-menu').children].map((t) => t.innerText.replace(/\\s+/g, ' ')), errors: rehearsal.errors }; })()`);
  if (opt('--out')) await picture(p, `done-again-${name}`);
  check(got.at === 'strength.html#done' && got.summary && got.tiles.length > 0 && !got.errors.length, `the finished workout does not open after the update: ${JSON.stringify(got)}`);
  check(same((await p.evaluate(HELD)).store.sessions, was.store.sessions), 'looking at it again changed what is saved');
  return { title: got.title, line: got.line, tiles: got.tiles };
}

/** A whole workout, and a second one half done. */
async function twoLifts({ p, srv, show, old, open, begin, walk, day, HOUR, name }) {
  await open(day);
  await begin();
  const whole = await walk(1e9);
  check(whole.over, `the old version's workout never ended: ${JSON.stringify(whole)}`);
  const again = await doneAgain(p, () => show(repo), `${srv.url}strength.html`, name);
  show(old);
  await open(day + 48 * HOUR);
  await begin();
  const half = await walk(5);
  check(half.sets === 5, `the old version's second workout stopped at ${half.sets} sets`);
  const was = await p.evaluate(HELD), said = await p.evaluate(REPORTS);
  check(was.store.sessions.length === 1, `the old version kept ${was.store.sessions.length} lifts`);

  show(repo);
  await open(day + 48 * HOUR + 20 * 60000);
  await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'this version');
  if (process.argv.includes('--plant')) await p.evaluate(`(() => { const d = JSON.parse(localStorage.getItem('${V2}')); d.sessions = []; localStorage.setItem('${V2}', JSON.stringify(d)); })()`);
  const now = await p.evaluate(HELD);
  check(same(now.store.sessions, was.store.sessions), `a saved lift changed: ${JSON.stringify(was.store.sessions).slice(0, 300)} became ${JSON.stringify(now.store.sessions).slice(0, 300)}`);
  check(same(now.store.lifts, was.store.lifts), 'a weight to start from changed');
  for (const row of was.rows) check(now.rows.some((r) => same(r, row)), 'a lift’s own row changed');
  check(now.rows.length === 1, `${now.rows.length} rows for one lift`);
  check(same(await p.evaluate(REPORTS), said), 'what was said in it is not as it was kept');
  if (said.length) { // and he can get at it: a copy from the settings, whole
    await p.evaluate(`navigator.clipboard.writeText = async (t) => { window.copied = t; }`);
    const got = await p.evaluate(`(async () => { const b = [...document.querySelectorAll('#buddy-reports button')].find((x) => x.textContent === 'Copy report'); if (!b || b.closest('#buddy-reports').hidden) return 'no button'; b.click(); await new Promise((ok) => setTimeout(ok, 200)); return window.copied ?? 'nothing copied'; })()`);
    check(got.startsWith('domestique-gym-report') && got.includes(`## ${said.length} `), `its report does not open: ${got.slice(0, 200)}`);
  }
  const waits = await p.evaluate(`Boolean(document.getElementById('open-go')?.checkVisibility())`);
  check(waits === was.open, was.open ? 'the workout under way is gone' : 'it offers a workout that was never kept');
  if (waits) { await p.evaluate(`document.getElementById('open-go').click()`); await p.evaluate('rehearsal.run(2500)'); } else { await open(day + 72 * HOUR); await begin(); }
  const rest = await walk(1e9);
  check(rest.over, `it does not go on to the end: ${JSON.stringify(rest)}`);
  await p.evaluate('rehearsal.run(1500)');
  const end = await p.evaluate(HELD);
  check(end.store.sessions.length === 2 && same(end.store.sessions[1], was.store.sessions[0]), 'the second lift did not go in beside the first');
  const [last] = end.store.sessions;
  check(last.setsDone > 0 && (last.setsPlanned ?? last.setsDone) === last.setsDone, `the second lift kept ${last.setsDone} of ${last.setsPlanned} sets`);
  const errors = await p.evaluate('rehearsal.errors');
  check(!errors.length, `page error: ${errors[0]}`);
  return { wentOn: waits, sets: last.setsDone, reports: said.length, again };
}

/**
 * "I had time for two lifts. Can I do the rest tomorrow?" In the evening he ends a workout in the old version after eight sets, warm-ups in them. This version, in the same tab at #done
 * and on its first screen a night later, has what is left; he carries on to the end, and the two goes are one day with every set of it.
 */
async function endedEarly({ p, srv, show, open, begin, walk, HOUR, name }) {
  const at = new Date().setHours(19, 0, 0, 0), evening = at > Date.now() ? at : at + 24 * HOUR; // 7 PM keeps it open through the next day (visits.ts closesAt); the next one, as the page's clock never goes back before the real one
  await open(evening);
  await begin();
  const some = await walk(8);
  check(some.sets === 8, `it stopped at ${some.sets} sets`);
  await p.evaluate('rehearsal.run(1500)');
  await p.evaluate(`window.dispatchEvent(new PointerEvent('pointerdown')); document.getElementById('finish').click()`);
  await p.evaluate('rehearsal.run(1500)');
  await p.evaluate(`document.getElementById('sure-go').click()`);
  await p.evaluate('rehearsal.run(4000)');
  const was = await p.evaluate(HELD);
  check(was.store.sessions.length === 1 && was.store.sessions[0].setsDone > 0, `the old version kept ${JSON.stringify(was.store.sessions).slice(0, 200)}`);
  const again = await doneAgain(p, () => show(repo), `${srv.url}strength.html`, name);
  show(repo); // a version that keeps no last screen (doneAgain says null) has not been swapped yet
  const planned = was.rows[0].items, done = new Set(was.rows[0].log.filter((l) => l.kind === 'work').map((l) => l.ex));
  await open(evening + 12 * HOUR);
  await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'this version');
  const first = await p.evaluate(`(() => { const see = (id) => Boolean(document.getElementById(id)?.checkVisibility()), text = (id) => document.getElementById(id).textContent; return { big: see('left-over'), row: see('front-line') && /left/.test(text('front-line')), title: text('left-title'), sub: text('left-sub'), go: text('left-go'), rowTitle: text('front-line') }; })()`);
  if (opt('--out')) await picture(p, `carry-on-${name}`);
  check(first.big || first.row, `nothing is offered of ${planned.length - done.size} lifts and more: ${JSON.stringify(first)}`);
  if (!first.big) { await p.evaluate(`document.getElementById('front-line').click()`); await p.evaluate('rehearsal.run(800)'); }
  await p.evaluate(`document.getElementById('left-go').click()`);
  await p.evaluate('rehearsal.run(1000)');
  for (let q = 0; q < 3; q += 1) if (await p.evaluate(`(() => { const b = document.querySelector('#ask-box button'); if (!b?.checkVisibility()) return false; b.click(); return true; })()`)) await p.evaluate('rehearsal.run(1000)');
  await p.evaluate('rehearsal.run(2500)');
  const rest = await walk(1e9);
  check(rest.over, `the rest never ended: ${JSON.stringify(rest)}`);
  await p.evaluate('rehearsal.run(1500)');
  if (opt('--out')) await picture(p, `both-goes-${name}`);
  const end = await p.evaluate(HELD), [second, before] = end.store.sessions;
  check(end.store.sessions.length === 2 && same(before, was.store.sessions[0]) && second.partOf === before.at, `the second go is not kept beside the first: ${JSON.stringify(end.store.sessions).slice(0, 400)}`);
  const all = planned.reduce((n, it) => n + it.sets, 0);
  check(before.setsDone + second.setsDone === all, `${before.setsDone} and ${second.setsDone} sets of ${all}`);
  const errors = await p.evaluate('rehearsal.errors');
  check(!errors.length, `page error: ${errors[0]}`);
  return { first, goes: [before.setsDone, second.setsDone], again };
}

/**
 * "The page loaded again in the middle of my workout, and it was the new one. Where am I?" The same tab, seconds later, between two sets and in one: at the same set,
 * with every set done so far, and on to the end. Twice over: the second time it is this version that loads again.
 */
async function reloaded({ p, show, open, begin, walk, day }) {
  const seen = [];
  await open(day);
  await begin();
  const again = async (inSet) => {
    if (inSet) { // on from the rest into the next set
      await p.evaluate(`(async () => { for (let k = 0; k < 40 && document.getElementById('live').dataset.screen !== 'set'; k += 1) { const s = document.getElementById('skip'); if (s?.checkVisibility()) s.click(); await rehearsal.run(1000); } })()`);
    }
    const at = `(() => { const o = JSON.parse(localStorage.getItem('${K.liftOpen}')); return o && { i: o.session.i, phase: o.session.phase, reps: o.session.log.map((l) => [l.ex, l.set, l.reps, l.weight]), workout: o.workout.items.map((it) => [it.ex, it.sets, it.weight]) }; })()`;
    const was = await p.evaluate(at);
    check(was?.reps.length > 0, 'no open workout is kept');
    show(repo);
    await p.evaluate(`sessionStorage.setItem('rehearsal:clock', String(rehearsal.now() + 4000)); window.goneOld = true; location.reload()`).catch(() => {}); // the page goes away under the call
    await p.waitFor(`!window.goneOld && document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'this version, loaded again');
    await p.evaluate('rehearsal.run(1500)');
    const now = await p.evaluate(at);
    check(same(now?.reps, was.reps) && same(now.workout, was.workout), `sets or the plan changed: ${JSON.stringify(was)} became ${JSON.stringify(now)}`);
    const by = await p.evaluate(`document.getElementById('open-go')?.checkVisibility() ? 'asks' : document.getElementById('live').checkVisibility() ? 'goes on' : 'neither'`);
    check(by !== 'neither', 'the workout under way is on no screen');
    if (by === 'asks') { await p.evaluate(`document.getElementById('open-go').click()`); await p.evaluate('rehearsal.run(1500)'); }
    seen.push([was.phase, was.reps.length, by]);
  };
  check((await walk(4)).sets === 4, 'the old version did not get to its fourth set');
  await again(false);
  check((await walk(3)).sets === 3, 'it did not go on after the first time');
  await again(true);
  const rest = await walk(1e9);
  check(rest.over, `it does not go on to the end: ${JSON.stringify(rest)}`);
  await p.evaluate('rehearsal.run(1500)');
  const end = await p.evaluate(HELD), [last] = end.store.sessions;
  check(end.store.sessions.length === 1 && last.setsDone === (last.setsPlanned ?? last.setsDone), `it kept ${last?.setsDone} of ${last?.setsPlanned} sets in ${end.store.sessions.length} lifts`);
  const errors = await p.evaluate('rehearsal.errors');
  check(!errors.length, `page error: ${errors[0]}`);
  return { seen, sets: last.setsDone };
}

/** One past release and a page open on it, for `go` to live through. */
const scenario = ([sha, name]: [sha: string, name: string], go: (at: Parameters<typeof twoLifts>[0] & Parameters<typeof reloaded>[0]) => Promise<object> = twoLifts) => ({ name, long: true, async run(p) {
  const link = join(folder(), 'at');
  const show = (dir) => { try { unlinkSync(link); } catch { /* the first */ } symlinkSync(dir, link); };
  const old = versionOf(sha);
  show(old);
  const srv = await serve(link);
  let visit = 0;
  const open = async (time) => {
    await p.go(`${srv.url}manifest.webmanifest?${++visit}`);
    await p.waitFor(`location.search === '?${visit}'`, 'a page of the site');
    await p.evaluate(`sessionStorage.setItem('rehearsal:clock', '${time}')`);
    await p.go(`${srv.url}strength.html?${++visit}`);
    await p.waitFor(`location.pathname === '/strength.html' && window.rehearsal && document.readyState === 'complete' && document.getElementById('start')`, 'the lifting page');
    await p.evaluate('rehearsal.run(1500)');
  };
  const begin = async () => {
    await p.evaluate(`document.getElementById('start').click()`);
    await p.evaluate('rehearsal.run(1000)');
    // what the coach asks before the first set, a tap each: "Anything hurting?" no, "What do you usually lift?" not sure
    for (let q = 0; q < 3; q += 1) if (await p.evaluate(`(() => { const b = document.querySelector('#ask-box button'); if (!b?.checkVisibility()) return false; b.click(); return true; })()`)) await p.evaluate('rehearsal.run(1000)');
    await p.evaluate('rehearsal.run(2500)');
  };
  const walk = (n) => p.evaluate(`(${byButtons})(${n})`);
  const HOUR = 3600000;
  const day = new Date(2026, 11, 21, 7).getTime();
  await p.send('Emulation.setDeviceMetricsOverride', { ...VIEWPORT, height: PAGE_HEIGHT });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({ killed: true }) });
  try {
    return await go({ p, srv, show, old, open, begin, walk, day, HOUR, name });
  } finally { srv.close(); }
} });

try {
  const report = await e2e({ only: opt('--only'), scenarios: [...PAST.map((v) => scenario(v)), ...PAST.slice(-2).map(([sha, name]) => scenario([sha, `ended early in ${name}`], endedEarly)), ...PAST.slice(-2).map(([sha, name]) => scenario([sha, `loaded again in the middle of ${name}`], reloaded))] });
  if (report.skipped) { console.log(`skipped: ${report.skipped}`); process.exitCode = 1; } else {
    for (const r of report.results) console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}  ${r.ms} ms  ${r.ok ? JSON.stringify(r.detail) : r.why}`);
    process.exitCode = report.ok ? 0 : 1;
  }
} finally {
  for (const d of temp) rmSync(d, { recursive: true, force: true });
}
