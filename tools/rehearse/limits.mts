#!/usr/bin/env node
/**
 * A made-up lifter on a day they feel great, in the page itself: "Anything hurting?", a big jump put in with the buttons, two
 * sets near the end, the offer taken, and a day changed because something hurts. Upright, on its side and in a laptop's
 * window; every question is checked for a button off the screen or under something. Not in the gate.
 *
 *   CHROME=/path/to/chrome node tools/rehearse/limits.mts [--shots dir] [--only words]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { e2e, serve } from '../e2e/run.mts';
import { VIEWPORT } from '../pixel-eval/shoot.mts';
import { PAGE_HEIGHT } from '../e2e/devices.mts';
import { worldSource } from './world.ts';

const repo = fileURLToPath(new URL('../..', import.meta.url));
const opt = (k) => (process.argv.includes(k) ? process.argv[process.argv.indexOf(k) + 1] : undefined);
const check = (ok, why) => { if (!ok) throw new Error(why); };
const MON = new Date(2030, 0, 7).getTime();
const SIZES = {
  upright: { ...VIEWPORT, height: PAGE_HEIGHT },
  sideways: { ...VIEWPORT, width: VIEWPORT.height, height: 328, screenOrientation: { type: 'landscapePrimary', angle: 90 } },
  laptop: { width: 1512, height: 860, deviceScaleFactor: 1, mobile: false },
};
const READY = `document.documentElement.dataset.ready === 'strength'`;
const store = (more = {}) => ({ days: 4, planAt: MON, startAt: MON - 20 * 86400000, buddy: false, watch: false, gearSeen: true, usual: { at: MON, weights: {} }, superset: true, lifts: { 'db-bench': { weight: 20, reps: 10, guess: false }, row: { weight: 20, reps: 10, guess: false } }, sessions: [], ...more });

/** In the page: is every button of the question in reach? @returns what is wrong */
function reach(): string[] {
  const bad = [];
  const box = document.getElementById('ask-box');
  if (!box.checkVisibility()) return ['the question is not on the screen'];
  for (const b of box.querySelectorAll('button')) {
    const r = b.getBoundingClientRect();
    const hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2);
    if (r.top < 0 || r.bottom > innerHeight || r.left < 0 || r.right > innerWidth || !(hit === b || b.contains(hit))) bad.push(`"${b.textContent}" is out of reach`);
    if (r.height < 44) bad.push(`"${b.textContent}" is ${Math.round(r.height)} px high`);
    if (b.scrollWidth > b.clientWidth + 1) bad.push(`"${b.textContent}" is cut off`);
  }
  const mine = box.getBoundingClientRect();
  for (const id of ['clock', 'rest-line', 'next', 'steps', 'stage', 'rest-ctl']) {
    const e = document.getElementById(id);
    const r = e?.checkVisibility() && e.getBoundingClientRect();
    if (r && r.height && Math.min(r.bottom, mine.bottom) - Math.max(r.top, mine.top) > 1 && Math.min(r.right, mine.right) - Math.max(r.left, mine.left) > 1) bad.push(`the question covers #${id}`);
  }
  if (document.documentElement.scrollHeight > innerHeight + 1) bad.push('the page scrolls');
  const live = document.getElementById('live');
  if (live.scrollHeight > live.clientHeight + 1) bad.push(`the workout scrolls by ${live.scrollHeight - live.clientHeight}`);
  return bad;
}
/** In the page: one set by the buttons, with this many left; more: taps on "heavier" before that. */
async function oneSet({ left, more = 0 }) {
  const r = window.rehearsal;
  const $ = (id) => document.getElementById(id);
  while (!$('done').checkVisibility()) { $('skip').click(); await r.run(1000); }
  await r.run(30000);
  $('done').click();
  await r.run(900);
  if (!$('ask').checkVisibility()) $('set-was').click(); // the question is folded unless the weight is still a guess
  await r.run(500);
  if (!$('ask').checkVisibility()) return;
  for (let n = 0; n < more; n++) document.querySelector('[data-adj="weight"][data-by="1"]').click();
  ($('rir-row').children[left] as HTMLElement).click();
  await r.run(900);
}

