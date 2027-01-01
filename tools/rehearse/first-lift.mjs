#!/usr/bin/env node
/**
 * The whole first workout, start to finish, as each made-up lifter (gym-lifters.ts) sees and hears it: page served by the owner's own laptop
 * server, a TV-sized window, no hand on anything after Start. Every lifter has a browser, a server and a folder of saved lifts of their own.
 *
 *   node tools/rehearse/first-lift.mts --out <dir>                     every lifter, four at a time; about two minutes
 *   ... --as floor,early   some of them     --root <checkout>   another version     --day easy     --size 1920x1080      --echo   the speakers are heard by the microphone   --looks   new style sheets all the time
 *   ... --any 12 --from 1   made up on the spot, the same for the same seed: other bodies, other habits (--as seed7 plays one again)
 *   ... --days 4         the week he has set up
 *   ... --monday open    the first Monday of that week, as the page itself opens on it, after a workout put down on the weekend: left open, or done (`--monday done`)
 *                        with --days 3: the same Monday for somebody who never picked four
 *   ... --settle 900   each picture once its fades are over (milliseconds), to show someone
 *   ... --words   no pictures: a third of the time, for the arithmetic alone
 *
 * Each lifter's folder gets walk.txt (every screen, line and change, with its time), walk.jsonl (the same for a script), NN.png (each new
 * screen and each whole minute) and kept.json: what they really did beside what was saved. report.txt has what went wrong by arithmetic,
 * worst first: a wrong rep or weight, a lost set, a set that began without them, a word that did nothing, a wait with nothing to do.
 * It can't say whether a screen is clear. That is for a fresh reader, minute by minute (docs/e2e.md, "The first lift").
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, readFileSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { Cdp, findChrome, launch } from '../e2e/run.mjs';
import { MAC_LAPTOP } from '../e2e/devices.mjs';
import { worldSource } from './world.js';
import { LIFTERS, anyone, live } from './gym-lifters.js';
import { faults, faultsText, minutes } from './first-lift-faults.mjs';
import { weekendSaved } from '../critic/states.mjs';

/** A lift's file once it is whole: keep.mts writes it as `.part` first, and a check that took that one read half a lift. */
const LIFT = /^lift .*\.json$/;

const ROOT = fileURLToPath(new URL('../../', import.meta.url));
const clock = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

/** What the room does to the page: speech needs the internet, and so does the coach's thinking; the page itself comes from the laptop. */
const room = () => {
  // the figure is drawn only when a picture is taken: sixty frames nobody looks at were nine tenths of the time
  let frames = [];
  window.requestAnimationFrame = (fn) => { frames.push(fn); return frames.length; };
  window.gymPaint = () => { for (let n = 0; n < 2; n += 1) { const now = frames; frames = []; for (const f of now) f(performance.now()); } };
  const start = window.webkitSpeechRecognition.prototype.start;
  window.webkitSpeechRecognition.prototype.start = window.SpeechRecognition.prototype.start = function on() {
    if (!window.gymOffline) return start.call(this);
    return void window.setTimeout(() => { this.onerror?.({ error: 'network' }); this.onend?.(); }, 80);
  };
};

