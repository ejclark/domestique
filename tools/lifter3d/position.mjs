#!/usr/bin/env node
/**
 * "Practice the position" walked through in a browser, for GitHub's machine: from the how-to, by voice (a stand-in microphone, the page's own ears), by tap at
 * the end, with a picture of every step once he holds still. A step that never comes fails it.
 *   node tools/look/ask.mjs run tools/lifter3d/position.mjs --out "{out}" [--size 1512x860] [--rounds 0,1,2] [--lift split-squat] [--still]
 * --still: with no 3D, as on a machine that has no graphics card: every step has to show its own picture.
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { serve } from '../e2e/run.mjs';
import { open } from './film.mjs';
import { LESSONS } from '../../src/strength/position.js';

const EARS = `window.ears = new Set(); window.SpeechRecognition = window.webkitSpeechRecognition = class { start() { ears.add(this); setTimeout(() => this.onstart?.(), 0); } abort() { ears.delete(this); this.onend?.(); } };
  /* on a machine with no graphics card only what is looked at is drawn, or every step takes a minute */
  for (const f of ['drawElements', 'drawArrays', 'drawElementsInstanced']) { const real = WebGL2RenderingContext.prototype[f]; WebGL2RenderingContext.prototype[f] = function (...a) { if (!window.noDrawing) return real.apply(this, a); }; }
  window.hear = (text) => { for (const e of ears) e.onresult?.({ resultIndex: 0, results: [Object.assign([{ transcript: text, confidence: 0.9 }], { isFinal: true })] }); };`;
const argv = process.argv.slice(2), opt = (f, or) => (argv.includes(f) ? argv[argv.indexOf(f) + 1] : or), out = opt('--out', 'out'), lift = opt('--lift', 'split-squat'), still = argv.includes('--still'), [w, h] = opt('--size', '1512x860').split('x').map(Number), only = opt('--rounds', '0,1,2').split(',').map(Number);
mkdirSync(out, { recursive: true });
const site = await serve(), p = await open(`${site.url}strength.html?lifter=${still ? 'flat' : '3d-any'}#how-${lift}`, w, h, { before: EARS, ready: `document.documentElement?.dataset.ready === 'strength'` });
const wait = (ms) => new Promise((ok) => setTimeout(ok, ms)), shot = async (name) => writeFileSync(join(out, `${name}.png`), Buffer.from((await p.send('Page.captureScreenshot', { format: 'png' })).result.data, 'base64'));
/** Until the page says so, or it failed. */
async function until(what, most = 90) { for (let i = 0; i < most * 4; i++) { if (await p.run(`!!(${what})`)) return; await wait(250); } throw new Error(`never came: ${what}, but ${await p.run(`JSON.stringify([location.hash, document.getElementById('position-fig').dataset, document.getElementById('position-say').textContent])`)}`); }
const id = (x) => `document.getElementById('${x}')`;
try {
  await wait(1200); await shot('0-how-to');
  await p.run(`${id('tech-position')}.click()`); await until(`!['loading', 'late'].includes(${id('position-fig')}.dataset.state)`);
  await p.run('window.noDrawing = true');
  console.log('the picture:', await p.run(`JSON.stringify(${id('position-fig')}.dataset)`));
  for (const [round, r] of LESSONS[lift].rounds.entries()) for (const [i, s] of LESSONS[lift].steps(r).entries()) {
    if (!only.includes(round)) { await p.run(`${id('position-next')}.click()`); continue; }
    await until(still ? `(() => { const i = document.querySelector('#position-fig img'); return i?.complete && i.naturalWidth && i.src.endsWith('-${s.part}${r.bells ? '-bells' : ''}.webp'); })()` : `${id('position-fig')}.dataset.at === '${round}.${s.part}.held'`); await p.run(`window.noDrawing = false; new Promise((ok) => { let n = 0; const go = () => (++n > 3 ? ok(1) : requestAnimationFrame(go)); go(); })`);
    await shot(`${round + 1}-${i + 1}-${s.part}`);
    const box = await p.run(`JSON.stringify([...document.querySelectorAll('#position :is(p, h1, span, button:not(.gear-sw))')].filter((e) => e.scrollWidth > e.clientWidth + 1 && e.clientWidth).map((e) => e.id || e.textContent))`); if (box !== '[]') console.log('too wide:', s.part, box);
    await p.run(still ? `${id('position-next')}.click()` : `window.noDrawing = true; hear('next')`); await wait(300); // stills come at once, and a word said twice in one breath is one word
  }
  await p.run(`${id('position-close')}.click()`); await until(`location.hash === '#how-${lift}'`, 5);
  console.log('closed: back at the how-to,', await p.run('ears.size'), 'microphones on');
} finally { await p.close(); site.close(); }
