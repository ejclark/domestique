#!/usr/bin/env node
/**
 * The film man in the same few moments, from near and far, as a phone and a laptop draw him: for a change that must not be seen. Take them of the version before and the
 * version after with one camera, then ask how many dots differ. On GitHub (docs/look.md):
 *   node tools/look/ask.mjs run tools/lifter3d/film-man/closeups.mjs --out "{out}" --from <branch>                          this version
 *   node tools/look/ask.mjs run tools/lifter3d/film-man/closeups.mjs --out "{out}" --from <branch> --camera --ref <commit>  the one before
 *   node tools/lifter3d/film-man/closeups.mjs --compare <folder> <folder>                                                   here; needs Pillow
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const LIFTS = ['curl', 'db-bench', 'goblet-squat'], SIZES = ['phone', 'laptop'], SIDE = 900;
/** Moments of one lift: both ends as the set shows them, and, on the curl, his face from three sides and from above. */
const MOMENTS = `(async () => { const [{ loadMan }, { camera }, { fit }] = await Promise.all(['film-man', 'swing', 'stage'].map((f) => import('/src/lifter3d/' + f + '.js')));
  const files = await loadMan(SIZE); if (!files || !stage.be(files)) throw new Error('no film man here');
  const canvas = document.querySelector('#c'), pen = canvas.getContext('2d'), end = lift.solved(0), [x, y, z] = end.joints.crown, box = [-0.13, 0.13].flatMap((a) => [-0.27, 0.02].flatMap((b) => [-0.13, 0.13].map((c) => [x + a, y + b, z + c])));
  window.moments = { start: () => plain(0, [0.04, 0.04, 0.05, 0.05]), far: () => plain(lift.when.far, [0.04, 0.04, 0.05, 0.05]), ...(FACE && Object.fromEntries([['front', 0, 0], ['side', 80, 5], ['half', 35, -10], ['above', 20, 55]].map(([name, round, up]) => [name, () => {
    stage.draw(end, fit(camera({ at: [x, y - 0.12, z], tall: 0.4, round, up }), box, 1, [0.02, 0.02, 0.02, 0.02]), { held: lift.held }); pen.drawImage(stage.renderer.domElement, 0, 0, innerWidth, innerHeight); return true; }]))) };
  return Object.keys(moments).join(); })()`;

const args = process.argv.slice(2), out = args[args.indexOf('--out') + 1];
if (args[0] === '--compare') {
  console.log(execFileSync('python3', ['-c', `import sys, os
from PIL import Image, ImageChops
a, b = sys.argv[1:3]; names = sorted(f for f in os.listdir(a) if f.endswith('.png')); bad = 0
if names != sorted(f for f in os.listdir(b) if f.endswith('.png')) or not names: sys.exit('not the same pictures')
for f in names:
    d = ImageChops.difference(Image.open(f'{a}/{f}').convert('RGB'), Image.open(f'{b}/{f}').convert('RGB')); h = [max(p) for p in d.getdata()]; n = sum(v > 0 for v in h); bad += n > 0
    print(f"{f}: {'the same, dot for dot' if not n else f'{n} of {len(h)} dots differ, by {max(h)} of 255 at most, {sum(v > 8 for v in h)} by more than 8'}")
print(f'{len(names) - bad} of {len(names)} pictures the same, dot for dot')`, args[1], args[2]], { encoding: 'utf8' }));
} else if (args.includes('--out')) {
  const [{ serve }, { open }] = await Promise.all([import('../../e2e/run.mjs'), import('../film.mjs')]), site = await serve(); mkdirSync(out, { recursive: true });
  for (const size of SIZES) await Promise.all(LIFTS.map(async (id) => {
    const p = await open(`${site.url}tools/lifter3d/swing.html?lift=${id}&words=0&even&quality=${size}`, SIDE, SIDE), names = await p.run(MOMENTS.replace('SIZE', `'${size}'`).replace('FACE', String(id === 'curl')));
    for (const name of names.split(',')) { await p.run(`moments['${name}']()`); writeFileSync(join(out, `${size}-${id}-${name}.png`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64')); console.log(size, id, name); }
    await p.close();
  }));
  process.exit(0);
} else { console.error('usage: closeups.mjs --out <folder> | --compare <folder> <folder>'); process.exit(2); }
