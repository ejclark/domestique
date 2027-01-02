/**
 * By night the riders stand behind the bike coach's opening page and nowhere else (docs/night-riders.md): there as it opens and in the path,
 * gone with their film the moment the demo or a ride of one's own runs. By day, never. SHOTS keeps the pictures.
 */
import { writeFileSync } from 'node:fs';

const need = (ok, why) => { if (!ok) throw new Error(why); };

export const nightRideScenario = {
  name: 'night riders, before a ride only',
  async run(p, base) {
    const shot = async (name) => { if (process.env.SHOTS) writeFileSync(`${process.env.SHOTS}/night-${name}.png`, Buffer.from((await p.shot({ format: 'png' })).data, 'base64')); };
    const seen = () => p.evaluate(`(() => { const s = document.querySelector('.night-ride'); return s ? { scene: getComputedStyle(s).display !== 'none', film: Boolean(s.querySelector('video')) } : { scene: false, film: false }; })()`);
    const is = async (scene, where) => { const got = await seen(); need(got.scene === scene, `${where}: the riders are ${got.scene ? 'there' : 'gone'}`); need(scene || !got.film, `${where}: the film still runs`); };
    const open = async (theme, path, entry = '') => {
      await p.go(`${base}${path}`);
      await p.evaluate(`localStorage.setItem('ride-coach:theme', '${theme}'); localStorage.setItem('domestique:entry', '${entry}')`);
      await p.go(`${base}${path}`);
      await p.waitFor(`document.readyState === 'complete' && Boolean(document.getElementById('demo'))`, 'the page');
    };
    await open('day', 'ride.html');
    await is(false, 'by day');
    await open('night', 'ride.html');
    await is(true, 'as it opens');
    const fell = await p.evaluate(`new Promise((ok) => { let n = 0; new PerformanceObserver((l) => l.getEntries().forEach((e) => { if (e.sources.some((x) => x.node?.closest?.('.night-ride'))) n += 1; })).observe({ type: 'layout-shift', buffered: true }); setTimeout(() => ok(n), 300); })`);
    need(!fell, 'the riders moved to another place as the page opened');
    await shot('opens');
    await p.evaluate(`document.getElementById('demo').click()`);
    await p.waitFor(`document.body.dataset.riding === 'true'`, 'the demo');
    await is(false, 'on the demo');
    await new Promise((ok) => { setTimeout(ok, 1200); });
    await shot('demo');
    await open('night', 'ride.html', 'setup');
    await p.waitFor(`document.getElementById('start').getClientRects().length`, 'Start');
    await is(true, 'with Start in view');
    await shot('start');
    await p.tap('#start');
    await p.waitFor(`document.body.dataset.riding === 'true'`, 'a ride of one\'s own');
    await is(false, 'on a ride');
    await new Promise((ok) => { setTimeout(ok, 1200); });
    await shot('ride');
    return seen();
  },
};
