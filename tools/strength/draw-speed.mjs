#!/usr/bin/env node
/**
 * How long one frame of the moving lifter takes, plain and in ink, with the
 * processor slowed to a phone's pace.
 *
 *   node tools/strength/draw-speed.mts [--slow 4]
 *
 * Needs Chrome (CHROME=/path/to/chrome). It runs in the end-to-end harness's
 * Pixel 6 page: each frame builds the picture, hands it to the page and has it
 * laid out, as the set screen does every 33 ms. "work" is that time; "late" is
 * the share of screen refreshes more than 50 ms apart. A slowed computer is a
 * stand-in: a real phone also paints with another chip. No pass or fail: a time
 * taken on a busy machine must not stop a release.
 */
import { pathToFileURL } from 'node:url';

/** In the page: draw `frames` frames of each lift in one look; { median, p95, late, kb }. */
const measure = (look, frames) => `(async () => {
  const [{ setLook }, card, { MOVES }] = [await import('./src/strength/look.js'), await import('./src/strength/card.js'), await import('./src/strength/technique.js')];
  setLook('${look}');
  const host = document.body.appendChild(document.createElement('div'));
  host.style.cssText = 'position:fixed;inset:80px auto auto 6px;width:400px;z-index:99';
  const work = [], gaps = [], size = [];
  const next = () => new Promise(requestAnimationFrame);
  for (const id of ['bodyweight-squat', 'db-bench', 'row', 'incline-press', 'curl']) {
    const m = MOVES[id];
    let was = await next();
    for (let i = 0; i < ${frames}; i += 1) {
      const sec = i / 30, t0 = performance.now();
      host.innerHTML = card.cardSvg(m, card.repPhase(m.tempo, sec, m.starts), { mode: 'demo', sec });
      host.getBoundingClientRect();
      work.push(performance.now() - t0);
      size.push(host.innerHTML.length);
      const now = await next();
      gaps.push(now - was);
      was = now;
    }
  }
  host.remove();
  const at = (a, q) => [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) * q)];
  return { median: +at(work, 0.5).toFixed(1), p95: +at(work, 0.95).toFixed(1), gap: +at(gaps, 0.5).toFixed(1), late: +(gaps.filter((g) => g > 50).length / gaps.length).toFixed(3), kb: Math.round(at(size, 0.5) / 1000) };
})()`;

/** @param rate how many times slower than this computer */
export const drawSpeed = (rate         = 4, frames = 60) => ({
  name: 'how fast the lifter draws',
  async run(p, base) {
    await p.go(`${base}strength.html`);
    await p.waitFor(`document.documentElement.dataset.ready === 'strength'`, 'the lifting page');
    const out        = {};
    for (const slow of [1, rate]) {
      await p.send('Emulation.setCPUThrottlingRate', { rate: slow });
      for (const look of ['flat', 'ink']) {
        await p.evaluate(measure(look, 10)); // warm up
        out[`${look} x${slow}`] = await p.evaluate(measure(look, frames));
      }
    }
    console.log(Object.entries(out).map(([k, v]) => `draw ${k}: ${v.median} ms work (95% under ${v.p95}), ${v.gap} ms a frame, ${Math.round(v.late * 100)}% late, ${v.kb} kB`).join('\n'));
    return out;
  },
});

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { e2e } = await import('../e2e/run.mjs');
  const i = process.argv.indexOf('--slow');
  const r = await e2e({ scenarios: [drawSpeed(i > 0 ? Number(process.argv[i + 1]) : 4)] });
  console.log(JSON.stringify(r.skipped ?? r.results[0], null, 1));
}
