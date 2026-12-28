#!/usr/bin/env node
/**
 * The rest before a row, at one window size, many times over: are the answers to "how many left" (0 to 4+) ever cut off there, and if they are, by what?
 * tools/e2e/lift-screens.mjs once said so at 2560x1080 and passed on the next run. Made-up lifter; not in the gate.
 *   CHROME=/path/to/chrome node tools/rehearse/wide-rest.mjs --shots dir
 */
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { e2e } from '../e2e/run.mjs';
import { LOOK } from '../e2e/lift-screens.mjs';
import { worldSource } from './world.js';

const dir = process.argv[process.argv.indexOf('--shots') + 1];
const desk = (width, height) => ({ width, height, deviceScaleFactor: 1, mobile: false });
const FROM = [desk(1920, 1200), desk(1000, 700), { width: 780, height: 328, deviceScaleFactor: 1, mobile: true }], WIDE = desk(2560, 1080);
const day = 86400000, at = Date.now();
const store = { days: 3, lifts: {}, sessions: Array.from({ length: 8 }, (_, k) => ({ dayId: 'easy', at: at - (2 + 2 * k) * day, lifts: ['bodyweight-squat', 'db-bench', 'row', 'incline-press', 'curl'].map((ex) => ({ ex, done: 3 })) })) };
/** Page code: the row of answers and every box round it that cuts what sticks out. */
const WHERE = `(() => { const r = document.getElementById('rir-row'), box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round).join(' '); };
  const out = { doc: [document.documentElement.clientWidth, document.documentElement.clientHeight, innerWidth, innerHeight].join(' '), hidden: r.hidden, row: box(r), one: r.children[0] ? box(r.children[0]) : '', data: JSON.stringify({ ...document.getElementById('live').dataset }), y: scrollY, round: [] };
  for (let n = r.parentElement; n && n !== document.documentElement; n = n.parentElement) { const s = getComputedStyle(n); out.round.push((n.id || n.className || n.tagName) + ' ' + box(n) + ' ' + s.overflowX + ' ' + s.transform + ' ' + (n.getAnimations?.().length ?? '')); } return out; })()`;

const scenario = {
  name: 'the rest before a row, two thousand wide', long: true,
  async run(p, base) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${worldSource({})};if (!localStorage.getItem('domestique:strength:v2')) localStorage.setItem('domestique:strength:v2', ${JSON.stringify(JSON.stringify(store))});` });
    await p.go(`${base}strength.html?day=easy`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page');
    const run = (ms) => p.evaluate(`rehearsal.run(${ms})`), say = (t) => p.evaluate(`rehearsal.ear.say(${JSON.stringify(t)})`), size = (s) => p.send('Emulation.setDeviceMetricsOverride', s);
    const state = () => p.evaluate(`(() => { const l = document.getElementById('live'); return l.hidden ? {} : { ...l.dataset, now: document.getElementById('exercise').textContent || document.getElementById('next').textContent, row: document.getElementById('rir-row').children.length, asks: !document.getElementById('rir-row').hidden }; })()`);
    const tally = {}, seen = [], shots = new Set();
    const measure = async (k) => {
      const v = await p.evaluate(LOOK); const cut = v.cut.join(',') || 'none'; tally[`${k}: ${cut}`] = (tally[`${k}: ${cut}`] ?? 0) + 1;
      if ((v.cut.length || !shots.has(k)) && seen.length < 6) { const w = await p.evaluate(WHERE); if (v.cut.length) seen.push({ k, cut, ...w }); }
      if (!shots.has(`${k}${cut}`) && dir) { shots.add(`${k}${cut}`); const { data } = await p.shot({ format: 'png' }); writeFileSync(join(dir, `${k.replace(/\W+/g, '-')}-${cut === 'none' ? 'whole' : 'cut'}.png`), Buffer.from(data, 'base64')); }
    };
    await size(FROM[0]); await p.evaluate(`document.getElementById('start').click()`); await run(12000);
    let rests = 0;
    for (let i = 0; i < 260 && rests < 14; i += 1) {
      const s = await state(); if (!s.screen) break;
      if (s.screen === 'rest' && /Row/.test(s.now)) {
        rests += 1;
        for (let k = 0; k < 14; k += 1) {
          const kind = `${s.asks ? 'asks' : 'quiet'}${s.held === 'true' ? ' held' : ''}`;
          await size(FROM[k % FROM.length]); await run(300);
          await size(WIDE); await measure(`${kind} at once`); await run(300); await measure(`${kind} after 300`);
        }
        await size(FROM[0]);
      }
      if (s.screen === 'ready' || s.held === 'true') { await say('ready'); await run(1200); }
      else if (s.screen === 'set') { if (['finished', 'own', ''].includes(s.count)) { if (s.count === 'own') await run(6000); await p.evaluate(`document.getElementById('done').click()`); await run(1200); } else await run(3000); }
      else await run(3000);
    }
    return { rests, tally, seen };
  },
};
const report = await e2e({ scenarios: [scenario] });
for (const r of report.results ?? []) console.log(`${r.ok ? 'pass' : 'FAIL'} ${r.ms} ms\n${r.ok ? JSON.stringify(r.detail, null, 1) : r.why}`);
process.exitCode = report.ok ? 0 : 1;
