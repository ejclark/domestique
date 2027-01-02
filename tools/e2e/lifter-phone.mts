/**
 * The 3D lifter on a phone: he stands soon on a slow one, however the day is picked (his first evening on a phone, Dec 26: forty seconds and
 * more, and the flat figure swapped for him while it was being read), and what a screen began with it keeps.
 */
import { existsSync } from 'node:fs';
import { join } from 'node:path';
import { visit, SOON } from '../lifter3d/phone.mts';
import { open } from '../lifter3d/film.mts';
import { serve } from './run.mts';

export const lifterPhoneScenario = {
  name: 'the 3D lifter stands soon on a slow phone, whatever day is picked',
  alone: true, // it is timed: beside five other pages it read 21 s on GitHub, alone 15
  async run() {
    const at = process.argv.indexOf('--root'), root = at > 0 ? process.argv[at + 1] : undefined, soon = SOON.stands + (root && existsSync(join(root, 'b')) ? 0 : SOON.source); // the app as released, where that is what is walked (as-released.mts)
    const r = await visit({ net: 'slow', day: '', change: true, root }), sec = (ms) => `${(ms / 1000).toFixed(1)} s`;
    if (!r.there) throw new Error(`he never stood: ${r.why || 'two minutes gone'}`);
    const over = [r.there > soon && `he stands after ${sec(r.there)}, the limit is ${sec(soon)}`, r.longest > SOON.still && `the page stands still for ${sec(r.longest)}, the limit is ${sec(SOON.still)}`, r.loads > 1 && `he was loaded ${r.loads} times`, r.kb.solid > SOON.kb && `he is ${r.kb.solid} KB, the limit is ${SOON.kb}`, r.kb.pics > SOON.pics && `his pictures on the page are ${r.kb.pics} KB, the limit is ${SOON.pics}`].filter(Boolean);
    if (over.length) throw new Error(over.join('; '));
    return { stands: sec(r.there), afterStart: sec(r.afterTap), still: sec(r.longest), kb: r.kb.solid, pics: r.kb.pics, ...(r.froze && { again: 'the first Chrome\'s network hung' }) };
  },
};

/** His file comes only when it is let through; the screen counts a second as ten, so nobody waits out the wait. A slow machine may
 *  ask for the file only after it was let through: then it isn't held at all (held for good on GitHub, Dec 27). */
const LATE = `{ const f = fetch; let open; const gate = new Promise((ok) => { open = ok; }); window.fetch = (u, ...a) => (String(u).includes('body.bin') ? gate.then(() => f(u, ...a)) : f(u, ...a)); window.let = open;
  const raf = requestAnimationFrame.bind(window); window.quick = 1; let real = 0, shown = 0; window.requestAnimationFrame = (g) => raf((t) => { if (t !== real) { shown += (t - real) * window.quick; real = t; } g(shown); }); }`;
const CARD = `{ const p = WebGL2RenderingContext.prototype, was = p.getParameter; p.getParameter = function (x) { return x === 37446 ? 'A Fast Card' : was.call(this, x); }; for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced', 'readPixels']) p[f] = () => {};
  const g = HTMLCanvasElement.prototype.getContext; HTMLCanvasElement.prototype.getContext = function (k, o) { return g.call(this, k, o && { ...o, failIfMajorPerformanceCaveat: false }); }; }`;
/** In a Chrome of its own: the one the gate's pages share has no 3D at all on GitHub's machines. */
export const lifterSwapScenario = {
  name: 'the flat figure is never swapped for the 3D one while it is being read',
  async run() {
    const site = await serve(), p = await open(`${site.url}strength.html?look=easy&lifter=3d-any`, 412, 915, { before: LATE + CARD, ready: `document.documentElement?.dataset.ready === 'strength'` });
    const rest = (ms) => new Promise((ok) => setTimeout(ok, ms)), shot = (id) => p.run(`show('${id}')`);
    const until = async (what, why, ms = 30000) => { for (const t = Date.now(); !(await p.run(what)); await rest(100)) if (Date.now() - t > ms) throw new Error(`timed out waiting for ${why}`); };
    const shows = () => p.run(`(() => { const f = document.getElementById('demo-fig'); return f.hidden ? 'nothing' : f.querySelector('.st-3d') ? '3D' : f.querySelector('.st-coming') ? 'the sign' : f.querySelector('svg') ? 'flat' : 'nothing'; })()`);
    const see = async (what, why) => { for (const t = Date.now(); (await shows()) !== what; await rest(100)) if (Date.now() - t > 30000) throw new Error(`timed out waiting for ${why}; there is: ${await shows()}`); };
    try {
      await p.run(`Promise.all(['technique-ui', 'in3d'].map((f) => import('/src/strength/' + f + '.js'))).then(([m, d]) => { window.him = d; for (const [id, off] of [['pick', true], ['live', false], ['stage', false]]) document.getElementById(id).hidden = off; window.show = (id) => { m.showDemo(id); }; show('bodyweight-squat'); })`);
      await see('the sign', 'the sign that he is on his way');
      await p.run('void (window.quick = 20)'); await see('flat', 'the flat figure, once he takes too long'); await p.run('void (window.quick = 1)');
      await shot('bodyweight-squat|again'); await rest(400);
      const again = await shows(); if (again !== 'flat') throw new Error(`he was waited for once already, and the next screen shows ${again}`);
      await p.run('void window.let()'); await until(`him.has('bodyweight-squat') || Boolean(him.state().why)`, 'him to be ready', 60000);
      const why = await p.run('him.state().why'); if (why) throw new Error(`he can't be drawn here: ${why}`);
      await rest(700);
      const kept = await shows(); if (kept !== 'flat') throw new Error(`the flat figure was being read, and ${kept} took its place`);
      await shot('bodyweight-squat|next'); await see('3D', 'him, on the next screen');
      return { kept, next: await shows() };
    } finally { await p.close(); site.close?.(); }
  },
};
