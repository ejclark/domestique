/**
 * Every lift the app has, both ends of the rep, on one sheet to look at: with the film man or the drawn one, in the tank and bare. No browser and no
 * graphics card, about a minute. It draws with the app's own stage, so what tears here tears in the app.
 *
 *   node tools/lifter3d/film-man/every-lift.mjs <folder with node_modules> <out folder> [top=tank|bare] [man=film|drawn] [size=phone|laptop] [lifts=curl,row] [part=1/4] [w=400]
 *
 * The folder holds two packages that the repo does not depend on: npm install gl@next @napi-rs/canvas. Run the four parts side by side.
 */
import { createRequire } from 'node:module';
import { readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join, resolve } from 'node:path';

const [from, out, ...rest] = process.argv.slice(2), o = { top: 'tank', man: 'film', size: 'phone', w: '400', part: '1/1', ...Object.fromEntries(rest.map((s) => s.split('='))) };
if (!from || !out) { console.error('usage: every-lift.mjs <folder with node_modules> <out folder> [top=tank|bare] [man=film|drawn] [size=phone|laptop] [lifts=a,b] [part=1/4] [w=400]'); process.exit(2); }
const need = createRequire(join(resolve(from), 'x.js')), createGL = need('gl'), { createCanvas, loadImage, ImageData } = need('@napi-rs/canvas');
const real = globalThis.fetch; // a page's fetch reads files too, here
globalThis.fetch = async (u, x) => (String(u).startsWith('file:') ? new Response(readFileSync(new URL(u))) : real(u, x));
Object.assign(globalThis, { ImageData, window: globalThis, self: globalThis, document: { createElement: () => createCanvas(8, 8), createElementNS: () => createCanvas(8, 8) } });
globalThis.createImageBitmap = async (b) => { const i = await loadImage(Buffer.from(await b.arrayBuffer())), c = createCanvas(i.width, i.height), x = c.getContext('2d'); x.translate(0, i.height); x.scale(1, -1); x.drawImage(i, 0, 0); return { data: new Uint8Array(x.getImageData(0, 0, i.width, i.height).data.buffer), width: i.width, height: i.height }; };

const SRC = '../../../src/', [{ loadBody }, { makeStage, fit }, { liftFor }, { loadMan }, { camera }, { SPOTS, PLAIN }, { MOVED }] = await Promise.all(['lifter3d/body', 'lifter3d/stage', 'lifter3d/lift', 'lifter3d/film-man', 'lifter3d/swing', 'lifter3d/spots', 'strength/in3d'].map((f) => import(`${SRC}${f}.js`)));
const size = +o.w, gl = createGL(size, size, { antialias: true, preserveDrawingBuffer: true, alpha: false }, { contextType: 'webgl2' }), canvas = { width: size, height: size, style: {}, addEventListener() {}, removeEventListener() {}, getContext: () => gl }; gl.canvas ??= canvas;
const body = await loadBody(), stage = makeStage(canvas, body, { width: size, height: size, quality: 'laptop', ratio: 1, outfit: o.top, keep: true });
if (o.man === 'film') { const files = await loadMan(o.size); if (!files) { console.error('the film man has no files here: README.md says where they are kept'); process.exit(1); } stage.be(files); }
stage.set({ lb: 20, bells: 'dial' });
const [part, of] = o.part.split('/').map(Number), all = o.lifts ? o.lifts.split(',') : MOVED, mine = all.filter((_, i) => i % of === part - 1), wide = Math.min(8, mine.length * 2), sheet = createCanvas(wide * size, Math.ceil((mine.length * 2) / wide) * size), x = sheet.getContext('2d');
for (const [n, id] of mine.entries()) {
  const lift = await liftFor(id, body, stage, 'dial', { even: true }); lift.use(true);
  const seat = fit(camera({ at: [0, 0.8, 0], tall: 2, ...(SPOTS[id] ?? PLAIN).main }), lift.keep(), 1, [0.06, 0.06, 0.04, 0.04]);
  for (const [k, sec] of [0, lift.when.far].entries()) {
    stage.draw(lift.solved(sec), seat, { held: lift.held, load: k ? 0.8 : 0.2, breath: 0.5 });
    const dots = new Uint8Array(size * size * 4), one = createCanvas(size, size), y = one.getContext('2d'), d = y.createImageData(size, size); gl.readPixels(0, 0, size, size, gl.RGBA, gl.UNSIGNED_BYTE, dots);
    for (let r = 0; r < size; r++) d.data.set(dots.subarray((size - 1 - r) * size * 4, (size - r) * size * 4), r * size * 4); for (let i = 3; i < d.data.length; i += 4) d.data[i] = 255; y.putImageData(d, 0, 0);
    const at = n * 2 + k; x.drawImage(one, (at % wide) * size, Math.floor(at / wide) * size);
  }
  x.fillStyle = '#ffff00'; x.font = `${Math.round(size / 20)}px sans-serif`; x.fillText(id, ((n * 2) % wide) * size + 6, Math.floor((n * 2) / wide) * size + size / 16); lift.use(false);
}
mkdirSync(out, { recursive: true }); const file = join(out, `${o.man}-${o.top}-${part}.jpg`); writeFileSync(file, sheet.toBuffer('image/jpeg', 88)); console.log(`${file}: ${mine.length} lifts`); process.exit(0);
