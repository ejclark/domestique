/**
 * Every lift the app has, both ends of the rep, on one sheet to look at: with the film man or the drawn one, in the tank and bare. No browser and no
 * graphics card, about a minute. It draws with the app's own stage, so what tears here tears in the app.
 *
 *   node tools/lifter3d/film-man/every-lift.mts <folder with node_modules> <out folder> [top=tank|bare] [man=film|drawn] [size=phone|laptop] [lifts=curl,row] [part=1/4] [w=400]
 *
 * On the curl it also measures whether shirt, shorts, skin and room read apart as drawn, and ends with 1 if not.
 * The folder holds two packages that the repo does not depend on: npm install gl@next @napi-rs/canvas. Run the four parts side by side.
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [from, out, ...rest] = process.argv.slice(2), o = { top: 'tank', man: 'film', size: 'phone', w: '400', part: '1/1', ...Object.fromEntries(rest.map((s) => s.split('='))) };
if (!from || !out) { console.error('usage: every-lift.mts <folder with node_modules> <out folder> [top=tank|bare] [man=film|drawn] [size=phone|laptop] [lifts=a,b] [part=1/4] [w=400]'); process.exit(2); }
const need = createRequire(join(resolve(from), 'x.ts')), createGL = need('gl'), { createCanvas, loadImage, ImageData } = need('@napi-rs/canvas');
const real = globalThis.fetch; // a page's fetch reads files too, here
globalThis.fetch = async (u, x) => (String(u).startsWith('file:') ? new Response(readFileSync(new URL(u))) : real(u, x));
Object.assign(globalThis, { ImageData, window: globalThis, self: globalThis, document: { createElement: () => createCanvas(8, 8), createElementNS: () => createCanvas(8, 8) } });
(globalThis as { createImageBitmap: (b: Blob) => Promise<object> }).createImageBitmap = async (b) => { const i = await loadImage(Buffer.from(await b.arrayBuffer())), c = createCanvas(i.width, i.height), x = c.getContext('2d'); x.translate(0, i.height); x.scale(1, -1); x.drawImage(i, 0, 0); return { data: new Uint8Array(x.getImageData(0, 0, i.width, i.height).data.buffer), width: i.width, height: i.height }; };

const SRC = '../../../src/', [{ loadBody }, { makeStage }, { fit }, { liftFor }, { loadMan }, { camera }, { SPOTS, PLAIN }, { MOVED }, { apart }] = await Promise.all(['lifter3d/body', 'lifter3d/stage', 'lifter3d/views', 'lifter3d/lift', 'lifter3d/film-man', 'lifter3d/swing', 'lifter3d/spots', 'strength/in3d', 'lifter3d/outfits'].map((f) => import(`${SRC}${f}.ts`)));
const size = +o.w, gl = createGL(size, size, { antialias: true, preserveDrawingBuffer: true, alpha: false }, { contextType: 'webgl2' }), canvas = { width: size, height: size, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl }; gl.canvas ??= canvas;
const body = await loadBody(), stage = makeStage(canvas, body, { width: size, height: size, quality: 'laptop', ratio: 1, outfit: o.top, keep: true });
if (o.man === 'film') { const files = await loadMan(o.size); if (!files) { console.error('the film man has no files here: README.md says where they are kept'); process.exit(1); } stage.be(files); }
stage.set({ lb: 20, bells: 'dial' });
/** The color drawn at a place on the picture, the mean of 7 by 7 dots, as one number. */
const seen = ([u, v]) => { const d = new Uint8Array(7 * 7 * 4), sum = [0, 0, 0]; gl.readPixels(Math.round(u * size) - 3, Math.round((1 - v) * size) - 3, 7, 7, gl.RGBA, gl.UNSIGNED_BYTE, d); for (let i = 0; i < d.length; i++) if (i % 4 < 3) sum[i % 4] += d[i] / 49; return sum.reduce((c, x) => c * 256 + Math.round(x), 0); };
/** Do shirt, shorts, skin and room read as four things, as drawn? Lightness first between the clothes: MAY is what the owner's catch of Dec 29 fails. */
const MAY = { 'shirt and shorts': [20, 0], 'shorts and skin': [0, 15], 'shirt and skin': [15, 0], 'shirt and room': [0, 8] };
const colors = ({ joints: j }) => {
  // five places on each, and the middle one of the five: a dumbbell may hang in front of one
  const mid = (a, b, k) => a.map((x, i) => x + (b[i] - x) * k), some = [0.2, 0.3, 0.4, 0.5, 0.6], leg = (from, to) => some.map((k, i) => { const s = j[i % 2 ? 'L' : 'R']; return mid(s[from], s[to], k * 0.8); });
  const at = { shirt: some.map((k) => mid(j.hips, j.neck, k)), shorts: leg('hip', 'knee'), skin: leg('knee', 'ankle'), room: some.map((k) => [j.neck[0] - 0.75, j.neck[1] - k, j.neck[2]]) };
  const c = Object.fromEntries(Object.entries(at).map(([name, list]) => [name, list.map((p) => seen(stage.project(p))).sort((x, y) => apart(x, 0)[0] - apart(y, 0)[0])[2]]));
  return Object.entries(MAY).map(([k, need]) => { const [a, b] = k.split(' and '), got = apart(c[a], c[b]); return { k, got, ok: got.every((v, i) => v >= need[i]) }; });
};
let bad = false;
const [part, of] = o.part.split('/').map(Number), all = o.lifts ? o.lifts.split(',') : MOVED, mine = all.filter((_, i) => i % of === part - 1), wide = Math.min(8, mine.length * 2), sheet = createCanvas(wide * size, Math.ceil((mine.length * 2) / wide) * size), x = sheet.getContext('2d');
for (const [n, id] of mine.entries()) {
  const lift = await liftFor(id, body, stage, 'dial', { even: true }); lift.use(true);
  const seat = fit(camera({ at: [0, 0.8, 0], tall: 2, ...(SPOTS[id] ?? PLAIN).main }), lift.keep(), 1, [0.06, 0.06, 0.04, 0.04]);
  for (const [k, sec] of [0, lift.when.far].entries()) {
    stage.draw(lift.solved(sec), seat, { held: lift.held, load: k ? 0.8 : 0.2, breath: 0.5 });
    if (id === 'curl' && !k && o.top === 'tank') for (const { k: what, got, ok } of colors(lift.solved(sec))) { bad ||= !ok; console.log(`${ok ? 'pass' : 'FAIL'} ${what}: ${got[0].toFixed(0)} apart in lightness, ${got[1].toFixed(0)} in all`); }
    const dots = new Uint8Array(size * size * 4), one = createCanvas(size, size), y = one.getContext('2d'), d = y.createImageData(size, size); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, dots);
    for (let r = 0; r < size; r++) d.data.set(dots.subarray((size - 1 - r) * size * 4, (size - r) * size * 4), r * size * 4); for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255; y.putImageData(d, 0, 0);
    const at = n * 2 + k; x.drawImage(one, (at % wide) * size, Math.floor(at / wide) * size);
  }
  x.fillStyle = '#ffff00'; x.font = `${Math.round(size / 20)}px sans-serif`; x.fillText(id, ((n * 2) % wide) * size + 6, Math.floor((n * 2) / wide) * size + size / 16); lift.use(false);
}
mkdirSync(out, { recursive: true }); const file = join(out, `${o.man}-${o.top}-${part}.jpg`); writeFileSync(file, sheet.toBuffer('image/jpeg', 88)); console.log(`${file}: ${mine.length} lifts`); process.exit(bad ? 1 : 0);
