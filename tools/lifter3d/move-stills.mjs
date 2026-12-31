#!/usr/bin/env node
/**
 * The two pictures of each gentle move that stand in for him where he can't be drawn live (src/strength/how-pics.js standIn): all of him in it, then close by the muscle it pulls.
 *   node tools/look/ask.mjs run tools/lifter3d/move-stills.mjs --out "{out}" --to <dir>     on GitHub's machine
 *   node tools/lifter3d/move-stills.mjs --from <dir>                                         here: src/lifter3d/moves/stills/, and bare/ for him with nothing on top
 */
import { spawnSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { serve } from '../e2e/run.mjs';
import { MOVES } from '../../src/lifter3d/moves/index.js';
import { open } from './film.mjs';

const KEPT = fileURLToPath(new URL('../../src/lifter3d/moves/stills/', import.meta.url)), SIZE = 480;
const TO_WEBP = `import sys\nfrom PIL import Image\nImage.open(sys.argv[1]).convert('RGB').resize((${SIZE}, ${SIZE}), Image.LANCZOS).save(sys.argv[2], quality=78, method=6)`;
/** Seconds into it: in it, and held; of one that swings its two ends. */
export const momentsOf = (id) => (MOVES[id].swings ? { in: 0, held: MOVES[id].swings / 2 } : { in: 3.95, held: MOVES[id].rocks ? 4 + 2.5 * MOVES[id].rocks : 14 });
const jobs = Object.keys(MOVES).flatMap((id) => ['tank', 'bare'].map((outfit) => ({ id, outfit })));
const name = ({ id, outfit }, which) => `${outfit === 'bare' ? 'bare/' : ''}${id}-${which}`;

async function main(argv) {
  const opt = (f) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : null), out = opt('--out'), from = opt('--from');
  if (from) {
    for (const j of jobs) for (const w of ['in', 'held']) { const to = join(KEPT, `${name(j, w)}.webp`); mkdirSync(dirname(to), { recursive: true }); const r = spawnSync('python3', ['-c', TO_WEBP, join(from, `${name(j, w)}.jpg`), to], { encoding: 'utf8' }); if (r.status) throw new Error(r.stderr); }
    return;
  }
  const site = await serve(); mkdirSync(join(out, 'bare'), { recursive: true }); const list = [...jobs];
  const one = async () => { for (let j = list.shift(); j; j = list.shift()) {
    const tab = await open(`${site.url}tools/lifter3d/move.html?move=${j.id}&outfit=${j.outfit}&taught`, SIZE * 2, SIZE * 2);
    try { for (const [w, t] of Object.entries(momentsOf(j.id))) writeFileSync(join(out, `${name(j, w)}.jpg`), Buffer.from((await tab.run(`window.picture(${t})`)).split(',')[1], 'base64')); } finally { await tab.close?.(); }
  } };
  try { await Promise.all([one(), one(), one()]); } finally { site.close(); }
  console.log(`${jobs.length * 2} pictures`);
}
if (process.argv[1]?.endsWith('move-stills.mjs')) main(process.argv.slice(2)).catch((e) => { console.error(e); process.exitCode = 1; });
