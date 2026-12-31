/**
 * Google slow, on a laptop and a TV (ADR 0133; Eric, Dec 31: "Yes, show it"): the page says beside the microphone that it is catching up, in every screen he talks in, whole and
 * with nothing under it, nothing else moves for it, and it goes away by itself. With SHOTS, a picture of each.
 */
import { writeFileSync } from 'node:fs';
import { worldSource } from '../rehearse/world.js';
import { MAC_LAPTOP } from './devices.mjs';
import { PLACES, fresh, moved } from './lift-mic.mjs';

const SIZES = [['laptop', 1512, 860], ['small laptop', 1280, 640], ['TV', 1920, 1080]];
/** Page code: what it says, whether all of it is in its own room and in the window, and whether anything lies over it. */
const SAYS = `(() => { const e = document.getElementById('buddy-state'), m = document.getElementById('buddy-mic'), r = e.getBoundingClientRect(), on = getComputedStyle(e).visibility !== 'hidden', q = document.createRange(); q.selectNodeContents(e); const w = q.getBoundingClientRect();
  const top = document.elementFromPoint(w.x + w.width / 2, w.y + w.height / 2);
  return { sign: m.dataset.sign, text: on ? e.textContent : '', whole: w.x >= 0 && w.right <= innerWidth && w.bottom <= innerHeight && e.scrollWidth <= e.clientWidth + 1, over: top && !e.closest('.st-buddy').contains(top) ? top.id || top.className : '' }; })()`;

export const liftBehindScenario = {
  name: 'the connection is slow: the lifting page says it is catching up, and nothing moves for it',
  async run(p, base) {
    const bad = [], looks = [['', ''], ['words', "document.getElementById('buddy-mic').style.outline = '0'"], ['sign', "document.getElementById('buddy-mic').style.outline = ''; document.getElementById('buddy-state').style.opacity = '0'"], ['moment', "document.getElementById('buddy-state').style.opacity = ''; document.getElementById('buddy-state').textContent = 'Catching up. One moment.'"], ['buttons', "document.getElementById('buddy-state').textContent = 'Catching up. Buttons work.'"]];
    let seen = 0;
    const run = (ms) => p.evaluate(`rehearsal.run(${ms})`), say = (t) => p.evaluate(`rehearsal.ear.say(${JSON.stringify(t)})`), on = () => p.evaluate(`({ screen: document.getElementById('live').dataset.screen, ask: !document.getElementById('ask-box').hidden })`);
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: worldSource({}) });
    await p.send('Emulation.setUserAgentOverride', { userAgent: MAC_LAPTOP.userAgent, platform: MAC_LAPTOP.platform }); // a phone tends its own sessions (talk-listen.js), so there nobody can know it
    await p.send('Emulation.setTouchEmulationEnabled', { enabled: false });
    for (const [size, width, height] of SIZES) {
      await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor: 1, mobile: false });
      await fresh(p, base);
      await p.evaluate(`document.getElementById('start').click()`); await run(12000);
      const look = async (what) => {
        const before = await p.evaluate(PLACES);
        await p.evaluate('void (rehearsal.ear.slow = 9000)');
        await say('the door is blue');
        let v = null;
        for (let i = 0; i < 48 && v?.sign !== 'behind'; i += 1) { await run(250); v = await p.evaluate(SAYS); }
        if (v.sign !== 'behind') console.error(`${size}, ${what}: ${JSON.stringify(v)}`), bad.push(`${size}, ${what}: words are on their way and it says ${JSON.stringify(v)}`);
        else {
          seen += 1;
          if (v.text !== 'Catching up. Wait or tap.' || !v.whole || v.over) bad.push(`${size}, ${what}: ${JSON.stringify(v)}`);
          const now = await p.evaluate(PLACES), m = now.screen === before.screen && now.held === before.held && now.gate === before.gate ? moved(before, now) : [];
          if (m.length) bad.push(`${size}, ${what}: moved for it: ${m.slice(0, 6).join(', ')}`);
          if (process.env.SHOTS) for (const [name, js] of looks) {
            await p.evaluate(`void (() => { ${js} })()`);
            writeFileSync(`${process.env.SHOTS}/${[size, what, name].filter(Boolean).join('-').replace(/[^a-z0-9]+/gi, '-')}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
          }
        }
        await p.evaluate('void (rehearsal.ear.slow = 0)'); await run(14000);
        v = await p.evaluate(SAYS);
        if (v.sign === 'behind') bad.push(`${size}, ${what}: 14 s later it still says so`);
      };
      for (let i = 0; i < 8 && (await on()).ask; i += 1) { await say('no'); await run(2500); }
      if ((await on()).screen === 'ready') await look('before the first set');
      for (let i = 0; i < 14 && (await on()).screen !== 'set'; i += 1) { await say((await on()).ask ? 'no' : 'ready'); await run(3000); }
      await run(9000); await look('a set');
      for (let i = 0; i < 14 && (await on()).screen !== 'rest'; i += 1) { await say('done'); await run(3000); }
      await run(4000); await look('a rest');
    }
    if (bad.length) throw new Error(bad.join(' | '));
    if (seen < SIZES.length * 3) throw new Error(`met ${seen} of ${SIZES.length * 3} screens`);
    return { screens: seen };
  },
};
