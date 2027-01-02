#!/usr/bin/env node
/**
 * Does the walk over what opens and shuts (opens.mts) see what it is for, and keep quiet about the rest?
 *   node tools/look/ask.mts run tools/e2e/opens-plants.mts       exit 1 when a fault isn't seen or a harmless change is
 */
import { fileURLToPath } from 'node:url';
import { PIXEL_6 } from './devices.mts';
import { Cdp, findChrome, launch, serve } from './run.mts';
import { PLACES, opensScenario } from './opens.mts';

const start = PLACES.filter(([w]) => w === 'devices'), put = (js) => `{ const h = document.createElement('div'); h.innerHTML = '<button type="button" id="zz" aria-expanded="false" aria-controls="zz-in">More zz</button><div id="zz-in" hidden><button type="button" id="zz-deep">Inside zz</button></div>'; document.body.prepend(h); const b = h.firstChild, i = h.lastChild, say = (on) => { i.hidden = !on; b.setAttribute('aria-expanded', String(on)); }, shut = () => { const held = i.contains(document.activeElement); say(false); if (held) b.focus(); }; ${js} }`;
const RIGHT = `b.onclick = () => (i.hidden ? say(true) : shut()); addEventListener('keydown', (e) => { if (e.key === 'Escape' && !i.hidden) shut(); });`;
const onShut = (js) => `{ const shown = HTMLDialogElement.prototype.showModal; HTMLDialogElement.prototype.showModal = function () { ${js} }; }`;
/** [what, the change, a word of what has to be said, with the ride?] */
type Plant = [what: string, plant: string, words?: string, ride?: boolean, places?: typeof PLACES];
const FAULTS: Plant[] = [
  ['a button that says shut while it stands open', put(`b.onclick = () => { i.hidden = !i.hidden; };`), 'nothing opens or shuts'],
  ['one that says open and shows nothing', put(`b.onclick = () => b.setAttribute('aria-expanded', String(b.getAttribute('aria-expanded') !== 'true'));`), 'not there'],
  ['a panel Escape leaves standing', put(`b.onclick = () => (i.hidden ? say(true) : shut());`), "Escape doesn't shut it"],
  ['one that loses the place', put(RIGHT.replaceAll('shut()', 'say(false)')), 'nowhere'],
  ['one that names nothing', put(`i.remove(); b.onclick = () => {};`), "doesn't name what"],
  ['words its name leaves out', put(`${RIGHT} b.setAttribute('aria-label', 'Something else');`), 'is called'],
  ['a fold that shuts again by itself', `document.addEventListener('toggle', (e) => { if (e.target.localName === 'details') e.target.open = false; }, true);`, 'nothing opens or shuts', false, PLACES.filter(([w]) => w === 'the ride\'s samples')],
  ['a box that isn\'t over the page', onShut('this.show();'), 'behind it can still be pressed', true],
  ['a box Escape doesn\'t shut', onShut(`this.addEventListener('cancel', (e) => e.preventDefault()); this.addEventListener('keydown', (e) => { if (e.key === 'Escape') e.preventDefault(); }); shown.call(this);`), "Escape doesn't shut it", true],
  ['a box that gives the place to nobody', onShut(`shown.call(this); this.addEventListener('close', () => setTimeout(() => document.activeElement.blur(), 30));`), 'nowhere, not on', true],
  ['a slip off it that shuts it', onShut(`shown.call(this); this.addEventListener('click', (e) => { if (e.target === this) this.close(); });`), 'a drag that slips off', true],
];
const HARMLESS: Plant[] = [['a panel done right', put(RIGHT)], ['larger letters', `document.documentElement.style.fontSize = '125%'`], ['a button that opens nothing', put(`b.removeAttribute('aria-expanded');`)]];
const site = await serve(fileURLToPath(new URL('../../', import.meta.url))), b = await launch(findChrome()), cdp = await Cdp.open(b.ws); let wrong = 0;
await Promise.all([...FAULTS.map((f) => [true, ...f] as const), ...HARMLESS.map((f) => [false, ...f] as const)].map(async ([fault, what, plant, words, ride = false, places = start]) => {
  const p = await cdp.page(PIXEL_6); let said = '';
  try { await opensScenario.run(p, site.url, null, { plant, ride, places: ride ? [] : places }); } catch (e) { said = e.found ? e.message : `the walk itself broke: ${e.message}`; }
  const ok = fault ? said.includes(words) : !said; if (!ok) wrong += 1;
  console.log(`${ok ? 'ok ' : 'NO '} ${fault ? 'seen' : 'quiet'}: ${what}${ok ? '' : `   it said: ${said || 'nothing'}`}`); await p.close();
}));
console.log(`${FAULTS.length} faults and ${HARMLESS.length} harmless changes, ${wrong} wrong`);
cdp.ws.close(); await b.stop(); site.close(); process.exit(wrong ? 1 : 0);
