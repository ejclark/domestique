/** For GitHub's machine only, never released: films whole lifts there, puts the films together, and hands back only what is kept: also what went well when something else did not.   node tools/lifter3d/next/run.mjs tools/lifter3d/next/film.mjs <out> <lift,lift> [tank,bare] */
import { execFileSync, spawn, spawnSync, execSync } from 'node:child_process';
import { mkdirSync, cpSync } from 'node:fs';
import { dirname, join } from 'node:path';
const [out, ids, outfits = 'tank,bare'] = process.argv.slice(2); let bad = 0;
const run = (...a) => new Promise((ok) => { const t = Date.now(); spawn(process.execPath, a, { stdio: 'inherit' }).on('exit', (c) => { console.log(`${a.join(' ')}: ${Math.round((Date.now() - t) / 1000)} s, ${c}`); if (c) bad++; ok(!c); }); });
if (spawnSync('ffmpeg', ['-version']).status !== 0) execSync('sudo apt-get update -qq > /dev/null && sudo apt-get install -y -qq ffmpeg > /dev/null', { stdio: 'inherit' });
if (spawnSync('python3', ['-c', 'import PIL']).status !== 0) execSync('sudo apt-get install -y -qq python3-pil > /dev/null', { stdio: 'inherit' });
const { TURNING } = await import('../loops.mjs'), { HOW } = await import('../../../src/lifter3d/how/index.js'), pairs = ids.split(',').filter((x) => !HOW[x].pair || x === 'bodyweight-squat').join(); // a lift that has its pair needs only its turning film
mkdirSync(out, { recursive: true });
for (const o of outfits.split(',')) {
  const turn = ids.split(',').filter((x) => TURNING.includes(x)).map((x) => `${x}-angles`).join(), at = `/tmp/f-${o}`;
  const [turned, paired] = await Promise.all([turn && run('tools/lifter3d/loops.mjs', '--only', turn, '--out', `${at}/loops`, '--outfit', o), pairs && run('tools/lifter3d/how.mjs', pairs, ...(pairs === 'glute-bridge' ? [] : ['--pairs']), '--out', `${at}/how`, '--outfit', o)]);
  if (paired) await run('tools/lifter3d/how.mjs', pairs, '--from', `${at}/how`, '--outfit', o);
  if (turned) await run('tools/lifter3d/loops.mjs', '--from', `${at}/loops`, '--outfit', o);
  execSync(`rm -rf /tmp/f-${o}`);
  for (const f of execFileSync('git', ['status', '--porcelain', '-uall', '--', 'src/lifter3d/how', 'src/lifter3d/loops'], { encoding: 'utf8' }).split('\n').filter((l) => l && !/^.?D/.test(l)).map((l) => l.slice(3))) { const to = join(out, f); mkdirSync(dirname(to), { recursive: true }); cpSync(f, to); }
}
process.exit(bad ? 1 : 0);
