/**
 * What a workout needs, before Start: the first Lifting screen as it was, with the strip alone, with the weights' steps alone, and with both.
 * Counts the words on the screen in each, and whether all of it still fits without a scroll.
 *   node tools/look/ask.mts run tools/e2e/lift-need.mts --out "{out}"
 */
import { mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { MADE_UP } from './lift-gear.mts';

const KEY = 'domestique:strength:v2', READY = `document.documentElement.dataset.ready === 'strength'`;
const NO_STRIP = `document.getElementById('day-needs').hidden = true;`;
const NO_STEPS = `document.querySelectorAll('.st-ladder').forEach((n) => { n.className = 'st-note'; n.textContent = 'up from last time'; }); document.querySelectorAll('.st-went-up').forEach((n) => { n.textContent = 'up from last time'; });`;
/** What is taken off the finished page to have each version. */
const VERSIONS = { 'a-before': NO_STRIP + NO_STEPS, 'b-strip': NO_STEPS, 'c-steps': NO_STRIP, 'd-both': '' };
/** What can be read, each word once: a picture and what is only for a screen reader left out. */
const WORDS = `(() => { const out = []; const w = document.createTreeWalker(document.getElementById('pick'), NodeFilter.SHOW_TEXT); while (w.nextNode()) { const n = w.currentNode, p = n.parentElement; if (!n.data.trim() || !p.checkVisibility({ visibilityProperty: true }) || p.closest('.st-off, select, option')) continue; const r = p.getBoundingClientRect(); if (r.width > 2 && r.height > 2) out.push(...n.data.trim().split(/\\s+/)); } return out; })()`;

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const { Cdp, findChrome, launch, serve } = await import('./run.mts');
  const { deviceOf } = await import('../look/shots.mts');
  const a = process.argv.slice(2), opt = (f, d) => (a.includes(f) ? a[a.indexOf(f) + 1] : d), out = resolve(opt('--out', 'out'));
  mkdirSync(out, { recursive: true });
  const site = await serve(fileURLToPath(new URL('../../', import.meta.url))), browser = await launch(findChrome()), cdp = await Cdp.open(browser.ws);
  try {
    for (const size of opt('--size', '412x785,360x740,laptop').split(',')) for (const day of ['u4b', 'l4a', 'f3a']) for (const [name, off] of Object.entries(VERSIONS)) {
      const p = await cdp.page(deviceOf(size));
      await p.send('Page.addScriptToEvaluateOnNewDocument', { source: `if (location.protocol.startsWith('http') && !localStorage.getItem('${KEY}')) localStorage.setItem('${KEY}', ${JSON.stringify(JSON.stringify({ ...MADE_UP(Date.now()), days: day === 'f3a' ? 3 : 4 }))})` });
      await p.go(`${site.url}strength.html?look=${day}`);
      await p.waitFor(READY, 'the lifting page');
      await new Promise((ok) => { setTimeout(ok, 1500); });
      if (off) await p.evaluate(`(() => { ${off} })()`);
      await new Promise((ok) => { setTimeout(ok, 200); });
      const words = await p.evaluate(WORDS), over = await p.evaluate('document.documentElement.scrollHeight - innerHeight');
      const cut = await p.evaluate(`[...document.querySelectorAll('.st-needs > li')].filter((n) => n.getBoundingClientRect().right > innerWidth - 8).length`);
      console.log(JSON.stringify({ size, day, version: name, words: words.length, over, cut, list: words.join(' ') }));
      writeFileSync(join(out, `${day}-${name}.${size}.png`), Buffer.from((await p.shot({ format: 'png' })).data, 'base64'));
      if (p.errors.length) { process.exitCode = 1; console.log(p.errors); }
      await p.close();
    }
  } finally { await browser.stop(); site.close(); }
}
