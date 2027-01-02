/**
 * Everything that comes up over a workout on a laptop or a TV, by itself and two at a time: the menu Options opens, in every phase; the line about
 * the phone; what a set asks when it is counted through and nobody has said so; the question about reps left, a big jump asked about, the ways to get
 * time back, the last set put right. On Dec 30 Eric met the menu, "Say done" and "Through? Set done" on one pile, and the phone's line over the weight he wanted to change:
 * every check had looked at one of them at a time. The weight's − and + also have to be there and land, with the microphone on and the mouse at rest.
 *   node tools/look/ask.mts run tools/e2e/run.mts --only "on one pile" --shots "{out}"
 *   ... --lag 600     every look takes so many ms longer, as on a busy machine: nothing may come or go for it
 */
import { writeFileSync } from 'node:fs';
import { worldSource } from '../rehearse/world.ts';
import { seedOf } from '../finish/seed.mts';
import { finishOn } from '../finish/open.mts';
import { LOOK } from './lift-wide.mts';

const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const LAG_MS = process.argv.includes('--lag') ? Number(process.argv[process.argv.indexOf('--lag') + 1]) || 0 : 0;
/** His laptop with Chrome's bars, a common one, and his two windows of Dec 30 on the big screen. */
const SIZES = [[1270, 730], [1512, 860], [1856, 988], [1873, 1079]];
/** Page code: the line about the phone, as the page has it on its first screen while a phone is lifting. */
const PHONE = `(() => { const f = document.getElementById('follow'); f.hidden = false; document.getElementById('follow-say').textContent = 'Your phone has a workout open'; document.getElementById('follow-go').textContent = 'Follow it here'; })()`;
/** Page code: the two steps beside the weight: what is wrong with them, or ''. */
const STEPS = `(() => { const all = [...document.querySelectorAll('#live .st-by-step')].filter((e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true }));
  for (const e of document.querySelectorAll('#live :is(.st-target, .st-set-what, .st-next-target, .st-bench-say, .st-next-lb, .st-warm-for)')) { if (!e.checkVisibility({ visibilityProperty: true })) continue;
    const r = document.createRange(); r.selectNodeContents(e); if (r.getBoundingClientRect().right > innerWidth - 4) return 'the line "' + e.innerText.replace(/\\s+/g, ' ').slice(0, 60) + '" runs off the screen'; }
  if (all.length !== 2) return all.length + ' of the two steps beside the weight';
  for (const b of all) { const r = b.getBoundingClientRect(), hit = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (hit !== b) return 'a press on ' + b.textContent + ' lands on ' + (hit?.id || hit?.className || 'nothing'); if (r.height < 40) return b.textContent + ' is only ' + Math.round(r.height) + ' high'; }
  return ''; })()`;

