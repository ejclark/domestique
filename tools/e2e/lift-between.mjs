/**
 * What a tired lifter does in a workout, on the real page, by voice and by tap: the screens no other walk stood on. Every word whole and alone, every button whole, and "back" from how a lift
 * is done keeps the set he did. A scripted workout found all of it on the live page on Dec 30: the words to say over the weight, a title cut off, three ways out over a line of words.
 *   node tools/look/ask.mjs run tools/e2e/run.mjs --only "a tired lifter" --shots "{out}"
 */
import { writeFileSync } from 'node:fs';
import { worldSource } from '../rehearse/world.js';
import { seedOf } from '../finish/seed.mjs';
import { finishOn } from '../finish/open.mjs';
import { CUT } from './words.mjs';
import { LOOK } from './lift-wide.mjs';

const SIZES = [['laptop', 1512, 860, false], ['phone', 412, 785, true]];
/** Page code: a button whose words don't fit in it. The last set's line is one too, but drawn as words. */
const BUTTONS = `(() => { const bad = [], vis = (e) => e.checkVisibility({ visibilityProperty: true, opacityProperty: true });
  for (const b of document.querySelectorAll('main button:not(#set-was)')) { if (!vis(b) || !b.innerText.trim()) continue; const box = b.getBoundingClientRect(), r = document.createRange(); r.selectNodeContents(b);
    for (const q of r.getClientRects()) { const air = q.height / 6; if (q.width > 1 && (q.top + air < box.top - 1 || q.bottom - air > box.bottom + 1 || q.left < box.left - 1 || q.right > box.right + 1)) { bad.push('"' + b.innerText.trim().replace(/\\s+/g, ' ') + '" does not fit on its button'); break; } } }
  return bad; })()`;

/** Page code: are the ways to get time back on the screen? */
const OFFER = `Boolean(document.querySelector('.st-offer')?.checkVisibility())`;

/** Page code: are the steps of the lift on the screen? On a phone what the coach just said has their place for a few seconds. */
const HOW = `[...document.querySelectorAll('#steps li')].some((e) => e.checkVisibility({ visibilityProperty: true }))`;

export const liftBetweenScenario = {
  name: 'a tired lifter: every screen between two sets whole, and "back" keeps the set',
  long: true,
  async run(p, base) {
    const bad = []; let looked = 0;
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
    for (const [size, width, height, mobile] of SIZES) {
      const run = (sec) => p.evaluate(`rehearsal.run(${sec * 1000})`), stage = () => p.evaluate(`(() => { const l = document.getElementById('live'); return l.hidden ? 'none' : l.dataset.held === 'true' ? 'held' : l.dataset.screen; })()`);
      const lost = () => p.evaluate('rehearsal.ear.lost.length');
      const say = async (t, sec = 3) => { for (let k = 0; k < 4; k += 1) { const was = await lost(); await p.evaluate(`rehearsal.ear.say(${JSON.stringify(t)})`); await run(t.split(' ').length * 0.33 + 0.5 + sec); if (await lost() === was) return; } }; // a word may fall between two sessions of the made-up microphone: said again
      const tap = async (q, sec = 1) => { const there = await p.evaluate(`(() => { const e = document.querySelector(${JSON.stringify(q)}); if (!e?.checkVisibility({ visibilityProperty: true })) return false; e.click(); return true; })()`); if (!there) bad.push(`${size}: ${q} isn't there to press`); await run(sec); };
      const until = async (what, max = 160) => { for (let s = 0; s < max; s += 1) { if (what.includes(await stage())) return; await run(1); } throw new Error(`${size}: never ${what.join(' or ')}, but ${await stage()}`); };
      const sets = () => p.evaluate(`document.querySelectorAll('#track [data-at="done"]').length`);
      const look = async (what) => {
        looked += 1; p.doing = `${size}: ${what}`;
        const v = await p.evaluate(LOOK), all = [...await p.evaluate(CUT('main')), ...v.bad, ...await p.evaluate(BUTTONS)];
        if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/${`${size} ${what}`.replace(/[^a-z0-9]+/gi, '-')}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
        for (const b of new Set(all)) if (!/by buddy-words$/.test(b)) bad.push(`${size}, ${what}: ${b}`); // the strip beside the microphone shows how a long line begins, on purpose
      };
      await finishOn(p, base, seedOf({ days: 24 }), { size: mobile ? 'phone' : 'mac', open: true });
      await p.evaluate(`localStorage.removeItem('domestique:strength:open')`);
      await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile });
      await p.send('Emulation.setTouchEmulationEnabled', { enabled: mobile });
      await p.go(`${base}apps.html`); await p.go(`${base}strength.html`);
      await p.waitFor(`document.documentElement.dataset.ready === 'strength' && window.rehearsal`, 'the lifting page');
      if (await p.evaluate(`/off/i.test(document.getElementById('buddy-title')?.textContent ?? '')`)) await p.evaluate(`document.getElementById('buddy-row').click()`);
      await tap('#start', 6); await say('no', 6);
      await look('before the first set');
      const go = async () => { for (let k = 0; k < 5 && await stage() !== 'set'; k += 1) { await say('ready'); for (let s = 0; s < 12 && await stage() !== 'set'; s += 1) await run(1); } }; // "ready" may also come too soon
      const over = async (sec = 3) => { for (let k = 0; k < 5 && await stage() === 'set'; k += 1) await say('done', 3); await run(sec); };
      const lift = async () => { await until(['held', 'set']); await go(); await run(50); await over(); };
      await go(); await run(52);
      await p.evaluate(`document.dispatchEvent(new Event('pointerdown', { bubbles: true }))`); await run(1);
      await look('through and not said'); await over(5);
      await say('go back to fifteen', 4); await look('a weight said, and the long answer');
      await until(['held']); for (let k = 0; k < 60 && !await p.evaluate(OFFER); k += 1) await run(10); // the bench is taken, or the phone rings
      await look('minutes behind');
      if (!await p.evaluate(OFFER)) bad.push(`${size}: never told it is behind`);
      await say('keep going', 4);
      for (let k = 0; k < 3; k += 1) await lift();
      await until(['set']); await run(3); await say('make it twenty', 3); await say('make it forty', 2); await look('a weight asked about in the count');
      await run(75); await look('and still there when the reps are done'); await say('no', 3); await over(); await say('no thanks', 3); await lift(); // the two sets more it offers once a weight is settled
      const had = await sets();
      await p.evaluate(`document.dispatchEvent(new Event('pointerdown', { bubbles: true }))`); await run(1);
      if (!mobile) { await tap('#options'); await look('the options, with a question up'); await tap('#options'); }
      await say('two and one', 2);
      await say('how do I do this', 2); for (let k = 0; k < 15 && !await p.evaluate(HOW); k += 1) await run(1); await look('how it is done'); if (!await p.evaluate(HOW)) bad.push(`${size}: asked how it is done, and nothing shows it`);
      await say('back', 3);
      if (await stage() === 'set' || await sets() !== had) bad.push(`${size}: "back" from how it is done took the last set away`);
      await p.evaluate(`history.back()`); await p.waitFor(`document.getElementById('pick').dataset.going === 'true'`, 'the first screen with the workout on it'); await run(1);
      await look('the workout still on'); await tap('#open-go', 1);
    }
    if (bad.length) throw new Error(`${bad.length} in ${looked} looks: ${[...new Set(bad)].join('; ')}`);
    return { looked };
  },
};
