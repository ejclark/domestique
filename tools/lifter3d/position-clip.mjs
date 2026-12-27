#!/usr/bin/env node
/**
 * "Practice the position" as a film: the app's own page, frame by frame on a clock of our own, said to by a script (a stand-in microphone). For GitHub's machine;
 * the frames are joined where there is an ffmpeg. Each tab runs the whole script and draws only its own share, so two machines can take a part each.
 *   node tools/look/ask.mjs run tools/lifter3d/position-clip.mjs --out "{out}" [--size 1920x1080] [--fps 25] [--part 1/4] [--tabs 3] [--lift split-squat] [--sec 40]
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';

/** What is said, and when, seconds. */
export const SCRIPTS = {
  'split-squat': { sec: 53, says: [[5.4, 'next'], [8.7, 'next'], [13.2, 'next'], [16, 'next'], [20.4, 'next'], [25.4, 'next'], [31, 'next'], [34.4, 'next'], [38.6, 'again'], [42.6, 'next'], [49, 'next']] },
  'db-hip-thrust': { sec: 24, says: [[4.4, 'next'], [9.4, 'next'], [13.2, 'next'], [16.4, 'next']] },
};
/** From `go()` on nothing moves by itself: tick(ms) is all the time there is. Until then the page runs as it is, and loads. */
const CLOCK = `(() => {
  const now = performance.now.bind(performance), date = Date.now, raf = requestAnimationFrame.bind(window), later = setTimeout.bind(window), drop = clearTimeout.bind(window);
  let on = false, t = 0, base = 0, frames = [], timers = [], id = 1e9;
  performance.now = () => (on ? t : now()); Date.now = () => (on ? base + t : date());
  window.requestAnimationFrame = (f) => (on ? (frames.push(f), ++id) : raf((x) => (on ? frames.push(f) : f(x))));
  window.setTimeout = (f, ms = 0, ...a) => (on ? (timers.push({ id: ++id, at: t + ms, f: () => f(...a) }), id) : later(f, ms, ...a));
  window.clearTimeout = (x) => { timers = timers.filter((y) => y.id !== x); drop(x); };
  window.go = () => { t = now(); base = date() - t; on = true; };
  window.tick = (ms) => { t += ms; for (;;) { const due = timers.filter((x) => x.at <= t).sort((a, b) => a.at - b.at)[0]; if (!due) break; timers = timers.filter((x) => x !== due); due.f(); } const list = frames; frames = []; for (const f of list) f(t); };
  window.ears = new Set(); window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { ears.add(this); setTimeout(() => this.onstart?.(), 0); } abort() { ears.delete(this); this.onend?.(); } };
  window.hear = (text) => { for (const e of ears) e.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence: 0.9 }], { isFinal: true })] }); };
  for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.noDrawing) return real.apply(this, a); }; }
})();`;

async function main(argv) {
  const opt = (f, or) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : or), out = opt('--out'), lift = opt('--lift', 'split-squat'), [w, h] = opt('--size', '1920x1080').split('x').map(Number), fps = +opt('--fps', 25), [part, parts] = opt('--part', '1/1').split('/').map(Number), tabs = +opt('--tabs', 3), { sec, says } = SCRIPTS[lift], total = Math.round(+opt('--sec', sec) * fps);
  mkdirSync(out, { recursive: true });
  const site = await serve(), from = Math.round(((part - 1) / parts) * total), to = Math.round((part / parts) * total), share = Math.ceil((to - from) / tabs);
  const one = async (n) => {
    const a = from + n * share, b = Math.min(to, a + share); if (a >= b) return;
    const p = await open(`${site.url}strength.html?lifter=3d-any#how-${lift}`, w, h, { before: CLOCK, ready: `document.documentElement?.dataset.ready === 'strength'` });
    try {
      await new Promise((ok) => setTimeout(ok, 1500)); // the fonts
      await p.run(`document.getElementById('tech-position').click()`);
      for (let i = 0; ; i++) { if (await p.run(`document.getElementById('position-fig').dataset.state === 'on'`)) break; if (i > 360) throw new Error('the lifter never came'); await new Promise((ok) => setTimeout(ok, 250)); }
      await p.run(`go(); window.noDrawing = true; document.getElementById('position-steps').children[0].click()`); // from the first move's first moment
      for (let i = 0; i < b; i++) {
        const said = says.filter(([at]) => Math.round(at * fps) === i).map(([, words]) => `hear(${JSON.stringify(words)});`).join('');
        await p.run(`window.noDrawing = ${i < a}; ${said} tick(${1000 / fps})`);
        if (i >= a) writeFileSync(join(out, `${String(i).padStart(5, '0')}.jpg`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'jpeg', quality: 92 })).result.data, 'base64'));
      }
    } finally { await p.close(); }
  };
  const began = Date.now(); try { await Promise.all(Array.from({ length: tabs }, (_, n) => one(n))); } finally { site.close(); }
  console.log(`frames ${from} to ${to} of ${total}, ${Math.round((Date.now() - began) / 1000)} s`);
}
if (process.argv[1]?.endsWith('position-clip.mjs')) main(process.argv.slice(2)).catch((e) => { console.error(e); process.exitCode = 1; });