export const liftPileupsScenario = {
  name: 'menus, notices and questions never lie on one pile in a workout, on a laptop or a TV',
  long: true,
  async run(p, base) {
    const seen = new Map(); let looked = 0;
    await p.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
    const size = ([width, height]: number[]) => p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
    const run = (sec) => p.evaluate(`rehearsal.run(${Math.round(sec * 1000)})`), stage = () => p.evaluate(`(() => { const l = document.getElementById('live'); return l.hidden ? 'none' : l.dataset.screen; })()`);
    const lost = () => p.evaluate('rehearsal.ear.lost.length');
    const say = async (t, sec = 3) => { for (let k = 0; k < 4; k += 1) { const was = await lost(); await p.evaluate(`rehearsal.ear.say(${JSON.stringify(t)})`); await run(t.split(' ').length * 0.33 + 0.5 + sec); if (await lost() === was) return; } };
    const mouse = () => p.evaluate(`window.dispatchEvent(new PointerEvent('pointermove', { bubbles: true }))`);
    const tap = async (q, sec = 0.5) => { const there = await p.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(q)}); if (!e?.checkVisibility({ visibilityProperty: true })) return false; e.click(); return true; })()`); await run(sec); return there; };
    /** Nothing over anything, at every size. steps: the weight can be changed here. */
    const look = async (what, { steps = true }: { steps?: boolean } = {}) => {
      const wrong = (b, at) => seen.set(`${what}: ${b}`, [...(seen.get(`${what}: ${b}`) ?? []), at]);
      for (const s of SIZES) {
        await size(s); await wait(80 + LAG_MS); await run(0.3); looked += 1; p.doing = `${what} at ${s.join('x')}`;
        const v = await p.evaluate(LOOK), no = steps ? await p.evaluate(STEPS) : '';
        for (const b of [...v.bad, ...(no ? [no] : [])]) wrong(b, s.join('x'));
        if (process.env.SHOTS && (s[0] === 1873 || v.bad.length)) writeFileSync(`${process.env.SHOTS}/pile-${String(looked).padStart(3, '0')}-${what.replace(/[^a-z0-9]+/gi, '-')}-${s[0]}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
      }
    };
    /** The same with the menu open on top, and closed again. */
    const both = async (what, o?) => {
      await look(what, o);
      await mouse(); await run(0.3); await look(`${what}, the mouse moved`, o);
      if (!(await tap('#options'))) return;
      await look(`${what}, the menu open`, o);
      await mouse(); await tap('#options');
    };
    await finishOn(p, base, seedOf({ days: 24 }), { size: 'mac', open: true });
    await p.evaluate(`localStorage.removeItem('domestique:strength:open')`);
    await size(SIZES[1]);
    await p.go(`${base}apps.html`); await p.go(`${base}strength.html?look=u4a`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page');
    await p.evaluate('rehearsal.held = true'); // only `run` turns the workout's clock. It went on by itself during a look, so on a busy machine "how many more?" had had its 20 s and was gone before it was tapped
    if (await p.evaluate(`/off/i.test(document.getElementById('buddy-title')?.textContent ?? '')`)) await p.evaluate(`document.getElementById('buddy-row').click()`);
    await p.evaluate(PHONE);
    await tap('#start', 6); await say('no', 6);
    await look('before the first set, a phone lifting too');
    if (await p.evaluate(`document.getElementById('follow').checkVisibility()`)) seen.set('the line about the phone is still up once a workout begins here', []);
    await p.evaluate(`document.getElementById('follow').hidden = true`);
    await say('what can I say', 1); await look('before the first set, the words to say'); await run(10);
    const go = async () => { for (let k = 0; k < 6 && await stage() !== 'set'; k += 1) { await say('ready', 1); for (let s = 0; s < 12 && await stage() !== 'set'; s += 1) await run(1); } if (await stage() !== 'set') throw new Error(`never a set, but ${await stage()}`); };
    const over = async () => { for (let k = 0; k < 6 && await stage() === 'set'; k += 1) await say('done', 1); };
    for (const which of ['a warm-up', 'a set', 'a set of two sides']) { // the first two of a day are a pair: how many more is asked about both, after the second
      await go(); await both(`${which}, getting in`);
      await run(14); await both(`${which}, counting`);
      await run(which === 'a set of two sides' ? 110 : 45); await both(`${which}, counted through and nobody says so`);
      await over(); await run(3); await both(`the rest after ${which}`);
      if (which === 'a warm-up') while (await p.evaluate(`/Warm-up/.test(document.querySelector('.st-next-set')?.textContent ?? '')`)) { await go(); await run(55); await over(); await run(3); }
    }
    await run(8); await both('how many more could you have done');
    await run(2); // a button that has just come up takes no press yet
    if (!(await tap('#ask-box button', 2))) throw new Error('nothing asks how many more after a pair');
    await look('how many did you get'); // "2+ short" wants the number
    for (let k = 0; k < 4 && await tap('#ask-box button', 2); k += 1);
    await say('make it a hundred', 3); await both('a big jump asked about'); await say('no', 3);
    await run(100); await both('the rest is over, waiting for ready');
    await run(300);
    for (let k = 0; k < 3 && await p.evaluate(`!document.getElementById('still').hidden`); k += 1) await say('carry on', 2); // nobody there for minutes: it paused, and that screen lies over the workout on purpose
    await both('minutes behind');
    if (seen.size) throw new Error(`${seen.size} piles in ${looked} looks: ${[...seen].map(([what, at]) => `${what} (${at.join(', ')})`).join('; ')}`);
    return { looked };
  },
};
