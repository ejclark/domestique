/** For GitHub's machine only, never released: films whole lifts there, puts the films together, and hands back only what is kept.   node tools/lifter3d/next/run.mjs tools/lifter3d/next/film.mjs <out> <lift,lift> [tank,bare] */
import { execFileSync, spawnSync, execSync } from 'node:child_process';
import { mkdirSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
const [out, ids, outfits = 'tank,bare'] = process.argv.slice(2), run = (...a) => { const t = Date.now(), r = spawnSync(a[0], a.slice(1), { stdio: 'inherit' }); console.log(`${a.slice(1, 3).join(' ')}: ${Math.round((Date.now() - t) / 1000)} s`); if (r.status) throw new Error(`${a.join(' ')}: ${r.status}`); };
if (spawnSync('ffmpeg', ['-version']).status !== 0) { execSync('sudo apt-get update -qq && sudo apt-get install -y -qq ffmpeg', { stdio: 'inherit' }); }
if (spawnSync('python3', ['-c', 'import PIL']).status !== 0) { execSync('sudo apt-get install -y -qq python3-pil', { stdio: 'inherit' }); }
const { TURNING } = await import('../loops.mjs');
for (const o of outfits.split(',')) {
  const turn = ids.split(',').filter((x) => TURNING.includes(x)).map((x) => `${x}-angles`).join(), at = `/tmp/f-${o}`;
  await Promise.all([turn && ['tools/lifter3d/loops.mjs', '--only', turn, '--out', `${at}/loops`, '--outfit', o], ['tools/lifter3d/how.mjs', ids, '--pairs', '--out', `${at}/how`, '--outfit', o]].filter(Boolean).map((a) => new Promise((ok, no) => { import('node:child_process').then(({ spawn }) => spawn(process.execPath, a, { stdio: 'inherit' }).on('exit', (c) => (c ? no(new Error(`${a.join(' ')}: ${c}`)) : ok()))); })));
  if (turn) run(process.execPath, 'tools/lifter3d/loops.mjs', '--from', `${at}/loops`, '--outfit', o);
  run(process.execPath, 'tools/lifter3d/how.mjs', ids, '--from', `${at}/how`, '--outfit', o);
  execSync(`rm -rf /tmp/f-${o}`);
}
mkdirSync(out, { recursive: true });
for (const f of execFileSync('git', ['status', '--porcelain', '-uall', '--', 'src/lifter3d/how', 'src/lifter3d/loops'], { encoding: 'utf8' }).split('\n').filter((l) => l && !/^.?D/.test(l)).map((l) => l.slice(3))) { const to = join(out, f); mkdirSync(dirname(to), { recursive: true }); cpSync(f, to); }
