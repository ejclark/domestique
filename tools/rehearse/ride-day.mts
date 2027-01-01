#!/usr/bin/env node
/**
 * One whole ride day, from the front door to the ride in Past rides, in one go and in a loud room: music and a class the microphone takes for
 * words, both sensors lost and back by themselves, a pause, the page gone in the middle, then a free ride thrown away and brought back. The gate
 * tries each of these by itself in a quiet room; this looks for what only shows when they meet. It judges little and never stops at the first
 * thing: day.txt is the ride as it was lived, NN.png what was on the screen, and "look at this" what a script can tell is wrong.
 *
 *   node tools/look/ask.mts run tools/rehearse/ride-day.mts --out "{out}" [--size phone,laptop] [--url <the live site>] [--night] [--heart: the free ride is led by heart rate]     (needs a browser)
 *
 * PRETEND: the rider, the songs, the voice, the sensors and Claude (world.ts, rider.ts). Every line sung here is made up.
 */
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { Cdp, findChrome, launch, serve } from '../e2e/run.mts';
import { MAC_LAPTOP, PIXEL_6, PAGE_HEIGHT } from '../e2e/devices.mts';
import { CUT } from '../e2e/words.mts';
import { plain } from '../ts/js.mts';
import { rider } from './rider.ts';
import { worldSource } from './world.ts';

const a = process.argv.slice(2), opt = (f, d?) => (a.includes(f) ? a[a.indexOf(f) + 1] : d);
const out = resolve(opt('--out', 'ride-day'));
mkdirSync(out, { recursive: true });
const SIZES = {
  phone: { ...PIXEL_6, metrics: { ...PIXEL_6.metrics, height: PAGE_HEIGHT, deviceScaleFactor: 2 } },
  laptop: { ...MAC_LAPTOP, metrics: { ...MAC_LAPTOP.metrics, deviceScaleFactor: 1 } },
};
/** The rider's own arithmetic, laid beside the page: a released site has none of our files under their names. */
const HEART = plain(readFileSync(new URL('../../src/heart-model.ts', import.meta.url), 'utf8')).replace(/^export /gm, '');
const RIDER = rider.toString().replace(/await import\([^;]*\);/, 'window.ownHeart;');
/** Songs and a class: near the coach's own words on purpose. */
const SUNG = ['oh the night is young and we are flying', 'come on push it up one more time', 'baby don\'t you ever stop', 'two hundred miles from home', 'easy now easy on my heart', 'that\'s the way let\'s go everybody', 'lap of luxury she said', 'thirty seconds on the clock give me all you got', 'nice work class shake it out', 'hold on hold on to me', 'skip the line and dance', 'I will wait for you'];
/** Every `gap` seconds a line from the speakers, every other one left open for a while, as a song does. */
const room = (min, gap = 23) => Array.from({ length: Math.floor((min * 60) / gap) }, (_, i) => ({ at: 20 + i * gap, run: `rehearsal.ear.${i % 2 ? 'coming' : 'noise'}(${JSON.stringify(SUNG[i % SUNG.length])})` }));
const drop = (kind) => `rehearsal.ble.on = false; rehearsal.devices[${kind === 'hr' ? 0x180d : 0x1818}].drop()`;
const ANSWERS = [['on the trainer, or', 'on the trainer'], ['How long is left', 'about eight minutes'], ['How hard is this', { tap: 1 }], ['feel most', 'mostly my legs'], ['How did', 'that worked fine'], ['How are', { tap: 0 }], ['got in the way', 'nothing really']];

const local = opt('--url') ? null : await serve(), base = opt('--url', local?.url), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
if (opt('--url')) console.log(`live: ${await (await fetch(`${base}version.json`)).text()}`);

