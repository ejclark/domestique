#!/usr/bin/env node
/**
 * A first look at many lifts at once, before any film: the right man and the wrong one at the far end, from where the pair is seen, and the rep half way from each side the lift's own film goes round to.
 *   node tools/look/ask.mjs run tools/lifter3d/pair-look.mjs <ids> --out "{out}" [--outfit bare] [--only pair|turn]      the pictures, on GitHub's machine: <lift>-right.jpg, -wrong.jpg, -front.jpg, -side.jpg
 *   node tools/lifter3d/pair-look.mjs <ids> --from <dir> --sheet out.jpg                                                 here: one sheet, a row a lift, the lines and slices drawn on the first two as the page draws them, and the box a phone cuts out
 */
import { execFileSync } from 'node:child_process';
import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { readBody } from './body.mjs';
import { PAIRS, pairOf } from './how/pair.js';

const args = process.argv.slice(2), opt = (f, d = null) => (args.includes(f) ? args[args.indexOf(f) + 1] : d), out = opt('--out'), from = opt('--from'), outfit = opt('--outfit', 'tank'), only = opt('--only'), SIDE = 540;
const ids = (args[0]?.startsWith('--') ? Object.keys(PAIRS).join() : args[0]).split(','), body = await readBody();

if (out) {
  const [{ serve }, { open }] = await Promise.all([import('../e2e/run.mjs'), import('./film.mjs')]), site = await serve(), todo = [...ids]; mkdirSync(out, { recursive: true });
  const lane = async () => { for (let id = todo.shift(); id; id = todo.shift()) {
    try {
      if (only !== 'turn') { const { start } = await pairOf(id, body), p = await open(`${site.url}tools/lifter3d/how.html?lift=${id}&quality=film&outfit=${outfit}`, SIDE, SIDE); try { for (const wrong of [false, true]) { await p.run(`rep(${start}, ${wrong}, true)`); writeFileSync(join(out, `${id}-${wrong ? 'wrong' : 'right'}.jpg`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 88 })).result.data, 'base64')); } } finally { await p.close(); } }
      if (only !== 'pair') for (const view of ['front', 'side']) { const p = await open(`${site.url}tools/lifter3d/around.html?lift=${id}&lb=20&outfit=${outfit}&loop&quality=film&room=0.05,0.05,0.07,0.05&views=${view}@0`, SIDE, SIDE); try { writeFileSync(join(out, `${id}-${view}.jpg`), Buffer.from(JSON.parse(await p.run('loopPicture(1.6)')).jpg.split(',')[1], 'base64')); } finally { await p.close(); } }
      console.log(id);
    } catch (e) { process.exitCode = 1; console.error(id, e.message); }
  } };
  await Promise.all([lane(), lane(), lane()]); site.close?.();
} else {
  const rows = []; for (const id of ids) { const m = await pairOf(id, body); rows.push({ id, says: PAIRS[id].says, box: m.box, right: { lines: m.right[0], slices: m.slices?.right[0] }, wrong: { lines: m.wrong[0], slices: m.slices?.wrong[0] }, files: ['right', 'wrong', 'front', 'side'].map((k) => join(from, `${id}-${k}.jpg`)).map((f) => (existsSync(f) ? f : null)) }); }
  execFileSync('python3', ['-c', `import sys,json
from PIL import Image,ImageDraw
rows=json.load(sys.stdin); S=380; n=max(sum(1 for f in r['files'] if f) for r in rows) or 1; per=max(1,8//n)
out=Image.new('RGB',(S*n*per,S*((len(rows)+per-1)//per)),(0,0,0))
for i,r in enumerate(rows):
    x0=(i%per)*n*S; y0=(i//per)*S; c=0
    for j,f in enumerate(r['files']):
        if not f: continue
        im=Image.open(f).convert('RGB').resize((S,S),Image.LANCZOS); d=ImageDraw.Draw(im,'RGBA')
        if j<2:
            k=r['right' if j==0 else 'wrong']
            for s in k.get('slices') or []: d.polygon([(s[a]*S/1000,s[a+1]*S/1000) for a in (0,2,4,6)],fill=((60,255,130,90) if s[8]>50 else (255,255,255,60)))
            for l in k['lines']: d.line([(l[a]*S/1000,l[a+1]*S/1000) for a in range(0,len(l),2)],fill=((60,255,130,255) if j==0 else (255,70,70,255)),width=4)
            b=[v*S for v in r['box']]; d.rectangle(b,outline=(120,160,255,160))
        d.text((6,6),r['id']+(' '+r['says'] if j==1 else ''),fill=(255,255,0,255)); out.paste(im,(x0+c*S,y0)); c+=1
out.save(sys.argv[1],quality=84)`, opt('--sheet', 'sheet.jpg')], { input: JSON.stringify(rows) });
}
process.exit(process.exitCode ?? 0);
