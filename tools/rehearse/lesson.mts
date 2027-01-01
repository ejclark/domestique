#!/usr/bin/env node
/**
 * A made-up lifter on a day whose lifts are all new, in the page itself: each lift's lesson in the rest before it, "show me
 * again", and where they felt it. By voice and with the buttons alone; upright, on its side and in a laptop's window. Checks that
 * one line is up at a time, whole and uncovered, that no set begins over a lesson, that a set shows no teaching, and that a lift
 * done twice before gets none. Not in the gate.
 *
 *   CHROME=/path/to/chrome node tools/rehearse/lesson.mts [--shots dir [--all]] [--only words]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { e2e, serve } from '../e2e/run.mts';
import { VIEWPORT } from '../pixel-eval/shoot.mts';
import { PAGE_HEIGHT } from '../e2e/devices.mts';
import { worldSource } from './world.ts';
import { LESSONS } from '../../src/strength/lesson/lines.ts';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : undefined);
const check = (ok, why) => { if (!ok) throw new Error(why); };
const DAY = 86400000;
const FRI = new Date(2030, 0, 11, 8).getTime();
const SIZES = {
  upright: { ...VIEWPORT, height: PAGE_HEIGHT },
  sideways: { ...VIEWPORT, width: VIEWPORT.height, height: 328, screenOrientation: { type: 'landscapePrimary', angle: 90 } },
  laptop: { width: 1512, height: 860, deviceScaleFactor: 1, mobile: false },
};
const past = (dayId, ago, lifts = []) => ({ dayId, name: dayId, at: FRI - ago * DAY, coached: true, setsDone: 15, minutes: 40, lifts: lifts.map((ex) => ({ ex, name: ex, done: 3, sets: '3 × 10', nextText: '' })) });
const store = (voice, twice = []) => ({ days: 4, planAt: FRI - 4 * DAY, startAt: FRI - 30 * DAY, buddy: voice, watch: false, gearSeen: true, usual: { at: 1, weights: {} }, superset: true, ease: false, lifts: {}, sessions: [past('u4b', 1), past('l4a', 3), past('u4a', 4), past('l4b', 7, twice), past('l4b', 14, twice)] });

/** In the page: is this whole, on the screen and under nothing? @returns what is wrong */
function whole(ids): string[] {
  const bad = [];
  // the figure has the whole middle of the screen and what is written lies in its air: what counts is what is drawn, the card and the floor aside
  const drawn = (e) => [...e.querySelectorAll('polygon, circle, path, polyline')].map((x) => x.getBoundingClientRect()).filter((x) => x.height > 2 && x.width < e.getBoundingClientRect().width * 0.7);
  for (const id of ids) {
    const e = document.getElementById(id);
    if (!e?.checkVisibility()) { bad.push(`#${id} is not on the screen`); continue; }
    const r = e.getBoundingClientRect();
    if (r.top < 0 || r.bottom > innerHeight + 1 || r.left < 0 || r.right > innerWidth + 1) bad.push(`#${id} runs off the screen`);
    if (e.scrollWidth > e.clientWidth + 2) bad.push(`#${id} is cut off`);
    for (const other of ['clock', 'rest-line', 'next', 'rest-ctl', 'stage', 'steps', 'ask-box', 'exercise', 'target', 'done']) {
      const o = document.getElementById(other);
      if (other === id || (id === 'stage' && other === 'next') || !o?.checkVisibility({ visibilityProperty: true, opacityProperty: true }) || (other === 'rest-ctl' && ![...o.children].some((b) => b.checkVisibility({ visibilityProperty: true, opacityProperty: true }))) || o.contains(e) || e.contains(o)) continue;
      const parts = other === 'next' ? [...o.querySelectorAll('.st-next-name, .st-next-target')].map((x) => x.getBoundingClientRect()).filter((x) => x.width) : [o.getBoundingClientRect()];
      const q = { left: Math.min(...parts.map((x) => x.left)), right: Math.max(...parts.map((x) => x.right)), top: Math.min(...parts.map((x) => x.top)), bottom: Math.max(...parts.map((x) => x.bottom)) };
      const a = id === 'stage' ? drawn(e) : [r];
      const z = other === 'stage' ? drawn(o) : [q];
      if (a.some((x) => z.some((y) => Math.min(x.bottom, y.bottom) - Math.max(x.top, y.top) > 3 && Math.min(x.right, y.right) - Math.max(x.left, y.left) > 3))) bad.push(`#${id} and #${other} overlap`);
    }
    for (const b of [...e.querySelectorAll('button')].filter((x) => x.checkVisibility())) {
      const p = b.getBoundingClientRect();
      const hit = document.elementFromPoint(p.x + p.width / 2, p.y + p.height / 2);
      if (!(hit === b || b.contains(hit)) || p.height < 44 || b.scrollWidth > b.clientWidth + 1) bad.push(`"${b.textContent}" can't be tapped or read`);
    }
  }
  if (document.documentElement.scrollHeight > innerHeight + 1) bad.push('the page scrolls');
  return bad;
}
const NOW = `(() => { const $ = (id) => document.getElementById(id); const up = (id) => $(id)?.checkVisibility() ?? false; return { screen: $('live').dataset.screen, over: !up('live'), lesson: $('live').dataset.lesson === 'true', line: up('steps') ? $('steps').textContent : '', tone: $('steps').dataset.tone, lift: $('exercise').textContent, ask: up('ask-box') ? $('ask-box').querySelector('.st-ask-line').textContent : '', left: $('clock').textContent, says: rehearsal.says.length }; })()`;

