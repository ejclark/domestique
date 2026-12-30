/**
 * Right beside wrong on a lift's how-to page (src/lift-pair.js), in a real Chrome: two frames as big as each other fill the page, both are drawn from the first moment, they go round in step, the lines come, no
 * words under them, nothing scrolls. What it shows is tested in test/strength/lift-pair.test.js and test/acceptance/clip-teaches.test.js.
 *   node tools/look/ask.mjs run tools/e2e/lift-pair.mjs --out "{out}" [--size phone,360x640,side,laptop,tv] [--clip rdl]     the same, with pictures; --clip: a whole round of that lift, 15 a second
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const must = (ok, why) => { if (!ok) throw new Error(why); };
const LOOK = `(() => { const box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }, big = document.querySelector('.st-show-big'), halves = [...big.querySelectorAll('.lift-half')];
  return { halves: halves.map(box), kinds: halves.map((h) => h.dataset.kind), inked: halves.map((h) => { const c = h.querySelector('canvas'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 0; i < d.length; i += 40) n += d[i] + d[i + 1] + d[i + 2] > 120; return n / (d.length / 40); }),
    lines: Boolean(big.querySelector('lift-loop').pair.lines), words: big.querySelectorAll('.st-show-say').length, heard: big.getAttribute('aria-label'), high: document.documentElement.scrollHeight - innerHeight, wide: document.documentElement.scrollWidth - innerWidth, state: big.querySelector('lift-loop').dataset.state, page: [innerWidth, innerHeight] }; })()`;
const LIFTS = ['rdl', 'db-bench', 'leg-extension'];

async function open(p, base, lift) {
  await p.go(`${base}strength.html#how-${lift}`); await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
  await p.waitFor(`document.querySelector('#tech lift-loop')?.dataset.state === 'plays' && document.querySelector('#tech lift-loop').film?.currentTime > 0 && document.querySelector('#tech lift-loop').pair?.lines`, `${lift}: the clip and its lines`);
}
const stand = (p, t) => p.evaluate(`new Promise((ok) => { const l = document.querySelector('#tech lift-loop'), v = l.film; l.waitAt = null; v.pause(); const done = () => { l.say(v.currentTime); requestAnimationFrame(() => ok(v.currentTime)); }; if (Math.abs(v.currentTime - ${t}) < 0.01) done(); else { v.addEventListener('seeked', done, { once: true }); v.currentTime = ${t}; } })`);

export const liftPairScenario = {
  name: 'a how-to page shows right beside wrong, in step',
  async run(p, base, device, snap = async () => {}) {
    const told = {};
    for (const lift of LIFTS) {
      await open(p, base, lift); const at = await p.evaluate(LOOK), [a, b] = at.halves, size = ([l, t, r, u]) => [r - l, u - t];
      must(at.kinds.join() === 'right,wrong', at.kinds.join()); must(Math.abs(size(a)[0] - size(b)[0]) <= 1 && a[1] === b[1] && a[3] === b[3] && b[0] >= a[2], `${lift}: ${a} beside ${b}`);
      must(size(a)[1] > at.page[1] * 0.45, `${lift}: ${size(a)[1]} of ${at.page[1]} high`); must(at.high <= 0 && at.wide <= 0, `${lift}: the page scrolls by ${at.high}, ${at.wide}`);
      must(at.inked.every((v) => v > 0.05), `${lift}: drawn ${at.inked}`); must(!at.words && /Right and wrong together/.test(at.heard), `${lift}: ${at.words} words, heard "${at.heard}"`);
      for (const t of [0, 0.75, 2]) { await stand(p, t); await snap(`${lift}-${t}`); } told[lift] = size(a);
    }
    return told;
  },
};

/** By itself, with pictures. Not awaited at the top: run.mjs reads this file too. */
async function pictures() {
  const { Cdp, findChrome, launch, serve } = await import('./run.mjs');
  const { deviceOf } = await import('../look/shots.mjs');
  const opt = (f, d) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : d);
  const out = resolve(opt('--out', 'out')), clip = opt('--clip', null); mkdirSync(out, { recursive: true });
  const site = await serve(), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
  for (const size of opt('--size', clip ? 'phone' : 'phone,360x640,side,laptop,tv').split(',')) {
    const p = await cdp.page(deviceOf(size)), snap = async (name) => writeFileSync(join(out, `${size}-${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    try {
      if (clip) { await open(p, site.url, clip); for (let i = 0; i < 60; i += 1) { await stand(p, i / 15); await snap(`${clip}-${String(i).padStart(3, '0')}`); } } else console.log(size, JSON.stringify(await liftPairScenario.run(p, site.url, null, snap)), p.errors.join(' '));
    } catch (e) { process.exitCode = 1; console.error(size, e.message, p.errors.join(' ')); await snap('stopped-here'); }
    await p.close();
  }
  await browser.stop(); site.close();
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) pictures();
