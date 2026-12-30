/**
 * What a rest says in writing, second by second, on a laptop with the microphone listening. In a real workout (Dec 30) it said too much at once, some
 * of it late, and the film came after the words about it. Every rest of one workout: how many things stand there to be read at once,
 * whether one of them turns up late, and whether the next lift is seen moving from the first second.
 *   node tools/look/ask.mjs run tools/e2e/run.mjs --only "a rest is read at a glance" --shots "{out}"
 */
import { writeFileSync } from 'node:fs';
import { worldSource } from '../rehearse/world.js';
import { fresh } from './lift-mic.mjs';

const must = (ok, why) => { if (!ok) throw new Error(why); };
/** Page code: every piece of text that shows, by what it is, and whether he is there and moves. */
const READ = `(() => {
  const live = document.getElementById('live'), seen = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }) && getComputedStyle(e).clipPath === 'none' && getComputedStyle(e).fontSize !== '0px';
  const parts = [...document.querySelectorAll('#live > *, #next > *, .st-bar > *, .st-buddy *')].filter((e) => seen(e) && !e.closest('svg'));
  const text = (e) => [...e.childNodes].map((n) => (n.nodeType === 3 ? n.data : n.nodeType === 1 && seen(n) && !n.matches('svg, select') ? text(n) : '')).join(' ').replace(/\\s+/g, ' ').trim();
  const rows = [], took = new Set();
  for (const e of parts) { if ([...took].some((t) => t.contains(e)) || (e.children.length && [...e.children].some((c) => parts.includes(c)))) continue; const t = text(e); if (!t) continue; took.add(e); const s = getComputedStyle(e.querySelector('b') ?? e), r = e.getBoundingClientRect(); rows.push({ id: e.id || e.className.toString().split(' ').at(-1), t, px: Math.round(parseFloat(s.fontSize) * (live.currentCSSZoom || 1)), y: Math.round(r.y), x: Math.round(r.x) }); }
  const stage = document.getElementById('stage');
  return { screen: live.dataset.screen, clock: document.getElementById('clock').textContent, rows, stage: stage.checkVisibility() ? [stage.dataset.now ?? '', stage.querySelector('.st-3d') ? '3d' : 'drawn', document.querySelector('.st-demo-fig')?.filmed?.k ?? null] : null, steps: [...document.querySelectorAll('#steps li')].filter(seen).length, now: rehearsal.sec() };
})()`;

export const liftRestWordsScenario = {
  name: 'a rest is read at a glance',
  async run(p, base) {
    const run = (ms) => p.evaluate(`rehearsal.run(${ms})`), say = (t) => p.evaluate(`rehearsal.ear.say(${JSON.stringify(t)})`), rests = [];
    const shot = async (n) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/${n}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
    await p.send('Emulation.setDeviceMetricsOverride', { width: 1440, height: 813, deviceScaleFactor: 1, mobile: false });
    await fresh(p, base);
    await p.evaluate(`document.getElementById('start').click()`); await run(12000);
    await p.evaluate('rehearsal.held = true'); // only run() moves the clock from here: on a busy machine the looks came seconds apart, and his first rep, three seconds long, was over between two of them
    const at = () => p.evaluate(READ);
    for (let i = 0; i < 400 && rests.length < 9; i += 1) {
      const v = await at();
      if (v.screen !== 'rest') { await say(v.screen === 'ready' ? 'ready' : 'done'); await run(v.screen === 'set' ? 1500 : 3000); if (v.screen === 'set' && (await at()).screen === 'set') await run(15000); continue; }
      const rest = [];
      for (let s = 0; s < 40; s += 1) {
        const r = await at(); if (r.screen !== 'rest') break;
        rest.push(r); if ([0, 2, 5, 10, 20, 30].includes(s)) await shot(`rest-${rests.length + 1}-${String(s).padStart(2, '0')}s`);
        if (rests.length === 1 && s === 6) await say('I do not like that font at all'); // a remark, as in that workout
        await run(1000);
      }
      rests.push(rest);
      for (let k = 0; k < 20 && (await at()).screen === 'rest'; k += 1) { await say('ready'); await run(3000); }
    }
    if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/rests.json`, JSON.stringify(rests));
    must(rests.length >= 6, `only ${rests.length} rests`);
    const bad = [];
    rests.forEach((rest, k) => {
      const name = `rest ${k + 1}, ${rest[0].rows.find((r) => r.id === 'st-next-name')?.t}`, poses = rest.slice(1, 9).map((r) => r.stage?.[2]).filter((x) => x != null);
      if (!(Math.max(...poses) - Math.min(...poses) > 0.6)) bad.push(`${name}: he doesn't do the lift in its first seconds: ${poses.map((x) => x.toFixed(2)).join(' ')}`);
      for (const [s, r] of rest.entries()) {
        const loose = r.rows.filter((x) => ['ask-box', 'set-was', 'foot', 'steps', 'talk', 'wait'].includes(x.id));
        if (loose.length > 2 || r.steps > 1) { bad.push(`${name}, second ${s}: ${loose.map((x) => `"${x.t}"`).join(' and ')} to read at once`); break; }
      }
      const asked = rest.findIndex((r) => r.rows.some((x) => x.id === 'ask-box'));
      if (asked > 2 && rest.slice(0, asked).some((r) => r.rows.some((x) => x.id === 'set-was' && x.t.includes('?')))) bad.push(`${name}: the question about the last set comes after ${asked} s`);
    });
    must(!bad.length, bad.join('; '));
    return { rests: rests.length };
  },
};
