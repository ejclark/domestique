/**
 * The tips on a lift's how-to page (src/strength/tips.ts), in a real Chrome: they stay until they are moved, a finger's swipe over the clip moves them, a mouse's drag and the arrow
 * keys do, nothing on the page shifts when they change, and he stands a beat longer at the moment a tip is about. The rules are tested in test/acceptance/clip-teaches.test.ts.
 *   node tools/look/ask.mts run tools/e2e/lift-tips.mts --out "{out}" [--size phone,side,laptop,tv]     the same, with pictures
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';

const must = (ok, why) => { if (!ok) throw new Error(why); };
const wait = (ms) => new Promise((ok) => { setTimeout(ok, ms); });
const LOOK = `(() => { const box = (e) => { const b = e.getBoundingClientRect(); return [b.left, b.top, b.right, b.bottom].map(Math.round); }, big = document.querySelector('.st-show-big');
  return { said: big.querySelector('[data-side="here"]').textContent, dots: big.querySelectorAll('.st-tips-dots i').length, clip: box(big.querySelector('lift-loop')), row: box(big.querySelector('.st-tips')), dotsAt: box(big.querySelector('.st-tips-dots')),
    cut: [...big.querySelectorAll('.st-show-say > span')].filter((e) => e.scrollWidth > e.clientWidth + 1).length, high: document.documentElement.scrollHeight - innerHeight, state: big.querySelector('lift-loop').dataset.state }; })()`;

export const liftTipsScenario = {
  name: 'the tips on a how-to page: they stay, a swipe moves them, nothing shifts',
  async run(p, base, device, snap                       = async () => {}) {
    const look = () => p.evaluate(LOOK), finger = await p.evaluate(`matchMedia('(pointer: coarse)').matches`);
    await p.go(`${base}strength.html#how-ez-rdl`); await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
    await p.waitFor(`document.querySelector('#tech lift-loop')?.dataset.state === 'plays' && document.querySelector('#tech lift-loop').film?.currentTime > 0`, 'the clip');
    // right beside wrong is first and has no words: the lift itself, with its tips, is a tap away
    await p.tap('.st-show-small[data-kind="rep"]'); await p.waitFor(`document.querySelector('.st-show-big').dataset.kind === 'rep' && document.querySelector('.st-show-big lift-loop')?.film?.currentTime > 0`, 'the lift itself'); await p.letters();
    const swipe = async (by) => {
      const { clip: [l, t, r, b] } = await look(), y = (t + b) / 2, x = (l + r) / 2, at = (i) => ({ x: x + (by * i) / 6, y });
      for (let i = 0; i <= 6; i += 1) {
        if (finger) await p.send('Input.dispatchTouchEvent', { type: i ? 'touchMove' : 'touchStart', touchPoints: [{ ...at(i), id: 0 }] }); else await p.send('Input.dispatchMouseEvent', { type: i ? 'mouseMoved' : 'mousePressed', ...at(i), button: 'left', buttons: 1, clickCount: 1 });
      }
      if (finger) await p.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] }); else await p.send('Input.dispatchMouseEvent', { type: 'mouseReleased', ...at(6), button: 'left', clickCount: 1 });
      await wait(450);
    };
    const first = await look(); must(first.dots === 2 && first.said === 'Push your hips back', `it opens with ${JSON.stringify(first)}`); await snap('first');
    await wait(5500); must((await look()).said === first.said, 'the tip changed by itself');
    await swipe(-120); const second = await look(); must(second.said === 'Stop before your back rounds', `after a swipe it says "${second.said}"`);
    must(second.state === 'plays', 'the swipe stopped the clip as a tap does'); await snap('second');
    for (const k of ['clip', 'row', 'dotsAt']) must(first[k].join() === second[k].join(), `the ${k} went from ${first[k]} to ${second[k]}`);
    must(!first.cut && !second.cut, 'a tip is cut'); must(first.high <= 0, `the page scrolls by ${first.high}`);
    await p.waitFor(`(() => { const v = document.querySelector('#tech lift-loop').film; return v.paused && v.currentTime > 2 && v.currentTime < 2.5; })()`, 'him standing at the turn'); await snap('stands');
    await p.waitFor(`!document.querySelector('#tech lift-loop').film.paused`, 'him going on');
    must(await p.evaluate(`document.querySelector('#tech lift-loop').film.playbackRate`) === 1, 'he went on too fast');
    await swipe(120); must((await look()).said === first.said, 'a swipe back');
    for (const [key, want] of [['ArrowRight', second.said], ['ArrowLeft', first.said]]) { await p.evaluate(`document.body.dispatchEvent(new KeyboardEvent('keydown', { key: '${key}', bubbles: true }))`); must((await look()).said === want, key); }
    await p.tap('.st-tips-go[data-by="1"]'); must((await look()).said === second.said, 'the arrow');
    return { said: [first.said, second.said] };
  },
};

/** By itself, with pictures. Not awaited at the top: run.mts reads this file too. */
async function pictures() {
  const { Cdp, findChrome, launch, serve } = await import('./run.mjs');
  const { deviceOf } = await import('../look/shots.mjs');
  const opt = (f, d) => (process.argv.includes(f) ? process.argv[process.argv.indexOf(f) + 1] : d);
  const out = resolve(opt('--out', 'out')); mkdirSync(out, { recursive: true });
  const site = await serve(), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
  for (const size of opt('--size', 'phone,side,laptop,tv').split(',')) {
    const p = await cdp.page(deviceOf(size)), snap = async (name) => writeFileSync(join(out, `${size}-${name}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
    try { console.log(size, JSON.stringify(await liftTipsScenario.run(p, site.url, null, snap)), p.errors.join(' ')); } catch (e) { process.exitCode = 1; console.error(size, e.message, p.errors.join(' ')); await snap('stopped-here'); }
    await p.close();
  }
  await browser.stop(); site.close();
}
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) pictures();
