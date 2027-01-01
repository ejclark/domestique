#!/usr/bin/env node
/**
 * From which side does the working muscle show? The rep's hard part is drawn from every 30 degrees round him, with the muscle's light and without;
 * the share of the picture that changes is how much of the muscle a viewer sees. The main views in spots.ts are chosen with it: the best side that
 * still shows how the lift goes, never the number alone. About 10 seconds a lift with no graphics card.
 *   node tools/lifter3d/worked.mts rdl,cs-row [up] [--json]     up: how far above level the camera stands, degrees (12)
 * One line a lift: its main view now, and the five best sides, as round:thousandths of the picture (head under hips marked "head down").
 */
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';

const [list, up = '12'] = process.argv.slice(2).filter((a) => !a.startsWith('--')), json = process.argv.includes('--json'), site = await serve(), W = 240, H = 192;
/** In the page: how much changes from each side; the last row is the main view the lift has now. */
const look = async (stage, lift, W, H, up) => {
  const load = (f) => import(`/src/lifter3d/${f}.js`), [{ fit }, { camera }, { headUp }, { SPOTS, PLAIN }] = await Promise.all(['views', 'swing', 'lifts/family-ways', 'spots'].map(load));
  const r = stage.renderer, gl = r.getContext(), pts = lift.keep(), id = new URLSearchParams(location.search).get('lift'); r.setPixelRatio(1); r.shadowMap.enabled = false; stage.size(W, H);
  const w = gl.drawingBufferWidth, h = gl.drawingBufferHeight, [a, b] = [0, 0].map(() => new Uint8Array(w * h * 4)), far = lift.when.far;
  const draw = (s, c, light, into) => { stage.draw(s, c, { load: 1, light, held: lift.held }); gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, into); };
  const from = (view) => {
    const c = fit(camera({ at: [0, 0.8, 0], tall: 2, ...view }), pts, W / H, [0.04, 0.04, 0.05, 0.04]); let sum = 0;
    for (const sec of [far * 0.6, far]) { const s = lift.solved(sec); draw(s, c, 1, a); draw(s, c, 0, b); for (let i = 0; i < a.length; i += 4) { const d = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2]); if (d > 20) sum += Math.min(d, 90) / 90; } }
    const v = c.from.map((x, i) => x - c.to[i]), l = Math.hypot(...v); return { ...view, shows: +((sum / (w * h) / 2) * 1000).toFixed(1), down: headUp(v.map((x) => x / l), lift.solved(far)) < -0.12 };
  };
  return { sides: Array.from({ length: 12 }, (_, i) => from({ round: i * 30 - 180, up })), now: from((SPOTS[id] ?? PLAIN).main) };
};
const all        = {};
for (const id of list.split(',')) {
  const p = await open(`${site.url}tools/lifter3d/swing.html?lift=${id}&words=0&quality=laptop`, W, H);
  const { sides, now } = (all[id] = await p.run(`(${look})(stage, lift, ${W}, ${H}, ${+up})`)); await p.close();
  const say = (v) => `${v.round}:${v.shows}${v.down ? ' (head down)' : ''}`;
  if (!json) console.log(`${id}: now ${say(now)}; best ${[...sides].sort((x, y) => y.shows - x.shows).slice(0, 5).map(say).join(', ')}`);
}
if (json) console.log(JSON.stringify(all));
process.exit(0);