const scenario = (size, voice) => ({ name: `new lifts, ${size}, ${voice ? 'by voice' : 'buttons'}`, long: true, async run(p) {
  const srv = await serve(repo);
  const found = [];
  let n = 0;
  const run = (ms) => p.evaluate(`rehearsal.run(${ms})`);
  const now = () => p.evaluate(NOW);
  const look = async (name, ids) => {
    if (opt('--shots')) {
      mkdirSync(opt('--shots'), { recursive: true });
      writeFileSync(join(opt('--shots'), `${size}-${voice ? 'voice' : 'taps'}-${String(++n).padStart(2, '0')}-${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    }
    found.push(...(await p.evaluate(`(${whole})(${JSON.stringify(ids)})`)).map((b) => `${name}: ${b}`));
  };
  const say = async (words) => { await p.evaluate(`void rehearsal.ear.say(${JSON.stringify(words)})`); await run(words.split(' ').length * 330 + 1100); };
  const tap = (id) => p.evaluate(`document.getElementById('${id}').click()`);
  const on = async () => { if (voice) return say('ready'); return (await now()).screen === 'ready' ? tap('done') : tap('skip'); };
  const open = async (data) => {
    await p.go(`${srv.url}version.json?${++n}`);
    await p.waitFor(`location.pathname === '/version.json'`, 'a page of the site');
    await p.evaluate(`(sessionStorage.setItem('rehearsal:clock', '${FRI}'), localStorage.clear(), localStorage.setItem('domestique:strength:v2', ${JSON.stringify(JSON.stringify(data))}))`);
    await p.go(`${srv.url}strength.html?${++n}`);
    await p.waitFor(`location.pathname === '/strength.html' && window.rehearsal && document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
    await run(800);
    await p.tap('#start');
    await run(1000);
    await p.evaluate(`[...document.querySelectorAll('#ask-box button')].find((b) => b.textContent === 'No').click()`);
    await run(900);
  };
  await p.send('Emulation.setDeviceMetricsOverride', SIZES[size]);
  await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({ killed: true }) });
  try {
    await open(store(voice));
    const lines = Object.fromEntries(Object.entries(LESSONS).filter(([ex]) => ex !== 'ez-hip-thrust').map(([ex, l]) => [l.wrong, ex]));
    const seen: Loose = {}; // lift -> the tones in the order they came
    let [ex, asked, again, was] = [null, 0, 0, ''];
    let [lessonAt, last] = [0, 0];
    for (let sec = 0; sec < 45 * 60; ) {
      const v = await now();
      if (process.env.TRACE) console.log(sec, JSON.stringify(v));
      if (v.over || (v.screen === 'checkin' && !v.ask && (last += 1) > 16)) break;
      if (v.screen === 'checkin' && !v.ask) { await run(500); continue; }
      if (v.screen === 'set') {
        check(!v.line, `a set shows "${v.line}"`);
        check(!lessonAt, 'a set began over a lesson');
        const secs = /Single|lunge/.test(v.lift) ? 80 : 45; // a set too quick for its reps gets a question of its own
        await run(secs * 1000); sec += secs;
        if (voice) await say('done'); else await tap('done');
        await run(900);
        continue;
      }
      if (v.line !== was && v.line) {
        if (v.tone === 'wrong') { ex = lines[v.line]; seen[ex] ??= []; }
        if (ex) seen[ex].push(v.tone);
        const first = ex && seen[ex].filter((t) => t === v.tone).length === 1;
        if (first && (Object.keys(seen).length <= 2 || process.argv.includes('--all'))) { await run(900); sec += 1; await look(`${ex}-${v.tone}`, ['steps', 'stage']); }
      }
      if (v.lesson && v.tone && !v.line) found.push(`a line of a lesson is said and not shown (${v.tone})`), await look('hidden-line', []);
      was = v.line;
      lessonAt = v.lesson ? 1 : 0;
      if (v.ask) {
        asked += 1;
        await run(3500);
        await look(`felt-${asked}`, ['ask-box']);
        if (asked === 1 && voice) await say('in my calves');
        else await p.evaluate(`document.querySelectorAll('#ask-box button')[${asked === 2 ? 0 : 1}].click()`);
        await run(1200);
        if (asked === 2) { check(/Does it hurt to move/.test((await now()).ask), 'the lower back did not lead to the pain question'); await look('hurts', ['ask-box']); await p.evaluate(`[...document.querySelectorAll('#ask-box button')].find((b) => /doesn/.test(b.textContent)).click()`); await run(900); }
        continue;
      }
      if (!v.lesson && ex && again === 0 && seen[ex].at(-1) === 'right' && seen[ex].includes('why')) {
        again = 1;
        if (voice) await say('show me again'); else await tap('how');
        await run(3500);
        const a = await now();
        check(a.lesson && a.tone === 'wrong', `asked again, it showed ${JSON.stringify(a)}`);
        continue;
      }
      if (!v.lesson && v.left !== '') { await run(600); if (!(await now()).ask) await on(); await run(900); sec += 1; continue; }
      if (!v.lesson && v.screen === 'ready' && ex) { await on(); await run(900); continue; }
      await run(500); sec += 0.5;
    }
    check(Object.keys(seen).length === 5, `lessons: ${Object.keys(seen)}`);
    for (const [id, tones] of Object.entries(seen)) check(tones.join(' ').startsWith('wrong right why right'), `${id}: ${tones}`);
    const says = await p.evaluate('rehearsal.says.map((x) => `${Math.round((x.at - ' + FRI + ') / 1000)} s: ${x.text}`).join("\\n")');
    if (opt('--shots')) writeFileSync(join(opt('--shots'), `${size}-${voice ? 'voice' : 'taps'}-said.txt`), says);
    // done twice before: nothing at all
    await open(store(voice, Object.keys(LESSONS)));
    await run(20000);
    if ((await now()).screen === 'ready') { check(!(await now()).line, 'a lift done twice is taught again'); await on(); }
    await run(3000);
    check((await now()).screen === 'set', 'the first set waits with nothing to teach');
    const { errors, outside } = await p.evaluate('({ errors: rehearsal.errors, outside: rehearsal.outside })');
    check(!errors.length, `page error: ${errors[0]}`);
    check(!outside.length, `it asked ${outside[0]} for something`);
    check(!found.length, [...new Set(found)].join('; '));
    return { lessons: Object.keys(seen).length, asked, lines: says.split('\n').length };
  } finally { srv.close(); }
} });

const report = await e2e({ only: opt('--only'), scenarios: Object.keys(SIZES).flatMap((s) => [scenario(s, true), scenario(s, false)]) });
if (report.skipped) { console.log(`skipped: ${report.skipped}`); process.exitCode = 1; } else {
  for (const r of report.results) console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}  ${r.ms} ms  ${r.ok ? JSON.stringify(r.detail) : r.why}`);
  process.exitCode = report.ok ? 0 : 1;
}
