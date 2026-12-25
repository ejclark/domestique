#!/usr/bin/env node
/**
 * Ninety minutes on the trainer with no workout, as with a class, in a made-up world (world.js): a rider who tries what the
 * coach offers and answers what it asks (ADR 0054, 0058). Not in the gate, which rides 50 minutes of a workout (tools/e2e/pilot.mjs);
 * run it after a change to when questions come. Prints what was said and when, then the end of the report.
 *
 *   CHROME=/path/to/chrome node tools/rehearse/ninety.mjs
 */
import { e2e } from '../e2e/run.mjs';
import { worldSource } from './world.js';
import { rider } from './rider.js';

const swipe = `document.querySelector('[data-view-step="1"]').click()`;
const answers = [
  ['on the trainer, or', 'on the trainer'], ['How long have you been', 'about two minutes'], ['How hard is this', { tap: 2 }], ['feel most', 'my legs mostly'],
  ['getting set up', 'good'], ['Ask for a number', "how's my power"], ['talking over me', 'good'], ['Say stop talking', 'stop talking'], ['hushing me', 'worked great'],
  ['Swipe the screen', { run: swipe }], ['changing screens', { tap: 1 }], ['got in the way', 'the numbers moved around on me'],
  ['Say lap', 'lap'], ['the lap by voice', 'easy'], ['Say feedback', 'feedback the clock could be bigger'], ['leaving that feedback', { tap: 0 }],
  ['push and ease calls', { tap: 1 }], ['pausing', 'no trouble at all'], ['tapping your answers', 'fine'], ['Ask me how', "how's my power"], ['wait for my answers', 'fine'],
];
const min = 60;
const script = [30, 45, 60, 75].flatMap((m) => [{ at: m * min, aim: 205 }, { at: (m + 5) * min, aim: 130 }]).concat([{ at: 21 * min, say: 'talk to me' }, { at: 23 * min, say: 'talk to me' }, { at: 52 * min, tap: '#pause' }, { at: 53 * min, tap: '#pause' }]);

const scenario = {
  name: 'ninety minutes',
  async run(p, base) {
    const run = (ms) => p.evaluate(`rehearsal.run(${ms})`);
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `${worldSource({ killed: true })}; window.addEventListener('domestique:booted', () => { window.started = true; })` });
    await p.go(`${base}ride.html`);
    await p.waitFor('window.started && window.rehearsal', 'the page');
    await p.evaluate(`localStorage.setItem('ride-coach:claude', 'sk-ant-fake-not-real'); localStorage.setItem('ride-coach:plan', 'steady'); localStorage.setItem('ride-coach:coach', JSON.stringify({ mode: 'power', anchors: { hr: 190, power: 200, lthr: 173 } }))`);
    await p.go(`${base}ride.html?go`);
    await p.waitFor(`location.search === '?go' && window.started && window.rehearsal`, 'the page again');
    await run(1500);
    await p.evaluate(`rehearsal.ble.hr = 88; rehearsal.ble.watts = 0`);
    for (const kind of ['hr', 'power']) {
      await p.tap(`#connect-${kind}`);
      await run(2500);
    }
    await p.tap('#start');
    const { log } = await p.evaluate(`(${rider})(${JSON.stringify({ min: 90, script, answers })})`);
    const hold = `(async () => { const b = document.getElementById('start'); b.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, pointerId: 1 })); await rehearsal.run(1500); b.dispatchEvent(new PointerEvent('pointerup', { bubbles: true, pointerId: 1 })); await rehearsal.run(2000); })()`;
    await p.evaluate(hold);
    const finish = await p.evaluate(`document.querySelector('.fin-asked')?.innerText ?? ''`);
    await p.evaluate(`document.querySelector('[data-finish-act="copy"]').click()`);
    await run(500);
    const { copied, errors, outside } = await p.evaluate(`({ copied: rehearsal.copied, errors: rehearsal.errors, outside: rehearsal.outside })`);
    return { log, finish, copied, errors, outside };
  },
};

const { results: [r] = [], skipped } = await e2e({ scenarios: [scenario] });
if (skipped || !r.ok) {
  console.error(skipped ?? r.why);
  process.exit(1);
}
const { log, finish, copied, errors, outside } = r.detail;
for (const [sec, who, what] of log) if (who !== 'strip' && !/^(Heart rate \d+\.|Power over)/.test(what)) console.log(`${(sec / 60).toFixed(1).padStart(5)}  ${who}: ${what}`);
console.log(`\nFinish screen: ${finish}\n\n${copied.slice(copied.indexOf('## New features'))}\n\nPage errors: ${errors.length}. Asked something outside: ${outside.length}.`);
