#!/usr/bin/env node
/**
 * The loop part in a real browser: does it do what src/lift-loop.ts says, how smooth is the join, and how heavy is it next to the live 3D lifter?
 *   node tools/look/ask.mts run tools/lifter3d/loop-check.mts --out "{out}"      loops.json, and pictures of the page
 * Time and weight are of a slow phone on a slow line, as tools/lifter3d/phone.mts has them. The browser there has no graphics card, so the live lifter's frame rate means nothing: only its bytes and when he first stands there do.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mts';
import { open } from './film.mts';
import { NETS } from './phone.mts';

const out = process.argv[process.argv.indexOf('--out') + 1], site = await serve(), rest = (ms) => new Promise((ok) => { setTimeout(ok, ms); }), said: Loose = {}, wrong = []; mkdirSync(out, { recursive: true });
const must = (what, ok, saw?) => { said[what] = saw ?? ok; if (!ok) wrong.push(what); };
const until = async (tab, js, sec = 20) => { for (const end = Date.now() + sec * 1000; Date.now() < end; await rest(60)) if (await tab.run(js)) return true; return false; };
const shot = async (tab, name) => writeFileSync(join(out, `${name}.png`), Buffer.from((await tab.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
const EIGHT = 'row:angles,split-squat:angles,row:angles,split-squat:angles,row:angles,split-squat:angles,row:angles,split-squat:angles';
const mouse = (tab, x, y, type = 'mouseMoved', more = {}) => tab.send('Input.dispatchMouseEvent', { type, x, y, ...more });

async function rules() {
  const tab = await open(`${site.url}tools/lifter3d/loop-page.html?lifts=${EIGHT}&cols=4`, 1280, 660);
  must('of eight only the lead plays', await until(tab, `loops[0].film && !loops[0].film.paused && loops[0].film.currentTime > 0.3`) && (await tab.run('states()')) === `plays${' still'.repeat(7)}`, await tab.run('states()'));
  await shot(tab, 'eight'); await mouse(tab, 800, 480); const box: [number, number] = await tab.run(`(() => { const r = loops[5].getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; })()`); await mouse(tab, ...box);
  must('the one under the mouse takes over', await until(tab, `loops[5].dataset.state === 'plays' && loops[5].film && !loops[5].film.paused`)); must('the first finishes its round', (await tab.run('loops[0].dataset.state')) !== 'plays', await tab.run('states()'));
  must('and then stands at its first picture', await until(tab, `loops[0].dataset.state === 'still' && loops[0].film.paused && loops[0].film.currentTime === 0`, 8)); await tab.close();
  const quiet = await open(`${site.url}tools/lifter3d/loop-page.html?lifts=row:angles`, 480, 520, { first: (send) => send('Emulation.setEmulatedMedia', { features: [{ name: 'prefers-reduced-motion', value: 'reduce' }] }) });
  await rest(1500); must('less motion: still, and no film fetched', (await quiet.run('states()')) === 'still' && !(await quiet.run('Boolean(loops[0].film)'))); await shot(quiet, 'less-motion');
  await quiet.run('loops[0].click()'); must('less motion: a tap plays it', await until(quiet, `loops[0].film && !loops[0].film.paused`)); await quiet.close();
}
async function join_() {
  const tab = await open(`${site.url}tools/lifter3d/loop-page.html?lifts=row:angles`, 640, 660); await until(tab, `loops[0].film && !loops[0].film.paused`);
  const seen = await tab.run('watch(loops[0], 13)'), gaps = seen.slice(1).map(([at, t], i) => ({ ms: +(at - seen[i][0]).toFixed(1), over: t < seen[i][1] })), sorted = gaps.filter((g) => !g.over).map((g) => g.ms).sort((a, b) => a - b);
  must('longest wait where the round closes, ms', gaps.filter((g) => g.over).length >= 2 && Math.max(...gaps.filter((g) => g.over).map((g) => g.ms)) < 150, gaps.filter((g) => g.over).map((g) => g.ms)); said['between two pictures elsewhere, ms: middle, longest'] = [sorted[sorted.length >> 1], sorted.at(-1)]; await tab.close();
}
/** Seconds from asking for the page until he moves, and what came over the line. */
async function weigh(name, path, moves) {
  let bytes = 0; const n = NETS.slow, tab = await open(`${site.url}${path}`, 412, 915, { ready: 'true', heard: (m) => { if (m.method === 'Network.loadingFinished') bytes += m.params.encodedDataLength; }, first: async (send) => { await send('Network.enable'); await send('Network.setCacheDisabled', { cacheDisabled: true }); await send('Network.emulateNetworkConditions', { offline: false, latency: n.wait, downloadThroughput: n.down / 8, uploadThroughput: n.down / 16 }); await send('Emulation.setCPUThrottlingRate', { rate: 4 }); } });
  const from = Date.now(), ok = await until(tab, moves, 90); said[name] = { sec: ok ? +((Date.now() - from) / 1000).toFixed(1) : null, kB: Math.round(bytes / 1000) }; await tab.close();
}
async function many(n) {
  const tab = await open(`${site.url}tools/lifter3d/loop-page.html?cols=4&all&lifts=${EIGHT.split(',').slice(0, n)}`, 1280, 660); await until(tab, `loops.every((l) => l.film && !l.film.paused)`);
  said[`${n} playing at once: pictures a second`] = await tab.run(`Promise.all(loops.map((l) => watch(l, 4))).then((all) => all.map((s) => Math.round((s.length - 1) / (s.at(-1)[0] - s[0][0]) * 1000)))`); await tab.close();
}
try {
  await rules(); await join_(); const moving = `window.loops?.[0]?.film && !loops[0].film.paused && loops[0].film.currentTime > 0`;
  await weigh('film, slow phone', 'tools/lifter3d/loop-page.html?lifts=row:angles', moving); await weigh('still picture, slow phone', 'tools/lifter3d/loop-page.html?lifts=row:angles', `window.loops?.[0]?.still?.complete`);
  await weigh('live 3D, slow phone', 'tools/lifter3d/around.html?lift=row&lb=20&draws&play&quality=phone', 'window.ready'); for (const n of [1, 4, 8]) await many(n);
} finally { site.close(); }
said.wrong = wrong; writeFileSync(join(out, 'loops.json'), JSON.stringify(said, null, 1)); console.log(JSON.stringify(said, null, 1)); process.exit(wrong.length ? 1 : 0);