const scenario = (size) => ({ name: `a great day, ${size}`, long: true, async run(p) {
  const srv = await serve(repo);
  const found = [];
  let n = 0;
  const run = (ms) => p.evaluate(`rehearsal.run(${ms})`);
  const line = () => p.evaluate(`document.querySelector('.st-ask-line')?.textContent ?? ''`);
  const look = async (name) => {
    const bad = await p.evaluate(`(${reach})()`);
    if (opt('--shots')) {
      mkdirSync(opt('--shots'), { recursive: true });
      writeFileSync(join(opt('--shots'), `${size}-${String(++n).padStart(2, '0')}-${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    }
    found.push(...bad.map((b) => `${name}: ${b}`));
    return line();
  };
  const pick = async (words) => {
    await run(700);
    check(await p.evaluate(`(() => { const b = [...document.querySelectorAll('#ask-box button')].find((x) => x.textContent.includes(${JSON.stringify(words)})); b?.click(); return Boolean(b); })()`), `no "${words}" button`);
    await run(900);
  };
  const set = (o) => p.evaluate(`(${oneSet})(${JSON.stringify(o)})`);
  const open = async (time, data) => {
    await p.go(`${srv.url}version.json?${++n}`);
    await p.waitFor(`location.pathname === '/version.json'`, 'a page of the site');
    await p.evaluate(`(sessionStorage.setItem('rehearsal:clock', '${time}'), localStorage.clear(), localStorage.setItem('domestique:strength:v2', ${JSON.stringify(JSON.stringify(data))}))`);
    await p.go(`${srv.url}strength.html?${++n}`);
    await p.waitFor(`location.pathname === '/strength.html' && window.rehearsal && ${READY}`, 'the lifting page');
    await run(800);
  };
  await p.send('Emulation.setDeviceMetricsOverride', SIZES[size]);
  await p.send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-color-scheme', value: 'dark' }] });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({ killed: true }) });
  try {
    const said: Loose = {};
    await open(MON + 7 * 3600000, store());
    await p.tap('#start');
    await run(1000);
    said.start = await look('anything-hurting');
    await pick('No');
    await run(2500);
    await set({ left: 3 }); await set({ left: 3 }); // to warm up
    await set({ left: 0, more: 5 });
    said.jump = await look('a-big-jump');
    check(/^Bench press: 40 is a big jump from 20\./.test(said.jump), `after 40 for 20 it said: ${said.jump}`);
    await pick('22.5');
    said.more = await look('somewhere-for-the-rest');
    check(/^Got more in you/.test(said.more), `after the lighter step it said: ${said.more}`);
    await pick('calves');
    check(!(await line()) && /22\.5/.test(await p.evaluate(`document.getElementById('next').textContent + [...document.querySelectorAll('#load-pick b')].map((b) => b.textContent)`)), 'the lighter step was not taken');
    await set({ left: 3 });
    await set({ left: 0 });
    said.hard = await look('two-near-the-end');
    check(/^Two all-out sets for your chest/.test(said.hard), `after two sets near the end it said: ${said.hard}`);
    await pick('Okay');
    const plan = await p.evaluate(`document.getElementById('sets-done').textContent`);
    check(/ of 14 /.test(plan), `two sets should have come on top of 12: ${plan}`);
    // the same Monday, with an elbow
    await open(MON + 7 * 3600000, store());
    await p.tap('#start');
    await run(1000);
    await look('hurting-where');
    await pick('Arms');
    await look('to-move');
    await pick('Yes');
    await look('the-day-fits');
    said.arms = await p.evaluate(`document.querySelector('.st-ask-news')?.textContent ?? ''`);
    check(/Not today/.test(said.arms), `with sore arms it said: ${said.arms}`);
    await pick('No');
    await run(2500);
    check(await p.evaluate(`document.getElementById('live').dataset.screen`) === 'set', 'the workout did not begin');
    const { errors, outside } = await p.evaluate('({ errors: rehearsal.errors, outside: rehearsal.outside })');
    check(!errors.length, `page error: ${errors[0]}`);
    check(!outside.length, `it asked ${outside[0]} for something`);
    check(!found.length, found.join('; '));
    return said;
  } finally { srv.close(); }
} });

const report = await e2e({ only: opt('--only'), scenarios: Object.keys(SIZES).map(scenario) });
if (report.skipped) { console.log(`skipped: ${report.skipped}`); process.exitCode = 1; } else {
  for (const r of report.results) console.log(`${r.ok ? 'pass' : 'FAIL'}  ${r.name}  ${r.ms} ms  ${r.ok ? JSON.stringify(r.detail) : r.why}`);
  process.exitCode = report.ok ? 0 : 1;
}