export async function rehearse({ name, root = ROOT, out, day = 'easy', size = '1920x1080', echo = false, looks = false, pictures = true, settle = 60, days = 4, monday = null, chrome = findChrome() }                                                                                                                                                                                                                  ) {
  if (!chrome) throw new Error('no Chrome found (set CHROME=/path/to/chrome)');
  const lifter = LIFTERS[name] ?? (/^seed\d+$/.test(name) ? anyone(Number(name.slice(4))) : null);
  if (!lifter) throw new Error(`no lifter called ${name}: ${Object.keys(LIFTERS).join(', ')}`);
  const [width, height] = size.split('x').map(Number);
  const [{ createLocal }, { createKeeper }] = await Promise.all(['serve', 'keep'].map((f) => import(pathToFileURL(join(root, `tools/local/${f}.mjs`)).href)));
  const kept = mkdtempSync(join(tmpdir(), 'first-lift-'));
  let offline = false;
  const seven = new Date(2030, 0, 7, 7).getTime(); // a Monday far off
  const [saved] = monday ? Object.values(weekendSaved(seven, monday === 'done')).map((s) => ({ ...s, buddy: true, ...(days === 3 && { days, planAt: s.startAt }) })) : [{ days }];
  const ask = async ({ said }) => (offline ? { error: 'offline', parts: { allMs: 900 } } : { text: JSON.stringify({ say: '(The coach answers here in its own words.)', sets: [], weight: 'same', act: 'none' }), parts: { allMs: 2500 }, said });
  let local, port;
  for (let left = 8; ; left -= 1) {
    port = 20000 + Math.floor(Math.random() * 10000);
    local = createLocal({ root, port, keeper: createKeeper(kept), ask });
    try { await local.listen(); break; } catch (e) { if (e.code !== 'EADDRINUSE' || !left) throw e; }
  }
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  const browser = await launch(chrome);
  const cdp = await Cdp.open(browser.ws);
  const pics = [];
  let log = [];
  let state;
  try {
    const p = await cdp.page({ ...MAC_LAPTOP, metrics: { ...MAC_LAPTOP.metrics, width, height, deviceScaleFactor: 1 } });
    await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${monday ? `if (location.protocol.startsWith('http')) sessionStorage.getItem('rehearsal:clock') ?? sessionStorage.setItem('rehearsal:clock', '${seven}');` : ''}${worldSource({ echo })};localStorage.getItem('domestique:strength:v2') ?? localStorage.setItem('domestique:strength:v2', ${JSON.stringify(JSON.stringify(saved))});if (location.protocol.startsWith('http')) (${room})();` });
    const url = `http://localhost:${port}/strength.html${monday ? '' : `?look=${day}`}`;
    const open = async () => { await p.go(url); await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page'); await p.evaluate('rehearsal.held = true'); };
    const shoot = async (at, why) => {
      if (!pictures) { // the smallest picture there is: with no frame ever drawn, what fades in never comes up, and nobody can answer it
        await p.evaluate('gymPaint()');
        await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 1, clip: { x: 0, y: 0, width: 1, height: 1, scale: 1 } });
        return;
      }
      const file = `${String(pics.length + 1).padStart(3, '0')}.png`;
      await p.evaluate('gymPaint()');
      await new Promise((ok) => setTimeout(ok, settle));
      writeFileSync(join(out, file), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
      pics.push({ s: at, who: 'PICTURE', what: file, why });
    };
    await open();
    await shoot(0, 'the page as it opens');
    // functions don't cross into the page: what each set comes to is worked out here, for any number asked
    const { reps, ...rest } = lifter;
    const repsFor = Array.from({ length: 60 }, (_, k) => Object.fromEntries(Array.from({ length: 41 }, (__, n) => [n, reps(n, k + 1)])));
    let carry = await p.evaluate(`({ from: rehearsal.now(), minute: rehearsal.now() + 60000, log: [], sets: [], k: 0, broke: {}, taps: 0, notes: [], pauses: 0 })`);
    carry.log.push({ s: 0, who: 'TAPS', what: 'Start, on the laptop; from here on nobody touches it' });
    await p.tap('#start');
    const fresh = looks && setInterval(() => local.touch(['strength.css', 'strength-set.css']), 400); // new looks all through a real workout: they may only come in at a rest, and nothing may be lost
    for (let n = 0; n < 900; n += 1) {
      const step = await p.evaluate(`(${live})(${JSON.stringify({ lifter: { ...rest, repsFor }, carry })})`);
      if (step.picture) await shoot(step.at, step.picture);
      if (step.film && pictures) {
        const [count, gap] = step.film;
        const frames = [];
        for (let i = 0; i < count; i += 1) {
          await p.evaluate(`rehearsal.run(${gap * 1000})`);
          await p.evaluate('gymPaint()');
          const at = join(out, `f${String(i).padStart(2, '0')}.jpg`);
          writeFileSync(at, Buffer.from((await p.shot({ format: 'jpeg', quality: 70 })).data, 'base64'));
          frames.push(at);
        }
        const file = `${String(pics.length + 1).padStart(3, '0')}-film.jpg`;
        try { execFileSync('ffmpeg', ['-loglevel', 'error', '-y', '-start_number', '0', '-i', join(out, 'f%02d.jpg'), '-vf', 'scale=640:-1,tile=4x3:padding=6:color=white', '-frames:v', '1', join(out, file)]); pics.push({ s: step.at + gap, who: 'FILM', what: file, why: `${count} moments, ${gap} s apart, left to right` }); } catch { /* no ffmpeg: the stills stand alone */ }
        for (const f of frames) rmSync(f);
      }
      if (step.breaks) {
        const b = step.breaks;
        if (b.what === 'sleep') { await p.evaluate(`rehearsal.sleep(${b.sec * 1000})`); await p.evaluate(`document.dispatchEvent(new Event('visibilitychange'))`); }
        if (b.what === 'offline') { offline = true; await p.evaluate(`gym.offTill = rehearsal.now() + ${b.sec * 1000}, window.gymOffline = true`); }
        if (b.what === 'reload') {
          await p.evaluate('rehearsal.run(250)');
          carry = await p.evaluate(`(({ from, minute, log, sets, k, broke, taps, notes, pauses, setName, ready, first, doneAt, pace }) => ({ from, minute, log, sets, k, broke, taps, notes, pauses, setName, ready, first, doneAt, pace, back: true, wasIn: document.getElementById('live')?.dataset.screen }))(gym)`);
          await p.evaluate('globalThis.localReload = true'); // "Leave site?" is Chrome's own question, and he says yes
          await open();
          await shoot(step.at + 1, 'the page opened again');
          const resume = await p.evaluate(`Boolean(document.getElementById('open-lift')?.checkVisibility())`);
          carry.log.push({ s: step.at + 1, who: resume ? 'TAPS' : 'OOPS', what: resume ? 'Resume' : 'the page came back without my workout' });
          if (resume) await p.tap('#open-go');
        }
      }
      if (offline && await p.evaluate('!window.gymOffline')) offline = false;
      if (step.over) { state = step; break; }
    }
    clearInterval(fresh);
    if (!state) throw new Error('the workout never ended');
    await shoot(state.at, state.why);
    const g = await p.evaluate(`({ log: gym.log, sets: gym.sets, taps: gym.taps, notes: gym.notes, pauses: gym.pauses, report: JSON.parse(localStorage.getItem('domestique:strength:buddy') ?? '[]').at(-1) ?? null, errors: rehearsal.errors, stored: (() => { try { return Object.fromEntries(Object.keys(localStorage).map((k) => [k, localStorage.getItem(k)?.length])); } catch { return {}; } })() })`);
    await p.evaluate('rehearsal.held = false'); // he leaves it on the summary: the copy to the disk comes by itself
    for (let i = 0; i < 60 && !readdirSync(kept).some((f) => LIFT.test(f)); i += 1) await new Promise((ok) => setTimeout(ok, 250));
    const files = readdirSync(kept).filter((f) => LIFT.test(f)).sort((a, b) => a.length - b.length || a.localeCompare(b));
    const row = files.length ? JSON.parse(readFileSync(join(kept, files.at(-1)), 'utf8')) : null;
    log = [...g.log, ...pics].sort((a, b) => a.s - b.s);
    const result = { name, who: lifter.who, minutes: Math.round(state.at / 6) / 10, end: state.why, stuck: Boolean(state.stuck), taps: g.taps, sets: g.sets, notes: g.notes, pauses: g.pauses, wrote: (g.report?.lines ?? []).filter((l) => l[1] === 'heard' && l[2].act !== 'echo').map((l) => ({ text: l[2].mine ?? l[2].text ?? '' })), heard: g.report?.lines?.filter((l) => l[1] === 'heard').map((l) => l[2].text) ?? [], time: minutes(log), saved: row?.log ?? null, files: files.length, errors: [...g.errors, ...p.errors].slice(0, 3) };
    const found = faults(result, log);
    writeFileSync(join(out, 'walk.jsonl'), `${log.map((l) => JSON.stringify(l)).join('\n')}\n`);
    writeFileSync(join(out, 'walk.txt'), `${lifter.who}\n\n${log.map(lineOf).filter(Boolean).join('\n')}\n`);
    writeFileSync(join(out, 'kept.json'), `${JSON.stringify(result, null, 1)}\n`);
    return { ...result, faults: found };
  } finally {
    await browser.stop();
    local.server.closeAllConnections();
    local.server.close();
    rmSync(kept, { recursive: true, force: true });
  }
}

