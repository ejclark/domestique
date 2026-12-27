/**
 * The 3D lifter on a phone: he stands soon on a slow one, however the day is picked (his first evening on a phone, Dec 26: forty seconds and
 * more, and the flat figure swapped for him while it was being read), and what a screen began with it keeps.
 */
import { visit, SOON } from '../lifter3d/phone.mjs';

export const lifterPhoneScenario = {
  name: 'the 3D lifter stands soon on a slow phone, whatever day is picked',
  async run() {
    const r = await visit({ net: 'slow', day: '', change: true }), sec = (ms) => `${(ms / 1000).toFixed(1)} s`;
    if (!r.there) throw new Error(`he never stood: ${r.why || 'two minutes gone'}`);
    const over = [r.there > SOON.stands && `he stands after ${sec(r.there)}, the limit is ${sec(SOON.stands)}`, r.longest > SOON.still && `the page stands still for ${sec(r.longest)}, the limit is ${sec(SOON.still)}`, r.loads > 1 && `he was loaded ${r.loads} times`, r.kb.solid > SOON.kb && `he is ${r.kb.solid} KB, the limit is ${SOON.kb}`].filter(Boolean);
    if (over.length) throw new Error(over.join('; '));
    return { stands: sec(r.there), afterStart: sec(r.afterTap), still: sec(r.longest), kb: r.kb.solid };
  },
};

/** His file comes only when it is let through; the screen counts a second as ten, so nobody waits out the wait. A slow machine may
 *  ask for the file only after it was let through: then it isn't held at all (held for good on GitHub, Dec 27). */
const LATE = `{ const f = fetch; let open; const gate = new Promise((ok) => { open = ok; }); window.fetch = (u, ...a) => (String(u).includes('body.bin') ? gate.then(() => f(u, ...a)) : f(u, ...a)); window.let = open;
  const raf = requestAnimationFrame.bind(window); window.quick = 1; let real = 0, shown = 0; window.requestAnimationFrame = (g) => raf((t) => { if (t !== real) { shown += (t - real) * window.quick; real = t; } g(shown); }); }`;
const CARD = `{ const p = WebGL2RenderingContext.prototype, was = p.getParameter; p.getParameter = function (x) { return x === 37446 ? 'A Fast Card' : was.call(this, x); }; for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'readPixels']) p[f] = () => {};
  const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return g.call(this, k, o && { ...o, failIfMajorPerformanceCaveat: false }); }; }`;
export const lifterSwapScenario = {
  name: 'the flat figure is never swapped for the 3D one while it is being read',
  here: true,
  async run(p, base) {
    await p.send('Page.addScriptToEvaluateOnNewDocument', { source: LATE + CARD });
    await p.go(`${base}strength.html?day=easy&lifter=3d-any`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
    const shows = () => p.evaluate(`(() => { const f = document.getElementById('demo-fig'); return f.hidden ? 'nothing' : f.querySelector('.st-3d') ? '3D' : f.querySelector('.st-coming') ? 'the sign' : f.querySelector('svg') ? 'flat' : 'nothing'; })()`);
    const until = (what, why) => p.waitFor(`(() => { const f = document.getElementById('demo-fig'); return !f.hidden && Boolean(f.querySelector('${what}')); })()`, why);
    await p.evaluate(`import('/src/strength/technique-ui.js').then((m) => { document.getElementById('pick').hidden = true; document.getElementById('live').hidden = false; document.getElementById('stage').hidden = false; window.show = (id) => m.showDemo(id); show('bodyweight-squat'); })`);
    await until('.st-coming', 'the sign that he is on his way');
    await p.evaluate('window.quick = 20'); await until('svg', 'the flat figure, once he takes too long'); await p.evaluate('window.quick = 1');
    await p.evaluate(`show('bodyweight-squat|again')`); await p.evaluate('new Promise((ok) => setTimeout(ok, 400))');
    const again = await shows(); if (again !== 'flat') throw new Error(`he was waited for once already, and the next screen shows ${again}`);
    await p.evaluate('window.let()');
    await p.waitFor(`import('/src/strength/in3d.js').then((m) => m.has('bodyweight-squat') || Boolean(m.state().why))`, 'him to be ready', 60000); // the gate runs several pages at once on a machine with no graphics card
    const at = await p.evaluate(`import('/src/strength/in3d.js').then((m) => JSON.stringify(m.state()))`), why = JSON.parse(at).why; if (why) throw new Error(`he can't be drawn here: ${why}`);
    await p.evaluate('new Promise((ok) => setTimeout(ok, 700))');
    const kept = await shows(); if (kept !== 'flat') throw new Error(`the flat figure was being read, and ${kept} took its place`);
    await p.evaluate(`show('bodyweight-squat|next')`); await until('.st-3d', 'him, on the next screen');
    return { kept, next: await shows() };
  },
};
