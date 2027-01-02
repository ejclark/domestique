#!/usr/bin/env node
/**
 * Does the walk over what is said (says.mts) see what it is for, and keep quiet about the rest?
 *   node tools/look/ask.mts run tools/e2e/says-plants.mts       exit 1 when a fault isn't seen or a harmless change is
 */
import { fileURLToPath } from 'node:url';
import { PIXEL_6 } from './devices.mts';
import { Cdp, findChrome, launch, serve } from './run.mts';
import { ANSWERS, saysScenario } from './says.mts';

const diag = ANSWERS.filter(([w]) => w === 'Copy diagnostics'), box = ANSWERS.filter(([w]) => w === 'the code of a friend');
/** Something put right behind a change of the line. */
const onLine = (js) => `new MutationObserver((_, o) => { const n = document.getElementById('diag-note'); o.disconnect(); ${js} o.observe(n, { childList: true, characterData: true, subtree: true }); }).observe(document.getElementById('diag-note'), { childList: true });`;
const gone = `for (const n of document.querySelectorAll('[data-hear]')) n.remove(); new MutationObserver((l) => { for (const m of l) for (const n of m.addedNodes) if (n.dataset?.hear !== undefined) n.remove(); }).observe(document.body, { childList: true });`;
const note = (words, how = '') => `{ const n = document.createElement('p'); n.className = 'warn'; n.textContent = '${words}'; ${how} document.getElementById('pause')?.checkVisibility() && document.body.append(n); }`;
/** [what, the change, a word of what has to be said, which answers, which piles] */
const FAULTS: [what: string, plant: string, words: string, answers: typeof ANSWERS, piles?: string[]][] = [
  ['a line nobody hears', gone, 'is not heard', diag],
  ['a line heard twice', onLine(`{ const r = document.createElement('p'); r.textContent = n.textContent; setTimeout(() => document.querySelector('[data-hear]')?.append(r), 150); }`), 'heard 2 times', diag],
  ['a live region on the line too', `document.getElementById('diag-note').setAttribute('role', 'status');`, 'heard 2 times', diag],
  ['a line that says something else than is heard', onLine(`n.textContent = 'Copied 1.0 KB. Something else.';`), 'is not heard', diag],
  ['a line that stays unseen', `document.getElementById('diag-note').style.visibility = 'hidden';`, 'shows nothing', diag],
  ['the wrong words', onLine(`n.textContent = 'Well done.';`), 'and not', diag],
  ['in a box, handed over outside of it', `{ const a = HTMLElement.prototype.append; HTMLDialogElement.prototype.append = function (n) { n.dataset?.hear !== undefined ? document.body.append(n) : a.call(this, n); }; }`, 'is not heard', box],
  ['a second note beside the first', note('The sale ends today'), '2 notes at once', [], ['in a ride gone on with']],
  ['a note that lies over Pause', note('Over it', `n.style.cssText = 'position:fixed;inset:auto 0 0 0;height:300px;z-index:99';`), 'lies over', [], ['in a ride gone on with']],
  ['a note that pushes Pause off the screen', `document.querySelector('#platform-note > :not([hidden])').style.cssText = 'display:block;height:1000px';`, 'off the screen', [], ['in a ride gone on with']],
  ['a count that is wrong', `document.querySelector('.notes-more').textContent = '5 more';`, 'can be reached', [], ['in a ride gone on with']],
];
const HARMLESS: [what: string, plant: string, answers: typeof ANSWERS, piles: string[]][] = [['larger letters', `document.documentElement.style.fontSize = '112%';`, diag, []], ['a reading that moves, marked as quiet', `{ const n = document.createElement('p'); n.setAttribute('aria-live', 'off'); document.body.append(n); setInterval(() => { n.textContent = String(Date.now()); }, 100); }`, diag, []], ['other words elsewhere', `{ const n = document.createElement('p'); document.body.append(n); setInterval(() => { n.textContent = String(Date.now()); }, 100); }`, diag, ['in a ride gone on with']]];
const site = await serve(fileURLToPath(new URL('../../', import.meta.url))), b = await launch(findChrome()), cdp = await Cdp.open(b.ws); let wrong = 0;
const all: { what: string, plant: string, words?: string, answers: typeof ANSWERS, piles: string[] }[] = [...FAULTS.map(([what, plant, words, answers, piles = []]) => ({ what, plant, words, answers, piles })), ...HARMLESS.map(([what, plant, answers, piles]) => ({ what, plant, answers, piles }))];
for (let i = 0; i < all.length; i += 5) await Promise.all(all.slice(i, i + 5).map(async ({ what, plant, words, answers, piles }) => {
  const p = await cdp.page(PIXEL_6); let said = '';
  try { await saysScenario.run(p, site.url, null, { plant, answers, piles }); } catch (e) { said = e.found ? e.message : `the walk itself broke: ${e.message}`; }
  const ok = words ? said.includes(words) : !said; if (!ok) wrong += 1;
  console.log(`${ok ? 'ok ' : 'NO '} ${words ? 'seen' : 'quiet'}: ${what}${ok ? '' : `   it said: ${said || 'nothing'}`}`); await p.close();
}));
console.log(`${FAULTS.length} faults and ${HARMLESS.length} harmless changes, ${wrong} wrong`);
cdp.ws.close(); await b.stop(); site.close(); process.exit(wrong ? 1 : 0);
