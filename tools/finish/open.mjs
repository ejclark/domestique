/** The made-up lifter's last workout, brought to its end on a real page: for the pictures (shoot.mjs) and the browser check (tools/e2e/lift-end.mjs). PRETEND. */
import { K } from '../../src/saved-keys.js';

export const SIZES = { laptop: [1440, 789, 1], mac: [1512, 860, 1], tv: [1920, 1080, 1], phone: [412, 785, 2, true], side: [785, 360, 2, true] };
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms));

/** Up to the summary on a real page. @param {object} p a page of its own (cdp.page) @param {string} base @param {ReturnType<typeof import('./seed.mjs').seedOf>} seed @param {{size?: string, theme?: string, open?: boolean, left?: boolean}} [o] open: only to the workout left open; left: with sets still to do @returns {Promise<object>} the page */
export async function finishOn(p, base, seed, { size = 'laptop', theme = 'night', open = false, left = false } = {}) {
  const [width, height, deviceScaleFactor, mobile = false] = SIZES[size];
  await p.send('Emulation.setDeviceMetricsOverride', { width, height, deviceScaleFactor, mobile, screenWidth: width, screenHeight: height });
  await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `(() => { const Real = Date, off = ${seed.now} - Real.now(); globalThis.Date = class extends Real { constructor(...a) { super(...(a.length ? a : [Real.now() + off])); } static now() { return Real.now() + off; } }; })();` });
  await p.go(`${base}strength.html`);
  await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
  await p.evaluate(`(async () => { const { records } = await import(new URL('src/saved.js', document.baseURI).href); const lifts = records('lift'), mine = new Set(${JSON.stringify(seed.rows.map((r) => r.id))}); for (const r of await lifts.all()) if (!mine.has(r.id)) await lifts.remove(r.id); // another made-up lifter's, from the round before
    localStorage.clear(); sessionStorage.clear(); for (const r of ${JSON.stringify(seed.rows)}) await lifts.put(r);
    localStorage.setItem(${JSON.stringify(K.strength)}, ${JSON.stringify(JSON.stringify(seed.value))}); localStorage.setItem(${JSON.stringify(K.liftBody)}, ${JSON.stringify(JSON.stringify(seed.body))}); localStorage.setItem(${JSON.stringify(K.liftOpen)}, ${JSON.stringify(JSON.stringify(seed.open))}); localStorage.setItem(${JSON.stringify(K.theme)}, ${JSON.stringify(theme)}); })()`);
  await p.go(`${base}strength.html?v=2`);
  await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page again');
  await p.evaluate(`document.documentElement.dataset.theme = ${JSON.stringify(theme)}`);
  if (left) { // the last two sets still to do
    await p.evaluate(`{ const k = ${JSON.stringify(K.liftOpen)}, o = JSON.parse(localStorage.getItem(k)); o.session.log.splice(-2); o.session.phase = 'set'; o.session.i -= 1; localStorage.setItem(k, JSON.stringify(o)); }`);
    await p.go(`${base}strength.html?v=3`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page once more');
  }
  if (open) return p;
  await p.evaluate(`document.getElementById('open-done').click()`);
  await p.waitFor(`!document.getElementById('summary').hidden && !document.getElementById('sum-climb').hidden`, 'the climb');
  await wait(4200);
  return p;
}

/** Where "Don't count this workout" stands. @returns {Promise<{good: boolean, over: string[]}>} good: in view, over no words and no figure, and far from Done */
export async function quietButton(p) {
  const seen = await p.evaluate(`(() => {
    const at = (e) => { const b = e.getBoundingClientRect(); return { x: b.left, y: b.top, r: b.right, b: b.bottom }; }, letters = (e) => { const b = at(e), air = e.textContent ? (b.b - b.y) * 0.18 : 0; return { ...b, y: b.y + air, b: b.b - air }; }, hit = (a, b) => a.x < b.r && b.x < a.r && a.y < b.b && b.y < a.b;
    const not = document.getElementById('sum-not'), me = at(not), done = at(document.getElementById('again')), words = document.createRange(); words.selectNodeContents(document.getElementById('sum-title'));
    const under = [['the name', at(words)], ['the microphone', at(document.getElementById('buddy-mic'))], ...[...document.querySelectorAll('#sum-climb svg :is(text, image)')].filter((t) => t.getClientRects().length).map((t) => [t.textContent || 'a figure', letters(t)])].filter(([, b]) => b.r > b.x && hit(me, b)).map(([t]) => t);
    return { shown: !not.hidden, inView: scrollY === 0 && me.y >= 0 && me.x >= 0 && me.b <= innerHeight && me.r <= innerWidth, doneInView: done.b <= innerHeight, fromDone: Math.round(Math.max(me.y - done.b, done.y - me.b)), over: under, box: me };
  })()`);
  return { ...seen, good: seen.shown && seen.inView && seen.doneInView && seen.fromDone > 60 && !seen.over.length };
}
