#!/usr/bin/env node
/**
 * Does the walk by key (by-keys.mts) see what it is for, and keep quiet about the rest? Faults put into running pages, one at a time, and changes that harm nobody.
 *   node tools/look/ask.mts run tools/e2e/by-keys-plants.mts       exit 1 when a fault isn't seen or a harmless change is
 */
import { fileURLToPath, pathToFileURL } from 'node:url';
import { PIXEL_6 } from './devices.mts';
import { Cdp, findChrome, launch, serve } from './run.mts';
import { SCREENS, byKeysScenario } from './by-keys.mts';

const today = SCREENS.filter(([w]) => w === 'today'), dinner = SCREENS.filter(([w]) => w === 'dinner'), stopped = SCREENS.filter(([w]) => w === 'a stopped workout');
const put = (html, js = '') => `{ const h = document.createElement('div'); h.id = 'zz'; h.innerHTML = ${JSON.stringify(html)}; (document.querySelector('main') ?? document.body).prepend(h); const $z = (s) => h.querySelector(s); ${js} }`;
const PAIR = '<span class="zz-seg"><button type="button">Mornings zz</button><button type="button">Evenings zz</button></span>', BOX = '<button type="button" id="zz-open">Open it zz</button><dialog id="zz-box" aria-label="A box"><button type="button" id="zz-in">Inside zz</button><button type="button" id="zz-shut">Shut it zz</button></dialog>';
/** [screen, what, the change, a word of what has to be said] */
type Plant = [screens: typeof SCREENS, what: string, plant: string, words?: string];
export const FAULTS: Plant[] = [
  [today, 'a choice drawn anew at each press', put(PAIR, `const s = $z('.zz-seg'), draw = () => { const m = s.innerHTML; s.innerHTML = m; for (const b of s.children) b.onclick = draw; }; draw();`), 'Mornings zz" is drawn anew'],
  [dinner, 'the same on another page, its buttons known by id', put('<button type="button" id="zz-a">More zz</button>', `const draw = () => { const o = h.querySelector('#zz-a'), n = o.cloneNode(true); n.onclick = draw; o.replaceWith(n); }; $z('#zz-a').onclick = draw;`), 'More zz" is drawn anew'],
  [today, 'a box that opens and leaves the place behind it', put(BOX.replace('<dialog', '<div role="dialog" hidden').replace('</dialog>', '</div>'), `$z('#zz-open').onclick = () => { $z('#zz-box').hidden = false; };`), 'stays outside it'],
  [today, 'a box Tab walks out of', put(BOX, `$z('#zz-open').onclick = () => { $z('#zz-box').show(); }; $z('#zz-box').onkeydown = (e) => { if (e.key === 'Escape') { $z('#zz-box').close(); $z('#zz-open').focus(); } };`), 'Tab leaves the box'],
  [today, 'a box Escape doesn’t shut', put(BOX, `$z('#zz-open').onclick = () => { $z('#zz-box').showModal(); }; $z('#zz-box').oncancel = (e) => e.preventDefault(); $z('#zz-box').onkeydown = (e) => { if (e.key === 'Escape') e.preventDefault(); };`), "Escape doesn't shut"],
  [dinner, 'a box that shuts and gives the place to nobody', put(BOX, `$z('#zz-open').onclick = () => { $z('#zz-box').showModal(); }; $z('#zz-box').onclose = () => { document.activeElement.blur(); };`), "isn't back on it"],
  [stopped, 'a stopped workout that nothing holds', `addEventListener('keydown', (e) => { if (e.key === 'Tab') e.stopImmediatePropagation(); }, true)`, 'Tab leaves it'],
];
export const HARMLESS: Plant[] = [
  [today, 'a choice that is drawn anew and gives the place back', put(PAIR, `const s = $z('.zz-seg'), draw = (e) => { const i = e ? [...s.children].indexOf(e.currentTarget) : -1, m = s.innerHTML; s.innerHTML = m; for (const b of s.children) b.onclick = draw; if (i >= 0) s.children[i].focus(); }; draw();`)],
  [today, 'a box done right', put(BOX, `$z('#zz-open').onclick = () => { $z('#zz-box').showModal(); }; $z('#zz-shut').onclick = () => { $z('#zz-box').close(); };`)],
  [today, 'a button that goes when it is pressed', put('<button type="button">Hide me zz</button>', `$z('button').onclick = (e) => e.currentTarget.remove();`)],
  [dinner, 'a button whose count goes up', put('<button type="button">Pressed 0 times zz</button>', `let n = 0; $z('button').onclick = (e) => { n += 1; e.currentTarget.textContent = 'Pressed ' + n + ' times zz'; };`)],
  [dinner, 'larger letters', `document.documentElement.style.fontSize = '130%'`],
];
if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) {
  const site = await serve(fileURLToPath(new URL('../../', import.meta.url))), b = await launch(findChrome()), cdp = await Cdp.open(b.ws); let wrong = 0;
  await Promise.all([...FAULTS.map((f) => [true, ...f] as const), ...HARMLESS.map((f) => [false, ...f] as const)].map(async ([fault, screens, what, plant, words]) => {
    const p = await cdp.page(PIXEL_6); let said = '';
    try { await byKeysScenario.run(p, site.url, null, { screens, plant }); } catch (e) { said = e.found ? e.message : `the walk itself broke: ${e.message}`; }
    const ok = fault ? said.includes(words) : !said; if (!ok) wrong += 1;
    console.log(`${ok ? 'ok ' : 'NO '} ${fault ? 'seen' : 'quiet'}: ${what}${ok ? '' : `   it said: ${said || 'nothing'}`}`); await p.close();
  }));
  console.log(`${FAULTS.length} faults and ${HARMLESS.length} harmless changes, ${wrong} wrong`);
  cdp.ws.close(); await b.stop(); site.close(); process.exit(wrong ? 1 : 0);
}