/** One line of the walk, to read. */
function lineOf(l) {
  const at = `${clock(l.s)}  `;
  if (l.who === 'SCREEN') return `${at}SCREEN: ${l.came?.length ? l.came.join(' | ') : ''}${l.gone?.length ? `   (gone: ${l.gone.join(' | ')})` : ''}`;
  return `${at}${l.who}: ${l.what}${l.why ? ` (${l.why.replace(/\|+/g, ' ').trim()})` : ''}`;
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  const a = process.argv.slice(2);
  const opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
  const out = resolve(opt('--out', join(tmpdir(), 'first-lift')));
  const [seed0, seeds] = [Number(opt('--from', 1)), Number(opt('--any', 0))];
  const names = seeds ? Array.from({ length: seeds }, (_, i) => `seed${seed0 + i}`) : opt('--as', Object.keys(LIFTERS).join(',')).split(',');
  const jobs = Number(opt('--jobs', 4));
  const t0 = Date.now();
  const results = [];
  const queue = [...names];
  await Promise.all(Array.from({ length: Math.min(jobs, names.length) }, async () => {
    for (let name = queue.shift(); name; name = queue.shift()) {
      try { results.push(await rehearse({ name, out: join(out, name), root: resolve(opt('--root', ROOT)), day: opt('--day', 'easy'), size: opt('--size', '1920x1080'), echo: a.includes('--echo'), looks: a.includes('--looks'), settle: Number(opt('--settle', '60')), days: Number(opt('--days', '4')), monday: opt('--monday', null), pictures: !a.includes('--words') })); }
      catch (e) { console.error(e.stack); results.push({ name, failed: e.message, faults: [] }); }
    }
  }));
  results.sort((x, y) => names.indexOf(x.name) - names.indexOf(y.name));
  mkdirSync(out, { recursive: true });
  const text = faultsText(results);
  writeFileSync(join(out, 'report.txt'), text);
  writeFileSync(join(out, 'report.json'), `${JSON.stringify(results.map(({ sets, saved, heard, ...r }) => r), null, 1)}\n`);
  console.log(`${text}\n${Math.round((Date.now() - t0) / 1000)} s`);
  process.exit(results.some((r) => r.failed) ? 1 : 0);
}
