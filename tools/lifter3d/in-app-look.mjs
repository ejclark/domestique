#!/usr/bin/env node
/**
 * Does the running workout show the very lift that was looked at on the TV? For each moment: a picture of the app as it runs, the scene
 * (swing.html) at the same second of the rep, the same size and weight, and how far apart the two are, dot by dot, where nothing of the app
 * lies over him. Writes <out>/<lift>-<moment>-app.png, -scene.png and -both.png (side by side, for a judge) and prints one line each.
 *   node tools/lifter3d/in-app-look.mjs <out dir> bodyweight-squat[,curl,..] [1512x860] [--json]
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';
import { worldSource } from '../rehearse/world.js';

/** While the workout is run through, the card draws nothing: only a moment that is looked at is drawn, so a whole workout takes a minute or two. */
/* not a short name: the page's own buttons are on window by their ids */
const SKIP = `for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.noDrawing) real.apply(this, a); }; }`;
/** On average no more than this many steps of 255 a dot, and no more than this share of dots clearly different (over 24 steps), %. */
export const SAME = { mean: 1.5, off: 1 };
const [out, list, size = '1512x860'] = process.argv.slice(2).filter((a) => !a.startsWith('--')), [W, H] = size.split('x').map(Number), ids = list.split(',');
mkdirSync(out, { recursive: true });
const site = await serve();
/** A workout of only these lifts comes from the day's own; the walk goes on until each has been seen in a set and in a rest. */
const p = await open(`${site.url}strength.html?day=easy&lifter=3d-any`, W, H, { before: `${worldSource({})};${SKIP}`, ready: `document.documentElement?.dataset.ready === 'strength' && window.rehearsal` });
const state = async () => JSON.parse(await p.run(`import('/src/strength/in3d.js').then((m) => JSON.stringify(m.state()))`));
const png = async (tab, clip) => Buffer.from((await tab.send('Page.captureScreenshot', { format: 'png', ...(clip && { clip: { ...clip, scale: 1 } }) })).result.data, 'base64');
for (let i = 0; i < 480; i++) { const s = await state(); if (s.ready) break; if (s.why) throw new Error(s.why); await new Promise((ok) => setTimeout(ok, 250)); }
await p.run(`window.noDrawing = true; document.getElementById('start').click()`);
const at = async () => JSON.parse(await p.run(`(() => { const l = document.getElementById('live'), c = document.querySelector('#demo-fig canvas'), b = c?.getBoundingClientRect(); return JSON.stringify({ screen: l.dataset.screen, count: l.dataset.count, side: l.dataset.side, dim: c ? +getComputedStyle(c.parentNode).opacity * +(c.style.opacity || 1) : 0, box: b && [b.x, b.y, b.width, b.height] }); })()`));
/** The screens speed through without a picture being drawn: only the moments looked at are. */
const step = (ms) => p.run(`rehearsal.run(${ms})`);
const want = ids.flatMap((ex) => ['down', 'far', 'back', 'rest', ...(ex === 'row' ? ['other-side'] : [])].map((m) => `${ex} ${m}`)), got = new Map();
let since = 0; // steps this rest has gone on: before a lift with gear to set up it waits for "ready"
for (let i = 0; i < 4000 && got.size < want.length; i++) {
  const v = await at(); if (!v.screen) break;
  const s = await state(), now = s.now;
  if (v.box && now && v.dim > 0.99 && ids.includes(now.ex)) {
    const { k, back } = JSON.parse(await p.run(`import('/src/strength/in3d.js').then((m) => JSON.stringify(m.where()))`));
    const m = v.screen === 'rest' ? (k > 0.3 && k < 0.9 ? 'rest' : null) : v.screen === 'set' && v.count === 'follow' ? (v.side === '2' ? (k > 0.985 ? 'other-side' : null) : k > 0.985 ? 'far' : k > 0.3 && k < 0.7 ? (back ? 'back' : 'down') : null) : null, key = `${now.ex} ${m}`;
    if (m && want.includes(key) && !got.has(key)) {
      await p.run('rehearsal.held = true; window.noDrawing = false'); await new Promise((ok) => setTimeout(ok, 300)); await p.run(`import('/src/strength/in3d.js').then((m) => m.again())`);
      const s2 = await state(), v2 = await at();
      got.set(key, { ...s2.now, ...s2.shot, box: v2.box, side: v2.side, app: await png(p) }); await p.run('rehearsal.held = false; window.noDrawing = true');
      console.error('seen', key);
    }
  }
  since = v.screen === 'rest' ? since + 1 : 0;
  if (v.screen === 'ready') { await p.run(`rehearsal.ear.say('ready')`); await step(2500); }
  else if (v.screen === 'set' && ['finished', 'own'].includes(v.count)) { await p.run(`rehearsal.ear.say('done')`); await step(2500); }
  else if (v.screen === 'rest' && ids.includes(now?.ex) && got.has(`${now.ex} rest`)) { await p.run(`rehearsal.ear.say('ready')`); await step(4000); }
  else if (since > 60 && !ids.includes(now?.ex)) { since = 0; await p.run(`rehearsal.ear.say('ready')`); await step(2500); }
  else await step(ids.includes(now?.ex) && v.box ? 250 : 2000);
}
const errors = await p.run('JSON.stringify(rehearsal.errors)'); await p.close(); if (errors !== '[]') console.log('errors in the page:', errors);
let bad = 0; const lines = [];
for (const [key, g] of got) {
  const [ex, m] = key.split(' '), name = join(out, `${ex}-${m}`), q = await open(`${site.url}tools/lifter3d/swing.html?lift=${ex}&words=0&quality=laptop${g.lb ? `&lb=${g.lb}` : ''}${g.fixed ? '&bells=fixed' : ''}`, g.width, g.height);
  await q.run(`plain(${g.sec}, ${JSON.stringify(g.room)})`); writeFileSync(`${name}-scene.png`, await png(q)); await q.close(); writeFileSync(`${name}-app.png`, g.app);
  const r = JSON.parse(execFileSync('python3', ['-c', `
import sys, json
from PIL import Image, ImageOps, ImageChops, ImageStat
n, x, y, w, h, side = sys.argv[1], *[round(float(v)) for v in sys.argv[2:6]], sys.argv[6]
a, s = Image.open(n + '-app.png').convert('RGB'), Image.open(n + '-scene.png').convert('RGB')
if side == '2': s = ImageOps.mirror(s)
W, H = a.size; place = Image.new('RGB', a.size); place.paste(s, (x, y))
# where nothing lies over him and the room has not begun to fade: the middle half, less a tenth at the top and foot
box = (max(0, int(W * 0.27)), y + int(h * 0.1), int(W * 0.78), y + int(h * 0.9))
d = ImageChops.difference(a.crop(box), place.crop(box)); g = d.convert('L'); hist = g.histogram(); n_ = sum(hist)
both = Image.new('RGB', (W * 2 + 20, H), 'white'); both.paste(a, (0, 0)); both.paste(place, (W + 20, 0)); both.save(n + '-both.png')
print(json.dumps({'mean': round(sum(ImageStat.Stat(d).mean) / 3, 2), 'off': round(100 * sum(hist[25:]) / n_, 2)}))`, name, ...g.box.map(String), String(g.side)], { encoding: 'utf8' }));
  const ok = r.mean <= SAME.mean && r.off <= SAME.off; bad += !ok; lines.push({ lift: ex, moment: m, second: +g.sec.toFixed(2), lb: g.lb, ...r, ok });
  if (!process.argv.includes('--json')) console.log(`${ok ? 'same ' : 'OTHER'} ${key}, second ${g.sec.toFixed(2)}: ${r.mean} of 255 apart on average, ${r.off}% of dots clearly different`);
}
if (process.argv.includes('--json')) console.log(JSON.stringify(lines));
for (const k of want) if (!got.has(k)) { bad++; console.log(`never seen: ${k}`); }
process.exit(bad ? 1 : 0);