async function day(size) {
  const p = await cdp.page(SIZES[size]), rows = [], odd = [];
  let n = 0, said = 0;
  const write = (who, what) => { rows.push(`${who.padEnd(9)} ${what}`); writeFileSync(join(out, `${size}-day.txt`), `${rows.join('\n')}\n`); };
  const wrong = (what) => { odd.push(what); write('LOOK', what); };
  const run = (s) => p.evaluate(`rehearsal.run(${s * 1000})`);
  const shown = (sel) => p.evaluate(`Boolean(document.querySelector(${JSON.stringify(sel)})?.checkVisibility({ visibilityProperty: true }))`);
  const tap = async (sel, what) => { if (!(await shown(sel))) { wrong(`nothing to tap for ${what} (${sel})`); return false; } write('I tap', what); await p.tap(sel); return true; };
  const heard = async () => { const s = await p.evaluate(`rehearsal.says.slice(${said}).map((x) => [x.text, x.cut])`); said += s.length; for (const [text, cut] of s) write('coach', `${text}${cut ? '  (CUT OFF)' : ''}`); return s.map((x) => x[0]); };
  const look = async (name) => {
    await p.evaluate(`window.rehearsal && (rehearsal.held = true); for (const a of document.getAnimations()) if (Number.isFinite(a.effect.getComputedTiming().endTime)) a.finish(); 0`); // the page's clock is ours and its fades aren't: a view just opened was still see-through
    n += 1;
    const file = `${size}-${String(n).padStart(2, '0')}-${name.replace(/[^a-z0-9]+/gi, '-')}`;
    writeFileSync(join(out, `${file}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    write('SCREEN', `${file}: ${await p.evaluate(`document.body.innerText.replace(/\\s*\\n\\s*/g, ' | ').slice(0, 700)`)}`);
    const bad = await p.evaluate(`(() => { const o = []; if (document.documentElement.scrollWidth > innerWidth + 1) o.push('scrolls sideways by ' + (document.documentElement.scrollWidth - innerWidth) + ' px');
      for (const b of document.querySelectorAll('button, a[href]')) { if (!b.checkVisibility({ visibilityProperty: true, opacityProperty: true })) continue; const r = b.getBoundingClientRect(); if (!r.width || r.top > innerHeight || r.bottom < 0) continue; if (r.left < -1 || r.right > innerWidth + 1) o.push('off the side: ' + (b.innerText || b.id).slice(0, 40)); else if (r.top >= 0 && r.bottom <= innerHeight) { if (b.id === 'effort-tap') continue; /* drawn by the view, which takes the tap itself */ const e = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2); if (e && !b.contains(e) && !e.contains(b)) o.push('covered: ' + (b.innerText || b.id).slice(0, 40) + ' by ' + (e.id || e.className || e.tagName)); } } return o; })()`).catch((e) => [e.message]);
    for (const b of [...bad, ...(await p.evaluate(CUT('body')).catch(() => [])).map((x) => (typeof x === 'string' ? x : JSON.stringify(x)))]) wrong(`${name}: ${b}`);
    await p.evaluate('window.rehearsal && (rehearsal.held = false)');
  };
  const open = async (path) => { await p.go(`${base}${path}`); await p.waitFor(`location.href.endsWith(${JSON.stringify(path)}) && window.rehearsal && document.readyState === 'complete'${path.startsWith('ride') ? ' && window.started' : ''}`, path, 40000); said = 0; await claude(); await run(1.5); };
  /** Claude, told to SKIP what isn't said to it (talk-claude.ts OPEN_MIC): does, for a song. */
  const claude = () => p.evaluate(`rehearsal.claude.reply = (body) => { const said = body.messages.at(-1).content.split('Heard: ').at(-1); return ${JSON.stringify(SUNG)}.some((x) => said.includes(x)) ? 'SKIP' : 'Nice and steady.'; }`);
  /** Ride on, and write down what was said, asked and done. */
  const ride = async (min, script = [], answers = ANSWERS) => {
    const { log } = await p.evaluate(`(${RIDER})(${JSON.stringify({ min, script, answers })})`);
    said = await p.evaluate('rehearsal.says.length');
    for (const [sec, who, what] of log) write(`${Math.floor(sec / 60)}:${String(Math.round(sec % 60)).padStart(2, '0')}`, `${who}: ${what}`);
    return log;
  };
  const views = async (when) => {
    for (let i = 0; i < 9; i += 1) {
      await look(`${when}, view ${await p.evaluate(`document.querySelector('[data-view-pill]:is([aria-current="true"], [aria-selected="true"])')?.textContent.trim() ?? i`.replace('?? i', `?? '${i}'`))}`);
      if (!(await shown('[data-view-step="1"]')) || (await p.evaluate(`document.querySelector('[data-view-step="1"]').disabled`))) break;
      await p.tap('[data-view-step="1"]'); await run(2);
    }
    for (let i = 0; i < 9 && !(await p.evaluate(`document.querySelector('[data-view-step="-1"]')?.disabled ?? true`)); i += 1) { await p.tap('[data-view-step="-1"]'); await run(0.5); }
  };
  const hold = () => p.evaluate(`(async () => { const b = document.getElementById('start'), o = { bubbles: true, pointerId: 1 }; b.dispatchEvent(new PointerEvent('pointerdown', o)); await rehearsal.run(1500); b.dispatchEvent(new PointerEvent('pointerup', o)); await rehearsal.run(2500); })()`);
  const sensors = async () => {
    await p.evaluate('rehearsal.ble.on = true; rehearsal.ble.hr = 92; rehearsal.ble.watts = 0');
    for (const k of ['hr', 'power']) if (await shown(`#connect-${k}`)) { await tap(`#connect-${k}`, `connect ${k}`); await run(3); }
  };
  const state = () => p.evaluate(`({ clock: document.getElementById('clock').textContent, paused: document.body.dataset.paused, riding: document.body.dataset.riding, mic: document.getElementById('gear-mic')?.dataset.state, voice: document.getElementById('gear-voice')?.dataset.state, strip: document.getElementById('talk-bar').dataset.strip, notes: [...document.querySelectorAll('#platform-note [data-note]')].filter((x) => x.checkVisibility()).map((x) => x.textContent), lost: rehearsal.ear.lost.length })`);
  const now = async (what) => { const s = await state(); write('STATE', `${what}: ${JSON.stringify(s)}`); return s; };

  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${worldSource({ killed: true })}; window.addEventListener('domestique:booted', () => { window.started = true; }); window.ownHeart = (() => { ${HEART}; return { bodyOf, heartStep }; })();` });
  try {
    // the way in, as somebody new, then as himself
    await open('index.html');
    if (a.includes('--night')) await p.evaluate(`localStorage.setItem('ride-coach:theme', 'night')`);
    await look('front door');
    write('I tap', 'Ride, on the front door');
    await p.evaluate(`document.querySelector('a[href="ride.html"]').click()`);
    await p.waitFor(`location.pathname.endsWith('ride.html') && window.started`, 'the ride page from the front door', 40000);
    await run(2);
    await look('ride page, first time');
    if (await shown('#setup-bike')) { await tap('#setup-bike', 'my own bike'); await run(2); await look('getting ready, first time'); }
    await p.evaluate(`localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real'); localStorage.setItem('ride-coach:plan', 'threshold'); localStorage.setItem('ride-coach:coach', JSON.stringify({ mode: 'power', anchors: { hr: 185, power: 200, lthr: 170 } }))`);
    await open('ride.html?1');
    if (await shown('#setup-bike')) { await tap('#setup-bike', 'my own bike'); await run(1); }
    await look('getting ready');
    if (await tap('#wk-more', 'change workout')) { await run(1); await look('choosing a workout'); await tap('#wk-more', 'the same again'); await run(1); }
    await sensors();
    await look('sensors on');

    // the workout
    await tap('#start', 'Start');
    await ride(5, [...room(5), { at: 100, open: true, say: "how's my power" }, { at: 160, open: true, say: 'what is my heart rate' }, { at: 230, open: true, say: 'should I be going harder in this warm up' }]);
    await now('five minutes in'); await look('warm-up');
    await views('warm-up');
    await heard();
    await ride(7, [...room(7), { at: 90, open: true, say: 'how long until the first interval' }, { at: 200, over: true, say: 'say that again' }, { at: 300, open: true, say: 'lap' }]);
    await now('twelve minutes in'); await look('before or in interval 1');
    // the strap goes, for 40 s, and comes back by itself; later the pedals
    write('---', 'the strap drops for 40 s in the interval');
    await ride(0.4, [{ at: 1, run: drop('hr') }]); await look('strap gone');
    await ride(0.5, []); await p.evaluate('rehearsal.ble.on = true'); await ride(1, room(1)); const s1 = await now('a minute after the strap can be reached again'); await look('strap back');
    if (s1.notes.length) write('NOTE', s1.notes.join(' / '));
    write('---', 'the pedals drop for 40 s');
    await ride(0.7, [{ at: 1, run: drop('power') }]); await now('pedals gone 40 s'); await look('pedals gone');
    await p.evaluate('rehearsal.ble.on = true'); await ride(1.5, room(1.5)); await now('pedals back'); await look('pedals back');
    await tap('#pause', 'Pause'); await p.evaluate('rehearsal.ble.watts = 0; rehearsal.ble.rpm = 0'); const c0 = (await state()).clock;
    await p.evaluate(`for (const [i, l] of ${JSON.stringify(SUNG)}.entries()) setTimeout(() => rehearsal.ear.noise(l), 4000 + i * 5000)`);
    await run(70); await heard(); await look('paused');
    const c1 = await now('paused 70 s, music on'); if (c1.clock !== c0 || c1.paused !== 'true') wrong(`paused, and the music moved it on: ${c0} to ${c1.clock}, paused ${c1.paused}`);
    await tap('#pause', 'Resume'); await ride(5, [...room(5), { at: 60, open: true, say: 'can you make this one a little easier' }, { at: 150, open: true, say: 'how many intervals are left' }]);
    const before = await now('before the page goes'); await look('before the page goes');

    // the phone closes the page
    write('---', 'the page goes, and is opened again 20 s later');
    await open('ride.html?2'); await run(20);
    await look('opened again'); await heard();
    if (await tap('[data-finish-act="resume"]', 'Resume')) {
      await run(3); await heard(); await look('gone on'); const s = await now('gone on'); write('NOTE', `the clock was ${before.clock}, is ${s.clock}`);
      for (const k of ['power', 'hr']) if (await shown(`#platform-note [data-note="${k}"]`)) { await tap(`#platform-note [data-note="${k}"]`, `connect ${k} again`); await run(3); }
      await now('sensors on again');
    }
    await ride(6, [...room(6), { at: 100, open: true, say: 'stop talking' }, { at: 200, open: true, say: 'talk to me' }, { at: 290, open: true, say: "I think I'm done for today" }]);
    await now('near the end'); await look('near the end');
    await hold(); await heard(); await look('finish');
    await tap('[data-finish-act="copy"]', 'Copy report'); await run(1); writeFileSync(join(out, `${size}-report.txt`), (await p.evaluate('rehearsal.copied ?? ""')) || 'NOTHING COPIED');
    if (await tap('[data-finish-act="story"]', 'How it went')) { await run(2); await look('how it went'); const h = await p.evaluate('document.documentElement.scrollHeight / innerHeight'); for (let i = 1; i < Math.min(5, h); i += 1) { await p.evaluate(`scrollTo(0, ${i} * innerHeight * 0.9)`); await run(0.5); await look(`how it went, ${i} down`); } await p.evaluate('scrollTo(0, 0)'); if (await shown('#page-back')) { await tap('#page-back', 'Back'); await run(1); } }
    await run(1); if (await tap('[data-finish-act="done"]', 'Save ride')) { await run(3); await look('saved'); }
    write('NOTE', `rides kept: ${await p.evaluate(`document.querySelectorAll('#history li').length`)}`);

    // straight on: a ride with no plan, thrown away and taken back
    await p.evaluate(`localStorage.setItem('ride-coach:plan', 'steady')`);
    if (a.includes('--heart')) await p.evaluate(`localStorage.setItem('ride-coach:coach', JSON.stringify({ mode: 'hr', anchors: { hr: 185, power: 200, lthr: 170 } }))`);
    await open('ride.html?3'); await look('the next visit');
    await sensors(); await tap('#start', 'Start, a free ride');
    await ride(9, [...room(9), { at: 60, aim: 150, open: true }, { at: 120, open: true, say: 'how am I doing' }, { at: 260, tap: '#effort-up' }, { at: 300, aim: 210 }, { at: 420, open: true, say: 'what should I do next' }]);
    await now('a free ride'); await views('free ride');
    await hold(); await look('finish, free ride'); await tap('[data-finish-act="discard"]', 'Discard'); await run(2); await look('discarded');
    if (await tap('[data-note-act="undo"]', 'Undo')) { await run(2); await look('taken back'); await tap('[data-finish-act="done"]', 'Save ride'); await run(3); }
    await open('ride.html?4#past'); await look('past rides'); write('NOTE', `rides kept: ${await p.evaluate(`document.querySelectorAll('#history li').length`)}, wanted 2`);
    if (await shown('#history .history-ride')) { await p.tap('#history .history-ride'); await run(2); await look('the ride, from Past rides'); }
    await open('today.html'); await look('today, after');
    await open('index.html'); await look('front door, after');
  } catch (e) { wrong(`STOPPED: ${e.message}`); await look('where it stopped').catch(() => {}); }
  const { errors, outside } = await p.evaluate('({ errors: rehearsal.errors, outside: rehearsal.outside })').catch(() => ({ errors: [], outside: [] }));
  for (const e of [...errors, ...p.errors]) wrong(`page error: ${e}`);
  for (const o of outside) write('OUTSIDE', o);
  console.log(`${size}: ${n} pictures, ${odd.length} to look at\n${odd.map((o) => `  ${o}`).join('\n')}`);
  return odd;
}
try { await Promise.all(opt('--size', 'phone,laptop').split(',').map(day)); } finally { await browser.stop(); local?.close(); }
process.exit(0); // the browser's socket would keep it waiting
