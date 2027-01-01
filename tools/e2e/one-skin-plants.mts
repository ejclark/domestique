#!/usr/bin/env node
/**
 * Does each half of the one-skin check (one-skin.mts) refuse a fault of its own, name that lift and no other, and do the two halves together say what one check of all six would?
 *   node tools/look/ask.mts run tools/e2e/one-skin-plants.mts       exit 1 when a fault isn't seen, or a lift with nothing wrong is named
 */
import { open } from '../lifter3d/film.mts';
import { HALVES } from './one-skin.mts';
import { serve } from './run.mts';

/** In the half that is looked at one lift flushes with the work, and another is lit so badly that he looks like another man. Small and few: his usual skin is the middle of six, so a plant on most of them would move what the rest are held to. */
const red = ['db-bench', 'curl'], dim = ['row', 'push-up'], page = "import('/tools/lifter3d/skin-page.js')";
const plant = (n) => `(stage, id, load) => { if (id === '${red[n]}') stage.lifter.material.color.set(load ? 0xffe4dc : 0xffffff); if (id === '${dim[n]}') for (const l of stage.lights) { l.own ??= l.intensity; l.intensity = l.own * 0.4; } }`;
/** Made-up men, many times over: the two halves say together exactly what the whole list would, whoever of them is off. */
const SAME = `${page}.then(({ wrong }) => { let off = 0; const any = (a, b) => a + Math.random() * (b - a), man = (_, i) => ({ id: 'lift' + i, card: any(0, 0.055), dots: any(1400, 4000), lit: [any(50, 64), any(8, 18), any(14, 24)], load: any(0, 2.1), spots: any(0, 5.2), parts: { arms: [60, any(8, 12), 20], legs: [60, any(8, 15), 20] } });
  for (let k = 0; k < 2000; k += 1) { const six = Array.from({ length: 6 }, man), a = six.slice(0, 3), b = six.slice(3); if (wrong(six).sort().join() !== [...wrong(a, b), ...wrong(b, a)].sort().join()) off += 1; } return off; })`;

const site = await serve(); let bad = 0;
const say = (ok, what) => { if (!ok) bad += 1; console.log(`${ok ? 'ok ' : 'NO '} ${what}`); };
for (const [n, [how, lifts]] of HALVES.entries()) {
  const tab = await open(`${site.url}tools/lifter3d/swing.html?lift=curl&words=0`, 480, 480), began = Date.now();
  try {
    if (!n) say(await tab.run(SAME) === 0, 'two halves say what the whole list would, 2000 times');
    const { wrong, lifts: seen } = JSON.parse(await tab.run(`${page}.then((m) => m.skins(${JSON.stringify(lifts)}, ${JSON.stringify(HALVES[1 - n][1])}, ${plant(n)})).then(JSON.stringify)`));
    say(wrong.some((w) => w.startsWith(`${red[n]}: his skin changes color with the work`)), `${how}: red with the work is refused on ${red[n]}`);
    say(wrong.some((w) => w.startsWith(`${dim[n]}: he is `)), `${how}: another man on ${dim[n]} is refused`);
    const fine = lifts.find((id) => id !== red[n] && id !== dim[n]); say(seen.length === 3 && !wrong.some((w) => w.startsWith(fine)), `${how}: nothing is said of ${fine}, which is as it was`);
    console.log(`   it said, after ${Math.round((Date.now() - began) / 1000)} s: ${wrong.join('; ') || 'nothing'}`);
  } finally { await tab.close(); }
}
site.close(); process.exit(bad ? 1 : 0);
